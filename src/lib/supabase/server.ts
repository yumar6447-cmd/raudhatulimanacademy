import { createServerClient, type CookieOptions } from "@supabase/ssr";
import { cookies } from "next/headers";

export function isSupabaseConfigured(): boolean {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
  return Boolean(
    url &&
      key &&
      !url.includes("your-project") &&
      !key.includes("your-anon-key")
  );
}

export async function createClient() {
  const cookieStore = await cookies();
  const rawUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim();

  if (!rawUrl || !key) {
    throw new Error("Supabase environment variables are not configured.");
  }

  const url = rawUrl.replace(/\/rest\/v1\/?$/i, "").replace(/\/+$/, "");
  return createServerClient(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(
        cookiesToSet: Array<{
          name: string;
          value: string;
          options: CookieOptions;
        }>
      ) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options)
          );
        } catch {
          // Called from a Server Component; middleware handles session refresh.
        }
      },
    },
  });
}

export async function getSchoolSettings() {
  const fallback = {
    school_name: "Raudhatul Iman Academy",
    logo_url: null as string | null,
    address: "[PLACEHOLDER: School Street Address, City, State]",
    phone: "[PLACEHOLDER: +234 000 000 0000]",
    whatsapp: "[PLACEHOLDER: +234 000 000 0000]",
    email: "[PLACEHOLDER: info@raudhatulimanacademy.edu.ng]",
    admission_prefix: "RIA",
    restrict_unpaid_results: false,
  };

  if (!isSupabaseConfigured()) return fallback;

  try {
    const supabase = await createClient();
    const { data } = await supabase
      .from("school_settings")
      .select(
        "school_name, logo_url, address, phone, whatsapp, email, admission_prefix, restrict_unpaid_results"
      )
      .eq("id", 1)
      .single();

    return data ?? fallback;
  } catch {
    return fallback;
  }
}
