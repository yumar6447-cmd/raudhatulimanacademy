import Link from "next/link";
import { notFound } from "next/navigation";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { InterviewResponseClient } from "@/components/InterviewResponseClient";

export const dynamic = "force-dynamic";

export default async function PublicInterviewResponsePage({
  params,
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  if (!token) notFound();

  let safeInterview: {
    applicant_name: string;
    application_type: string;
    scheduled_at: string;
    duration_minutes: number;
    venue_or_link: string;
    what_to_bring: string | null;
    contact_info: string | null;
    status: string;
    applicant_response: string;
  } | null = null;

  if (isSupabaseConfigured()) {
    const admin = createAdminClient();
    // Explicitly select ONLY public schedule fields — NEVER outcome or private_notes
    const { data } = await admin
      .from("applicant_interviews")
      .select(
        "applicant_name, application_type, scheduled_at, duration_minutes, venue_or_link, what_to_bring, contact_info, status, applicant_response"
      )
      .eq("response_token", token)
      .maybeSingle();
    safeInterview = data;
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-slate-100 p-4">
      <div className="w-full max-w-lg rounded-2xl border border-brand-blue-100 bg-white p-6 shadow-sm">
        <h1 className="text-xl font-bold text-brand-blue-900">
          Raudhatul Iman Academy — Interview Schedule
        </h1>

        {!safeInterview ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800">
            Interview invitation not found or expired.
          </div>
        ) : (
          <>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div>
                <dt className="text-xs text-slate-500">Applicant</dt>
                <dd className="font-bold text-slate-900">
                  {safeInterview.applicant_name} (
                  {safeInterview.application_type === "student"
                    ? "Student Admission"
                    : "Staff Vacancy"}
                  )
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">Date &amp; Time</dt>
                <dd className="font-semibold text-brand-green-800">
                  {new Date(safeInterview.scheduled_at).toLocaleString()} (
                  {safeInterview.duration_minutes} mins)
                </dd>
              </div>
              <div>
                <dt className="text-xs text-slate-500">
                  Venue / Online Meeting Link
                </dt>
                <dd className="break-all text-slate-800">
                  {safeInterview.venue_or_link}
                </dd>
              </div>
              {safeInterview.what_to_bring && (
                <div>
                  <dt className="text-xs text-slate-500">What to Bring</dt>
                  <dd className="text-slate-800">
                    {safeInterview.what_to_bring}
                  </dd>
                </div>
              )}
              {safeInterview.contact_info && (
                <div>
                  <dt className="text-xs text-slate-500">Who to Contact</dt>
                  <dd className="text-slate-800">{safeInterview.contact_info}</dd>
                </div>
              )}
            </dl>

            <InterviewResponseClient
              token={token}
              initialResponse={safeInterview.applicant_response}
            />
          </>
        )}

        <Link
          href="/"
          className="mt-5 inline-block text-xs font-semibold text-brand-blue-700 hover:underline"
        >
          ← Return to Raudhatul Iman Academy
        </Link>
      </div>
    </main>
  );
}
