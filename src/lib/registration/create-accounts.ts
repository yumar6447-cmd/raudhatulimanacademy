import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

export interface StudentRegistrationInput {
  full_name: string;
  gender: "male" | "female";
  dob?: string;
  address?: string;
  state?: string;
  lga?: string;
  nationality?: string;
  previous_school?: string;
  health_notes?: string;
  emergency_contact?: string;
  sections: Array<"western" | "islamiyya" | "tahfiz">;
  parent: {
    father_name?: string;
    mother_name?: string;
    guardian_name?: string;
    phone: string;
    email: string;
    occupation?: string;
    address?: string;
    relationship?: string;
    photo_consent?: boolean;
    data_consent?: boolean;
  };
}

/**
 * Shared server-only helper used by Application Approval, Direct Registration,
 * and Excel Bulk Import to provision Parent & Student accounts, link them,
 * and enrol the student in all requested sections under one profile.
 */
export async function provisionStudentAndParent(
  input: StudentRegistrationInput,
  actorId: string
): Promise<{ studentId: string; admissionNumber: string }> {
  const admin = createAdminClient();

  // 1. Find or create Parent auth user + profile + parents row
  const parentEmail = input.parent.email.trim().toLowerCase();
  const { data: existingParentProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", parentEmail)
    .maybeSingle();

  let parentProfileId = existingParentProfile?.id;

  if (!parentProfileId) {
    const tempPassword = crypto.randomBytes(12).toString("base64url");
    const { data: authUser, error: authErr } =
      await admin.auth.admin.createUser({
        email: parentEmail,
        password: tempPassword,
        email_confirm: true,
      });

    if (authErr || !authUser.user) {
      throw new Error(authErr?.message ?? "Failed to create parent auth user.");
    }

    parentProfileId = authUser.user.id;
    const parentName =
      input.parent.guardian_name ||
      input.parent.father_name ||
      input.parent.mother_name ||
      "Parent";

    await admin.from("profiles").insert({
      id: parentProfileId,
      full_name: parentName,
      email: parentEmail,
      phone: input.parent.phone,
      role: "parent",
      status: "active",
    });
  }

  let { data: parentRow } = await admin
    .from("parents")
    .select("id")
    .eq("profile_id", parentProfileId)
    .maybeSingle();

  if (!parentRow) {
    const { data: insertedParent, error: pErr } = await admin
      .from("parents")
      .insert({
        profile_id: parentProfileId,
        father_name: input.parent.father_name ?? null,
        mother_name: input.parent.mother_name ?? null,
        guardian_name: input.parent.guardian_name ?? null,
        phones: [input.parent.phone],
        email: parentEmail,
        occupation: input.parent.occupation ?? null,
        address: input.parent.address ?? input.address ?? null,
        relationship: input.parent.relationship ?? "Parent",
        photo_consent: input.parent.photo_consent ?? false,
        data_consent: input.parent.data_consent ?? true,
      })
      .select("id")
      .single();

    if (pErr || !insertedParent) {
      throw new Error(pErr?.message ?? "Failed to create parent record.");
    }
    parentRow = insertedParent;
  }

  // 2. Create Student auth user + profile + students row (DB trigger sets RIA/YYYY/0001)
  const studentEmailSlug = `student.${Date.now()}.${crypto
    .randomBytes(3)
    .toString("hex")}@students.raudhatulimanacademy.local`;
  const studentTempPass = crypto.randomBytes(12).toString("base64url");

  const { data: studentAuth, error: sAuthErr } =
    await admin.auth.admin.createUser({
      email: studentEmailSlug,
      password: studentTempPass,
      email_confirm: true,
    });

  if (sAuthErr || !studentAuth.user) {
    throw new Error(sAuthErr?.message ?? "Failed to create student auth user.");
  }

  await admin.from("profiles").insert({
    id: studentAuth.user.id,
    full_name: input.full_name,
    email: studentEmailSlug,
    role: "student",
    status: "active",
  });

  const { data: studentRow, error: sErr } = await admin
    .from("students")
    .insert({
      profile_id: studentAuth.user.id,
      admission_number: "",
      full_name: input.full_name,
      gender: input.gender,
      dob: input.dob || null,
      address: input.address || null,
      state: input.state || null,
      lga: input.lga || null,
      nationality: input.nationality || "Nigerian",
      previous_school: input.previous_school || null,
      health_notes: input.health_notes || null,
      emergency_contact: { contact: input.emergency_contact ?? "" },
      status: "active",
    })
    .select("id, admission_number")
    .single();

  if (sErr || !studentRow) {
    throw new Error(sErr?.message ?? "Failed to create student record.");
  }

  // 3. Link student <-> parent
  await admin.from("student_parents").insert({
    student_id: studentRow.id,
    parent_id: parentRow.id,
    is_primary: true,
  });

  // 4. Enrol in requested sections for the current session & term (using first class in each section if available)
  const [{ data: session }, { data: term }, { data: sectionRows }] =
    await Promise.all([
      admin
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .maybeSingle(),
      admin.from("terms").select("id").eq("is_current", true).maybeSingle(),
      admin
        .from("sections")
        .select("id, slug")
        .in("slug", input.sections),
    ]);

  if (session && term && sectionRows?.length) {
    for (const sec of sectionRows) {
      const { data: firstClass } = await admin
        .from("classes")
        .select("id")
        .eq("section_id", sec.id)
        .order("level_order", { ascending: true })
        .limit(1)
        .maybeSingle();

      if (firstClass) {
        await admin.from("student_enrollments").insert({
          student_id: studentRow.id,
          session_id: session.id,
          term_id: term.id,
          section_id: sec.id,
          class_id: firstClass.id,
          status: "active",
        });
      }
    }
  }

  // 5. Audit log
  await admin.from("audit_logs").insert({
    actor_id: actorId,
    action: "student_provisioned",
    table_name: "students",
    record_id: studentRow.id,
    new_data: {
      admission_number: studentRow.admission_number,
      sections: input.sections,
    },
  });

  return {
    studentId: studentRow.id,
    admissionNumber: studentRow.admission_number,
  };
}
