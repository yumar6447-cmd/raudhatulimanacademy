import { redirect } from "next/navigation";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const USER_ROLES = [
  "admin",
  "bursar",
  "teacher",
  "staff",
  "facilitator",
  "parent",
  "student",
] as const;

export type UserRole = (typeof USER_ROLES)[number];

export const ROLE_HOME_PATHS: Record<UserRole, string> = {
  admin: "/portal/admin",
  bursar: "/portal/bursar",
  teacher: "/portal/teacher",
  staff: "/portal/staff",
  facilitator: "/portal/facilitator",
  parent: "/portal/parent",
  student: "/portal/student",
};

export function requiresMfa(role: UserRole): boolean {
  return role === "admin" || role === "bursar";
}

export interface UserContext {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  status: "active" | "suspended" | "archived";
  aal: "aal1" | "aal2";
  avatarUrl?: string | null;
}

export async function getCurrentUserContext(): Promise<UserContext | null> {
  if (!isSupabaseConfigured()) return null;

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) return null;

  let { data: profile } = await supabase
    .from("profiles")
    .select("full_name, email, role, status, avatar_url")
    .eq("id", user.id)
    .single();

  if (!profile) {
    const fallback = await supabase
      .from("profiles")
      .select("full_name, email, role, status")
      .eq("id", user.id)
      .single();
    profile = fallback.data ? { ...fallback.data, avatar_url: null } : null;
  }

  if (!profile) return null;

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  return {
    id: user.id,
    email: profile.email ?? user.email ?? "",
    fullName: profile.full_name,
    role: profile.role as UserRole,
    status: profile.status,
    aal: (aalData?.currentLevel as "aal1" | "aal2") ?? "aal1",
    avatarUrl: (profile as { avatar_url?: string | null }).avatar_url ?? null,
  };
}

export async function requireRole(allowedRoles: UserRole[]): Promise<UserContext> {
  const ctx = await getCurrentUserContext();

  if (!ctx) {
    redirect("/login/staff");
  }

  if (ctx.status !== "active") {
    redirect("/login/staff?error=suspended");
  }

  if (requiresMfa(ctx.role) && ctx.aal !== "aal2") {
    redirect("/portal/mfa-verify");
  }

  if (!allowedRoles.includes(ctx.role)) {
    redirect(ROLE_HOME_PATHS[ctx.role]);
  }

  return ctx;
}
