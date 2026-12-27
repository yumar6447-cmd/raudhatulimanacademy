import { NextResponse, type NextRequest } from "next/server";
import { createClient, isSupabaseConfigured } from "@/lib/supabase/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { getCurrentUserContext } from "@/lib/auth/roles";

const ALLOWED_TYPES = new Set(["image/jpeg", "image/jpg", "image/png", "image/webp"]);
const MAX_BYTES = 3 * 1024 * 1024;

export async function POST(request: NextRequest) {
  if (!isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Supabase is not configured." },
      { status: 503 }
    );
  }

  const user = await getCurrentUserContext();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const formData = await request.formData();
  const file = formData.get("photo");
  const requestedStudentId = String(formData.get("student_id") ?? "").trim();

  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Please choose an image file." }, { status: 400 });
  }
  if (!ALLOWED_TYPES.has(file.type)) {
    return NextResponse.json(
      { error: "Only JPG, PNG, or WebP images are allowed." },
      { status: 400 }
    );
  }
  if (file.size > MAX_BYTES) {
    return NextResponse.json(
      { error: "Picture must be 3 MB or smaller." },
      { status: 400 }
    );
  }

  const supabase = await createClient();
  const admin = createAdminClient();

  // Resolve target student securely
  let targetStudentId: string | null = null;
  if (user.role === "student") {
    const { data: st } = await supabase
      .from("students")
      .select("id")
      .eq("profile_id", user.id)
      .maybeSingle();
    targetStudentId = st?.id ?? null;
  } else if (user.role === "admin" && requestedStudentId) {
    targetStudentId = requestedStudentId;
  }

  if (!targetStudentId) {
    return NextResponse.json(
      { error: "Student profile not found." },
      { status: 404 }
    );
  }

  const ext =
    file.type === "image/png"
      ? "png"
      : file.type === "image/webp"
      ? "webp"
      : "jpg";
  const path = `students/passport-${targetStudentId}-${Date.now()}.${ext}`;

  const { error: uploadErr } = await admin.storage
    .from("school-assets")
    .upload(path, file, { upsert: true, contentType: file.type });

  if (uploadErr) {
    return NextResponse.json({ error: uploadErr.message }, { status: 500 });
  }

  const {
    data: { publicUrl },
  } = admin.storage.from("school-assets").getPublicUrl(path);

  const { error: updErr } = await admin
    .from("students")
    .update({ photo_url: publicUrl })
    .eq("id", targetStudentId);

  if (updErr) {
    return NextResponse.json({ error: updErr.message }, { status: 500 });
  }

  return NextResponse.json({ ok: true, photoUrl: publicUrl });
}
