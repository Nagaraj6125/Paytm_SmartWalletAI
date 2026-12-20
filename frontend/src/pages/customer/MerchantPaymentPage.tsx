import React, { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Copy, Gift, Handshake, Receipt, Search, Send, Share2, Store } from "lucide-react";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { EmptyState } from "../../components/ui/EmptyState";
import { useToast } from "../../contexts/ToastContext";
import { customerApi } from "../../services/api";
import type { MerchantDirectoryItem, TransactionReceipt } from "../../types/api";
import {
  CATEGORIES,
  extractErrorMessage,
  formatDateTime,
  formatINR,
  newIdempotencyKey,
} from "../../utils/format";

export const MerchantPaymentPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [mode, setMode] = useState<"own" | "merchant">("own");
  const [search, setSearch] = useState("");
  const [selectedMerchant, setSelectedMerchant] = useState<MerchantDirectoryItem | null>(null);
  const [amountStr, setAmountStr] = useState("250");
  const [category, setCategory] = useState("Food");
  const [description, setDescription] = useState("");
  const [rewardCode, setRewardCode] = useState("");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey("spend"));
  const [receipt, setReceipt] = useState<TransactionReceipt | null>(null);

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });

  const { data: merchants, isLoading } = useQuery({
    queryKey: ["merchant-directory"],
    queryFn: () => customerApi.listMerchants(),
  });

  const filteredMerchants = useMemo(() => {
    if (!merchants) return [];
    const q = search.trim().toLowerCase();
    if (!q) return merchants;
    return merchants.filter(
      (m) =>
        m.business_name.toLowerCase().includes(q) ||
        m.business_category.toLowerCase().includes(q)
    );
  }, [merchants, search]);

  const parsedAmount = parseFloat(amountStr);

  const payMutation = useMutation({
    mutationFn: () => {
      if (mode === "merchant" && !selectedMerchant) {
        throw new Error("Select a merchant.");
      }
      return customerApi.payMerchant({
        merchant_id: mode === "merchant" ? selectedMerchant?.merchant_id : null,
        amount: parsedAmount,
        category,
        description:
          description.trim() ||
          (mode === "merchant" && selectedMerchant
            ? `Payment to ${selectedMerchant.business_name}`
            : `Self-logged ${category} spending`),
        idempotency_key: idempotencyKey,
        reward_code: mode === "merchant" && rewardCode.trim() ? rewardCode.trim().toUpperCase() : undefined,
      });
    },
    onSuccess: (data) => {
      setReceipt(data);
      setConfirmOpen(false);
      setIdempotencyKey(newIdempotencyKey("spend"));
      setDescription("");
      setRewardCode("");
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["wallet-ledger"] });
      queryClient.invalidateQueries({ queryKey: ["customer-analytics"] });
      queryClient.invalidateQueries({ queryKey: ["customer-analytics-filtered"] });
      queryClient.invalidateQueries({ queryKey: ["customer-recent-tx"] });
      queryClient.invalidateQueries({ queryKey: ["customer-transactions"] });
      queryClient.invalidateQueries({ queryKey: ["budgets"] });
      queryClient.invalidateQueries({ queryKey: ["recommended-offers"] });
      queryClient.invalidateQueries({ queryKey: ["customer-growth-hub"] });
      queryClient.invalidateQueries({ queryKey: ["customer-safe-to-spend"] });
      queryClient.invalidateQueries({ queryKey: ["customer-watchdog"] });
      showToast(
        data.merchant_name
          ? `Paid ${formatINR(data.amount)} to ${data.merchant_name}!`
          : `Logged ${formatINR(data.amount)} spending under ${data.category}!`,
        "success"
      );
    },
    onError: (err) => {
      setConfirmOpen(false);
      showToast(extractErrorMessage(err, "Could not record spending."), "error");
    },
  });

  const handleSelectMerchant = (m: MerchantDirectoryItem) => {
    setSelectedMerchant(m);
    setCategory(m.business_category);
    setReceipt(null);
  };

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (mode === "merchant" && !selectedMerchant) {
      showToast("Please select a merchant first.", "error");
      return;
    }
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast("Enter a positive amount.", "error");
      return;
    }
    if (parsedAmount > Number(wallet?.balance ?? 0)) {
      showToast("Insufficient Demo Wallet balance. Add simulated money first.", "error");
      return;
    }
    setConfirmOpen(true);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B2545]">Add Spending / Pay Merchant</h1>
          <p className="text-sm text-slate-500 mt-1">
            Log your own expenses or pay a registered merchant profile directly from your wallet.
          </p>
        </div>
        <div className="px-4 py-2 rounded-xl bg-white border border-slate-200 text-sm">
          Available Balance: <strong className="text-[#002970]">{formatINR(wallet?.balance ?? 0)}</strong>
        </div>
      </div>

      {/* Mode Switch */}
      <div className="inline-flex bg-white p-1 rounded-xl border border-slate-200 gap-1">
        <button
          type="button"
          onClick={() => {
            setMode("own");
            setReceipt(null);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
            mode === "own" ? "bg-[#002970] text-white" : "text-slate-600"
          }`}
        >
          <Receipt className="h-3.5 w-3.5" />
          <span>Log Own Spending</span>
        </button>
        <button
          type="button"
          onClick={() => {
            setMode("merchant");
            setReceipt(null);
          }}
          className={`px-4 py-2 rounded-lg text-xs font-bold flex items-center gap-1.5 ${
            mode === "merchant" ? "bg-[#002970] text-white" : "text-slate-600"
          }`}
        >
          <Store className="h-3.5 w-3.5" />
          <span>Pay Registered Merchant</span>
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {mode === "merchant" && (
          <div className="lg:col-span-6 bg-white rounded-2xl border border-slate-200 p-5 space-y-4">
            <div className="relative">
              <Search className="h-4 w-4 text-slate-400 absolute left-3.5 top-3" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search merchant profiles by name or category..."
                className="w-full rounded-xl border border-slate-300 pl-10 pr-4 py-2.5 text-sm focus:outline-none focus:border-[#00BAF2]"
              />
            </div>

            {isLoading ? (
              <p className="text-sm text-slate-500">Loading merchants...</p>
            ) : filteredMerchants.length === 0 ? (
              <EmptyState
                icon={Store}
                title="No merchant profiles yet"
                description="Create a Merchant profile from the home screen, or switch to 'Log Own Spending' to add your expenses directly."
              />
            ) : (
              <div className="space-y-2.5 max-h-96 overflow-y-auto pr-1">
                {filteredMerchants.map((m) => {
                  const active = selectedMerchant?.merchant_id === m.merchant_id;
                  return (
                    <button
                      type="button"
                      key={m.merchant_id}
                      onClick={() => handleSelectMerchant(m)}
                      className={`w-full text-left p-4 rounded-xl border transition-all ${
                        active
                          ? "border-[#002970] bg-sky-50/80 shadow-xs"
                          : "border-slate-200 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-sm text-[#0B2545]">{m.business_name}</span>
                        <span className="text-xs font-semibold px-2.5 py-0.5 rounded-full bg-sky-100 text-[#002970]">
                          {m.business_category}
                        </span>
                      </div>
                      {m.business_address && (
                        <p className="text-xs text-slate-500 mt-1">{m.business_address}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        )}

        <div className={`${mode === "merchant" ? "lg:col-span-6" : "lg:col-span-7"} space-y-5`}>
          <div className="bg-white rounded-2xl border border-slate-200 p-6">
            <h2 className="font-bold text-[#0B2545] mb-4">
              {mode === "own"
                ? "Enter Your Spending Details"
                : selectedMerchant
                  ? `Paying ${selectedMerchant.business_name}`
                  : "Select a Merchant"}
            </h2>
            <form onSubmit={handleReview} className="space-y-4">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Amount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  min="1"
                  value={amountStr}
                  onChange={(e) => setAmountStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-4 py-2.5 text-lg font-bold"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">
                  Where / Description
                </label>
                <input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Chai stall, groceries, metro, dinner..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                />
              </div>

              {mode === "merchant" && (
                <div>
                  <label className="block text-sm font-semibold text-slate-700 mb-1">
                    Treat / Combo Code <span className="text-xs font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    value={rewardCode}
                    onChange={(e) => setRewardCode(e.target.value.toUpperCase())}
                    placeholder="e.g. TREAT-AB12CD or COMBO-EF34GH"
                    className="w-full rounded-xl border border-dashed border-[#0070E0] bg-sky-50/40 px-3.5 py-2.5 text-sm font-mono uppercase"
                  />
                </div>
              )}

              <button
                type="submit"
                disabled={mode === "merchant" && !selectedMerchant}
                className="w-full py-3 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white font-bold text-sm disabled:opacity-50 flex items-center justify-center gap-2"
              >
                <Send className="h-4 w-4" />
                <span>{mode === "own" ? "Add Spending Entry" : "Review & Pay Merchant"}</span>
              </button>
            </form>
          </div>

          {receipt && (
            <div className="space-y-4">
              <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-6">
                <div className="flex items-center gap-2 text-emerald-800 font-extrabold">
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                  <span>Spending Receipt ({receipt.status})</span>
                </div>
                <dl className="grid grid-cols-2 gap-3 mt-4 text-sm">
                  <div>
                    <dt className="text-slate-500">Reference</dt>
                    <dd className="font-bold">{receipt.reference_code}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">{receipt.merchant_name ? "Merchant" : "Category"}</dt>
                    <dd className="font-bold">{receipt.merchant_name || receipt.category}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Amount</dt>
                    <dd className="font-bold text-[#0B2545]">{formatINR(receipt.amount)}</dd>
                  </div>
                  <div>
                    <dt className="text-slate-500">Closing Balance</dt>
                    <dd className="font-extrabold text-[#002970]">{formatINR(receipt.closing_balance)}</dd>
                  </div>
                  <div className="col-span-2 text-xs text-slate-500">
                    {formatDateTime(receipt.created_at)}
                  </div>
                </dl>
              </div>

              {receipt.unlocked_rewards && (
                <div className="bg-gradient-to-br from-[#002970] to-[#0070E0] rounded-2xl p-6 text-white space-y-4 shadow-md">
                  <div className="flex items-center gap-2 font-extrabold text-base">
                    <Gift className="h-5 w-5 text-[#00BAF2]" />
                    <span>Instant Post-Payment Rewards Unlocked!</span>
                  </div>

                  {receipt.unlocked_rewards.applied_code_message && (
                    <div className="rounded-xl bg-emerald-500/20 border border-emerald-300/40 p-3 text-xs font-bold text-emerald-100">
                      {receipt.unlocked_rewards.applied_code_message}
                    </div>
                  )}

                  {receipt.unlocked_rewards.referral_coupon && (
                    <div className="rounded-xl bg-white/10 border border-white/20 p-4 space-y-2">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-sky-200">
                        <Share2 className="h-3.5 w-3.5" />
                        <span>PASS THE TREAT — SHARE WITH A FRIEND</span>
                      </div>
                      <p className="text-xs text-white/90">
                        Your friend gets{" "}
                        <strong>{formatINR(receipt.unlocked_rewards.referral_coupon.friend_discount_amount)} off</strong>{" "}
                        at {receipt.unlocked_rewards.referral_coupon.merchant_name} — and you earn{" "}
                        <strong>{formatINR(receipt.unlocked_rewards.referral_coupon.referrer_reward_amount)}</strong> cashback!
                      </p>
                      <div className="flex items-center justify-between gap-2 bg-white rounded-lg px-3 py-2">
                        <code className="font-mono font-extrabold text-sm text-[#002970]">
                          {receipt.unlocked_rewards.referral_coupon.code}
                        </code>
                        <button
                          type="button"
                          onClick={() => {
                            const code = receipt.unlocked_rewards?.referral_coupon?.code || "";
                            navigator.clipboard?.writeText(code).catch(() => undefined);
                            showToast(`Copied Treat Code ${code}!`, "info");
                          }}
                          className="text-xs font-bold text-[#0070E0] flex items-center gap-1"
                        >
                          <Copy className="h-3.5 w-3.5" />
                          Copy
                        </button>
                      </div>
                    </div>
                  )}

                  {receipt.unlocked_rewards.combo_pass && (
                    <div className="rounded-xl bg-amber-400/20 border border-amber-300/40 p-4 space-y-1.5">
                      <div className="flex items-center gap-1.5 text-xs font-bold text-amber-200">
                        <Handshake className="h-3.5 w-3.5" />
                        <span>NEIGHBORHOOD COMBO PASS UNLOCKED</span>
                      </div>
                      <p className="text-xs text-white">
                        <strong>{receipt.unlocked_rewards.combo_pass.title}</strong> at{" "}
                        {receipt.unlocked_rewards.combo_pass.partner_merchant_name} — use code{" "}
                        <code className="px-1.5 py-0.5 rounded bg-white/20 font-mono font-bold">
                          {receipt.unlocked_rewards.combo_pass.pass_code}
                        </code>
                      </p>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      <ConfirmModal
        open={confirmOpen}
        title={mode === "own" ? "Confirm Spending Entry" : "Confirm Merchant Payment"}
        description={
          mode === "own"
            ? `Record ${formatINR(parsedAmount || 0)} spending under ${category}?`
            : `Pay ${formatINR(parsedAmount || 0)} to ${selectedMerchant?.business_name || "merchant"} under category ${category}?`
        }
        confirmLabel="Confirm"
        loading={payMutation.isPending}
        onConfirm={() => payMutation.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
