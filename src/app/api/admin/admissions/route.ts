import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { provisionStudentAndParent } from "@/lib/registration/create-accounts";

const reviewSchema = z.object({
  applicationId: z.string().uuid(),
  decision: z.enum(["approved", "rejected"]),
  rejectionReason: z.string().max(300).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || user.role !== "admin" || user.aal !== "aal2") {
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
    return NextResponse.json({ error: "Application not found." }, { status: 404 });
  }

  if (app.status !== "pending") {
    return NextResponse.json(
      { error: "Application has already been reviewed." },
      { status: 400 }
    );
  }

  if (parsed.data.decision === "rejected") {
    const { error } = await supabase
      .from("admission_applications")
      .update({
        status: "rejected",
        reviewed_by: user.id,
        reviewed_at: new Date().toISOString(),
        rejection_reason: parsed.data.rejectionReason ?? "Not approved",
      })
      .eq("id", app.id);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, status: "rejected" });
  }

  // Approve -> provision Student & Parent accounts
  try {
    const applicant = app.applicant_data as Record<string, string>;
    const parent = app.parent_data as Record<string, unknown>;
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
          email: (parent.email as string) ?? "",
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

    return NextResponse.json({
      ok: true,
      status: "approved",
      admissionNumber: created.admissionNumber,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Provisioning failed." },
      { status: 500 }
    );
  }
}
