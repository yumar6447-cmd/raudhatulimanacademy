import crypto from "node:crypto";
import type {
  InitializePaymentInput,
  InitializePaymentResult,
  PaymentProvider,
} from "@/lib/payments/provider";

export class PaystackProvider implements PaymentProvider {
  name = "paystack" as const;

  private getSecretKey(): string {
    const key = process.env.PAYSTACK_SECRET_KEY;
    if (!key || key.includes("placeholder")) {
      throw new Error("PAYSTACK_SECRET_KEY is not configured.");
    }
    return key;
  }

  async initializeTransaction(
    input: InitializePaymentInput
  ): Promise<InitializePaymentResult> {
    const secret = this.getSecretKey();
    const res = await fetch("https://api.paystack.co/transaction/initialize", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${secret}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        email: input.email,
        amount: input.amountKobo,
        reference: input.reference,
        callback_url: input.callbackUrl,
        currency: "NGN",
        metadata: input.metadata ?? {},
      }),
    });

    const json = await res.json();
    if (!res.ok || !json.status || !json.data?.authorization_url) {
      throw new Error(json.message ?? "Paystack initialization failed.");
    }

    return {
      authorizationUrl: json.data.authorization_url,
      reference: json.data.reference,
    };
  }

  verifyWebhookSignature(rawBody: string, signature: string | null): boolean {
    if (!signature) return false;
    const secret = process.env.PAYSTACK_SECRET_KEY;
    if (!secret) return false;

    const expected = crypto
      .createHmac("sha512", secret)
      .update(rawBody)
      .digest("hex");

    const sigBuf = Buffer.from(signature, "utf8");
    const expBuf = Buffer.from(expected, "utf8");
    if (sigBuf.length !== expBuf.length) return false;
    return crypto.timingSafeEqual(sigBuf, expBuf);
  }
}

export function getPaymentProvider(): PaymentProvider {
  return new PaystackProvider();
}
