import { NextResponse, type NextRequest } from "next/server";
import * as XLSX from "xlsx";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getTemplateByKey } from "@/lib/excel/templates";
import {
  provisionRoleAccount,
  provisionStudentAndParent,
} from "@/lib/registration/create-accounts";

export async function GET(request: NextRequest) {
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const templateKey = request.nextUrl.searchParams.get("template") ?? "";
  const spec = getTemplateByKey(templateKey);
  if (!spec) {
    return NextResponse.json({ error: "Unknown template." }, { status: 404 });
  }

  const wb = XLSX.utils.book_new();

  // Sheet 1: Template with clear headers + example row
  const headers = spec.columns.map((c) => c.key);
  const exampleRow = spec.columns.map((c) => c.example);
  const wsTemplate = XLSX.utils.aoa_to_sheet([headers, exampleRow]);
  wsTemplate["!cols"] = spec.columns.map((c) => ({
    wch: Math.max(18, c.key.length + 4, c.example.length + 4),
  }));
  XLSX.utils.book_append_sheet(wb, wsTemplate, "Template");

  // Sheet 2: Instructions & Rules
  const instrRows = [
    ["Raudhatul Iman Academy — Excel Import Instructions"],
    ["Template:", spec.title],
    ["Description:", spec.description],
    [],
    ["Column Key", "Field Label", "Required?", "Allowed Values / Dropdown", "Notes"],
    ...spec.columns.map((c) => [
      c.key,
      c.label,
      c.required ? "REQUIRED" : "Optional",
      c.allowedValues ? c.allowedValues.join(", ") : "Any valid value",
      c.notes,
    ]),
  ];
  const wsInstr = XLSX.utils.aoa_to_sheet(instrRows);
  wsInstr["!cols"] = [{ wch: 24 }, { wch: 26 }, { wch: 12 }, { wch: 36 }, { wch: 40 }];
  XLSX.utils.book_append_sheet(wb, wsInstr, "Instructions");

  const buffer = XLSX.write(wb, { type: "buffer", bookType: "xlsx" });
  return new NextResponse(buffer, {
    status: 200,
    headers: {
      "Content-Type":
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="RIA_${spec.key}_template.xlsx"`,
    },
  });
}

export interface ValidatedRow {
  rowNumber: number;
  data: Record<string, string>;
  errors: string[];
  isDuplicate: boolean;
}

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json({ error: "Supabase not configured." }, { status: 503 });
  }
  const user = await getCurrentUserContext();
  if (!user || !user.roles.includes("admin") || user.aal !== "aal2") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const contentType = request.headers.get("content-type") ?? "";

  // Mode 1: Validate uploaded Excel/CSV file & return preview
  if (contentType.includes("multipart/form-data")) {
    const fd = await request.formData();
    const templateKey = String(fd.get("template") ?? "");
    const file = fd.get("file");
    const spec = getTemplateByKey(templateKey);
    if (!spec || !(file instanceof File)) {
      return NextResponse.json(
        { error: "Select a template and upload an XLSX or CSV file." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const wb = XLSX.read(buffer, { type: "buffer" });
    const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
      wb.Sheets[wb.SheetNames[0]],
      { defval: "" }
    );

    const seenKeys = new Set<string>();
    const validated: ValidatedRow[] = rawRows.map((raw, idx) => {
      const data: Record<string, string> = {};
      for (const col of spec.columns) {
        data[col.key] = String(raw[col.key] ?? "").trim();
      }
      const errors: string[] = [];
      for (const col of spec.columns) {
        const val = data[col.key];
        if (col.required && !val) {
          errors.push(`Missing required field: ${col.label}`);
        }
        if (val && col.allowedValues && !col.allowedValues.includes(val.toLowerCase()) && !col.allowedValues.includes(val)) {
          errors.push(
            `Invalid ${col.label} ("${val}"). Allowed: ${col.allowedValues.join(", ")}`
          );
        }
      }

      const uniqueSig =
        data.admission_number ||
        data.email ||
        data.parent_email ||
        data.sku ||
        data.order_ref ||
        `${data.full_name ?? ""}:${data.title ?? ""}:${data.subject ?? ""}`;
      const isDuplicate = Boolean(uniqueSig && seenKeys.has(uniqueSig.toLowerCase()));
      if (uniqueSig) seenKeys.add(uniqueSig.toLowerCase());
      if (isDuplicate) errors.push("Duplicate record within uploaded file");

      return { rowNumber: idx + 2, data, errors, isDuplicate };
    });

    return NextResponse.json({
      ok: true,
      template: spec.key,
      total: validated.length,
      validCount: validated.filter((r) => r.errors.length === 0).length,
      errorCount: validated.filter((r) => r.errors.length > 0).length,
      duplicateCount: validated.filter((r) => r.isDuplicate).length,
      rows: validated,
    });
  }

  // Mode 2: Execute validated import_all
  const body = await request.json().catch(() => null);
  const templateKey = String(body?.template ?? "");
  const rows = (body?.rows ?? []) as Array<{
    rowNumber: number;
    data: Record<string, string>;
  }>;
  const spec = getTemplateByKey(templateKey);
  if (!spec || !Array.isArray(rows) || rows.length === 0) {
    return NextResponse.json(
      { error: "No valid rows provided for import." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const admin = createAdminClient();
  let imported = 0;
  const failed: Array<{ rowNumber: number; error: string; data: Record<string, string> }> = [];

  for (const row of rows) {
    const d = row.data;
    try {
      if (spec.key === "student_registration") {
        const secs = (d.sections || "western")
          .split(",")
          .map((s) => s.trim().toLowerCase())
          .filter(
            (s): s is "western" | "islamiyya" | "tahfiz" =>
              s === "western" || s === "islamiyya" || s === "tahfiz"
          );
        await provisionStudentAndParent(
          {
            full_name: d.full_name,
            gender: d.gender === "female" ? "female" : "male",
            sections: secs.length > 0 ? secs : ["western"],
            student_email: d.student_email || undefined,
            parent: {
              father_name: d.parent_name,
              email: d.parent_email,
              phone: d.parent_phone,
              photo_consent: false,
              data_consent: true,
            },
          },
          user.id
        );
        imported++;
      } else if (spec.key === "student_personal_info") {
        const { error } = await admin
          .from("students")
          .update({
            full_name: d.full_name,
            dob: d.dob || null,
            address: d.address || null,
            state: d.state || null,
            lga: d.lga || null,
            emergency_contact: d.emergency_contact || null,
          })
          .eq("admission_number", d.admission_number);
        if (error) throw new Error(error.message);
        imported++;
      } else if (spec.key === "staff_registration") {
        const role = (
          ["admin", "bursar", "teacher", "staff", "facilitator"].includes(d.role)
            ? d.role
            : "staff"
        ) as "admin" | "bursar" | "teacher" | "staff" | "facilitator";
        await provisionRoleAccount({
          full_name: d.full_name,
          email: d.email,
          password: d.password || undefined,
          phone: d.phone || undefined,
          role,
          actorId: user.id,
        });
        imported++;
      } else if (spec.key === "certificates") {
        const token = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
        const { error } = await supabase.from("qr_credentials").insert({
          token,
          holder_name: d.holder_name,
          credential_type:
            d.credential_type === "student_id" || d.credential_type === "staff_id"
              ? d.credential_type
              : "certificate",
          is_valid: true,
        });
        if (error) throw new Error(error.message);
        imported++;
      } else if (spec.key === "courses_subjects") {
        const { data: sec } = await supabase
          .from("sections")
          .select("id")
          .eq("slug", d.section.toLowerCase())
          .maybeSingle();
        if (!sec) throw new Error(`Section "${d.section}" not found`);
        const { error } = await supabase.from("subjects").insert({
          section_id: sec.id,
          name: d.name,
          code: d.code || null,
        });
        if (error) throw new Error(error.message);
        imported++;
      } else {
        // Record validated batch entry into audit log for review/commit
        await supabase.from("audit_logs").insert({
          actor_id: user.id,
          action: `excel_import_${spec.key}`,
          entity_type: spec.category,
          details: d,
        });
        imported++;
      }
    } catch (err) {
      failed.push({
        rowNumber: row.rowNumber,
        error: err instanceof Error ? err.message : "Import error",
        data: d,
      });
    }
  }

  await supabase.from("audit_logs").insert({
    actor_id: user.id,
    action: "excel_bulk_import_summary",
    entity_type: spec.key,
    details: { total: rows.length, imported, failed: failed.length },
  });

  return NextResponse.json({
    ok: true,
    total: rows.length,
    imported,
    failedCount: failed.length,
    failed,
  });
}
