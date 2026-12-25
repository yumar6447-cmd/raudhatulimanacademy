export interface InitializePaymentInput {
  email: string;
  amountKobo: number;
  reference: string;
  callbackUrl: string;
  metadata?: Record<string, unknown>;
}

export interface InitializePaymentResult {
  authorizationUrl: string;
  reference: string;
}

export interface PaymentProvider {
  name: "paystack" | "flutterwave";
  initializeTransaction(
    input: InitializePaymentInput
  ): Promise<InitializePaymentResult>;
  verifyWebhookSignature(rawBody: string, signature: string | null): boolean;
}
