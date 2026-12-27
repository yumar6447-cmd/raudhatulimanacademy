import { NextResponse } from "next/server";
import { isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export async function GET() {
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim() ?? "";
  const url = rawUrl.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ?? "";
  const service = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ?? "";

  let authStatus: number | null = null;
  if (url && anon) {
    try {
      const r = await fetch(`${url}/auth/v1/settings`, {
        headers: { apikey: anon },
        cache: "no-store",
      });
      authStatus = r.status;
    } catch {
      authStatus = 0;
    }
  }

  return NextResponse.json({
    configured: isSupabaseConfigured(),
    vercelEnv: process.env.VERCEL_ENV ?? "local",
    urlHost: url.replace(/^https?:\/\//, "").split("/")[0] || "MISSING",
    hasAnonJwt: anon.startsWith("eyJ"),
    anonLen: anon.length,
    anonLast6: anon ? anon.slice(-6) : "",
    hasServiceJwt: service.startsWith("eyJ"),
    serviceLen: service.length,
    serviceLast6: service ? service.slice(-6) : "",
    supabaseAuthStatus: authStatus,
  });
}
