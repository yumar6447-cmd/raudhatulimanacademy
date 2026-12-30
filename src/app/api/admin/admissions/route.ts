import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { provisionStudentAndParent } from "@/lib/registration/create-accounts";
import { sendParentEmail } from "@/lib/notifications/mailer";

const reviewSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum([
    "approved",
    "rejected",
    "verify_receipt",
    "reject_receipt",
  ]),
  rejectionReason: z.string().max(300).optional(),
});

export async function GET(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }
  const path = request.nextUrl.searchParams.get("receiptPath");
  if (!path) {
    return NextResponse.json({ error: "Missing receiptPath" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data, error } = await admin.storage
    .from("payment-receipts")
    .createSignedUrl(path, 300);

  if (error || !data?.signedUrl) {
    return NextResponse.json(
      { error: error?.message ?? "Receipt not found." },
      { status: 404 }
    );
  }

  return NextResponse.json({ signedUrl: data.signedUrl });
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = reviewSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: app, error: fetchErr } = await supabase
    .from("admission_applications")
    .select("*")
    .eq("id", parsed.data.applicationId)
    .single();

  if (fetchErr || !app) {
    return NextResponse.json(
      { error: "Application not found." },
      { status: 404 }
    );
  }

  if (
    parsed.data.decision === "verify_receipt" ||
    parsed.data.decision === "reject_receipt"
  ) {
    const nextStatus =
      parsed.data.decision === "verify_receipt" ? "verified" : "rejected";
    const { error } = await supabase
      .from("admission_applications")
      .update({ receipt_status: nextStatus })
      .eq("id", app.id);
    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }
    return NextResponse.json({ ok: true, receipt_status: nextStatus });
  }

  if (
    app.status !== "pending" &&
    app.status !== "interview_scheduled" &&
    app.status !== "interview_completed"
  ) {
    return NextResponse.json(
      { error: "Application has already been reviewed." },
      { status: 400 }
    );
  }

  // Enforce "Interview required before approval" when enabled
  if (parsed.data.decision === "approved") {
    const { data: settingsRow } = await supabase
      .from("school_settings")
      .select("require_student_interview")
      .eq("id", 1)
      .maybeSingle();

    const requireStudentInterview =
      (settingsRow as { require_student_interview?: boolean } | null)
        ?.require_student_interview ?? true;

    if (requireStudentInterview) {
      const { data: completedIv } = await supabase
        .from("applicant_interviews")
        .select("id")
        .eq("application_type", "student")
        .eq("application_id", app.id)
        .eq("status", "completed")
        .limit(1)
        .maybeSingle();

      if (!completedIv) {
        return NextResponse.json(
          {
            error:
              "Interview required before approval: schedule and record a completed interview first (or disable the requirement in Interview Settings).",
          },
          { status: 400 }
        );
      }
    }
  }

  const parent = app.parent_data as Record<string, unknown>;
  const applicant = app.applicant_data as Record<string, string>;
  const parentEmail = String(
    (app as { existing_parent_email?: string | null }).existing_parent_email ||
      parent.email ||
      ""
  );

  if (parsed.data.decision === "rejected") {
    const reason = parsed.data.rejectionReason?.trim() || "Not approved";
    const { error } = await supabase
      .from("admission_applications")
      .update({
        status: "rejected",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: reason,
      })
      .eq("id", app.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });

    const emailRes = parentEmail
      ? await sendParentEmail({
          to: parentEmail,
          subject: "Raudhatul Iman Academy — Admission Application Update",
          text: `Assalamu Alaikum,\n\nThe application for ${applicant.full_name} was not approved at this time.\nReason: ${reason}\n\nPlease contact the school office if you have any questions.`,
        })
      : { sent: false };

    return NextResponse.json({ ok: true, status: "rejected", email: emailRes });
  }

  try {
    const reqSec = app.requested_sections as {
      sections?: Array<"western" | "islamiyya" | "tahfiz">;
      classes?: Record<string, string>;
    };

    const created = await provisionStudentAndParent(
      {
        full_name: applicant.full_name,
        gender: (applicant.gender as "male" | "female") ?? "male",
        dob: applicant.dob,
        address: applicant.address,
        state: applicant.state,
        lga: applicant.lga,
        nationality: applicant.nationality,
        previous_school: applicant.previous_school,
        health_notes: applicant.health_notes,
        emergency_contact: applicant.emergency_contact,
        sections: reqSec.sections?.length ? reqSec.sections : ["western"],
        requested_classes: reqSec.classes ?? {},
        parent: {
          father_name: parent.father_name as string | undefined,
          mother_name: parent.mother_name as string | undefined,
          guardian_name: parent.guardian_name as string | undefined,
          phone: (parent.phone as string) ?? "",
          email: parentEmail,
          occupation: parent.occupation as string | undefined,
          address: parent.address as string | undefined,
          relationship: parent.relationship as string | undefined,
          photo_consent: Boolean(parent.photo_consent),
          data_consent: Boolean(parent.data_consent),
        },
      },
      user.id
    );

    await supabase
      .from("admission_applications")
      .update({
        status: "approved",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        created_student_id: created.studentId,
      })
      .eq("id", app.id);

    const emailRes = parentEmail
      ? await sendParentEmail({
          to: parentEmail,
          subject: "Raudhatul Iman Academy — Admission Approved",
          text: `Assalamu Alaikum,\n\nWe are pleased to inform you that ${applicant.full_name} has been approved!\nAdmission Number: ${created.admissionNumber}\n\nYou may now sign in to the Parent Portal using ${parentEmail}.`,
        })
      : { sent: false };

    return NextResponse.json({
      ok: true,
      status: "approved",
      admissionNumber: created.admissionNumber,
      email: emailRes,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Provisioning failed." },
      { status: 500 }
    );
  }
}
