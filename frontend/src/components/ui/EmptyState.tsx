import React from "react";
import type { LucideIcon } from "lucide-react";

interface EmptyStateProps {
  icon: LucideIcon;
  title: string;
  description: string;
  action?: React.ReactNode;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon: Icon, title, description, action }) => (
  <div className="bg-white rounded-2xl border border-dashed border-slate-300 p-8 text-center flex flex-col items-center justify-center">
    <div className="h-12 w-12 rounded-2xl bg-sky-50 text-[#0070E0] flex items-center justify-center mb-3">
      <Icon className="h-6 w-6" />
    </div>
    <h3 className="text-base font-bold text-[#0B2545]">{title}</h3>
    <p className="text-sm text-slate-500 max-w-md mt-1">{description}</p>
    {action && <div className="mt-4">{action}</div>}
  </div>
);
