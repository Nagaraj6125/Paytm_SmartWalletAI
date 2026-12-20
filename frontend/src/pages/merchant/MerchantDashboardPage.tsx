import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  Flame,
  IndianRupee,
  Receipt,
  Repeat,
  Store,
  Tag,
  Users,
  Zap,
} from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { merchantApi } from "../../services/api";
import { formatDateTime, formatINR } from "../../utils/format";

export const MerchantDashboardPage: React.FC = () => {
  const { data: profile } = useQuery({
    queryKey: ["merchant-profile"],
    queryFn: merchantApi.getProfile,
  });

  const { data: analytics, isLoading } = useQuery({
    queryKey: ["merchant-analytics"],
    queryFn: () => merchantApi.getAnalytics(),
  });

  const { data: txData } = useQuery({
    queryKey: ["merchant-recent-tx"],
    queryFn: () => merchantApi.listTransactions(),
  });

  const recentTx = (txData?.items || []).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545]">
            {profile?.business_name || "Merchant Dashboard"}
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            {profile?.business_category} &bull; Live simulated revenue, customer retention &amp; offer analytics.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/merchant/live-studio"
            className="px-4 py-2.5 rounded-xl bg-[#002970] text-white text-sm font-semibold shadow-2xs flex items-center gap-2 hover:bg-[#003a99]"
          >
            <Flame className="h-4 w-4 text-[#00BAF2]" />
            <span>Auction &amp; Crowd-Drop</span>
          </Link>
          <Link
            to="/merchant/growth"
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#002970] hover:bg-slate-50 flex items-center gap-2"
          >
            <Zap className="h-4 w-4 text-[#0070E0]" />
            <span>Growth Studio</span>
          </Link>
          <Link
            to="/merchant/offers"
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#002970] hover:bg-sky-50 flex items-center gap-2"
          >
            <Tag className="h-4 w-4" />
            <span>Manage Offers</span>
          </Link>
          <Link
            to="/merchant/analytics"
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#002970] hover:bg-sky-50 flex items-center gap-2"
          >
            <BarChart3 className="h-4 w-4" />
            <span>Deep Analytics</span>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
          <StatCard
            label="Simulated Revenue"
            value={formatINR(analytics?.total_revenue ?? 0)}
            subtitle={`${analytics?.transaction_count ?? 0} completed orders`}
            icon={IndianRupee}
            tone="primary"
          />
          <StatCard
            label="Avg Ticket (ATV)"
            value={formatINR(analytics?.average_transaction_amount ?? 0)}
            subtitle="Per customer payment"
            icon={Receipt}
          />
          <StatCard
            label="Unique Customers"
            value={String(analytics?.unique_customers ?? 0)}
            subtitle="Verified buyers"
            icon={Users}
          />
          <StatCard
            label="Repeat Customers"
            value={String(analytics?.repeat_customers ?? 0)}
            subtitle={`${analytics?.repeat_rate_pct ?? 0}% repeat rate`}
            icon={Repeat}
            tone="success"
          />
          <StatCard
            label="Active Offers"
            value={String(analytics?.active_offers_count ?? 0)}
            subtitle={`${analytics?.total_offer_redemptions ?? 0} redemptions`}
            icon={Tag}
          />
        </div>
      )}

      {/* Insights */}
      {analytics?.insights?.length ? (
        <div className="bg-sky-50/70 rounded-2xl border border-sky-200 p-5">
          <div className="text-xs font-bold uppercase tracking-wider text-[#0070E0] mb-2">
            Live Business Insights
          </div>
          <ul className="space-y-1.5 text-sm text-[#0B2545]">
            {analytics.insights.map((ins, i) => (
              <li key={i}>&bull; {ins}</li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="font-bold text-[#0B2545] mb-4">Daily Revenue Trend</h2>
          {!analytics?.daily_revenue?.length ? (
            <EmptyState
              icon={Store}
              title="No revenue yet"
              description="When customers pay your business from their Demo Wallet, daily revenue updates here."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.daily_revenue}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} />
                  <Tooltip formatter={(val: number) => formatINR(val)} />
                  <Bar dataKey="revenue" fill="#00BAF2" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="font-bold text-[#0B2545] mb-4">Recent Customer Payments</h2>
          {recentTx.length === 0 ? (
            <EmptyState
              icon={Receipt}
              title="No customer payments received yet"
              description="Create an attractive offer to encourage customer payments."
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTx.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                  <div>
                    <div className="text-sm font-bold text-[#0B2545]">
                      {tx.customer_name || "Customer"} &bull; {tx.category}
                    </div>
                    <div className="text-xs text-slate-500">
                      {tx.reference_code} &bull; {formatDateTime(tx.created_at)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-extrabold text-emerald-600">
                      +{formatINR(tx.amount)}
                    </div>
                    <span className="text-[10px] font-bold text-slate-500">{tx.status}</span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
