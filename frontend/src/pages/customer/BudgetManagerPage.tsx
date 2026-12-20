import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Target } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { customerApi } from "../../services/api";
import { CATEGORIES, extractErrorMessage, formatINR, getCurrentMonthKey } from "../../utils/format";

export const BudgetManagerPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [monthKey, setMonthKey] = useState(getCurrentMonthKey);
  const [category, setCategory] = useState("ALL");
  const [budgetAmount, setBudgetAmount] = useState("5000");
  const [thresholdPct, setThresholdPct] = useState("80");

  const { data: currentBudgets, isLoading } = useQuery({
    queryKey: ["budgets", monthKey],
    queryFn: () => customerApi.listBudgets(monthKey),
  });

  const { data: budgetHistory } = useQuery({
    queryKey: ["budgets-history"],
    queryFn: () => customerApi.listBudgets(),
  });

  const saveMutation = useMutation({
    mutationFn: () =>
      customerApi.upsertBudget({
        month_key: monthKey,
        category,
        budget_amount: parseFloat(budgetAmount),
        warning_threshold_pct: parseInt(thresholdPct, 10),
      }),
    onSuccess: (saved) => {
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["budgets-history"] });
      queryClient.invalidateQueries({ queryKey: ["customer-analytics"] });
      showToast(
        `Saved ${saved.category === "ALL" ? "Total Monthly" : saved.category} budget for ${saved.month_key}!`,
        "success"
      );
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, "Could not save budget."), "error");
    },
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(budgetAmount);
    if (Number.isNaN(amt) || amt <= 0) {
      showToast("Budget amount must be greater than ₹0.", "error");
      return;
    }
    saveMutation.mutate();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Monthly Budget Manager</h1>
        <p className="text-sm text-slate-500 mt-1">
          Set overall or category-specific monthly limits with configurable warning thresholds.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="font-bold text-[#0B2545] mb-4">Create / Update Budget</h2>
          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Month</label>
              <input
                type="month"
                value={monthKey}
                onChange={(e) => setMonthKey(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Scope / Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="ALL">Total Monthly Budget (ALL)</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Budget Limit (₹)
              </label>
              <input
                type="number"
                step="1"
                min="1"
                value={budgetAmount}
                onChange={(e) => setBudgetAmount(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">
                Warning Alert Threshold (%)
              </label>
              <input
                type="number"
                min="10"
                max="100"
                value={thresholdPct}
                onChange={(e) => setThresholdPct(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={saveMutation.isPending}
              className="w-full py-3 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white font-bold text-sm"
            >
              {saveMutation.isPending ? "Saving..." : "Save Budget"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h2 className="font-bold text-[#0B2545]">Active Budgets for {monthKey}</h2>
          {isLoading ? (
            <CardSkeleton count={2} />
          ) : !currentBudgets?.length ? (
            <EmptyState
              icon={Target}
              title={`No budgets set for ${monthKey}`}
              description="Use the form on the left to set your overall monthly budget or category limits."
            />
          ) : (
            currentBudgets.map((b) => {
              const barColor =
                b.utilization_pct > 100
                  ? "bg-red-600"
                  : b.utilization_pct >= b.warning_threshold_pct
                    ? "bg-amber-500"
                    : "bg-emerald-500";
              return (
                <div key={b.id} className="bg-white rounded-2xl border border-slate-200 p-5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="font-extrabold text-[#0B2545]">
                        {b.category === "ALL" ? "Total Monthly Budget" : `${b.category} Budget`}
                      </span>
                      <span className="text-xs text-slate-500 ml-2">({b.month_key})</span>
                    </div>
                    <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-sky-50 text-[#002970]">
                      {b.status_label} ({b.utilization_pct}%)
                    </span>
                  </div>
                  <div className="w-full h-3 bg-slate-100 rounded-full overflow-hidden mt-3">
                    <div
                      className={`h-full ${barColor} transition-all`}
                      style={{ width: `${Math.min(b.utilization_pct, 100)}%` }}
                    />
                  </div>
                  <div className="flex justify-between text-xs text-slate-600 mt-2">
                    <span>Spent: {formatINR(b.spent_amount)}</span>
                    <span>Limit: {formatINR(b.budget_amount)}</span>
                    <span>Remaining: {formatINR(b.remaining_amount)}</span>
                  </div>
                  <p className="text-xs text-slate-500 mt-2">{b.status_message}</p>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Budget History */}
      {budgetHistory && budgetHistory.length > 0 && (
        <div className="bg-white rounded-2xl border border-slate-200 p-6">
          <h2 className="font-bold text-[#0B2545] mb-3">Budget History</h2>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-2.5 pr-4">Month</th>
                  <th className="py-2.5 pr-4">Category</th>
                  <th className="py-2.5 pr-4 text-right">Budget</th>
                  <th className="py-2.5 pr-4 text-right">Spent</th>
                  <th className="py-2.5 pr-4 text-right">Utilization</th>
                  <th className="py-2.5">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {budgetHistory.map((h) => (
                  <tr key={h.id}>
                    <td className="py-2.5 pr-4 font-medium">{h.month_key}</td>
                    <td className="py-2.5 pr-4">{h.category}</td>
                    <td className="py-2.5 pr-4 text-right">{formatINR(h.budget_amount)}</td>
                    <td className="py-2.5 pr-4 text-right">{formatINR(h.spent_amount)}</td>
                    <td className="py-2.5 pr-4 text-right font-bold">{h.utilization_pct}%</td>
                    <td className="py-2.5 text-xs font-semibold text-[#002970]">{h.status_label}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
};
