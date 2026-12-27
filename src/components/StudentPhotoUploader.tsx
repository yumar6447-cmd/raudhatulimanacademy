"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Camera, User } from "lucide-react";

export function StudentPhotoUploader({
  photoUrl,
  studentName,
  studentId,
}: {
  photoUrl?: string | null;
  studentName: string;
  studentId?: string;
}) {
  const router = useRouter();
  const [currentUrl, setCurrentUrl] = useState(photoUrl ?? null);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setBusy(true);
    setMsg(null);

    try {
      const fd = new FormData();
      fd.append("photo", file);
      if (studentId) fd.append("student_id", studentId);

      const res = await fetch("/api/student/photo", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) {
        setMsg(data.error ?? "Upload failed.");
      } else {
        setCurrentUrl(data.photoUrl);
        setMsg("Passport photo updated.");
        router.refresh();
      }
    } catch {
      setMsg("Network error uploading photo.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative h-28 w-24 overflow-hidden rounded-xl border-2 border-brand-green-200 bg-slate-50 shadow-sm">
        {currentUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={currentUrl}
            alt={studentName}
            className="h-full w-full object-cover"
          />
        ) : (
          <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
            <User className="h-10 w-10" aria-hidden="true" />
            <span className="mt-1 text-[10px] font-medium">No Photo</span>
          </div>
        )}
      </div>

      <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg bg-brand-blue-600 px-3 py-1.5 text-[11px] font-semibold text-white shadow-sm hover:bg-brand-blue-700">
        <Camera className="h-3.5 w-3.5" aria-hidden="true" />
        <span>{busy ? "Uploading..." : currentUrl ? "Change Photo" : "Upload Photo"}</span>
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          onChange={handleFileChange}
          disabled={busy}
          className="sr-only"
        />
      </label>

      {msg && (
        <p className="max-w-[140px] text-center text-[10px] font-medium text-brand-green-700">
          {msg}
        </p>
      )}
    </div>
  );
}
