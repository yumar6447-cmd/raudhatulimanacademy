import Link from "next/link";
import type { LucideIcon } from "lucide-react";

export interface DashboardGridItem {
  href: string;
  label: string;
  description?: string;
  icon: LucideIcon;
  tone?: "blue" | "green" | "amber" | "indigo" | "slate";
}

const TONE_CLASSES: Record<
  NonNullable<DashboardGridItem["tone"]>,
  { card: string; iconWrap: string; title: string }
> = {
  blue: {
    card: "border-brand-blue-100 hover:border-brand-blue-300",
    iconWrap: "bg-brand-blue-50 text-brand-blue-700",
    title: "text-brand-blue-900",
  },
  green: {
    card: "border-brand-green-100 hover:border-brand-green-300",
    iconWrap: "bg-brand-green-50 text-brand-green-700",
    title: "text-brand-green-900",
  },
  amber: {
    card: "border-amber-100 hover:border-amber-300",
    iconWrap: "bg-amber-50 text-amber-700",
    title: "text-amber-900",
  },
  indigo: {
    card: "border-indigo-100 hover:border-indigo-300",
    iconWrap: "bg-indigo-50 text-indigo-700",
    title: "text-indigo-900",
  },
  slate: {
    card: "border-slate-200 hover:border-slate-300",
    iconWrap: "bg-slate-100 text-slate-700",
    title: "text-slate-900",
  },
};

export function DashboardIconGrid({
  items,
  columns = 4,
}: {
  items: DashboardGridItem[];
  columns?: 3 | 4;
}) {
  const gridCols =
    columns === 3
      ? "grid-cols-2 md:grid-cols-3"
      : "grid-cols-2 md:grid-cols-3 lg:grid-cols-4";

  return (
    <div className={`grid gap-3 sm:gap-4 ${gridCols}`}>
      {items.map((item) => {
        const Icon = item.icon;
        const tone = TONE_CLASSES[item.tone ?? "blue"];
        return (
          <Link
            key={item.href + item.label}
            href={item.href}
            className={`group flex flex-col items-center rounded-2xl border bg-white p-4 text-center shadow-sm transition hover:-translate-y-0.5 hover:shadow-md sm:p-5 ${tone.card}`}
          >
            <div
              className={`flex h-12 w-12 items-center justify-center rounded-2xl transition group-hover:scale-105 ${tone.iconWrap}`}
            >
              <Icon className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className={`mt-3 text-xs font-bold sm:text-sm ${tone.title}`}>
              {item.label}
            </h3>
            {item.description && (
              <p className="mt-1 hidden text-[11px] text-slate-500 sm:block">
                {item.description}
              </p>
            )}
          </Link>
        );
      })}
    </div>
  );
}
