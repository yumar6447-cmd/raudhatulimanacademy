import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";
import { ROLE_HOME_PATHS, requiresMfa, type UserRole } from "@/lib/auth/roles";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portalType: z.enum(["student", "parent", "staff"]),
});

export async function POST(request: NextRequest) {
  const ip =
    request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = checkRateLimit(`login:${ip}`, 10, 60_000);

  if (!rl.allowed) {
    return NextResponse.json(
      { error: "rate_limited", retryAfter: rl.retryAfterSeconds },
      { status: 429 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase environment variables are not configured." },
      { status: 503 }
    );
  }

  const body = await request.json().catch(() => null);
  const normalizedBody =
    body && typeof body === "object"
      ? {
          ...body,
          email:
            typeof (body as { email?: unknown }).email === "string"
              ? (body as { email: string }).email.trim().toLowerCase()
              : "",
          password:
            typeof (body as { password?: unknown }).password === "string"
              ? (body as { password: string }).password
              : "",
        }
      : null;

  const parsed = loginSchema.safeParse(normalizedBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "invalid_input", message: "Please enter a valid email and password (min 6 characters)." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error || !data.user) {
    return NextResponse.json(
      { error: "invalid_credentials", message: error?.message ?? "Invalid email or password." },
      { status: 401 }
    );
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role, status")
    .eq("id", data.user.id)
    .single();

  if (!profile || profile.status !== "active") {
    await supabase.auth.signOut();
    return NextResponse.json({ error: "suspended" }, { status: 403 });
  }

  const role = profile.role as UserRole;

  if (requiresMfa(role)) {
    const { data: aal } =
      await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (aal?.currentLevel !== "aal2") {
      return NextResponse.json({ redirectTo: "/portal/mfa-verify" });
    }
  }

  return NextResponse.json({ redirectTo: ROLE_HOME_PATHS[role] });
}
