import { SectionPageView } from "@/components/SectionPageView";

export default function WesternSectionPage() {
  return (
    <SectionPageView
      slug="section-western"
      defaultTitle="Western Education Section"
      defaultSummary="Structured primary and secondary academic curriculum designed to build strong literacy, numeracy, science, and civic foundations."
      highlights={[
        "Structured Primary & Secondary Classes",
        "Termly Subject Registration (3 Terms per Session)",
        "Continuous Assessment & Printable Report Cards",
        "Can be combined with Islamiyya and Tahfiz under one profile",
      ]}
    />
  );
}
