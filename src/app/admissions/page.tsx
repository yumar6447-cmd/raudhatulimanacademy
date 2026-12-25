import { PublicShell } from "@/components/PublicShell";
import { AdmissionsForm } from "@/components/AdmissionsForm";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function AdmissionsPage() {
  let customFields: Array<{
    id: string;
    field_key: string;
    label: string;
    field_type: "text" | "textarea" | "select" | "date" | "checkbox";
    options: string[];
    is_required: boolean;
  }> = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("registration_form_fields")
        .select("id, field_key, label, field_type, options, is_required")
        .eq("is_active", true)
        .order("sort_order", { ascending: true });
      if (data) customFields = data;
    } catch {
      // Fallback to empty custom fields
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
            combination. Once approved by the school Admin, student and parent
            portal accounts and an admission number (e.g.{" "}
            <span className="font-mono font-semibold">RIA/2026/0001</span>) are
            created automatically.
          </p>
        </div>

        <AdmissionsForm customFields={customFields} />
      </div>
    </PublicShell>
  );
}
