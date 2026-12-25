interface LogoWatermarkProps {
  logoUrl?: string | null;
}

export function LogoWatermark({ logoUrl }: LogoWatermarkProps) {
  const src = logoUrl || "/logo.png";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 flex items-center justify-center overflow-hidden select-none"
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={src}
        alt=""
        className="h-[340px] w-[340px] object-contain opacity-[0.045] sm:h-[480px] sm:w-[480px]"
      />
    </div>
  );
}
