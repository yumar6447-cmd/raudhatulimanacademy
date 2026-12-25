import en from "@/messages/en.json";
import ha from "@/messages/ha.json";
import ar from "@/messages/ar.json";

export const SUPPORTED_LOCALES = ["en", "ha", "ar"] as const;
export type Locale = (typeof SUPPORTED_LOCALES)[number];

export const DEFAULT_LOCALE: Locale = "en";
export const LOCALE_COOKIE = "ria_lang";

export const LOCALE_LABELS: Record<Locale, { label: string; native: string; reviewFlag?: string }> = {
  en: { label: "English", native: "English" },
  ha: { label: "Hausa", native: "Hausa", reviewFlag: "Review needed" },
  ar: { label: "Arabic", native: "العربية", reviewFlag: "Review needed" },
};

export type Dictionary = typeof en;

const BASE_DICTIONARIES: Record<Locale, Dictionary> = {
  en,
  ha: ha as unknown as Dictionary,
  ar: ar as unknown as Dictionary,
};

export function isValidLocale(value: string | undefined | null): value is Locale {
  return value === "en" || value === "ha" || value === "ar";
}

export function isRtlLocale(locale: Locale): boolean {
  return locale === "ar";
}

/**
 * Merges base JSON dictionary with optional Admin-edited key overrides
 * stored in the `translations` table (key format: "section.key", e.g. "nav.home").
 */
export function getDictionary(
  locale: Locale,
  overrides?: Array<{ key: string; value: string }>
): Dictionary {
  const base = structuredClone(BASE_DICTIONARIES[locale] ?? BASE_DICTIONARIES.en);
  if (!overrides?.length) return base;

  for (const { key, value } of overrides) {
    const parts = key.split(".");
    if (parts.length !== 2) continue;
    const [group, field] = parts;
    const targetGroup = (base as unknown as Record<string, Record<string, string>>)[group];
    if (targetGroup && typeof targetGroup[field] === "string") {
      targetGroup[field] = value;
    }
  }
  return base;
}
