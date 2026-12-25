import { redirect } from "next/navigation";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { getServerI18n } from "@/lib/i18n/server";
import { createClient, getSchoolSettings } from "@/lib/supabase/server";
import { PortalShell } from "@/components/PortalShell";
import { ChatWorkspace } from "@/components/ChatWorkspace";

export default async function ChatPage() {
  const user = await getCurrentUserContext();
  if (!user) redirect("/login/staff");

  const [{ locale, dict }, settings] = await Promise.all([
    getServerI18n(),
    getSchoolSettings(),
  ]);

  const supabase = await createClient();
  const { data: threads } = await supabase
    .from("chat_threads")
    .select("id, subject, staff_id, parent_id, student_id")
    .order("created_at", { ascending: false });

  const threadIds = (threads ?? []).map((t) => t.id);
  const { data: messages } = threadIds.length
    ? await supabase
        .from("chat_messages")
        .select("id, thread_id, sender_id, body, is_reported, created_at")
        .in("thread_id", threadIds)
        .order("created_at", { ascending: true })
    : { data: [] };

  return (
    <PortalShell
      user={user}
      locale={locale}
      dict={dict}
      schoolName={settings.school_name}
      logoUrl={settings.logo_url}
    >
      <div className="mb-6">
        <h1 className="text-2xl font-bold text-brand-blue-900">
          School Messaging
        </h1>
        <p className="text-sm text-slate-600">
          Safe communication between assigned teachers/staff, parents, and
          students.
        </p>
      </div>

      <ChatWorkspace
        currentUserId={user.id}
        threads={threads ?? []}
        initialMessages={messages ?? []}
      />
    </PortalShell>
  );
}
