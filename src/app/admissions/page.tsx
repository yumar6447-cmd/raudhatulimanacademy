import { PublicShell } from "@/components/PublicShell";
import { AdmissionsForm } from "@/components/AdmissionsForm";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export interface SectionClassOption {
  id: string;
  name: string;
  section_slug: string;
}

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

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const [{ data: fields }, { data: sections }, { data: classes }] =
        await Promise.all([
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
        ]);

      if (fields) customFields = fields;
      const slugMap = new Map((sections ?? []).map((s) => [s.id, s.slug]));
      classOptions = (classes ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        section_slug: slugMap.get(c.section_id) ?? "",
      }));
    } catch {
      // Fallback to empty lists
    }
  }

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Admissions &amp; Student Registration
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-700">
            Apply online for Western Education, Islamiyya, Tahfiz, or any
            combination, and select your preferred class in each section. Once
            approved by the school Admin, student and parent portal accounts and
            an admission number (e.g.{" "}
            <span className="font-mono font-semibold">RIA/2026/0001</span>) are
            created automatically.
          </p>
        </div>

        <AdmissionsForm customFields={customFields} classOptions={classOptions} />
      </div>
    </PublicShell>
  );
}
