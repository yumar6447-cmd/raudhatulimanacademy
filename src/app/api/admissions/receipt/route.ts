import crypto from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";
import { checkRateLimit } from "@/lib/security/rate-limit";

const MAX_BYTES = 2 * 1024 * 1024; // 2 MB strictly enforced
const ALLOWED_TYPES = new Set(["image/jpeg", "image/png"]);

export async function POST(req: Request) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const rl = checkRateLimit(`receipt-upload:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many uploads. Please wait a minute." },
      { status: 429 }
    );
  }

  if (!isSupabaseConfigured()) {
    return NextResponse.json({
      ok: true,
      path: `demo/receipt-${Date.now()}.png`,
      status: "unverified",
    });
  }

  const formData = await req.formData();
  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json(
      { error: "Please attach a payment receipt (JPEG or PNG)." },
      { status: 400 }
    );
  }

  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPEG or PNG images are accepted for payment receipts." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Payment receipt must be 2 MB or smaller." },
      { status: 400 }
    );
  }

  const ext = file.type === "image/png" ? "png" : "jpg";
  const path = `admissions/${new Date().getFullYear()}/${crypto.randomUUID()}.${ext}`;
  const admin = createAdminClient();
  const bytes = Buffer.from(await file.arrayBuffer());

  // Ensure private bucket exists
  await admin.storage
    .createBucket("payment-receipts", { public: false })
    .catch(() => {});

  const { error } = await admin.storage
    .from("payment-receipts")
    .upload(path, bytes, { contentType: file.type, upsert: false });

  if (error) {
    return NextResponse.json(
      { error: `Receipt upload failed: ${error.message}` },
      { status: 500 }
    );
  }

  return NextResponse.json({ ok: true, path, status: "unverified" });
}
