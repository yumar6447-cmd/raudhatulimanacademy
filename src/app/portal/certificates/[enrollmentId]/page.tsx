import { notFound } from "next/navigation";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { SchoolLogo } from "@/components/SchoolLogo";

export default async function CertificatePage({
  params,
}: {
  params: Promise<{ enrollmentId: string }>;
}) {
  const user = await getCurrentUserContext();
  if (!user) notFound();

  const { enrollmentId } = await params;
  const supabase = await createClient();

  const [{ data: enr }, settings] = await Promise.all([
    supabase
      .from("course_enrollments")
      .select(
        "id, status, certificate_issued_at, students(full_name, admission_number), entrepreneurship_courses(title)"
      )
      .eq("id", enrollmentId)
      .eq("status", "completed")
      .single(),
    getSchoolSettings(),
  ]);

  if (!enr || !enr.certificate_issued_at) notFound();

  const st = enr.students as unknown as {
    full_name: string;
    admission_number: string;
  };
  const course = enr.entrepreneurship_courses as unknown as { title: string };

  return (
    <main className="min-h-screen bg-slate-100 p-6 print:bg-white print:p-0">
      <div className="mx-auto max-w-2xl rounded-2xl border-4 border-brand-green-600 bg-white p-10 text-center shadow-sm print:shadow-none">
        <div className="flex justify-center">
          <SchoolLogo
            logoUrl={settings.logo_url}
            schoolName={settings.school_name}
            size="lg"
          />
        </div>
        <h1 className="mt-4 text-2xl font-bold text-brand-blue-900">
          {settings.school_name}
        </h1>
        <p className="mt-1 text-xs uppercase tracking-widest text-brand-green-700">
          Certificate of Entrepreneurship Completion
        </p>

        <p className="mt-8 text-sm text-slate-600">This certifies that</p>
        <p className="mt-2 text-2xl font-bold text-slate-900">
          {st.full_name}
        </p>
        <p className="font-mono text-xs text-slate-500">
          ({st.admission_number})
        </p>

        <p className="mt-6 text-sm text-slate-700">
          has successfully completed the practical entrepreneurship course in
        </p>
        <p className="mt-2 text-xl font-bold text-brand-green-800">
          {course.title}
        </p>

        <p className="mt-8 text-xs text-slate-500">
          Issued on {new Date(enr.certificate_issued_at).toLocaleDateString()}
        </p>
      </div>
    </main>
  );
}
