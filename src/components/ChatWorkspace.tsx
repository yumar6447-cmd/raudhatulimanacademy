"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AlertTriangle, ShieldCheck } from "lucide-react";
import { createClient } from "@/lib/supabase/client";

interface ThreadItem {
  id: string;
  subject: string;
  staff_id: string;
  parent_id: string | null;
  student_id: string | null;
}

interface MessageItem {
  id: string;
  thread_id: string;
  sender_id: string;
  body: string;
  is_reported: boolean;
  created_at: string;
}

export function ChatWorkspace({
  currentUserId,
  threads,
  initialMessages,
}: {
  currentUserId: string;
  threads: ThreadItem[];
  initialMessages: MessageItem[];
}) {
  const router = useRouter();
  const [selectedThread, setSelectedThread] = useState(threads[0]?.id ?? "");
  const [messages, setMessages] = useState<MessageItem[]>(initialMessages);
  const [body, setBody] = useState("");
  const [feedback, setFeedback] = useState<string | null>(null);

  useEffect(() => {
    setMessages(initialMessages);
  }, [initialMessages]);

  useEffect(() => {
    if (!selectedThread) return;
    const supabase = createClient();
    const channel = supabase
      .channel(`chat-${selectedThread}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "chat_messages",
          filter: `thread_id=eq.${selectedThread}`,
        },
        (payload) => {
          const next = payload.new as MessageItem;
          setMessages((prev) =>
            prev.some((m) => m.id === next.id) ? prev : [...prev, next]
          );
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(channel);
    };
  }, [selectedThread]);

  const activeMessages = messages.filter((m) => m.thread_id === selectedThread);

  async function sendMessage(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedThread || !body.trim()) return;
    setFeedback(null);

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "send_message",
        thread_id: selectedThread,
        body: body.trim(),
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      setFeedback(data.error ?? "Could not send message.");
      return;
    }
    setBody("");
    router.refresh();
  }

  async function reportMessage(messageId: string) {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "report_message",
        message_id: messageId,
        reason: "Flagged by user for Admin child-safety review",
      }),
    });
    if (res.ok) {
      setFeedback("Message reported to Admin for review.");
      router.refresh();
    }
  }

  return (
    <div className="space-y-6">
      {/* Mandatory Child Safety Notice */}
      <div className="flex items-start gap-3 rounded-2xl border border-brand-green-200 bg-brand-green-50 p-4 text-xs text-brand-green-900">
        <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-brand-green-700" />
        <div>
          <p className="font-bold">Child Safety &amp; Transparency Notice</p>
          <p className="mt-1">
            No student-to-student private chat is allowed. Parents can read
            their child&apos;s chats, authorised Admin can review messages, any
            participant can report a message, and chat history cannot be erased.
          </p>
        </div>
      </div>

      {feedback && (
        <div
          role="status"
          className="rounded-xl border border-brand-blue-200 bg-brand-blue-50 px-4 py-2 text-xs font-medium text-brand-blue-900"
        >
          {feedback}
        </div>
      )}

      {threads.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No chat conversations yet.
        </div>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <aside className="rounded-2xl border border-brand-blue-100 bg-white p-4 shadow-sm">
            <h2 className="text-sm font-bold text-brand-blue-900">
              Conversations
            </h2>
            <ul className="mt-3 space-y-1.5 text-xs">
              {threads.map((t) => (
                <li key={t.id}>
                  <button
                    type="button"
                    onClick={() => setSelectedThread(t.id)}
                    className={`w-full rounded-xl px-3 py-2 text-left font-medium ${
                      selectedThread === t.id
                        ? "bg-brand-blue-600 text-white"
                        : "hover:bg-brand-blue-50 text-slate-800"
                    }`}
                  >
                    {t.subject}
                  </button>
                </li>
              ))}
            </ul>
          </aside>

          <section className="flex flex-col justify-between rounded-2xl border border-brand-blue-100 bg-white p-4 shadow-sm lg:col-span-2">
            <div className="max-h-96 space-y-3 overflow-y-auto p-2">
              {activeMessages.map((m) => (
                <div
                  key={m.id}
                  className={`rounded-xl p-3 text-xs ${
                    m.sender_id === currentUserId
                      ? "ml-8 bg-brand-blue-50 text-brand-blue-900"
                      : "mr-8 bg-slate-100 text-slate-900"
                  }`}
                >
                  <p>{m.body}</p>
                  <div className="mt-1.5 flex items-center justify-between text-[10px] text-slate-500">
                    <span>{new Date(m.created_at).toLocaleString()}</span>
                    {!m.is_reported ? (
                      <button
                        type="button"
                        onClick={() => reportMessage(m.id)}
                        className="inline-flex items-center gap-1 text-amber-700 hover:underline"
                      >
                        <AlertTriangle className="h-3 w-3" />
                        Report
                      </button>
                    ) : (
                      <span className="font-semibold text-red-700">
                        Reported
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>

            <form onSubmit={sendMessage} className="mt-4 flex gap-2 border-t pt-3">
              <input
                type="text"
                required
                value={body}
                onChange={(e) => setBody(e.target.value)}
                placeholder="Write a message..."
                className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
              <button
                type="submit"
                className="rounded-xl bg-brand-green-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-green-700"
              >
                Send
              </button>
            </form>
          </section>
        </div>
      )}
    </div>
  );
}
