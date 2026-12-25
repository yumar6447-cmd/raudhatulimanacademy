import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { checkRateLimit } from "@/lib/security/rate-limit";

const ALLOWED_CV_TYPES = new Set([
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
]);
const MAX_CV_BYTES = 5 * 1024 * 1024;

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = checkRateLimit(`vacancy:${ip}`, 5, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many applications. Please wait a minute." },
      { status: 429 }
    );
  }

  const formData = await request.formData();
  const parsed = z
    .object({
      vacancy_id: z.string().uuid(),
      applicant_name: z.string().min(2).max(150),
      email: z.string().email(),
      phone: z.string().min(6).max(40),
      cover_note: z.string().max(1500).optional(),
    })
    .safeParse({
      vacancy_id: formData.get("vacancy_id"),
      applicant_name: formData.get("applicant_name"),
      email: formData.get("email"),
      phone: formData.get("phone"),
      cover_note: formData.get("cover_note") || undefined,
    });

  if (!parsed.success) {
    return NextResponse.json(
      { error: "Please complete all required fields." },
      { status: 400 }
    );
  }

  const cv = formData.get("cv");
  if (!(cv instanceof File)) {
    return NextResponse.json({ error: "CV file is required." }, { status: 400 });
  }
  if (!ALLOWED_CV_TYPES.has(cv.type)) {
    return NextResponse.json(
      { error: "CV must be PDF, DOC, or DOCX." },
      { status: 400 }
    );
  }
  if (cv.size > MAX_CV_BYTES) {
    return NextResponse.json(
      { error: "CV file must be 5 MB or smaller." },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      note: "Demo mode: configure Supabase to store CV uploads.",
    });
  }

  const admin = createAdminClient();
  const ext = cv.type === "application/pdf" ? "pdf" : "docx";
  const path = `cvs/${parsed.data.vacancy_id}/${Date.now()}.${ext}`;

  const { error: uploadErr } = await admin.storage
    .from("private-docs")
    .upload(path, cv, { contentType: cv.type });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const { error: insertErr } = await admin.from("vacancy_applications").insert({
    vacancy_id: parsed.data.vacancy_id,
    applicant_name: parsed.data.applicant_name,
    email: parsed.data.email,
    phone: parsed.data.phone,
    cv_url: path,
    cover_note: parsed.data.cover_note ?? null,
    status: "submitted",
  });

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true });
}
