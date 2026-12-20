import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import {
  ArrowRight,
  Gift,
  PlusCircle,
  ReceiptText,
  Send,
  Sparkles,
  Target,
  Wallet as WalletIcon,
} from "lucide-react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
} from "recharts";
import { EmptyState } from "../../components/ui/EmptyState";
import { FormattedText } from "../../components/ui/FormattedText";
import { CardSkeleton, PanelSkeleton } from "../../components/ui/Skeleton";
import { StatCard } from "../../components/ui/StatCard";
import { useAuth } from "../../contexts/AuthContext";
import { customerApi, growthApi } from "../../services/api";
import { CATEGORY_COLORS, formatDateTime, formatINR } from "../../utils/format";

export const CustomerDashboardPage: React.FC = () => {
  const { user } = useAuth();

  const { data: wallet, isLoading: wLoading } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });

  const { data: analytics, isLoading: aLoading } = useQuery({
    queryKey: ["customer-analytics"],
    queryFn: () => customerApi.getAnalytics(),
  });

  const { data: txData } = useQuery({
    queryKey: ["customer-recent-tx"],
    queryFn: () => customerApi.listTransactions(),
  });

  const { data: offers } = useQuery({
    queryKey: ["recommended-offers"],
    queryFn: customerApi.getRecommendedOffers,
  });

  const { data: aiInsight } = useQuery({
    queryKey: ["customer-ai-preview", analytics?.transaction_count],
    queryFn: () => customerApi.askAI("Where did I spend the most?"),
    enabled: !!analytics,
  });

  const { data: safeSpend } = useQuery({
    queryKey: ["customer-safe-to-spend"],
    queryFn: growthApi.getSafeToSpend,
  });

  const isLoading = wLoading || aLoading;
  const recentTx = (txData?.items || []).slice(0, 6);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545]">
            Welcome, {user?.full_name}!
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Your live simulated Demo Wallet overview and AI-powered spending intelligence.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link
            to="/customer/add-money"
            className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-sm font-semibold text-[#002970] hover:bg-sky-50 flex items-center gap-2"
          >
            <PlusCircle className="h-4 w-4 text-[#00BAF2]" />
            <span>Add Demo Money</span>
          </Link>
          <Link
            to="/customer/pay"
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-sm font-semibold shadow-sm hover:opacity-95 flex items-center gap-2"
          >
            <Send className="h-4 w-4" />
            <span>Add Spending / Pay</span>
          </Link>
        </div>
      </div>

      {isLoading ? (
        <CardSkeleton count={4} />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <StatCard
            label="Demo Wallet Balance"
            value={formatINR(wallet?.balance ?? 0)}
            subtitle="Simulated INR balance"
            icon={WalletIcon}
            tone="primary"
          />
          <StatCard
            label="Monthly Spending"
            value={formatINR(analytics?.monthly_spending ?? 0)}
            subtitle={
              analytics?.mom_change_pct
                ? `${analytics.mom_change_pct > 0 ? "+" : ""}${analytics.mom_change_pct}% vs last month`
                : "Current month payments"
            }
            icon={ReceiptText}
          />
          <StatCard
            label="Completed Payments"
            value={String(analytics?.transaction_count ?? 0)}
            subtitle={`Avg ticket ${formatINR(analytics?.average_transaction_amount ?? 0)}`}
            icon={Send}
          />
          <StatCard
            label="Remaining Budget"
            value={
              analytics?.remaining_budget !== null && analytics?.remaining_budget !== undefined
                ? formatINR(analytics.remaining_budget)
                : "Not Set"
            }
            subtitle={
              analytics?.monthly_budget
                ? `${analytics.budget_utilization_pct ?? 0}% of ${formatINR(analytics.monthly_budget)} used`
                : "Set a monthly target in Budgets"
            }
            icon={Target}
            tone={
              analytics?.remaining_budget !== null &&
              analytics?.remaining_budget !== undefined &&
              analytics.remaining_budget < 0
                ? "danger"
                : "success"
            }
          />
        </div>
      )}

      {/* Safe-to-Spend Today Runway Strip */}
      {safeSpend && (
        <div className="rounded-2xl bg-[#F4FBF7] border border-emerald-200/90 border-l-4 border-l-emerald-600 p-5 flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <div className="text-xs font-semibold text-emerald-700">
              Safe-to-Spend Today &bull; {safeSpend.days_remaining_in_month} days left this month
            </div>
            <div className="text-2xl sm:text-3xl font-bold text-[#111827] mt-0.5 tabular-nums">
              {formatINR(safeSpend.safe_daily_spend)}
              <span className="text-sm font-medium text-stone-500"> / day</span>
              <span className="ml-2.5 inline-block px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800 text-[10px] font-semibold uppercase align-middle">
                {safeSpend.runway_status}
              </span>
            </div>
            <p className="text-xs text-stone-600 mt-1">{safeSpend.guidance}</p>
          </div>
          <div className="flex flex-wrap gap-2 shrink-0">
            <Link
              to="/customer/live-deals"
              className="px-3.5 py-2 rounded-lg bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700"
            >
              Auction &amp; Crowd-Drop
            </Link>
            <Link
              to="/customer/watchdog"
              className="px-3.5 py-2 rounded-lg bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-50"
            >
              Bills &amp; Watchdog
            </Link>
            <Link
              to="/customer/rewards"
              className="px-3.5 py-2 rounded-lg bg-white border border-amber-200 text-amber-800 text-xs font-semibold hover:bg-amber-50"
            >
              Flash Deals &amp; Treats
            </Link>
          </div>
        </div>
      )}

      {/* AI Spending Insight Banner */}
      {aiInsight && (
        <div className="bg-[#F8F6FF] rounded-2xl border border-violet-200/80 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="p-2.5 rounded-xl bg-violet-700 text-white shrink-0">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <div className="text-xs font-semibold text-violet-700">
                SmartWallet AI Insight &bull; {aiInsight.engine}
              </div>
              <p className="text-sm text-stone-700 mt-1">
                <FormattedText text={aiInsight.answer} />
              </p>
            </div>
          </div>
          <Link
            to="/customer/ai-assistant"
            className="shrink-0 px-4 py-2 rounded-xl bg-white border border-violet-200 text-xs font-semibold text-violet-800 hover:bg-violet-50 flex items-center gap-1.5"
          >
            <span>Ask AI Assistant</span>
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Category Breakdown */}
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#0B2545]">Spending by Category</h2>
            <Link to="/customer/analytics" className="text-xs font-semibold text-[#0070E0] hover:underline">
              Full Analytics →
            </Link>
          </div>
          {aLoading ? (
            <PanelSkeleton />
          ) : !analytics?.category_breakdown?.length ? (
            <EmptyState
              icon={WalletIcon}
              title="No spending activity yet"
              description="Top up your Demo Wallet and pay a registered merchant to see live category charts."
            />
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={analytics.category_breakdown}
                    dataKey="total_amount"
                    nameKey="category"
                    innerRadius={52}
                    outerRadius={86}
                    paddingAngle={3}
                  >
                    {analytics.category_breakdown.map((entry) => (
                      <Cell
                        key={entry.category}
                        fill={CATEGORY_COLORS[entry.category] || "#0070E0"}
                      />
                    ))}
                  </Pie>
                  <Tooltip formatter={(val: number) => formatINR(val)} />
                </PieChart>
              </ResponsiveContainer>
              <div className="flex flex-wrap gap-3 justify-center mt-2">
                {analytics.category_breakdown.map((c) => (
                  <span key={c.category} className="text-xs font-medium text-slate-600 flex items-center gap-1.5">
                    <span
                      className="h-2.5 w-2.5 rounded-full"
                      style={{ backgroundColor: CATEGORY_COLORS[c.category] || "#0070E0" }}
                    />
                    {c.category} ({c.share_pct}%)
                  </span>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Recent Transactions */}
        <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-bold text-[#0B2545]">Recent Activity</h2>
            <Link to="/customer/transactions" className="text-xs font-semibold text-[#0070E0] hover:underline">
              View All →
            </Link>
          </div>
          {recentTx.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title="No transactions yet"
              description="Your wallet starts at ₹0.00. Add simulated funds or pay a merchant to get started."
              action={
                <Link
                  to="/customer/add-money"
                  className="px-4 py-2 rounded-xl bg-[#002970] text-white text-xs font-bold"
                >
                  Add Demo Money
                </Link>
              }
            />
          ) : (
            <div className="divide-y divide-slate-100">
              {recentTx.map((tx) => (
                <div key={tx.id} className="py-3 flex items-center justify-between gap-4">
                  <div className="min-w-0">
                    <div className="text-sm font-semibold text-[#0B2545] truncate">
                      {tx.merchant_name || tx.description || tx.transaction_type}
                    </div>
                    <div className="text-xs text-slate-500">
                      {tx.reference_code} &bull; {tx.category} &bull; {formatDateTime(tx.created_at)}
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div
                      className={`text-sm font-bold ${
                        tx.transaction_type === "TOPUP" ? "text-emerald-600" : "text-[#0B2545]"
                      }`}
                    >
                      {tx.transaction_type === "TOPUP" ? "+" : "-"}
                      {formatINR(tx.amount)}
                    </div>
                    <span className="inline-block text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700">
                      {tx.status}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Recommended Offers Preview */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-[#00BAF2]" />
            <h2 className="font-bold text-[#0B2545]">Personalized Offers For You</h2>
          </div>
          <Link to="/customer/offers" className="text-xs font-semibold text-[#0070E0] hover:underline">
            Explore Offers →
          </Link>
        </div>

        {!offers?.length ? (
          <EmptyState
            icon={Gift}
            title="No active merchant offers available"
            description="When registered merchants publish promotional offers, matched deals appear here."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {offers.slice(0, 3).map((off) => (
              <div
                key={off.id}
                className="rounded-xl border border-sky-100 bg-sky-50/40 p-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F7FF] text-[#002970] text-xs font-extrabold">
                      {Number(off.discount_percentage)}% OFF
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      Score {off.relevance_score}/100
                    </span>
                  </div>
                  <h3 className="font-bold text-sm text-[#0B2545] mt-2.5">{off.title}</h3>
                  <p className="text-xs font-semibold text-[#0070E0] mt-0.5">
                    {off.merchant_name} &bull; {off.category}
                  </p>
                  <p className="text-xs text-slate-600 mt-2">{off.why_recommended}</p>
                </div>
                <Link
                  to="/customer/offers"
                  className="mt-3 text-xs font-bold text-[#002970] hover:underline"
                >
                  View Details →
                </Link>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
