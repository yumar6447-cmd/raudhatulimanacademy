import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

const applySchema = z.object({
  student: z.object({
    full_name: z.string().min(2).max(150),
    gender: z.enum(["male", "female"]),
    dob: z.string().min(4),
    address: z.string().min(3).max(300),
    state: z.string().min(2).max(80),
    lga: z.string().min(2).max(80),
    nationality: z.string().min(2).max(80).default("Nigerian"),
    previous_school: z.string().max(150).optional(),
    health_notes: z.string().max(500).optional(),
    emergency_contact: z.string().min(5).max(150),
  }),
  parent: z.object({
    father_name: z.string().max(150).optional(),
    mother_name: z.string().max(150).optional(),
    guardian_name: z.string().max(150).optional(),
    phone: z.string().min(6).max(40),
    email: z.string().email(),
    occupation: z.string().max(120).optional(),
    address: z.string().min(3).max(300),
    relationship: z.string().min(2).max(60),
    photo_consent: z.boolean(),
    data_consent: z.boolean().refine((v) => v === true, {
      message: "Data protection consent is required.",
    }),
  }),
  agreement: z.object({
    version: z.string().min(1).max(30),
    agreed_by_name: z.string().min(2).max(150),
    read_confirmed: z.boolean().refine((v) => v === true, {
      message: "You must tick that you have read the registration agreement.",
    }),
    accepted: z.boolean().refine((v) => v === true, {
      message: "You must agree to the school agreement to register.",
    }),
  }),
  receipt_path: z.string().min(3).max(300),
  existing_parent_email: z.string().email().optional().or(z.literal("")),
  other_details: z.record(z.string()).optional(),
  sections: z
    .array(z.enum(["western", "islamiyya", "tahfiz"]))
    .min(1, "Select at least one section."),
  requested_classes: z.record(z.string()).optional(),
  is_returning_student: z.boolean().optional(),
  existing_admission_number: z.string().max(40).optional(),
  custom_fields: z.record(z.unknown()).optional(),
});

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = checkRateLimit(`admissions:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many submissions. Please wait a minute and try again." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = applySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Please check all required fields and try again.",
      },
      { status: 400 }
    );
  }

  // Enforce "Please specify" whenever an "Other" option is selected
  if (
    parsed.data.parent.relationship.toLowerCase() === "other" &&
    !parsed.data.other_details?.relationship_other?.trim()
  ) {
    return NextResponse.json(
      { error: "Please specify your relationship under 'Other'." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      reference: "DEMO-APP",
      status: "pending",
      note: "Demo mode: configure Supabase to persist applications.",
    });
  }

  try {
    const applicationId = crypto.randomUUID();
    const supabase = await createClient();

    const payload: Record<string, unknown> = {
      id: applicationId,
      applicant_data: parsed.data.student,
      parent_data: parsed.data.parent,
      requested_sections: {
        sections: parsed.data.sections,
        classes: parsed.data.requested_classes ?? {},
      },
      custom_fields: parsed.data.custom_fields ?? {},
      is_returning_student: parsed.data.is_returning_student ?? false,
      existing_admission_number:
        parsed.data.existing_admission_number?.trim() || null,
      status: "pending",
      agreement_version: parsed.data.agreement.version,
      agreed_by_name: parsed.data.agreement.agreed_by_name,
      agreed_at: new Date().toISOString(),
      read_confirmed: true,
      receipt_path: parsed.data.receipt_path,
      receipt_status: "unverified",
      other_details: parsed.data.other_details ?? {},
      existing_parent_email: parsed.data.existing_parent_email?.trim() || null,
    };

    const { error } = await supabase
      .from("admission_applications")
      .insert(payload);

    if (error) {
      // Graceful fallback if migration 0014 hasn't been run yet
      delete payload.agreement_version;
      delete payload.agreed_by_name;
      delete payload.agreed_at;
      delete payload.read_confirmed;
      delete payload.receipt_path;
      delete payload.receipt_status;
      delete payload.other_details;
      delete payload.existing_parent_email;
      const retry = await supabase
        .from("admission_applications")
        .insert(payload);
      if (retry.error) {
        return NextResponse.json(
          { error: retry.error.message },
          { status: 500 }
        );
      }
    }

    return NextResponse.json({
      ok: true,
      reference: applicationId,
      status: "pending",
    });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? `Database connection error: ${err.message}`
            : "Database connection failed.",
      },
      { status: 503 }
    );
  }
}
