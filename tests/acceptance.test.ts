import test from "node:test";
import assert from "node:assert/strict";
import crypto from "node:crypto";
import { calculateStudentInvoice } from "../src/lib/fees/calculator.ts";
import { PaystackProvider } from "../src/lib/payments/paystack.ts";
import { computeResultTotalAndGrade } from "../src/lib/results/grading.ts";
import { checkRateLimit } from "../src/lib/security/rate-limit.ts";
import {
  hasTimeSlotConflict,
  isUnder18,
  renderInterviewTemplate,
} from "../src/lib/interviews/service.ts";

test("Three-section student receives one combined invoice using 3-section package price and entrepreneurship fee", () => {
  const invoice = calculateStudentInvoice({
    enrollments: [
      { section_id: "sec-w", section_slug: "western", class_id: "cls-1" },
      { section_id: "sec-i", section_slug: "islamiyya", class_id: "cls-2" },
      { section_id: "sec-t", section_slug: "tahfiz", class_id: "cls-3" },
    ],
    feeStructures: [
      { id: "f1", fee_type: "reg_1_section", custom_name: null, section_id: null, class_id: null, amount_kobo: 500000 },
      { id: "f3", fee_type: "reg_3_sections", custom_name: "3-Section Package", section_id: null, class_id: null, amount_kobo: 1000000 },
      { id: "fw", fee_type: "western", custom_name: null, section_id: "sec-w", class_id: "cls-1", amount_kobo: 2000000 },
      { id: "fi", fee_type: "islamiyya", custom_name: null, section_id: "sec-i", class_id: "cls-2", amount_kobo: 800000 },
      { id: "ft", fee_type: "tahfiz", custom_name: null, section_id: "sec-t", class_id: "cls-3", amount_kobo: 700000 },
    ],
    isReturningStudent: false,
    entrepreneurshipItems: [
      { description: "Entrepreneurship: Shop Maker", amount_kobo: 500000 },
    ],
  });

  // 3-section package (10,000) used instead of 1-section (5,000), plus 20,000 + 8,000 + 7,000 + 5,000 = 50,000 NGN (5,000,000 kobo)
  assert.equal(invoice.total_kobo, 5000000);
  assert.ok(invoice.items.some((i) => i.description === "3-Section Package"));
  assert.ok(!invoice.items.some((i) => i.fee_structure_id === "f1"));
  assert.ok(invoice.items.some((i) => i.description === "Entrepreneurship: Shop Maker"));
});

test("Paystack webhook verification rejects invalid or missing signatures", () => {
  process.env.PAYSTACK_SECRET_KEY = "sk_test_unit_secret_key";
  const provider = new PaystackProvider();
  const payload = JSON.stringify({ event: "charge.success", data: { reference: "REF-1" } });

  const validSig = crypto
    .createHmac("sha512", "sk_test_unit_secret_key")
    .update(payload)
    .digest("hex");

  assert.equal(provider.verifyWebhookSignature(payload, validSig), true);
  assert.equal(provider.verifyWebhookSignature(payload, "invalid-signature"), false);
  assert.equal(provider.verifyWebhookSignature(payload, null), false);
});

test("Result calculation computes total, grade, and remark accurately", () => {
  const res = computeResultTotalAndGrade({ ca1: 18, ca2: 17, exam: 45 });
  assert.equal(res.total, 80);
  assert.equal(res.grade, "A");
  assert.equal(res.remark, "Excellent");
});

test("Rate limiter blocks excessive login attempts", () => {
  const key = `test-ip-${Date.now()}`;
  for (let i = 0; i < 5; i++) {
    assert.equal(checkRateLimit(key, 5, 60_000).allowed, true);
  }
  assert.equal(checkRateLimit(key, 5, 60_000).allowed, false);
});

test("Interview slot conflict blocks double-booked slots and allows non-overlapping or completed slots", () => {
  const existing = [
    {
      id: "iv-1",
      scheduled_at: "2026-12-31T10:00:00.000Z",
      duration_minutes: 30,
      status: "scheduled",
    },
    {
      id: "iv-2",
      scheduled_at: "2026-12-31T11:00:00.000Z",
      duration_minutes: 30,
      status: "completed",
    },
  ];

  // Overlapping 10:15 slot must be blocked
  assert.equal(
    hasTimeSlotConflict(new Date("2026-12-31T10:15:00.000Z"), 30, existing),
    true
  );
  // Non-overlapping 10:30 slot is allowed
  assert.equal(
    hasTimeSlotConflict(new Date("2026-12-31T10:30:00.000Z"), 30, existing),
    false
  );
  // Same 11:00 slot as completed interview is allowed
  assert.equal(
    hasTimeSlotConflict(new Date("2026-12-31T11:00:00.000Z"), 30, existing),
    false
  );
});

test("Student under-18 check and multilingual interview template rendering work accurately", () => {
  assert.equal(isUnder18("2015-01-01"), true);
  assert.equal(isUnder18("2000-01-01"), false);

  const rendered = renderInterviewTemplate(
    "Hello {{applicant_name}} at {{date_time}} ({{venue_or_link}}) -> {{response_link}}",
    {
      applicant_name: "Amina Ibrahim",
      date_time: "31 Dec 2026, 10:00",
      venue_or_link: "Admin Block Room 2",
      what_to_bring: "Birth Certificate",
      contact_info: "Admissions",
      response_link: "https://example.com/interview/abc",
    }
  );
  assert.ok(rendered.includes("Amina Ibrahim"));
  assert.ok(rendered.includes("Admin Block Room 2"));
  assert.ok(rendered.includes("https://example.com/interview/abc"));
});
