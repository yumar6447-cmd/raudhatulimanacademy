import { PublicShell } from "@/components/PublicShell";
import { AdmissionsForm } from "@/components/AdmissionsForm";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export interface SectionClassOption {
  id: string;
  name: string;
  section_slug: string;
  is_open?: boolean;
  places_remaining?: number | null;
}

const DEFAULT_AGREEMENT = {
  title: "Raudhatul Iman Academy — Parent & Student Registration Agreement",
  version: "1.0",
  body: [
    "1. School Rules & Conduct: Parents and students agree to abide by the academy rules across Western Education, Islamiyya, and Tahfiz sections.",
    "2. Fee Payment Policy: Fees follow the official academy fee schedule published by the school. Payment receipts submitted online remain Unverified until confirmed by the Bursar or Admin.",
    "3. Attendance & Punctuality: Students are expected to attend all scheduled lessons regularly and punctually. Absences must be communicated to the school.",
    "4. Discipline: Mutual respect, modesty, and good Islamic character are expected from all learners and guardians.",
    "5. Data Protection & Photo Consent: Personal data is processed solely for school administration in line with the Nigeria Data Protection Act (NDPA) 2023. Student photos are published in galleries/highlights only where parental consent is recorded.",
  ].join("\n"),
};

export default async function AdmissionsPage() {
  let customFields: Array<{
    id: string;
    field_key: string;
    label: string;
    field_type: "text" | "textarea" | "select" | "date" | "checkbox";
    options: string[];
    is_required: boolean;
  }> = [];
  let classOptions: SectionClassOption[] = [];
  let agreement = DEFAULT_AGREEMENT;

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const [
        { data: fields },
        { data: sections },
        { data: classes },
        { data: policy },
        { data: windows },
      ] = await Promise.all([
        supabase
          .from("registration_form_fields")
          .select("id, field_key, label, field_type, options, is_required")
          .eq("is_active", true)
          .order("sort_order", { ascending: true }),
        supabase.from("sections").select("id, slug"),
        supabase
          .from("classes")
          .select("id, name, section_id")
          .eq("is_active", true)
          .order("level_order", { ascending: true }),
        supabase
          .from("school_policies")
          .select("title, version, body")
          .eq("policy_key", "registration_agreement")
          .eq("status", "published")
          .maybeSingle(),
        supabase
          .from("registration_windows")
          .select("section_id, class_id, is_open, capacity_limit"),
      ]);

      if (fields) customFields = fields;
      if (policy?.body) agreement = policy;

      const winMap = new Map(
        (windows ?? [])
          .filter((w) => w.class_id)
          .map((w) => [w.class_id as string, w])
      );
      const slugMap = new Map((sections ?? []).map((s) => [s.id, s.slug]));
      classOptions = (classes ?? []).map((c) => {
        const win = winMap.get(c.id);
        return {
          id: c.id,
          name: c.name,
          section_slug: slugMap.get(c.section_id) ?? "",
          is_open: win ? win.is_open : true,
          places_remaining: win?.capacity_limit ?? null,
        };
      });
    } catch {
      // Fallback to defaults
    }
  }

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Student Registration &amp; Admissions
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-700">
            Read and agree to the academy registration agreement, select your
            section(s) and class, attach your payment receipt (JPEG/PNG, max
            2MB), and submit. Submissions stay <strong>Pending</strong> until
            reviewed by the Admin.
          </p>
        </div>

        <AdmissionsForm
          customFields={customFields}
          classOptions={classOptions}
          agreement={agreement}
        />
      </div>
    </PublicShell>
  );
}
