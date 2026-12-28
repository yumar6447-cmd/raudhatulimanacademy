import { NextResponse } from "next/server";
import { getCurrentUserContext } from "@/lib/auth/roles";
import { createAdminClient } from "@/lib/supabase/admin";
import { isSupabaseConfigured } from "@/lib/supabase/server";

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/gif",
]);

export async function POST(req: Request) {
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

  try {
    const formData = await req.formData();
    const file = formData.get("file");
    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: "Please select an image file to upload." },
        { status: 400 }
      );
    }

    if (!ALLOWED_TYPES.has(file.type)) {
      return NextResponse.json(
        { error: "Only JPG, PNG, WebP, or GIF images are allowed." },
        { status: 400 }
      );
    }

    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Image must be 5 MB or smaller." },
        { status: 400 }
      );
    }

    const ext =
      file.type === "image/png"
        ? "png"
        : file.type === "image/webp"
        ? "webp"
        : file.type === "image/gif"
        ? "gif"
        : "jpg";

    const admin = createAdminClient();
    const storagePath = `avatars/${user.id}-${Date.now()}.${ext}`;
    const bytes = Buffer.from(await file.arrayBuffer());

    await admin.storage
      .createBucket("school-assets", { public: true })
      .catch(() => {});

    const { error: uploadError } = await admin.storage
      .from("school-assets")
      .upload(storagePath, bytes, {
        contentType: file.type,
        upsert: true,
      });

    if (uploadError) {
      return NextResponse.json(
        { error: `Upload failed: ${uploadError.message}` },
        { status: 500 }
      );
    }

    const { data: pub } = admin.storage
      .from("school-assets")
      .getPublicUrl(storagePath);
    const avatarUrl = pub.publicUrl;

    const { error: profileErr } = await admin
      .from("profiles")
      .update({ avatar_url: avatarUrl })
      .eq("id", user.id);

    if (profileErr) {
      return NextResponse.json(
        {
          error: `Could not save profile picture (run migration 0011_phase12_avatars.sql if missing avatar_url): ${profileErr.message}`,
        },
        { status: 500 }
      );
    }

    if (user.role === "student") {
      await admin
        .from("students")
        .update({ photo_url: avatarUrl })
        .eq("profile_id", user.id);
    }

    return NextResponse.json({ ok: true, avatar_url: avatarUrl });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Upload failed." },
      { status: 500 }
    );
  }
}
