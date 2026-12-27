import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

const registerSchema = z.object({
  full_name: z.string().min(2).max(150),
  email: z.string().email(),
  password: z.string().min(8).max(128),
  phone: z.string().min(6).max(40),
  role: z.enum([
    "student",
    "bursar",
    "teacher",
    "staff",
    "admin",
    "facilitator",
  ]),
  gender: z.enum(["male", "female"]).optional(),
  sections: z.array(z.enum(["western", "islamiyya", "tahfiz"])).optional(),
  requested_classes: z.record(z.string()).optional(),
});

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = checkRateLimit(`register:${ip}`, 8, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts. Please wait a minute." },
      { status: 429 }
    );
  }

  const body = await request.json().catch(() => null);
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error:
          parsed.error.issues[0]?.message ??
          "Please complete all required fields (password min 8 chars).",
      },
      { status: 400 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  try {
    const requestId = crypto.randomUUID();
    const supabase = await createClient();
    const { error } = await supabase
      .from("account_registration_requests")
      .insert({
        id: requestId,
        full_name: parsed.data.full_name,
        email: parsed.data.email.trim().toLowerCase(),
        phone: parsed.data.phone,
        requested_role: parsed.data.role,
        gender: parsed.data.gender ?? null,
        sections: parsed.data.sections ?? [],
        extra_data: {
          initial_password: parsed.data.password,
          requested_classes: parsed.data.requested_classes ?? {},
        },
        status: "pending",
      });

    if (error) {
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true, reference: requestId });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Registration submission failed.",
      },
      { status: 500 }
    );
  }
}
