import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

export async function GET() {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Not configured" }, { status: 503 });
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
  const { data: invoices } = await supabase
    .from("invoices")
    .select(
      "invoice_number, subtotal_kobo, discount_kobo, arrears_kobo, total_kobo, paid_kobo, status, students(admission_number, full_name)"
    )
    .order("issued_at", { ascending: false });

  const rows = (invoices ?? []).map((inv) => {
    const st = inv.students as unknown as {
      admission_number: string;
      full_name: string;
    } | null;
    const totalNaira = Number(inv.total_kobo) / 100;
    const paidNaira = Number(inv.paid_kobo) / 100;
    return {
      Invoice: inv.invoice_number,
      AdmissionNo: st?.admission_number ?? "",
      Student: st?.full_name ?? "",
      TotalNGN: totalNaira,
      PaidNGN: paidNaira,
      OutstandingNGN: Math.max(0, totalNaira - paidNaira),
      Status: inv.status,
    };
  });

  const ws = XLSX.utils.json_to_sheet(rows);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, "Fee Report");
  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });

  return new NextResponse(buffer, {
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition":
        'attachment; filename="ria-financial-report.xlsx"',
    },
  });
}
