import { PublicShell } from "@/components/PublicShell";
import { VacancyApplyForm } from "@/components/VacancyApplyForm";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export default async function VacanciesPage() {
  let vacancies: Array<{
    id: string;
    title: string;
    department: string;
    description: string;
    deadline: string | null;
  }> = [];

  if (isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase
        .from("staff_vacancies")
        .select("id, title, department, description, deadline")
        .eq("is_open", true)
        .order("created_at", { ascending: false });
      if (data) vacancies = data;
    } catch {
      vacancies = [];
    }
  }

  return (
    <PublicShell>
      <div className="space-y-8">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Staff Vacancies &amp; Careers
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-700">
            Apply for open teaching, administrative, and entrepreneurship
            facilitator roles by uploading your CV below.
          </p>
        </div>

        {vacancies.length === 0 ? (
          <div className="rounded-2xl border border-brand-green-100 bg-brand-green-50/50 p-6 text-sm text-brand-green-900">
            No open vacancies are published right now. Admin can publish open
            positions from the Control Centre.
          </div>
        ) : (
          <div className="grid gap-8 lg:grid-cols-2">
            <div className="space-y-4">
              {vacancies.map((v) => (
                <article
                  key={v.id}
                  className="rounded-2xl border border-brand-blue-100 bg-white p-5 shadow-sm"
                >
                  <h2 className="text-lg font-bold text-brand-blue-900">
                    {v.title}
                  </h2>
                  <p className="text-xs font-semibold text-brand-green-700">
                    Department: {v.department}
                    {v.deadline ? ` · Deadline: ${v.deadline}` : ""}
                  </p>
                  <p className="mt-2 text-sm text-slate-700">{v.description}</p>
                </article>
              ))}
            </div>

            <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
              <h2 className="mb-4 text-xl font-bold text-brand-blue-900">
                Apply &amp; Upload CV
              </h2>
              <VacancyApplyForm vacancies={vacancies} />
            </div>
          </div>
        )}
      </div>
    </PublicShell>
  );
}
