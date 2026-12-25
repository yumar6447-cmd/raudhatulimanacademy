"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Upload } from "lucide-react";
import { SchoolLogo } from "@/components/SchoolLogo";

export function AdminLogoUploader({
  currentLogoUrl,
  schoolName,
}: {
  currentLogoUrl?: string | null;
  schoolName: string;
}) {
  const router = useRouter();
  const [uploading, setUploading] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  async function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    setMessage(null);

    const formData = new FormData();
    formData.append("logo", file);

    try {
      const res = await fetch("/api/admin/logo", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        setMessage(data.error ?? "Upload failed.");
      } else {
        setMessage("School logo updated successfully.");
        router.refresh();
      }
    } catch {
      setMessage("Upload failed.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
      <SchoolLogo logoUrl={currentLogoUrl} schoolName={schoolName} size="lg" />
      <div>
        <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl bg-brand-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-brand-blue-700">
          <Upload className="h-4 w-4" aria-hidden="true" />
          <span>{uploading ? "Uploading..." : "Upload New Logo"}</span>
          <input
            type="file"
            accept="image/png,image/jpeg,image/webp"
            onChange={handleFileChange}
            disabled={uploading}
            className="sr-only"
          />
        </label>
        <p className="mt-1.5 text-xs text-slate-600">
          PNG, JPEG, or WebP (max 2 MB). Replaces the default /logo.png across
          the website and portals.
        </p>
        {message && (
          <p className="mt-1.5 text-xs font-medium text-brand-green-700">
            {message}
          </p>
        )}
      </div>
    </div>
  );
}
