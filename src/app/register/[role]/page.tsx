import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { RoleRegistrationForm } from "@/components/RoleRegistrationForm";

const ROLE_MAP: Record<
  string,
  {
    role: "student" | "bursar" | "teacher" | "staff" | "admin" | "facilitator";
    label: string;
  }
> = {
  student: { role: "student", label: "Student" },
  bursar: { role: "bursar", label: "Bursar" },
  teacher: { role: "teacher", label: "Teacher" },
  staff: { role: "staff", label: "Staff" },
  admin: { role: "admin", label: "Admin" },
  facilitator: { role: "facilitator", label: "Entrepreneurship Facilitator" },
};

export default async function RoleRegisterPage({
  params,
}: {
  params: Promise<{ role: string }>;
}) {
  const { role } = await params;
  const entry = ROLE_MAP[role];
  if (!entry) notFound();

  return (
    <PublicShell>
      <RoleRegistrationForm role={entry.role} roleLabel={entry.label} />
    </PublicShell>
  );
}
