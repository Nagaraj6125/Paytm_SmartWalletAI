import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BellRing,
  CalendarClock,
  CheckCircle2,
  Pause,
  Play,
  Plus,
  ShieldAlert,
  Sparkles,
  Trash2,
  TrendingUp,
} from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { growthApi } from "../../services/api";
import { CATEGORIES, extractErrorMessage, formatINR } from "../../utils/format";

export const SubscriptionsWatchdogPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [name, setName] = useState("");
  const [category, setCategory] = useState("Entertainment");
  const [amount, setAmount] = useState("199");
  const [prevAmount, setPrevAmount] = useState("");
  const [billingDay, setBillingDay] = useState("22");
  const [isUnused, setIsUnused] = useState(false);

  const { data: watchdog, isLoading } = useQuery({
    queryKey: ["customer-watchdog"],
    queryFn: growthApi.getWatchdog,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["customer-watchdog"] });
    queryClient.invalidateQueries({ queryKey: ["customer-safe-to-spend"] });
    queryClient.invalidateQueries({ queryKey: ["customer-growth-hub"] });
  };

  const addMutation = useMutation({
    mutationFn: () =>
      growthApi.addBill({
        name: name.trim(),
        category,
        amount: parseFloat(amount),
        previous_amount: prevAmount.trim() ? parseFloat(prevAmount) : undefined,
        billing_day: parseInt(billingDay, 10) || 1,
        is_unused_flagged: isUnused,
      }),
    onSuccess: () => {
      setName("");
      setPrevAmount("");
      setIsUnused(false);
      invalidate();
      showToast("Recurring bill added to Watchdog & Safe-to-Spend!", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err, "Failed to add bill."), "error"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      growthApi.updateBill(id, payload),
    onSuccess: () => {
      invalidate();
      showToast("Subscription updated.", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err, "Failed to update bill."), "error"),
  });

  const deleteMutation = useMutation({
    mutationFn: (id: string) => growthApi.deleteBill(id),
    onSuccess: () => {
      invalidate();
      showToast("Bill removed.", "info");
    },
    onError: (err) => showToast(extractErrorMessage(err, "Failed to remove bill."), "error"),
  });

  const quickAddSample = (sampleName: string, sampleCat: string, amt: string, prev: string, unused: boolean) => {
    setName(sampleName);
    setCategory(sampleCat);
    setAmount(amt);
    setPrevAmount(prev);
    setBillingDay(String(Math.min(28, new Date().getDate() + 2)));
    setIsUnused(unused);
  };

  const sts = watchdog?.safe_to_spend;
  const toneClasses =
    sts?.runway_status === "EXCEEDED"
      ? "from-rose-600 to-rose-700"
      : sts?.runway_status === "TIGHT"
        ? "from-amber-600 to-orange-600"
        : "from-[#002970] to-[#0070E0]";

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={4} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545]">
          Safe-to-Spend &amp; Silent Drain Watchdog
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          One daily number you can trust, plus automatic warnings for upcoming renewals, unused subscriptions, and sneaky price hikes.
        </p>
      </div>

      {/* Safe-to-Spend Hero */}
      {sts && (
        <div className={`rounded-2xl bg-gradient-to-r ${toneClasses} text-white p-6 shadow-md`}>
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
            <div className="lg:col-span-6 space-y-2">
              <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-white/15 text-xs font-bold">
                <Sparkles className="h-3.5 w-3.5 text-sky-200" />
                <span>
                  Safe-to-Spend Today &bull; {sts.basis === "monthly_budget" ? "Budget Mode" : "Wallet Runway"}
                </span>
              </div>
              <div className="text-3xl sm:text-4xl font-extrabold tracking-tight">
                {formatINR(sts.safe_daily_spend)}
                <span className="text-lg font-semibold text-white/80"> / day</span>
              </div>
              <p className="text-sm text-white/90">{sts.guidance}</p>
            </div>

            <div className="lg:col-span-6 grid grid-cols-2 sm:grid-cols-4 gap-3">
              <div className="rounded-xl bg-white/10 p-3">
                <div className="text-[11px] text-white/75">Available Pool</div>
                <div className="text-sm font-extrabold mt-0.5">{formatINR(sts.available_pool)}</div>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <div className="text-[11px] text-white/75">Upcoming Bills</div>
                <div className="text-sm font-extrabold mt-0.5">-{formatINR(sts.upcoming_bills_total)}</div>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <div className="text-[11px] text-white/75">Weekday / Weekend</div>
                <div className="text-sm font-extrabold mt-0.5">
                  ₹{Number(sts.weekday_allowance).toFixed(0)} / ₹{Number(sts.weekend_allowance).toFixed(0)}
                </div>
              </div>
              <div className="rounded-xl bg-white/10 p-3">
                <div className="text-[11px] text-white/75">Left Today</div>
                <div className="text-sm font-extrabold mt-0.5">{formatINR(sts.left_today)}</div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Alerts Section */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-5 w-5 text-rose-600" />
            <h2 className="font-extrabold text-[#0B2545]">
              Watchdog Alerts ({watchdog?.alerts.length ?? 0})
            </h2>
          </div>
          {Number(watchdog?.potential_monthly_savings ?? 0) > 0 && (
            <span className="px-3 py-1 rounded-full bg-emerald-50 text-emerald-700 text-xs font-extrabold">
              Potential Savings: {formatINR(watchdog?.potential_monthly_savings ?? 0)}/mo
            </span>
          )}
        </div>

        {!watchdog?.alerts?.length ? (
          <div className="rounded-xl bg-emerald-50/70 border border-emerald-200 p-4 flex items-center gap-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-5 w-5 text-emerald-600 shrink-0" />
            <span>All clear! No silent price hikes, unused subscriptions, or urgent renewals detected right now.</span>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {watchdog.alerts.map((al) => (
              <div
                key={al.id}
                className={`rounded-xl border p-4 flex items-start gap-3 ${
                  al.severity === "high"
                    ? "bg-rose-50/70 border-rose-200"
                    : al.severity === "medium"
                      ? "bg-amber-50/70 border-amber-200"
                      : "bg-sky-50/70 border-sky-200"
                }`}
              >
                {al.alert_type === "PRICE_HIKE" || al.alert_type === "AUTO_DETECTED_HIKE" ? (
                  <TrendingUp className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                ) : al.alert_type === "RENEWAL_SOON" ? (
                  <BellRing className="h-5 w-5 text-amber-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-rose-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="text-sm font-extrabold text-[#0B2545]">{al.title}</div>
                  <p className="text-xs text-slate-700 mt-1">{al.message}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Add Bill Form + Tracked List */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4 h-fit">
          <div className="flex items-center gap-2 font-extrabold text-[#0B2545]">
            <Plus className="h-5 w-5 text-[#00BAF2]" />
            <span>Track Recurring Bill / Subscription</span>
          </div>

          {/* Quick Demo Fillers */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => quickAddSample("Music Stream Pro", "Entertainment", "149", "119", false)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200"
            >
              + Price Hike Demo
            </button>
            <button
              type="button"
              onClick={() => quickAddSample("Unused Gym Plan", "Utilities", "999", "", true)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200"
            >
              + Unused Sub Demo
            </button>
            <button
              type="button"
              onClick={() => quickAddSample("Hostel Wi-Fi", "Utilities", "599", "", false)}
              className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-sky-50 text-[#002970] border border-sky-200"
            >
              + Upcoming Bill
            </button>
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              addMutation.mutate();
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Bill / App Name *</label>
              <input
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Netflix, Wi-Fi, Hostel Mess, Gym..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Billing Day (1–28)</label>
                <input
                  type="number"
                  min={1}
                  max={28}
                  value={billingDay}
                  onChange={(e) => setBillingDay(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Current Price (₹)</label>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  required
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Old Price (optional)</label>
                <input
                  type="number"
                  min={1}
                  step="0.01"
                  value={prevAmount}
                  onChange={(e) => setPrevAmount(e.target.value)}
                  placeholder="Detects hike!"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={isUnused}
                onChange={(e) => setIsUnused(e.target.checked)}
                className="rounded border-slate-300"
              />
              <span>Flag as rarely used (tracks savings if paused)</span>
            </label>
            <button
              type="submit"
              disabled={addMutation.isPending}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-sm font-bold"
            >
              {addMutation.isPending ? "Saving..." : "Add to Watchdog"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-extrabold text-[#0B2545] flex items-center gap-2">
              <CalendarClock className="h-5 w-5 text-[#0070E0]" />
              <span>Tracked Bills ({watchdog?.recurring_bills.length ?? 0})</span>
            </h2>
            <span className="text-xs font-bold text-slate-600">
              Active Total: {formatINR(watchdog?.total_active_monthly_bills ?? 0)}/mo
            </span>
          </div>

          {!watchdog?.recurring_bills?.length ? (
            <EmptyState
              icon={CalendarClock}
              title="No recurring bills tracked yet"
              description="Use one of the quick demo buttons on the left to see upcoming renewal alerts, silent price-hike flags, and live Safe-to-Spend math!"
            />
          ) : (
            watchdog.recurring_bills.map((b) => (
              <div
                key={b.id}
                className={`bg-white rounded-2xl border p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  b.status === "ACTIVE" ? "border-slate-200" : "border-slate-100 opacity-70"
                }`}
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-[#0B2545]">{b.name}</span>
                    <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-600">
                      {b.category}
                    </span>
                    {b.due_soon && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                        Due in {b.days_until_due}d
                      </span>
                    )}
                    {Number(b.price_hike_amount) > 0 && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-700">
                        +{b.price_hike_pct}% HIKE
                      </span>
                    )}
                    {b.status !== "ACTIVE" && (
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-slate-200 text-slate-600">
                        {b.status}
                      </span>
                    )}
                  </div>
                  <div className="text-xs text-slate-500 mt-1">
                    <strong className="text-[#0B2545]">{formatINR(b.amount)}/mo</strong>
                    {b.previous_amount && ` (was ${formatINR(b.previous_amount)})`} &bull; Day {b.billing_day}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() =>
                      updateMutation.mutate({
                        id: b.id,
                        payload: { status: b.status === "ACTIVE" ? "PAUSED" : "ACTIVE" },
                      })
                    }
                    className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                  >
                    {b.status === "ACTIVE" ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                    <span>{b.status === "ACTIVE" ? "Pause" : "Resume"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteMutation.mutate(b.id)}
                    className="p-2 rounded-xl border border-rose-200 text-rose-600 hover:bg-rose-50"
                    aria-label={`Remove ${b.name}`}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
