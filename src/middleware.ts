import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ROLE_HOME_PATHS, requiresMfa, type UserRole } from "@/lib/auth/roles";

export async function middleware(request: NextRequest) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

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
        cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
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

    const role = profile.role as UserRole;

    if (requiresMfa(role) && pathname !== "/portal/mfa-verify") {
      const { data: aalData } =
        await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
      if (aalData?.currentLevel !== "aal2") {
        return NextResponse.redirect(new URL("/portal/mfa-verify", request.url));
      }
    }

    const sharedPortalRoutes = [
      "/portal/mfa-verify",
      "/portal/chat",
      "/portal/receipts",
      "/portal/report-card",
      "/portal/certificates",
    ];
    const isShared = sharedPortalRoutes.some((p) => pathname.startsWith(p));
    const expectedPrefix = ROLE_HOME_PATHS[role];
    if (!isShared && !pathname.startsWith(expectedPrefix)) {
      return NextResponse.redirect(new URL(expectedPrefix, request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ["/portal/:path*"],
};
