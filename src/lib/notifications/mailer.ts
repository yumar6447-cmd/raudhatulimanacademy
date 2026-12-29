/**
 * Provider-agnostic notification adapter.
 * Add your chosen provider keys in .env.local / Vercel Environment Variables.
 * No messages are billed or sent unless the corresponding env vars are configured.
 */

export async function sendParentEmail(params: {
  to: string;
  subject: string;
  text: string;
}): Promise<{ sent: boolean; provider: string; error?: string }> {
  const apiKey = process.env.RESEND_API_KEY;
  const from =
    process.env.EMAIL_FROM ?? "Raudhatul Iman Academy <no-reply@example.com>";

  if (!apiKey) {
    return {
      sent: false,
      provider: "none",
      error: "RESEND_API_KEY is not configured; email logged only.",
    };
  }

  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${apiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [params.to],
        subject: params.subject,
        text: params.text,
      }),
    });
    if (!res.ok) {
      return {
        sent: false,
        provider: "resend",
        error: `HTTP ${res.status}`,
      };
    }
    return { sent: true, provider: "resend" };
  } catch (err) {
    return {
      sent: false,
      provider: "resend",
      error: err instanceof Error ? err.message : "Network error",
    };
  }
}

export function estimateCampaignCostNaira(
  channel: "sms" | "whatsapp",
  recipientCount: number
): { unitCostNaira: number; totalCostNaira: number; configured: boolean } {
  const unitCostNaira =
    channel === "sms"
      ? Number(process.env.SMS_UNIT_COST_NGN ?? 4)
      : Number(process.env.WHATSAPP_UNIT_COST_NGN ?? 15);
  const configured =
    channel === "sms"
      ? Boolean(process.env.TERMII_API_KEY || process.env.SMS_PROVIDER_KEY)
      : Boolean(
          process.env.WHATSAPP_API_TOKEN || process.env.TWILIO_AUTH_TOKEN
        );
  return {
    unitCostNaira,
    totalCostNaira: Math.max(0, recipientCount) * unitCostNaira,
    configured,
  };
}
