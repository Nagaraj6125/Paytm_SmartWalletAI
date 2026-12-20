import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BarChart3, TrendingUp } from "lucide-react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton, PanelSkeleton } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { customerApi } from "../../services/api";
import { CATEGORIES, CATEGORY_COLORS, formatINR } from "../../utils/format";

export const SpendingAnalyticsPage: React.FC = () => {
  const [month, setMonth] = useState("");
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("COMPLETED");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const params: Record<string, string> = {};
  if (month) params.month = month;
  if (category !== "ALL") params.category = category;
  if (status) params.status = status;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;

  const { data, isLoading } = useQuery({
    queryKey: ["customer-analytics-filtered", params],
    queryFn: () => customerApi.getAnalytics(params),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Spending Analytics</h1>
        <p className="text-sm text-slate-500 mt-1">
          Calculated live from your authenticated transaction records. Updates automatically with filters.
        </p>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Month</label>
          <input
            type="month"
            value={month}
            onChange={(e) => setMonth(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="ALL">All Categories</option>
            {CATEGORIES.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
          >
            <option value="COMPLETED">Completed</option>
            <option value="ALL">All</option>
            <option value="FAILED">Failed</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">From</label>
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
        <div>
          <label className="block text-[11px] font-bold uppercase text-slate-500 mb-1">To</label>
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : !data || data.transaction_count === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No spending records for the selected filters"
          description="Make a simulated merchant payment or widen your date/category filters."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard
              label="Filtered Total Spend"
              value={formatINR(data.total_spending)}
              subtitle={`${data.transaction_count} transactions`}
              icon={BarChart3}
              tone="primary"
            />
            <StatCard
              label="Weekly Spend (7d)"
              value={formatINR(data.weekly_spending)}
              subtitle={`Monthly: ${formatINR(data.monthly_spending)}`}
              icon={TrendingUp}
            />
            <StatCard
              label="Average Payment"
              value={formatINR(data.average_transaction_amount)}
              subtitle={`MoM Change: ${data.mom_change_pct > 0 ? "+" : ""}${data.mom_change_pct}%`}
            />
            <StatCard
              label="Top Category"
              value={data.highest_spending_category || "None"}
              subtitle={
                data.budget_utilization_pct !== null && data.budget_utilization_pct !== undefined
                  ? `Budget Used: ${data.budget_utilization_pct}%`
                  : "Set a budget to track utilization"
              }
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-bold text-[#0B2545] mb-4">Daily Spending Trend</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={data.daily_trend}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                    <YAxis tick={{ fontSize: 11 }} />
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                    <Area
                      type="monotone"
                      dataKey="amount"
                      stroke="#002970"
                      fill="#00BAF2"
                      fillOpacity={0.2}
                      strokeWidth={2.5}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-bold text-[#0B2545] mb-4">Category Distribution</h2>
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.category_breakdown}
                      dataKey="total_amount"
                      nameKey="category"
                      innerRadius={55}
                      outerRadius={95}
                      paddingAngle={3}
                    >
                      {data.category_breakdown.map((entry) => (
                        <Cell
                          key={entry.category}
                          fill={CATEGORY_COLORS[entry.category] || "#0070E0"}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-bold text-[#0B2545] mb-4">Monthly Spending Comparison</h2>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={data.monthly_trend}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                  <YAxis tick={{ fontSize: 12 }} />
                  <Tooltip formatter={(val: number) => formatINR(val)} />
                  <Bar dataKey="amount" fill="#002970" radius={[8, 8, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {data.unusual_indicators.length > 0 && (
            <div className="bg-amber-50/70 rounded-2xl border border-amber-200 p-6">
              <div className="flex items-center gap-2 text-amber-900 font-bold mb-3">
                <AlertTriangle className="h-5 w-5 text-amber-600" />
                <span>Unusual Spending Indicators (Informational Only)</span>
              </div>
              <div className="space-y-2.5">
                {data.unusual_indicators.map((item) => (
                  <div
                    key={item.transaction_id}
                    className="bg-white rounded-xl border border-amber-200 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-sm"
                  >
                    <div>
                      <span className="font-bold text-[#0B2545]">
                        {item.reference_code} &bull; {item.category}
                      </span>
                      <p className="text-xs text-slate-600 mt-0.5">{item.note}</p>
                    </div>
                    <span className="font-extrabold text-amber-700">{formatINR(item.amount)}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
};
