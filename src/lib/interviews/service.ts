export function isUnder18(dob?: string | null): boolean {
  if (!dob) return true; // Default student applicant to minor unless DOB confirms >= 18
  const birth = new Date(dob);
  if (Number.isNaN(birth.getTime())) return true;
  const now = new Date();
  let age = now.getFullYear() - birth.getFullYear();
  const m = now.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && now.getDate() < birth.getDate())) {
    age--;
  }
  return age < 18;
}

export function renderInterviewTemplate(
  template: string,
  vars: {
    applicant_name: string;
    date_time: string;
    venue_or_link: string;
    what_to_bring: string;
    contact_info: string;
    response_link: string;
  }
): string {
  return template
    .replaceAll("{{applicant_name}}", vars.applicant_name)
    .replaceAll("{{date_time}}", vars.date_time)
    .replaceAll("{{venue_or_link}}", vars.venue_or_link)
    .replaceAll("{{what_to_bring}}", vars.what_to_bring || "Relevant documents / ID")
    .replaceAll("{{contact_info}}", vars.contact_info || "School Admissions Office")
    .replaceAll("{{response_link}}", vars.response_link);
}

export function hasTimeSlotConflict(
  candidateStart: Date,
  candidateDurationMinutes: number,
  existingInterviews: Array<{
    id: string;
    scheduled_at: string;
    duration_minutes: number;
    status: string;
  }>,
  ignoreInterviewId?: string
): boolean {
  const startMs = candidateStart.getTime();
  const endMs = startMs + candidateDurationMinutes * 60_000;

  for (const iv of existingInterviews) {
    if (ignoreInterviewId && iv.id === ignoreInterviewId) continue;
    if (iv.status === "cancelled" || iv.status === "completed") continue;
    const ivStart = new Date(iv.scheduled_at).getTime();
    const ivEnd = ivStart + (iv.duration_minutes || 30) * 60_000;
    if (startMs < ivEnd && endMs > ivStart) {
      return true;
    }
  }
  return false;
}
