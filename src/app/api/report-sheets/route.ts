import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { getCurrentUserContext } from "@/lib/auth/roles";

const ALLOWED_IMAGE_TYPES = new Set(["image/jpeg", "image/jpg", "image/png"]);
const MAX_BYTES = 5 * 1024 * 1024;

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

  const formData = await request.formData();
  const studentId = String(formData.get("student_id") ?? "");
  const sectionId = String(formData.get("section_id") ?? "");
  const classId = String(formData.get("class_id") ?? "");
  const title =
    String(formData.get("title") ?? "").trim() || "Student Score & Report Sheet";
  const file = formData.get("image");

  if (!studentId || !sectionId || !classId || !(file instanceof File)) {
    return NextResponse.json(
      { error: "Student, section, class, and JPG image are required." },
      { status: 400 }
    );
  }

  if (!ALLOWED_IMAGE_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPG, JPEG, or PNG images are allowed." },
      { status: 400 }
    );
  }

  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Image must be 5 MB or smaller." },
      { status: 400 }
    );
  }

  const supabase = await createClient();

  if (user.role === "teacher") {
    const { data: assigned } = await supabase
      .from("teacher_assignments")
      .select("id")
      .eq("teacher_id", user.id)
      .eq("section_id", sectionId)
      .eq("class_id", classId)
      .maybeSingle();

    if (!assigned) {
      return NextResponse.json(
        { error: "You are not assigned to this class." },
        { status: 403 }
      );
    }
  }

  const [{ data: session }, { data: term }] = await Promise.all([
    supabase
      .from("academic_sessions")
      .select("id")
      .eq("is_current", true)
      .maybeSingle(),
    supabase.from("terms").select("id").eq("is_current", true).maybeSingle(),
  ]);

  if (!session || !term) {
    return NextResponse.json(
      { error: "No active session or term." },
      { status: 400 }
    );
  }

  const ext = file.type === "image/png" ? "png" : "jpg";
  const path = `report-sheets/${studentId}/${Date.now()}.${ext}`;

  const { error: uploadErr } = await supabase.storage
    .from("school-assets")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const {
    data: { publicUrl },
  } = supabase.storage.from("school-assets").getPublicUrl(path);

  const { error: insertErr } = await supabase
    .from("student_report_sheets")
    .insert({
      student_id: studentId,
      section_id: sectionId,
      class_id: classId,
      session_id: session.id,
      term_id: term.id,
      title,
      image_url: publicUrl,
      uploaded_by: user.id,
    });

  if (insertErr) {
    return NextResponse.json({ error: insertErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, imageUrl: publicUrl });
}
