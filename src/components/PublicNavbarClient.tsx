"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { ArrowLeft, Menu, X } from "lucide-react";

interface NavLinkItem {
  href: string;
  label: string;
  highlight?: "blue" | "green" | "outline";
}

export function PublicNavbarClient({
  publicLinks,
  accountLinks,
  schoolLogoNode,
  languageNode,
}: {
  publicLinks: NavLinkItem[];
  accountLinks: NavLinkItem[];
  schoolLogoNode: React.ReactNode;
  languageNode: React.ReactNode;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (
        containerRef.current &&
        !containerRef.current.contains(e.target as Node)
      ) {
        setOpen(false);
      }
    }
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handleOutside);
    document.addEventListener("touchstart", handleOutside);
    document.addEventListener("keydown", handleKey);
    return () => {
      document.removeEventListener("mousedown", handleOutside);
      document.removeEventListener("touchstart", handleOutside);
      document.removeEventListener("keydown", handleKey);
    };
  }, [open]);

  function handleBack() {
    if (typeof window !== "undefined" && window.history.length > 1) {
      router.back();
    } else {
      router.push("/");
    }
  }

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-40 shadow-md"
    >
      {/* Top Institutional Utility Bar (matching reference screenshot) */}
      <div className="bg-brand-green-900 text-[11px] text-brand-green-100">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-2 px-4 py-1.5">
          <span className="hidden sm:inline">
            Knowledge is the way to Success · English · Hausa · العربية
          </span>
          <div className="flex flex-wrap items-center gap-2 sm:gap-3 font-medium">
            <Link href="/login/student" className="hover:text-white">
              Student
            </Link>
            <span className="opacity-40">|</span>
            <Link href="/login/parent" className="hover:text-white">
              Parent
            </Link>
            <span className="opacity-40">|</span>
            <Link href="/login/staff" className="hover:text-white">
              Staff
            </Link>
            <span className="opacity-40">|</span>
            <Link href="/admissions" className="font-semibold text-white hover:underline">
              Student Registration
            </Link>
          </div>
        </div>
      </div>

      {/* Main Deep-Green Institutional Header */}
      <div className="bg-brand-green-800 text-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <div className="flex min-w-0 items-center gap-2">
              {pathname !== "/" && (
                <button
                  type="button"
                  onClick={handleBack}
                  aria-label="Go back"
                  className="inline-flex h-9 shrink-0 items-center gap-1 rounded-xl border border-white/25 bg-white/10 px-2.5 text-xs font-semibold text-white transition hover:bg-white/20"
                >
                  <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">Back</span>
                </button>
              )}
              {schoolLogoNode}
            </div>

            <div className="flex shrink-0 items-center gap-2">
              <div className="text-slate-900">{languageNode}</div>
              <button
                type="button"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
                aria-label={open ? "Close menu" : "Open menu"}
                className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/25 bg-white/15 text-white transition hover:bg-white/25"
              >
                {open ? (
                  <X className="h-5 w-5" aria-hidden="true" />
                ) : (
                  <Menu className="h-5 w-5" aria-hidden="true" />
                )}
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Collapsible Dropdown Menu — closes on selection or outside tap */}
      {open && (
        <div className="border-t border-brand-green-700 bg-white shadow-xl">
          <div className="mx-auto max-w-6xl space-y-4 px-4 py-4">
            <nav aria-label="Public Website Menu">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                School Pages
              </p>
              <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3 md:grid-cols-4">
                {publicLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                      pathname === item.href
                        ? "border-brand-green-300 bg-brand-green-50 text-brand-green-900"
                        : "border-slate-100 bg-slate-50/70 text-slate-800 hover:border-brand-blue-200 hover:bg-brand-blue-50 hover:text-brand-blue-900"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </nav>

            <div className="border-t border-slate-100 pt-3">
              <p className="mb-2 text-[11px] font-bold uppercase tracking-wider text-slate-500">
                Portals &amp; Registration
              </p>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-5">
                {accountLinks.map((item) => (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`rounded-xl px-3 py-2 text-center text-xs font-semibold transition sm:text-sm ${
                      item.highlight === "green"
                        ? "bg-brand-green-600 text-white hover:bg-brand-green-700"
                        : item.highlight === "blue"
                        ? "bg-brand-blue-600 text-white hover:bg-brand-blue-700"
                        : "border border-brand-blue-200 bg-white text-brand-blue-900 hover:bg-brand-blue-50"
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </header>
  );
}
