import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
  }

  const body = await request.json().catch(() => null);
  const parsed = z
    .object({
      token: z.string().min(10),
      decision: z.enum(["confirmed", "reschedule_requested"]),
      reason: z.string().max(400).optional(),
      requested_new_time: z.string().max(120).optional(),
    })
    .safeParse(body);

  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid response." }, { status: 400 });
  }

  if (
    parsed.data.decision === "reschedule_requested" &&
    !parsed.data.reason?.trim()
  ) {
    return NextResponse.json(
      { error: "Please provide a reason when requesting a new interview time." },
      { status: 400 }
    );
  }

  const admin = createAdminClient();
  const { data: iv } = await admin
    .from("applicant_interviews")
    .select("id")
    .eq("response_token", parsed.data.token)
    .maybeSingle();

  if (!iv) {
    return NextResponse.json({ error: "Interview not found." }, { status: 404 });
  }

  const updateData: Record<string, unknown> = {
    applicant_response: parsed.data.decision,
    reschedule_reason:
      parsed.data.decision === "reschedule_requested"
        ? parsed.data.reason?.trim()
        : null,
    requested_new_time:
      parsed.data.decision === "reschedule_requested"
        ? parsed.data.requested_new_time?.trim() || null
        : null,
    updated_at: new Date().toISOString(),
  };
  if (parsed.data.decision === "reschedule_requested") {
    updateData.status = "reschedule_requested";
  }

  const { error } = await admin
    .from("applicant_interviews")
    .update(updateData)
    .eq("id", iv.id);

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, decision: parsed.data.decision });
}
