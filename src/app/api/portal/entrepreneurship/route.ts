import crypto from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || !["student", "parent", "admin"].includes(user.role)) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const action = body?.action;
  const supabase = await createClient();
  const admin = createAdminClient();

  if (action === "enrol") {
    const parsed = z
      .object({
        student_id: z.string().uuid(),
        course_id: z.string().uuid(),
      })
      .safeParse(body);

    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const [{ data: session }, { data: term }, { data: course }] =
      await Promise.all([
        supabase
          .from("academic_sessions")
          .select("id")
          .eq("is_current", true)
          .maybeSingle(),
        supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
        supabase
          .from("entrepreneurship_courses")
          .select("id, title, fee_kobo, capacity, is_active")
          .eq("id", parsed.data.course_id)
          .single(),
      ]);

    if (!session || !term || !course || !course.is_active) {
      return NextResponse.json(
        { error: "Course or active term unavailable." },
        { status: 400 }
      );
    }

    // Ensure invoice exists for this student/session/term
    let { data: invoice } = await admin
      .from("invoices")
      .select("id, subtotal_kobo, total_kobo, paid_kobo")
      .eq("student_id", parsed.data.student_id)
      .eq("session_id", session.id)
      .eq("term_id", term.id)
      .maybeSingle();

    if (!invoice) {
      const invNum = `RIA-INV-${Date.now().toString().slice(-6)}-${crypto
        .randomBytes(2)
        .toString("hex")
        .toUpperCase()}`;
      const { data: createdInv } = await admin
        .from("invoices")
        .insert({
          invoice_number: invNum,
          student_id: parsed.data.student_id,
          session_id: session.id,
          term_id: term.id,
          subtotal_kobo: 0,
          total_kobo: 0,
          status: "issued",
        })
        .select("id, subtotal_kobo, total_kobo, paid_kobo")
        .single();
      invoice = createdInv;
    }

    if (!invoice) {
      return NextResponse.json(
        { error: "Could not attach fee to invoice." },
        { status: 500 }
      );
    }

    // Add entrepreneurship fee line item to the student's combined invoice
    const { data: item, error: itemErr } = await admin
      .from("invoice_items")
      .insert({
        invoice_id: invoice.id,
        description: `Entrepreneurship: ${course.title}`,
        category: "entrepreneurship",
        amount_kobo: course.fee_kobo,
      })
      .select("id")
      .single();

    if (itemErr || !item) {
      return NextResponse.json(
        { error: itemErr?.message ?? "Failed to add fee item." },
        { status: 500 }
      );
    }

    const nextSub = Number(invoice.subtotal_kobo) + Number(course.fee_kobo);
    const nextTotal = Number(invoice.total_kobo) + Number(course.fee_kobo);
    const nextStatus =
      Number(invoice.paid_kobo) >= nextTotal && nextTotal > 0
        ? "paid"
        : Number(invoice.paid_kobo) > 0
        ? "partial"
        : "issued";

    await admin
      .from("invoices")
      .update({
        subtotal_kobo: nextSub,
        total_kobo: nextTotal,
        status: nextStatus,
      })
      .eq("id", invoice.id);

    const { error: enrErr } = await supabase.from("course_enrollments").insert({
      course_id: course.id,
      student_id: parsed.data.student_id,
      session_id: session.id,
      term_id: term.id,
      status: "enrolled",
      invoice_item_id: item.id,
    });

    if (enrErr) {
      return NextResponse.json({ error: enrErr.message }, { status: 500 });
    }

    return NextResponse.json({ ok: true });
  }

  if (action === "drop") {
    const parsed = z
      .object({ enrollment_id: z.string().uuid() })
      .safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid request." }, { status: 400 });
    }

    const { data: enr } = await admin
      .from("course_enrollments")
      .select("id, invoice_item_id")
      .eq("id", parsed.data.enrollment_id)
      .single();

    if (!enr) {
      return NextResponse.json({ error: "Enrollment not found." }, { status: 404 });
    }

    let isPaid = false;
    if (enr.invoice_item_id) {
      const { data: item } = await admin
        .from("invoice_items")
        .select("id, invoice_id, amount_kobo")
        .eq("id", enr.invoice_item_id)
        .single();

      if (item) {
        const { data: inv } = await admin
          .from("invoices")
          .select("id, subtotal_kobo, total_kobo, paid_kobo")
          .eq("id", item.invoice_id)
          .single();

        if (inv && Number(inv.paid_kobo) > 0) {
          isPaid = true;
        } else if (inv) {
          // Drop before payment -> remove fee from invoice
          await admin
            .from("invoice_items")
            .update({ is_removed: true })
            .eq("id", item.id);
          await admin
            .from("invoices")
            .update({
              subtotal_kobo: Math.max(
                0,
                Number(inv.subtotal_kobo) - Number(item.amount_kobo)
              ),
              total_kobo: Math.max(
                0,
                Number(inv.total_kobo) - Number(item.amount_kobo)
              ),
            })
            .eq("id", inv.id);
        }
      }
    }

    await admin
      .from("course_enrollments")
      .update({
        status: isPaid ? "refund_requested" : "dropped_unpaid",
      })
      .eq("id", enr.id);

    return NextResponse.json({
      ok: true,
      refundRequired: isPaid,
    });
  }

  return NextResponse.json({ error: "Unsupported action." }, { status: 400 });
}
