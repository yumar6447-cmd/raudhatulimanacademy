import { SectionPageView } from "@/components/SectionPageView";

export default function IslamiyyaSectionPage() {
  return (
    <SectionPageView
      slug="section-islamiyya"
      defaultTitle="Islamiyya Section"
      defaultSummary="Foundational Islamic education covering Fiqh, Hadith, Seerah, Aqeedah, and Arabic language."
      highlights={[
        "Fiqh, Hadith, Seerah & Aqeedah",
        "Arabic Literacy & Comprehension",
        "Termly Assessment & Report Cards (Arabic-ready)",
        "Combined Fee Account with Western & Tahfiz",
      ]}
    />
  );
}
