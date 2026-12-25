import crypto from "node:crypto";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Idempotently settles a verified payment (online webhook or physical payment),
 * updates the invoice's paid_kobo/status, and issues a numbered QR receipt.
 */
export async function settleVerifiedPayment(params: {
  invoiceId: string;
  studentId: string;
  amountKobo: number;
  method: "paystack" | "flutterwave" | "cash" | "bank_transfer" | "pos";
  providerReference: string;
  receivedBy?: string | null;
  rawWebhook?: unknown;
}): Promise<{ paymentId: string; receiptNumber: string; alreadySettled: boolean }> {
  const admin = createAdminClient();

  // Check for existing verified payment with this reference (prevents duplicate crediting)
  const { data: existing } = await admin
    .from("payments")
    .select("id, status")
    .eq("provider_reference", params.providerReference)
    .maybeSingle();

  if (existing && existing.status === "verified") {
    const { data: existingReceipt } = await admin
      .from("receipts")
      .select("receipt_number")
      .eq("payment_id", existing.id)
      .maybeSingle();

    return {
      paymentId: existing.id,
      receiptNumber: existingReceipt?.receipt_number ?? "ISSUED",
      alreadySettled: true,
    };
  }

  let paymentId = existing?.id;

  if (existing) {
    await admin
      .from("payments")
      .update({
        status: "verified",
        amount_kobo: params.amountKobo,
        paid_at: new Date().toISOString(),
        raw_webhook: params.rawWebhook ?? null,
      })
      .eq("id", existing.id);
  } else {
    const { data: inserted, error } = await admin
      .from("payments")
      .insert({
        invoice_id: params.invoiceId,
        student_id: params.studentId,
        amount_kobo: params.amountKobo,
        method: params.method,
        provider_reference: params.providerReference,
        status: "verified",
        received_by: params.receivedBy ?? null,
        raw_webhook: params.rawWebhook ?? null,
      })
      .select("id")
      .single();

    if (error || !inserted) {
      throw new Error(error?.message ?? "Could not record payment.");
    }
    paymentId = inserted.id;
  }

  // Recompute invoice paid_kobo from all verified payments
  const { data: verifiedPayments } = await admin
    .from("payments")
    .select("amount_kobo")
    .eq("invoice_id", params.invoiceId)
    .eq("status", "verified");

  const totalPaid = (verifiedPayments ?? []).reduce(
    (sum, p) => sum + Number(p.amount_kobo),
    0
  );

  const { data: inv } = await admin
    .from("invoices")
    .select("total_kobo")
    .eq("id", params.invoiceId)
    .single();

  const totalDue = Number(inv?.total_kobo ?? 0);
  const nextStatus =
    totalPaid >= totalDue && totalDue > 0
      ? "paid"
      : totalPaid > 0
      ? "partial"
      : "issued";

  await admin
    .from("invoices")
    .update({ paid_kobo: totalPaid, status: nextStatus })
    .eq("id", params.invoiceId);

  // Issue numbered QR receipt
  const receiptNumber = `RIA-RCP-${Date.now().toString().slice(-6)}-${crypto
    .randomBytes(2)
    .toString("hex")
    .toUpperCase()}`;
  const qrToken = crypto.randomBytes(16).toString("hex");

  await admin.from("receipts").insert({
    receipt_number: receiptNumber,
    payment_id: paymentId!,
    invoice_id: params.invoiceId,
    student_id: params.studentId,
    qr_verification_token: qrToken,
  });

  return { paymentId: paymentId!, receiptNumber, alreadySettled: false };
}
