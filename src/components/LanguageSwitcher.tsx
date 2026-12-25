"use client";

import { useRouter } from "next/navigation";
import { Globe } from "lucide-react";
import {
  LOCALE_COOKIE,
  LOCALE_LABELS,
  SUPPORTED_LOCALES,
  type Locale,
} from "@/lib/i18n/config";

export function LanguageSwitcher({ currentLocale }: { currentLocale: Locale }) {
  const router = useRouter();

  function handleChange(nextLocale: Locale) {
    document.cookie = `${LOCALE_COOKIE}=${nextLocale}; path=/; max-age=31536000; SameSite=Lax`;
    router.refresh();
  }

  return (
    <div className="inline-flex items-center gap-1.5 rounded-lg border border-brand-blue-200 bg-white px-2 py-1 text-sm shadow-sm">
      <Globe className="h-4 w-4 text-brand-blue-600" aria-hidden="true" />
      <label htmlFor="lang-select" className="sr-only">
        Language
      </label>
      <select
        id="lang-select"
        value={currentLocale}
        onChange={(e) => handleChange(e.target.value as Locale)}
        className="bg-transparent text-slate-800 font-medium focus:outline-none cursor-pointer"
      >
        {SUPPORTED_LOCALES.map((loc) => (
          <option key={loc} value={loc}>
            {LOCALE_LABELS[loc].native}
          </option>
        ))}
      </select>
    </div>
  );
}
