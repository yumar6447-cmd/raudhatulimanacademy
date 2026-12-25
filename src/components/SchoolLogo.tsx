"use client";

import { useState } from "react";

interface SchoolLogoProps {
  logoUrl?: string | null;
  schoolName?: string;
  size?: "sm" | "md" | "lg";
}

const SIZE_CLASSES = {
  sm: "h-9 w-9",
  md: "h-12 w-12",
  lg: "h-16 w-16",
};

/**
 * Renders the Admin-uploaded logo if configured, otherwise falls back to `/logo.png`.
 * If `/logo.png` has not been placed in `public/` yet, displays a clean accessible placeholder box.
 */
export function SchoolLogo({
  logoUrl,
  schoolName = "Raudhatul Iman Academy",
  size = "md",
}: SchoolLogoProps) {
  const [imgError, setImgError] = useState(false);
  const src = logoUrl || "/logo.png";

  if (imgError) {
    return (
      <div
        className={`${SIZE_CLASSES[size]} flex items-center justify-center rounded-xl border border-brand-blue-200 bg-brand-blue-50 text-xs font-bold text-brand-blue-700`}
        title="Place logo.png in public/ or upload in Admin Control Centre"
      >
        LOGO
      </div>
    );
  }

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={src}
      alt={schoolName}
      onError={() => setImgError(true)}
      className={`${SIZE_CLASSES[size]} rounded-xl object-contain bg-white p-0.5 border border-brand-blue-100`}
    />
  );
}
