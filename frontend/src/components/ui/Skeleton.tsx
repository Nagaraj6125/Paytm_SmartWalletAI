import React from "react";

export const CardSkeleton: React.FC<{ count?: number }> = ({ count = 4 }) => (
  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
    {Array.from({ length: count }).map((_, i) => (
      <div key={i} className="bg-white rounded-2xl border border-slate-200 p-5 h-28">
        <div className="h-3 bg-slate-200 rounded w-1/2 mb-4" />
        <div className="h-6 bg-slate-200 rounded w-2/3 mb-2" />
        <div className="h-2.5 bg-slate-100 rounded w-1/3" />
      </div>
    ))}
  </div>
);

export const PanelSkeleton: React.FC = () => (
  <div className="bg-white rounded-2xl border border-slate-200 p-6 h-72 animate-pulse">
    <div className="h-4 bg-slate-200 rounded w-1/3 mb-6" />
    <div className="h-48 bg-slate-100 rounded-xl w-full" />
  </div>
);
