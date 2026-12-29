"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Menu, X } from "lucide-react";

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
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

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

  return (
    <header
      ref={containerRef}
      className="sticky top-0 z-40 border-b border-brand-blue-100 bg-white/95 backdrop-blur"
    >
      <div className="mx-auto max-w-6xl px-4 py-3">
        <div className="flex items-center justify-between gap-3">
          {schoolLogoNode}

          <div className="flex items-center gap-2">
            {languageNode}
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-brand-blue-200 bg-brand-blue-50 text-brand-blue-900 transition hover:bg-brand-blue-100"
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

      {/* Collapsible Dropdown Menu — closes on selection or outside tap */}
      {open && (
        <div className="border-t border-brand-blue-100 bg-white shadow-lg">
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
                    className="rounded-xl border border-slate-100 bg-slate-50/70 px-3 py-2 text-xs font-semibold text-slate-800 transition hover:border-brand-blue-200 hover:bg-brand-blue-50 hover:text-brand-blue-900 sm:text-sm"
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
