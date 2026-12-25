import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { getPaymentProvider } from "@/lib/payments/paystack";

const initSchema = z.object({
  invoiceId: z.string().uuid(),
  amountNaira: z.coerce.number().positive(),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = initSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid payment amount." }, { status: 400 });
  }

  const supabase = await createClient();
  const { data: invoice } = await supabase
    .from("invoices")
    .select("id, student_id, total_kobo, paid_kobo")
    .eq("id", parsed.data.invoiceId)
    .single();

  if (!invoice) {
    return NextResponse.json({ error: "Invoice not found." }, { status: 404 });
  }

  const balanceKobo = Math.max(
    0,
    Number(invoice.total_kobo) - Number(invoice.paid_kobo)
  );
  const amountKobo = Math.min(
    balanceKobo,
    Math.round(parsed.data.amountNaira * 100)
  );

  if (amountKobo <= 0) {
    return NextResponse.json(
      { error: "Invoice is already paid." },
      { status: 400 }
    );
  }

  const reference = `RIA-PAY-${Date.now()}-${crypto
    .randomBytes(4)
    .toString("hex")}`;

  const admin = createAdminClient();
  await admin.from("payments").insert({
    invoice_id: invoice.id,
    student_id: invoice.student_id,
    amount_kobo: amountKobo,
    method: "paystack",
    provider_reference: reference,
    status: "pending",
  });

  try {
    const provider = getPaymentProvider();
    const appUrl = process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000";
    const init = await provider.initializeTransaction({
      email: user.email,
      amountKobo,
      reference,
      callbackUrl: `${appUrl}/portal/parent`,
      metadata: {
        invoice_id: invoice.id,
        student_id: invoice.student_id,
      },
    });
    return NextResponse.json({ authorizationUrl: init.authorizationUrl });
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Payment gateway initialization failed.",
      },
      { status: 500 }
    );
  }
}
