import { createAdminClient } from "@/lib/supabase/admin";
import {
  generateSchoolEmail,
  generateStrongPassword,
} from "@/lib/auth/credentials";
import type { UserRole } from "@/lib/auth/roles";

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
  student_email?: string;
  student_password?: string;
  sections: Array<"western" | "islamiyya" | "tahfiz">;
  requested_classes?: Record<string, string>;
  parent: {
    father_name?: string;
    mother_name?: string;
    guardian_name?: string;
    phone: string;
    email: string;
    password?: string;
    occupation?: string;
    address?: string;
    relationship?: string;
    photo_consent?: boolean;
    data_consent?: boolean;
  };
}

export interface ProvisionedCredentials {
  studentId: string;
  admissionNumber: string;
  studentEmail: string;
  studentPassword: string;
  parentEmail: string;
  parentPassword: string | null;
}

/**
 * Shared server-only helper used by Application Approval, Direct Registration,
 * and Excel Bulk Import to provision Parent & Student accounts reliably.
 */
export async function provisionStudentAndParent(
  input: StudentRegistrationInput,
  actorId: string
): Promise<ProvisionedCredentials> {
  const admin = createAdminClient();

  // 1. Find or create Parent auth user + profile + parents row
  const parentEmail = input.parent.email.trim().toLowerCase();
  const { data: existingParentProfile } = await admin
    .from("profiles")
    .select("id")
    .eq("email", parentEmail)
    .maybeSingle();

  let parentProfileId = existingParentProfile?.id;
  let parentPassword: string | null = null;

  if (!parentProfileId) {
    parentPassword = input.parent.password || generateStrongPassword();
    const { data: authUser, error: authErr } =
      await admin.auth.admin.createUser({
        email: parentEmail,
        password: parentPassword,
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

    const { error: pProfErr } = await admin.from("profiles").upsert({
      id: parentProfileId,
      full_name: parentName,
      email: parentEmail,
      phone: input.parent.phone,
      role: "parent",
      status: "active",
    });

    if (pProfErr) {
      await admin.auth.admin.deleteUser(parentProfileId).catch(() => null);
      throw new Error(pProfErr.message);
    }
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
  const studentEmail = (
    input.student_email || generateSchoolEmail(input.full_name, "student")
  )
    .trim()
    .toLowerCase();
  const studentPassword = input.student_password || generateStrongPassword();

  const { data: studentAuth, error: sAuthErr } =
    await admin.auth.admin.createUser({
      email: studentEmail,
      password: studentPassword,
      email_confirm: true,
    });

  if (sAuthErr || !studentAuth.user) {
    throw new Error(sAuthErr?.message ?? "Failed to create student auth user.");
  }

  const { error: sProfErr } = await admin.from("profiles").upsert({
    id: studentAuth.user.id,
    full_name: input.full_name,
    email: studentEmail,
    role: "student",
    status: "active",
  });

  if (sProfErr) {
    await admin.auth.admin.deleteUser(studentAuth.user.id).catch(() => null);
    throw new Error(sProfErr.message);
  }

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
    await admin.auth.admin.deleteUser(studentAuth.user.id).catch(() => null);
    throw new Error(sErr?.message ?? "Failed to create student record.");
  }

  // 3. Link student <-> parent
  await admin.from("student_parents").insert({
    student_id: studentRow.id,
    parent_id: parentRow.id,
    is_primary: true,
  });

  // 4. Enrol in requested sections for the current session & term
  const [{ data: session }, { data: term }, { data: sectionRows }] =
    await Promise.all([
      admin
        .from("academic_sessions")
        .select("id")
        .eq("is_current", true)
        .maybeSingle(),
      admin.from("terms").select("id").eq("is_current", true).maybeSingle(),
      admin.from("sections").select("id, slug").in("slug", input.sections),
    ]);

  if (session && term && sectionRows?.length) {
    for (const sec of sectionRows) {
      const chosenClassId = input.requested_classes?.[sec.slug];
      let targetClassId = chosenClassId || null;

      if (!targetClassId) {
        const { data: firstClass } = await admin
          .from("classes")
          .select("id")
          .eq("section_id", sec.id)
          .order("level_order", { ascending: true })
          .limit(1)
          .maybeSingle();
        targetClassId = firstClass?.id ?? null;
      }

      if (targetClassId) {
        await admin.from("student_enrollments").insert({
          student_id: studentRow.id,
          session_id: session.id,
          term_id: term.id,
          section_id: sec.id,
          class_id: targetClassId,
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
      student_email: studentEmail,
      sections: input.sections,
    },
  });

  return {
    studentId: studentRow.id,
    admissionNumber: studentRow.admission_number,
    studentEmail,
    studentPassword,
    parentEmail,
    parentPassword,
  };
}

/**
 * Provisions any single role account (admin, bursar, teacher, staff, facilitator, parent, student)
 * cleanly with automatic rollback on failure and returns generated credentials.
 */
export async function provisionRoleAccount(params: {
  full_name: string;
  email?: string;
  password?: string;
  phone?: string;
  role: UserRole;
  gender?: "male" | "female";
  actorId: string;
}): Promise<{ userId: string; email: string; password: string; admissionNumber?: string }> {
  const admin = createAdminClient();
  const email = (
    params.email || generateSchoolEmail(params.full_name, params.role)
  )
    .trim()
    .toLowerCase();
  const password = params.password || generateStrongPassword();

  const { data: authUser, error: authErr } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });

  if (authErr || !authUser.user) {
    throw new Error(authErr?.message ?? "Could not create user account.");
  }

  const userId = authUser.user.id;

  const { error: profErr } = await admin.from("profiles").upsert({
    id: userId,
    full_name: params.full_name,
    email,
    phone: params.phone ?? null,
    role: params.role,
    status: "active",
  });

  if (profErr) {
    await admin.auth.admin.deleteUser(userId).catch(() => null);
    throw new Error(profErr.message);
  }

  let admissionNumber: string | undefined;

  if (params.role === "student") {
    const { data: st, error: stErr } = await admin
      .from("students")
      .insert({
        profile_id: userId,
        admission_number: "",
        full_name: params.full_name,
        gender: params.gender ?? "male",
        status: "active",
      })
      .select("admission_number")
      .single();

    if (stErr) {
      await admin.auth.admin.deleteUser(userId).catch(() => null);
      throw new Error(stErr.message);
    }
    admissionNumber = st.admission_number;
  } else if (params.role === "parent") {
    const { error: pErr } = await admin.from("parents").insert({
      profile_id: userId,
      guardian_name: params.full_name,
      phones: params.phone ? [params.phone] : [],
      email,
      data_consent: true,
    });
    if (pErr) {
      await admin.auth.admin.deleteUser(userId).catch(() => null);
      throw new Error(pErr.message);
    }
  }

  await admin.from("audit_logs").insert({
    actor_id: params.actorId,
    action: "account_created",
    table_name: "profiles",
    record_id: userId,
    new_data: { email, role: params.role },
  });

  return { userId, email, password, admissionNumber };
}
