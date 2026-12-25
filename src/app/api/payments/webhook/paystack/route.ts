import { NextResponse, type NextRequest } from "next/server";
import { getPaymentProvider } from "@/lib/payments/paystack";
import { settleVerifiedPayment } from "@/lib/payments/settle";
import { createAdminClient } from "@/lib/supabase/admin";

export async function POST(request: NextRequest) {
  const rawBody = await request.text();
  const signature = request.headers.get("x-paystack-signature");
  const provider = getPaymentProvider();

  if (!provider.verifyWebhookSignature(rawBody, signature)) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  const event = JSON.parse(rawBody) as {
    event?: string;
    data?: {
      reference?: string;
      amount?: number;
      status?: string;
      metadata?: { invoice_id?: string; student_id?: string };
    };
  };

  if (event.event !== "charge.success" || event.data?.status !== "success") {
    return NextResponse.json({ ok: true, ignored: true });
  }

  const reference = event.data.reference;
  const amountKobo = Number(event.data.amount ?? 0);

  if (!reference || amountKobo <= 0) {
    return NextResponse.json({ error: "Missing reference" }, { status: 400 });
  }

  const admin = createAdminClient();
  const { data: pendingPayment } = await admin
    .from("payments")
    .select("invoice_id, student_id")
    .eq("provider_reference", reference)
    .maybeSingle();

  const invoiceId =
    pendingPayment?.invoice_id ?? event.data.metadata?.invoice_id;
  const studentId =
    pendingPayment?.student_id ?? event.data.metadata?.student_id;

  if (!invoiceId || !studentId) {
    return NextResponse.json(
      { error: "Unknown invoice/student for reference" },
      { status: 404 }
    );
  }

  await settleVerifiedPayment({
    invoiceId,
    studentId,
    amountKobo,
    method: "paystack",
    providerReference: reference,
    rawWebhook: event,
  });

  return NextResponse.json({ ok: true });
}
