import { PublicShell } from "@/components/PublicShell";
import { getActiveEntrepreneurshipCourses } from "@/lib/cms/queries";

export default async function EntrepreneurshipPublicPage() {
  const courses = await getActiveEntrepreneurshipCourses();

  return (
    <PublicShell>
      <div className="space-y-6">
        <div className="rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm sm:p-8">
          <h1 className="text-3xl font-bold text-brand-blue-900">
            Entrepreneurship Training
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-700">
            Students across Western Education, Islamiyya, and Tahfiz can enrol
            in practical skill courses. Course fees are added automatically to
            the student&apos;s combined school fee invoice.
          </p>
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          {courses.map((course) => (
            <article
              key={course.id}
              className="rounded-2xl border border-brand-green-200 bg-white p-6 shadow-sm"
            >
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-xl font-bold text-brand-green-900">
                  {course.title}
                </h2>
                <span className="rounded-full bg-brand-green-100 px-3 py-1 text-xs font-bold text-brand-green-800">
                  ₦{(course.fee_kobo / 100).toLocaleString()}
                </span>
              </div>
              <p className="mt-3 text-sm text-slate-700">
                {course.description}
              </p>
            </article>
          ))}
        </div>
      </div>
    </PublicShell>
  );
}
