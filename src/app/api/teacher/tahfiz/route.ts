import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

const tahfizSchema = z.object({
  student_id: z.string().uuid(),
  surah: z.string().min(2).max(100),
  ayah_from: z.coerce.number().int().min(1),
  ayah_to: z.coerce.number().int().min(1),
  juz: z.coerce.number().int().min(1).max(30),
  new_memorisation: z.string().max(300).optional(),
  revision: z.string().max(300).optional(),
  tajweed_score: z.coerce.number().int().min(0).max(100),
  remarks: z.string().max(400).optional(),
});

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user || (user.role !== "teacher" && user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = tahfizSchema.safeParse(body);
  if (!parsed.success || parsed.data.ayah_to < parsed.data.ayah_from) {
    return NextResponse.json(
      { error: "Invalid Tahfiz log fields (check Ayah range & Juz 1–30)." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.from("tahfiz_logs").insert({
    student_id: parsed.data.student_id,
    teacher_id: user.id,
    surah: parsed.data.surah,
    ayah_from: parsed.data.ayah_from,
    ayah_to: parsed.data.ayah_to,
    juz: parsed.data.juz,
    new_memorisation: parsed.data.new_memorisation ?? null,
    revision: parsed.data.revision ?? null,
    tajweed_score: parsed.data.tajweed_score,
    remarks: parsed.data.remarks ?? null,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
