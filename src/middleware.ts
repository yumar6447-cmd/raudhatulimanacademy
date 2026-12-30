import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ROLE_HOME_PATHS, requiresMfa, type UserRole } from "@/lib/auth/roles";

export async function middleware(request: NextRequest) {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const url = rawUrl
    ? rawUrl.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "")
    : undefined;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!url || !key) {
    return NextResponse.next();
  }

  let response = NextResponse.next({ request });

  const supabase = createServerClient(url, key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value)
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options)
        );
      },
    },
  });

  const {
    data: { user },
  } = await supabase.auth.getUser();

  const pathname = request.nextUrl.pathname;

  if (pathname.startsWith("/portal")) {
    if (!user) {
      return NextResponse.redirect(new URL("/login/staff", request.url));
    }

    const { data: profile } = await supabase
      .from("profiles")
      .select("role, status")
      .eq("id", user.id)
      .single();

    if (!profile || profile.status !== "active") {
      return NextResponse.redirect(
        new URL("/login/staff?error=suspended", request.url)
      );
    }

    const primaryRole = profile.role as UserRole;
    let activeRoles: UserRole[] = [primaryRole];

    // Check multi-role appointments table (gracefully ignored if migration 0013 isn't applied yet)
    try {
      const { data: roleRows, error } = await supabase
        .from("user_roles")
        .select("role")
        .eq("user_id", user.id)
        .eq("status", "active");
      if (!error && roleRows && roleRows.length > 0) {
        activeRoles = Array.from(
          new Set(roleRows.map((r) => r.role as UserRole))
        );
      }
    } catch {
      activeRoles = [primaryRole];
    }

    if (
      activeRoles.some((r) => requiresMfa(r)) &&
      pathname !== "/portal/mfa-verify"
    ) {
      const { data: aalData } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.currentLevel !== "aal2") {
        return NextResponse.redirect(
          new URL("/portal/mfa-verify", request.url)
        );
      }
    }

    const sharedPortalRoutes = [
      "/portal/mfa-verify",
      "/portal/chat",
      "/portal/live",
      "/portal/special",
      "/portal/interviews",
      "/portal/finance-charts",
      "/portal/receipts",
      "/portal/report-card",
      "/portal/certificates",
    ];
    const isShared = sharedPortalRoutes.some((p) => pathname.startsWith(p));
    const allowedByAnyRole = activeRoles.some((r) =>
      pathname.startsWith(ROLE_HOME_PATHS[r])
    );

    if (!isShared && !allowedByAnyRole) {
      return NextResponse.redirect(
        new URL(ROLE_HOME_PATHS[primaryRole], request.url)
      );
    }
  }

  return response;
}

export const config = {
  matcher: ["/portal/:path*"],
};
