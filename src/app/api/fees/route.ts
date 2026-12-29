import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import * as XLSX from "xlsx";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";
import {
  calculateStudentInvoice,
  type FeeStructureInput,
  type StudentEnrollmentInput,
} from "@/lib/fees/calculator";
import { settleVerifiedPayment } from "@/lib/payments/settle";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (
    !user ||
    (user.role !== "admin" && user.role !== "bursar") ||
    user.aal !== "aal2"
  ) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const supabase = await createClient();
  const contentType = request.headers.get("content-type") ?? "";

  // Bulk Import Fee Breakdown (Admin only)
  if (contentType.includes("multipart/form-data")) {
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Admin only." }, { status: 403 });
    }
    const formData = await request.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json({ error: "No file uploaded." }, { status: 400 });
    }

    const [{ data: session }, { data: term }, { data: sections }] =
      await Promise.all([
        supabase
          .from("academic_sessions")
          .select("id")
          .eq("is_current", true)
          .maybeSingle(),
        supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
        supabase.from("sections").select("id, slug, name"),
      ]);

    if (!session || !term) {
      return NextResponse.json(
        { error: "No active session/term." },
        { status: 400 }
      );
    }

    const secMap = new Map<string, string>();
    for (const s of sections ?? []) {
      secMap.set(s.slug.toLowerCase(), s.id);
      secMap.set(s.name.toLowerCase(), s.id);
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buffer, { type: "buffer" });
    const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[wb.SheetNames[0]]
    );

    const { data: existingClasses } = await supabase
      .from("classes")
      .select("id, name, section_id");
    const classMap = new Map(
      (existingClasses ?? []).map((c) => [c.name.trim().toLowerCase(), c])
    );

    const parseNaira = (val: unknown): number | null => {
      const s = String(val ?? "").trim();
      if (!s) return null;
      if (s.toLowerCase() === "free") return 0;
      const num = Number(s.replace(/[₦,\s]/g, ""));
      return Number.isFinite(num) && num >= 0 ? num : null;
    };

    const inferFeeType = (desc: string): string => {
      const d = desc.toLowerCase();
      if (d.includes("islamiyah") && d.includes("reg")) return "islamiyya";
      if (d.includes("tahfiz")) return "tahfiz";
      if (d.includes("registration")) return "reg_1_section";
      if (d.includes("book") || d.includes("exercise")) return "book";
      if (d.includes("school fee")) return "western";
      return "other";
    };

    let imported = 0;
    const errors: Array<{ row: number; error: string }> = [];

    // Detect Matrix Format (DESCRIPTION + Class columns like PRE-NUR SEC, NUR SEC, PRI SEC, JSS SEC, SSS SEC)
    const firstKeys = rows[0] ? Object.keys(rows[0]) : [];
    const descKey = firstKeys.find((k) =>
      k.trim().toLowerCase().includes("description")
    );

    if (descKey) {
      const classCols = firstKeys.filter(
        (k) =>
          k !== descKey &&
          !k.trim().toLowerCase().startsWith("__empty") &&
          k.trim().toLowerCase() !== "s/n"
      );
      const westernSecId = secMap.get("western") ?? null;

      for (let i = 0; i < rows.length; i++) {
        const r = rows[i];
        const desc = String(r[descKey] ?? "").trim();
        if (!desc || desc.toUpperCase() === "TOTAL") continue;

        for (const col of classCols) {
          const amount = parseNaira(r[col]);
          if (amount === null) continue;

          let cls = classMap.get(col.trim().toLowerCase());
          if (!cls && westernSecId) {
            const { data: createdCls } = await supabase
              .from("classes")
              .insert({
                section_id: westernSecId,
                name: col.trim(),
                level_order: 1,
              })
              .select("id, name, section_id")
              .single();
            if (createdCls) {
              cls = createdCls;
              classMap.set(col.trim().toLowerCase(), createdCls);
            }
          }

          const { error } = await supabase.from("fee_structures").insert({
            session_id: session.id,
            term_id: term.id,
            fee_type: inferFeeType(desc),
            custom_name: `${desc} (${col.trim()})`,
            section_id: cls?.section_id ?? westernSecId,
            class_id: cls?.id ?? null,
            amount_kobo: Math.round(amount * 100),
          });
          if (error) errors.push({ row: i + 2, error: error.message });
          else imported += 1;
        }
      }
      return NextResponse.json({ ok: true, imported, errors });
    }

    for (let i = 0; i < rows.length; i++) {
      const r = rows[i];
      const feeType = String(r.fee_type ?? "other").trim().toLowerCase();
      const amountNaira = parseNaira(r.amount_naira);
      if (amountNaira === null) {
        errors.push({ row: i + 2, error: "Invalid amount_naira" });
        continue;
      }
      const secId = r.section
        ? secMap.get(String(r.section).trim().toLowerCase()) ?? null
        : null;

      const { error } = await supabase.from("fee_structures").insert({
        session_id: session.id,
        term_id: term.id,
        fee_type: feeType,
        custom_name: r.custom_name ? String(r.custom_name).trim() : null,
        section_id: secId,
        amount_kobo: Math.round(amountNaira * 100),
      });
      if (error) {
        errors.push({ row: i + 2, error: error.message });
      } else {
        imported += 1;
      }
    }

    return NextResponse.json({ ok: true, imported, errors });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;

  if (action === "create_fee_structure") {
    if (user.role !== "admin") {
      return NextResponse.json({ error: "Admin only." }, { status: 403 });
    }
    const parsed = z
      .object({
        session_id: z.string().uuid(),
        term_id: z.string().uuid(),
        fee_type: z.enum([
          "reg_1_section",
          "reg_2_sections",
          "reg_3_sections",
          "returning_student",
          "western",
          "islamiyya",
          "tahfiz",
          "book",
          "other",
        ]),
        custom_name: z.string().max(120).optional(),
        section_id: z.string().uuid().optional(),
        class_id: z.string().uuid().optional(),
        section_ids: z.array(z.string().uuid()).optional(),
        class_ids: z.array(z.string().uuid()).optional(),
        amount_naira: z.coerce.number().min(0),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid fee structure." }, { status: 400 });
    }

    const amountKobo = Math.round(parsed.data.amount_naira * 100);
    const rowsToInsert: Array<{
      session_id: string;
      term_id: string;
      fee_type: string;
      custom_name: string | null;
      section_id: string | null;
      class_id: string | null;
      amount_kobo: number;
    }> = [];

    const classIds = parsed.data.class_ids ?? [];
    const sectionIds = parsed.data.section_ids ?? [];

    if (classIds.length > 0) {
      const { data: clsRows } = await supabase
        .from("classes")
        .select("id, section_id")
        .in("id", classIds);
      for (const c of clsRows ?? []) {
        rowsToInsert.push({
          session_id: parsed.data.session_id,
          term_id: parsed.data.term_id,
          fee_type: parsed.data.fee_type,
          custom_name: parsed.data.custom_name || null,
          section_id: c.section_id,
          class_id: c.id,
          amount_kobo: amountKobo,
        });
      }
    } else if (sectionIds.length > 0) {
      for (const sid of sectionIds) {
        rowsToInsert.push({
          session_id: parsed.data.session_id,
          term_id: parsed.data.term_id,
          fee_type: parsed.data.fee_type,
          custom_name: parsed.data.custom_name || null,
          section_id: sid,
          class_id: null,
          amount_kobo: amountKobo,
        });
      }
    } else {
      rowsToInsert.push({
        session_id: parsed.data.session_id,
        term_id: parsed.data.term_id,
        fee_type: parsed.data.fee_type,
        custom_name: parsed.data.custom_name || null,
        section_id: parsed.data.section_id || null,
        class_id: parsed.data.class_id || null,
        amount_kobo: amountKobo,
      });
    }

    const { error } = await supabase.from("fee_structures").insert(rowsToInsert);

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true, count: rowsToInsert.length });
  }

  if (action === "generate_invoice") {
    const parsed = z
      .object({
        student_id: z.string().uuid(),
        session_id: z.string().uuid(),
        term_id: z.string().uuid(),
        is_returning_student: z.boolean().default(false),
        arrears_naira: z.coerce.number().min(0).default(0),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid invoice request." }, { status: 400 });
    }

    // Do NOT silently alter already issued/paid invoices
    const { data: existingInv } = await supabase
      .from("invoices")
      .select("id, invoice_number")
      .eq("student_id", parsed.data.student_id)
      .eq("session_id", parsed.data.session_id)
      .eq("term_id", parsed.data.term_id)
      .maybeSingle();

    if (existingInv) {
      return NextResponse.json(
        { error: `Invoice ${existingInv.invoice_number} already issued for this term.` },
        { status: 400 }
      );
    }

    const [{ data: enrRows }, { data: feeRows }, { data: discRows }] =
      await Promise.all([
        supabase
          .from("student_enrollments")
          .select("section_id, class_id, sections(slug)")
          .eq("student_id", parsed.data.student_id)
          .eq("session_id", parsed.data.session_id)
          .eq("term_id", parsed.data.term_id)
          .eq("status", "active"),
        supabase
          .from("fee_structures")
          .select("id, fee_type, custom_name, section_id, class_id, amount_kobo")
          .eq("session_id", parsed.data.session_id)
          .eq("term_id", parsed.data.term_id)
          .eq("is_active", true),
        supabase
          .from("student_discounts")
          .select("amount_kobo")
          .eq("student_id", parsed.data.student_id)
          .eq("session_id", parsed.data.session_id)
          .eq("term_id", parsed.data.term_id),
      ]);

    const enrollments: StudentEnrollmentInput[] = (enrRows ?? []).flatMap((r) => {
      const sec = r.sections as unknown as {
        slug: "western" | "islamiyya" | "tahfiz";
      } | null;
      if (!sec) return [];
      return [
        {
          section_id: r.section_id,
          section_slug: sec.slug,
          class_id: r.class_id,
        },
      ];
    });

    const totalDiscountKobo = (discRows ?? []).reduce(
      (sum, d) => sum + Number(d.amount_kobo),
      0
    );

    const calc = calculateStudentInvoice({
      enrollments,
      feeStructures: (feeRows ?? []) as FeeStructureInput[],
      isReturningStudent: parsed.data.is_returning_student,
      discountKobo: totalDiscountKobo,
      arrearsKobo: Math.round(parsed.data.arrears_naira * 100),
    });

    const invoiceNumber = `RIA-INV-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString("hex")
      .toUpperCase()}`;

    const { data: inv, error: invErr } = await supabase
      .from("invoices")
      .insert({
        invoice_number: invoiceNumber,
        student_id: parsed.data.student_id,
        session_id: parsed.data.session_id,
        term_id: parsed.data.term_id,
        subtotal_kobo: calc.subtotal_kobo,
        discount_kobo: calc.discount_kobo,
        arrears_kobo: calc.arrears_kobo,
        total_kobo: calc.total_kobo,
        status: "issued",
      })
      .select("id, invoice_number")
      .single();

    if (invErr || !inv) {
      return NextResponse.json(
        { error: invErr?.message ?? "Could not create invoice." },
        { status: 500 }
      );
    }

    if (calc.items.length > 0) {
      await supabase.from("invoice_items").insert(
        calc.items.map((item) => ({
          invoice_id: inv.id,
          fee_structure_id: item.fee_structure_id,
          description: item.description,
          category: item.category,
          amount_kobo: item.amount_kobo,
        }))
      );
    }

    return NextResponse.json({ ok: true, invoiceNumber: inv.invoice_number });
  }

  if (action === "record_physical_payment") {
    const parsed = z
      .object({
        invoice_id: z.string().uuid(),
        student_id: z.string().uuid(),
        amount_naira: z.coerce.number().positive(),
        method: z.enum(["cash", "bank_transfer", "pos"]),
        reference: z.string().min(2).max(120),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid payment fields." }, { status: 400 });
    }

    try {
      const settled = await settleVerifiedPayment({
        invoiceId: parsed.data.invoice_id,
        studentId: parsed.data.student_id,
        amountKobo: Math.round(parsed.data.amount_naira * 100),
        method: parsed.data.method,
        providerReference: `PHYS-${parsed.data.reference.trim()}`,
        receivedBy: user.id,
      });
      return NextResponse.json({ ok: true, ...settled });
    } catch (err) {
      return NextResponse.json(
        { error: err instanceof Error ? err.message : "Payment failed." },
        { status: 500 }
      );
    }
  }

  if (action === "request_reversal") {
    const parsed = z
      .object({
        payment_id: z.string().uuid(),
        reason: z.string().min(5).max(300),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Mandatory reversal reason (min 5 chars) is required." },
        { status: 400 }
      );
    }

    const { data: pay } = await supabase
      .from("payments")
      .select("id, amount_kobo, status")
      .eq("id", parsed.data.payment_id)
      .single();

    if (!pay || pay.status !== "verified") {
      return NextResponse.json(
        { error: "Only verified payments can be reversed." },
        { status: 400 }
      );
    }

    const { error } = await supabase.from("payment_reversals").insert({
      payment_id: pay.id,
      amount_kobo: pay.amount_kobo,
      reason: parsed.data.reason,
      status: "pending",
      requested_by: user.id,
    });

    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
    return NextResponse.json({ ok: true });
  }

  if (action === "review_reversal") {
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Admin approval is required for reversals." },
        { status: 403 }
      );
    }

    const parsed = z
      .object({
        reversal_id: z.string().uuid(),
        decision: z.enum(["approved", "rejected"]),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid reversal decision." }, { status: 400 });
    }

    const admin = createAdminClient();
    const { data: rev } = await admin
      .from("payment_reversals")
      .select("id, payment_id, status")
      .eq("id", parsed.data.reversal_id)
      .single();

    if (!rev || rev.status !== "pending") {
      return NextResponse.json(
        { error: "Reversal already reviewed." },
        { status: 400 }
      );
    }

    await admin
      .from("payment_reversals")
      .update({
        status: parsed.data.decision,
        approved_by: user.id,
        reviewed_at: new Date().toISOString(),
      })
      .eq("id", rev.id);

    if (parsed.data.decision === "approved") {
      const { data: pay } = await admin
        .from("payments")
        .update({ status: "reversed" })
        .eq("id", rev.payment_id)
        .select("invoice_id")
        .single();

      if (pay) {
        const { data: verified } = await admin
          .from("payments")
          .select("amount_kobo")
          .eq("invoice_id", pay.invoice_id)
          .eq("status", "verified");

        const totalPaid = (verified ?? []).reduce(
          (s, p) => s + Number(p.amount_kobo),
          0
        );
        const { data: inv } = await admin
          .from("invoices")
          .select("total_kobo")
          .eq("id", pay.invoice_id)
          .single();

        const due = Number(inv?.total_kobo ?? 0);
        const status =
          totalPaid >= due && due > 0
            ? "paid"
            : totalPaid > 0
            ? "partial"
            : "issued";

        await admin
          .from("invoices")
          .update({ paid_kobo: totalPaid, status })
          .eq("id", pay.invoice_id);
      }
    }

    return NextResponse.json({ ok: true });
  }

  if (action === "add_bulk_fee") {
    if (user.role !== "admin") {
      return NextResponse.json(
        { error: "Only Admin can add school fees, penalties, or extra fees." },
        { status: 403 }
      );
    }

    const parsed = z
      .object({
        session_id: z.string().uuid(),
        term_id: z.string().uuid(),
        student_ids: z.array(z.string().uuid()).optional().default([]),
        class_ids: z.array(z.string().uuid()).optional().default([]),
        description: z.string().min(2).max(160),
        category: z.enum(["school_fee", "penalty", "extra", "book", "other"]),
        amount_naira: z.coerce.number().positive(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: "Provide a valid description, category, and positive amount." },
        { status: 400 }
      );
    }

    const admin = createAdminClient();
    const targetStudentIds = new Set<string>(parsed.data.student_ids);

    if (parsed.data.class_ids.length > 0) {
      const { data: enrollments } = await admin
        .from("student_enrollments")
        .select("student_id")
        .in("class_id", parsed.data.class_ids)
        .eq("status", "active");
      for (const e of enrollments ?? []) {
        targetStudentIds.add(e.student_id);
      }
    }

    if (targetStudentIds.size === 0) {
      return NextResponse.json(
        { error: "Select at least one class (with active students) or student." },
        { status: 400 }
      );
    }

    const amountKobo = Math.round(parsed.data.amount_naira * 100);
    let updatedCount = 0;

    for (const studentId of targetStudentIds) {
      let { data: inv } = await admin
        .from("invoices")
        .select("id, subtotal_kobo, discount_kobo, total_kobo, paid_kobo, status")
        .eq("student_id", studentId)
        .eq("session_id", parsed.data.session_id)
        .eq("term_id", parsed.data.term_id)
        .maybeSingle();

      if (!inv) {
        const invNum = `INV-${new Date().getFullYear()}-${crypto
          .randomBytes(3)
          .toString("hex")
          .toUpperCase()}`;
        const { data: created, error: invErr } = await admin
          .from("invoices")
          .insert({
            invoice_number: invNum,
            student_id: studentId,
            session_id: parsed.data.session_id,
            term_id: parsed.data.term_id,
            subtotal_kobo: 0,
            discount_kobo: 0,
            total_kobo: 0,
            paid_kobo: 0,
            status: "issued",
            issued_by: user.id,
          })
          .select("id, subtotal_kobo, discount_kobo, total_kobo, paid_kobo, status")
          .single();
        if (invErr || !created) continue;
        inv = created;
      }

      const { error: itemErr } = await admin.from("invoice_items").insert({
        invoice_id: inv.id,
        description: parsed.data.description,
        category: parsed.data.category,
        amount_kobo: amountKobo,
      });
      if (itemErr) continue;

      const newSubtotal = Number(inv.subtotal_kobo ?? 0) + amountKobo;
      const newTotal = Math.max(0, newSubtotal - Number(inv.discount_kobo ?? 0));
      const paidKobo = Number(inv.paid_kobo ?? 0);
      const newStatus =
        paidKobo >= newTotal && newTotal > 0
          ? "paid"
          : paidKobo > 0
          ? "partial"
          : "issued";

      await admin
        .from("invoices")
        .update({
          subtotal_kobo: newSubtotal,
          total_kobo: newTotal,
          status: newStatus,
        })
        .eq("id", inv.id);

      updatedCount++;
    }

    return NextResponse.json({
      ok: true,
      count: updatedCount,
      amount_naira: parsed.data.amount_naira,
    });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
