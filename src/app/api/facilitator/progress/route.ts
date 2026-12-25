import { NextResponse, type NextRequest } from "next/server";
import { z } from "zod";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

const progressSchema = z.object({
  enrollment_id: z.string().uuid(),
  attendance_status: z.enum(["present", "absent", "late", "excused"]),
  practical_activity: z.string().min(2).max(200),
  performance_score: z.coerce.number().int().min(0).max(100),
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
  if (!user || (user.role !== "facilitator" && user.role !== "admin")) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = progressSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid progress fields (score must be 0–100)." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const { error } = await supabase.from("course_progress").insert({
    enrollment_id: parsed.data.enrollment_id,
    attendance_status: parsed.data.attendance_status,
    practical_activity: parsed.data.practical_activity,
    performance_score: parsed.data.performance_score,
    remarks: parsed.data.remarks ?? null,
    recorded_by: user.id,
  });

  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ ok: true });
}
