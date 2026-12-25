import { SectionPageView } from "@/components/SectionPageView";

export default function TahfizSectionPage() {
  return (
    <SectionPageView
      slug="section-tahfiz"
      defaultTitle="Tahfiz Section"
      defaultSummary="Guided Qur'an memorisation, systematic revision, and Tajweed mastery in a supportive learning environment."
      highlights={[
        "Daily Surah, Ayah Range & Juz Progress Tracking",
        "New Memorisation & Revision Logs",
        "Tajweed Evaluation & Teacher Remarks",
        "Parent Portal Visibility of Memorisation Progress",
      ]}
    />
  );
}
