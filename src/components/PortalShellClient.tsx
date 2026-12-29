"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Award,
  BookOpen,
  Briefcase,
  ClipboardList,
  CreditCard,
  FileText,
  Globe,
  GraduationCap,
  Home,
  LayoutDashboard,
  LogOut,
  Menu,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";

export type PortalIconKey =
  | "dashboard"
  | "home"
  | "chat"
  | "users"
  | "book"
  | "file"
  | "card"
  | "briefcase"
  | "award"
  | "globe"
  | "shield"
  | "cap"
  | "clipboard"
  | "settings";

export interface PortalMenuItem {
  href: string;
  label: string;
  iconKey: PortalIconKey;
  group?: string;
}

const ICON_MAP: Record<
  PortalIconKey,
  React.ComponentType<{ className?: string }>
> = {
  dashboard: LayoutDashboard,
  home: Home,
  chat: MessageSquare,
  users: Users,
  book: BookOpen,
  file: FileText,
  card: CreditCard,
  briefcase: Briefcase,
  award: Award,
  globe: Globe,
  shield: ShieldCheck,
  cap: GraduationCap,
  clipboard: ClipboardList,
  settings: Settings,
};

export function PortalShellClient({
  schoolName,
  roleBadge,
  fullName,
  homeHref,
  logoutLabel,
  menuItems,
  logoNode,
  languageNode,
  children,
}: {
  schoolName: string;
  roleBadge: string;
  fullName: string;
  homeHref: string;
  logoutLabel: string;
  menuItems: PortalMenuItem[];
  logoNode: React.ReactNode;
  languageNode: React.ReactNode;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    function handleOutside(e: MouseEvent | TouchEvent) {
      if (drawerRef.current && !drawerRef.current.contains(e.target as Node)) {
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
    <div className="min-h-screen bg-slate-50/80">
      {/* Top Bar with ☰ Menu Button */}
      <header className="sticky top-0 z-40 bg-brand-green-800 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-2.5">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setOpen((v) => !v)}
              aria-expanded={open}
              aria-label={open ? "Close menu" : "Open menu"}
              className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white transition hover:bg-white/25"
            >
              {open ? (
                <X className="h-5 w-5" aria-hidden="true" />
              ) : (
                <Menu className="h-5 w-5" aria-hidden="true" />
              )}
            </button>

            <Link href={homeHref} className="flex items-center gap-2.5">
              {logoNode}
              <div className="leading-tight">
                <p className="text-sm font-bold tracking-wide uppercase sm:text-base">
                  {schoolName}
                </p>
                <p className="text-[11px] font-medium text-brand-green-100">
                  {roleBadge}
                </p>
              </div>
            </Link>
          </div>

          <div className="flex items-center gap-2.5 text-xs sm:text-sm">
            <div className="hidden text-slate-900 sm:block">{languageNode}</div>
            <span className="hidden text-brand-green-100 lg:inline">
              <strong className="text-white">{fullName}</strong>
            </span>
            <form action="/api/auth/logout" method="POST">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-white/15 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-white/25"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{logoutLabel}</span>
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Slide-out Drawer Menu (closes on choice or outside tap) */}
      {open && (
        <div className="fixed inset-0 z-50 bg-slate-900/40 backdrop-blur-[1px]">
          <div
            ref={drawerRef}
            className="flex h-full w-72 max-w-[85vw] flex-col bg-white shadow-2xl"
          >
            <div className="flex items-center justify-between bg-brand-green-800 px-4 py-3.5 text-white">
              <div className="min-w-0">
                <p className="truncate text-sm font-bold">{fullName}</p>
                <p className="truncate text-[11px] text-brand-green-100">
                  {roleBadge}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label="Close menu"
                className="rounded-lg bg-white/15 p-1.5 hover:bg-white/25"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="border-b border-slate-100 px-4 py-2 sm:hidden">
              {languageNode}
            </div>

            <nav
              aria-label="Portal Menu"
              className="flex-1 divide-y divide-slate-100 overflow-y-auto"
            >
              {menuItems.map((item) => {
                const Icon = ICON_MAP[item.iconKey] ?? LayoutDashboard;
                return (
                  <Link
                    key={item.href + item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className="flex items-center gap-3 px-4 py-3 text-sm font-semibold text-slate-800 transition hover:bg-brand-blue-50 hover:text-brand-blue-900"
                  >
                    <Icon
                      className="h-4 w-4 shrink-0 text-brand-green-700"
                      aria-hidden="true"
                    />
                    <span className="truncate">{item.label}</span>
                  </Link>
                );
              })}
            </nav>

            <div className="border-t border-slate-200 p-3">
              <form action="/api/auth/logout" method="POST">
                <button
                  type="submit"
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-red-50 px-3 py-2.5 text-sm font-semibold text-red-700 transition hover:bg-red-100"
                >
                  <LogOut className="h-4 w-4" aria-hidden="true" />
                  {logoutLabel}
                </button>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Full-width responsive workspace */}
      <main className="mx-auto max-w-7xl px-4 py-6">{children}</main>
    </div>
  );
}
