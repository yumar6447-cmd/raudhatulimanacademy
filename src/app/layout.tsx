import type { Metadata } from "next";
import "./globals.css";
import { getServerI18n } from "@/lib/i18n/server";
import { getSchoolSettings } from "@/lib/supabase/server";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";
import { LogoWatermark } from "@/components/LogoWatermark";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "Raudhatul Iman Academy — School Management System",
  description:
    "Unified public website and school portal for Western Education, Islamiyya, Tahfiz, and Entrepreneurship.",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const [{ locale, dir }, settings] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
  ]);

  return (
    <html lang={locale} dir={dir}>
      <body className="relative min-h-screen bg-white text-slate-900 antialiased">
        <LogoWatermark logoUrl={settings.logo_url} />
        <ServiceWorkerRegister />
        <div className="relative z-10">{children}</div>
        <Analytics />
      </body>
    </html>
  );
}
