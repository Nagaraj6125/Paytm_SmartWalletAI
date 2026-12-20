import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BarChart3 } from "lucide-react";
import {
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
import { CardSkeleton } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { merchantApi } from "../../services/api";
import { CATEGORY_COLORS, formatINR } from "../../utils/format";

export const MerchantAnalyticsPage: React.FC = () => {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const params: Record<string, string> = {};
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;

  const { data, isLoading } = useQuery({
    queryKey: ["merchant-analytics-deep", params],
    queryFn: () => merchantApi.getAnalytics(params),
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B2545]">Merchant Business Analytics</h1>
          <p className="text-sm text-slate-500 mt-1">
            Scoped strictly to your merchant profile&apos;s completed transactions and offers.
          </p>
        </div>
        <div className="flex gap-2">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
          />
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : !data || data.transaction_count === 0 ? (
        <EmptyState
          icon={BarChart3}
          title="No merchant transactions found"
          description="Once verified customers complete payments to your store, revenue and customer segment charts appear here."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <StatCard label="Total Revenue" value={formatINR(data.total_revenue)} tone="primary" />
            <StatCard label="Transactions" value={String(data.transaction_count)} />
            <StatCard
              label="Average Order Value"
              value={formatINR(data.average_transaction_amount)}
            />
            <StatCard
              label="Repeat Buyer Rate"
              value={`${data.repeat_rate_pct}%`}
              subtitle={`${data.repeat_customers} repeat / ${data.unique_customers} unique`}
              tone="success"
            />
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-bold text-[#0B2545] mb-4">Monthly Revenue Trend</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={data.monthly_revenue}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                    <XAxis dataKey="month" tick={{ fontSize: 12 }} />
                    <YAxis tick={{ fontSize: 12 }} />
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                    <Bar dataKey="revenue" fill="#002970" radius={[8, 8, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-bold text-[#0B2545] mb-4">Customer Segment Mix</h2>
              <div className="h-64">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={data.customer_segment_summary}
                      dataKey="revenue"
                      nameKey="segment"
                      innerRadius={52}
                      outerRadius={88}
                    >
                      {data.customer_segment_summary.map((s, idx) => (
                        <Cell
                          key={s.segment}
                          fill={["#002970", "#00BAF2", "#10B981", "#F59E0B"][idx % 4]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(val: number) => formatINR(val)} />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-bold text-[#0B2545] mb-3">Popular Payment Categories</h2>
              <div className="space-y-3">
                {data.popular_categories.map((c) => (
                  <div key={c.category} className="flex items-center justify-between text-sm">
                    <span className="font-semibold flex items-center gap-2">
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: CATEGORY_COLORS[c.category] || "#0070E0" }}
                      />
                      {c.category} ({c.transactions} txns)
                    </span>
                    <span className="font-bold text-[#002970]">{formatINR(c.revenue)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 p-6">
              <h2 className="font-bold text-[#0B2545] mb-3">Offer Performance</h2>
              {data.offer_performance.length === 0 ? (
                <p className="text-sm text-slate-500">No offers created yet.</p>
              ) : (
                <div className="space-y-2.5 text-sm">
                  {data.offer_performance.map((o) => (
                    <div
                      key={o.offer_id}
                      className="flex items-center justify-between border-b border-slate-100 pb-2"
                    >
                      <div>
                        <div className="font-bold text-[#0B2545]">{o.title}</div>
                        <div className="text-xs text-slate-500">
                          {o.discount_percentage}% OFF &bull; {o.is_active ? "Active" : "Inactive"}
                        </div>
                      </div>
                      <span className="font-extrabold text-[#0070E0]">
                        {o.redemption_count} redemptions
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};
