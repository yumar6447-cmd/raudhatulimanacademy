import { createAdminClient } from "@/lib/supabase/admin";

export type NotificationCategory =
  | "fees"
  | "results"
  | "attendance"
  | "messages"
  | "news"
  | "general";

export async function sendNotification(params: {
  userId: string;
  category: NotificationCategory;
  title: string;
  body: string;
  link?: string;
  channels?: Array<"in_app" | "email" | "sms" | "whatsapp">;
}) {
  const channels = params.channels ?? ["in_app"];
  const admin = createAdminClient();

  if (channels.includes("in_app")) {
    await admin.from("notifications").insert({
      user_id: params.userId,
      category: params.category,
      title: params.title,
      body: params.body,
      channel: "in_app",
      link: params.link ?? null,
    });
  }

  // Optional Email / SMS / WhatsApp integration hooks (configure provider keys in .env.local)
  if (channels.includes("email") && process.env.RESEND_API_KEY) {
    // Email adapter hook ready
  }
  if (channels.includes("sms") && process.env.TERMII_API_KEY) {
    // SMS adapter hook ready
  }
  if (channels.includes("whatsapp") && process.env.WHATSAPP_API_TOKEN) {
    // WhatsApp Cloud API adapter hook ready
  }
}
