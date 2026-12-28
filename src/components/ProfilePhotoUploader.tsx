"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

interface ProfilePhotoUploaderProps {
  currentUrl?: string | null;
  fullName: string;
  size?: "sm" | "md" | "lg";
}

export function ProfilePhotoUploader({
  currentUrl,
  fullName,
  size = "md",
}: ProfilePhotoUploaderProps) {
  const router = useRouter();
  const [preview, setPreview] = useState<string | null>(currentUrl ?? null);
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const dims =
    size === "sm"
      ? "h-12 w-12 text-sm"
      : size === "lg"
      ? "h-24 w-24 text-2xl"
      : "h-16 w-16 text-lg";

  const initials = (fullName || "U")
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError(null);
    setMessage(null);
    setUploading(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      const res = await fetch("/api/profile/photo", {
        method: "POST",
        body: formData,
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || "Failed to upload photo.");
      } else {
        setPreview(json.avatar_url);
        setMessage("Photo updated!");
        router.refresh();
      }
    } catch {
      setError("Network error while uploading photo.");
    } finally {
      setUploading(false);
      e.target.value = "";
    }
  }

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`relative flex ${dims} shrink-0 items-center justify-center overflow-hidden rounded-full border-2 border-brand-green/30 bg-brand-blue-light/50 font-bold text-brand-blue-dark`}
      >
        {preview ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={preview}
            alt={fullName}
            className="h-full w-full object-cover"
          />
        ) : (
          <span>{initials}</span>
        )}
      </div>
      <label className="cursor-pointer rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-brand-blue-dark shadow-sm hover:bg-slate-50">
        {uploading ? "Uploading…" : preview ? "Change Photo" : "Upload Photo"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,image/gif"
          className="sr-only"
          disabled={uploading}
          onChange={handleFileChange}
        />
      </label>
      {message && (
        <span className="text-[10px] font-medium text-brand-green-dark">
          {message}
        </span>
      )}
      {error && (
        <span className="max-w-[140px] text-center text-[10px] font-medium text-red-600">
          {error}
        </span>
      )}
    </div>
  );
}
