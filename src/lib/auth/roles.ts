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

export function requiresMfaForRoles(roles: UserRole[]): boolean {
  return roles.some((r) => requiresMfa(r));
}

export interface UserContext {
  id: string;
  email: string;
  fullName: string;
  /** Primary role (kept for backward compatibility) */
  role: UserRole;
  /** All active roles/appointments held by this account */
  roles: UserRole[];
  status: "active" | "suspended" | "archived";
  aal: "aal1" | "aal2";
  avatarUrl?: string | null;
}

export function hasAnyRole(
  ctx: Pick<UserContext, "role" | "roles">,
  allowedRoles: UserRole[]
): boolean {
  const active = ctx.roles && ctx.roles.length > 0 ? ctx.roles : [ctx.role];
  return active.some((r) => allowedRoles.includes(r));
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

  // Load all active appointments from user_roles (graceful fallback if migration 0013 is not applied yet)
  let activeRoles: UserRole[] = [profile.role as UserRole];
  try {
    const { data: roleRows, error } = await supabase
      .from("user_roles")
      .select("role")
      .eq("user_id", user.id)
      .eq("status", "active");

    if (!error && roleRows && roleRows.length > 0) {
      const set = new Set<UserRole>(
        roleRows
          .map((r) => r.role as UserRole)
          .filter((r) => USER_ROLES.includes(r))
      );
      if (set.size > 0) {
        activeRoles = Array.from(set);
      }
    }
  } catch {
    activeRoles = [profile.role as UserRole];
  }

  const { data: aalData } =
    await supabase.auth.mfa.getAuthenticatorAssuranceLevel();

  const primaryRole: UserRole = activeRoles.includes(profile.role as UserRole)
    ? (profile.role as UserRole)
    : activeRoles[0];

  return {
    id: user.id,
    email: profile.email ?? user.email ?? "",
    fullName: profile.full_name,
    role: primaryRole,
    roles: activeRoles,
    status: profile.status,
    aal: (aalData?.currentLevel as "aal1" | "aal2") ?? "aal1",
    avatarUrl: (profile as { avatar_url?: string | null }).avatar_url ?? null,
  };
}

export async function requireRole(
  allowedRoles: UserRole[]
): Promise<UserContext> {
  const ctx = await getCurrentUserContext();

  if (!ctx) {
    redirect("/login/staff");
  }

  if (ctx.status !== "active") {
    redirect("/login/staff?error=suspended");
  }

  if (requiresMfaForRoles(ctx.roles) && ctx.aal !== "aal2") {
    redirect("/portal/mfa-verify");
  }

  if (!hasAnyRole(ctx, allowedRoles)) {
    redirect(ROLE_HOME_PATHS[ctx.role]);
  }

  return ctx;
}
