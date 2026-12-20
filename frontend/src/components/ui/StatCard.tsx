import React from "react";
import type { LucideIcon } from "lucide-react";

interface StatCardProps {
  label: string;
  value: string;
  subtitle?: string;
  icon?: LucideIcon;
  tone?: "default" | "primary" | "success" | "warning" | "danger";
}

export const StatCard: React.FC<StatCardProps> = ({
  label,
  value,
  subtitle,
  icon: Icon,
  tone = "default",
}) => {
  const cardBg =
    tone === "primary"
      ? "bg-[#F8FAFF] border-indigo-200/80"
      : tone === "success"
        ? "bg-[#F4FBF7] border-emerald-200/80"
        : tone === "warning"
          ? "bg-[#FFFBF2] border-amber-200/80"
          : tone === "danger"
            ? "bg-[#FFF5F5] border-rose-200/80"
            : "bg-white border-[#E7E5E0]";

  const valueTone =
    tone === "success"
      ? "text-emerald-800"
      : tone === "warning"
        ? "text-amber-800"
        : tone === "danger"
          ? "text-rose-700"
          : tone === "primary"
            ? "text-[#1E3A8A]"
            : "text-[#111827]";

  const iconTone =
    tone === "success"
      ? "bg-emerald-100 text-emerald-700"
      : tone === "warning"
        ? "bg-amber-100 text-amber-700"
        : tone === "danger"
          ? "bg-rose-100 text-rose-700"
          : tone === "primary"
            ? "bg-[#1E3A8A] text-white"
            : "bg-stone-100 text-stone-600";

  return (
    <div
      className={`rounded-2xl border p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03)] hover:shadow-[0_6px_16px_-10px_rgba(17,24,39,0.12)] hover:-translate-y-0.5 transition-all ${cardBg}`}
    >
      <div className="flex items-start justify-between gap-2.5">
        <span className="text-xs font-medium text-stone-500">{label}</span>
        {Icon && (
          <div className={`p-2 rounded-lg shrink-0 ${iconTone}`}>
            <Icon className="h-4 w-4" />
          </div>
        )}
      </div>
      <div className={`text-2xl font-bold mt-2.5 tracking-tight tabular-nums ${valueTone}`}>
        {value}
      </div>
      {subtitle && <p className="text-xs text-stone-500 mt-1.5 leading-snug">{subtitle}</p>}
    </div>
  );
};
