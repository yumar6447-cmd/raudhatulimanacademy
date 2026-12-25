import { cookies } from "next/headers";
import {
  DEFAULT_LOCALE,
  LOCALE_COOKIE,
  getDictionary,
  isRtlLocale,
  isValidLocale,
  type Dictionary,
  type Locale,
} from "@/lib/i18n/config";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export async function getServerI18n(): Promise<{
  locale: Locale;
  dir: "ltr" | "rtl";
  dict: Dictionary;
}> {
  const cookieStore = await cookies();
  const raw = cookieStore.get(LOCALE_COOKIE)?.value;
  const locale: Locale = isValidLocale(raw) ? raw : DEFAULT_LOCALE;
  const dir = isRtlLocale(locale) ? "rtl" : "ltr";

  let overrides: Array<{ key: string; value: string }> = [];
  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("translations")
        .select("key, value")
        .eq("lang", locale);
      if (data) overrides = data;
    } catch {
      // Fallback to base JSON dictionary
    }
  }

  return {
    locale,
    dir,
    dict: getDictionary(locale, overrides),
  };
}
