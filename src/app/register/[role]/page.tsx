import { notFound } from "next/navigation";
import { PublicShell } from "@/components/PublicShell";
import { RoleRegistrationForm } from "@/components/RoleRegistrationForm";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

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

  let classOptions: Array<{ id: string; name: string; section_slug: string }> =
    [];

  if (entry.role === "student" && isSupabaseConfigured()) {
    try {
      const supabase = await createClient();
      const [{ data: sections }, { data: classes }] = await Promise.all([
        supabase.from("sections").select("id, slug"),
        supabase
          .from("classes")
          .select("id, name, section_id")
          .eq("is_active", true)
          .order("level_order", { ascending: true }),
      ]);
      const slugMap = new Map((sections ?? []).map((s) => [s.id, s.slug]));
      classOptions = (classes ?? []).map((c) => ({
        id: c.id,
        name: c.name,
        section_slug: slugMap.get(c.section_id) ?? "",
      }));
    } catch {
      classOptions = [];
    }
  }

  return (
    <PublicShell>
      <RoleRegistrationForm
        role={entry.role}
        roleLabel={entry.label}
        classOptions={classOptions}
      />
    </PublicShell>
  );
}
