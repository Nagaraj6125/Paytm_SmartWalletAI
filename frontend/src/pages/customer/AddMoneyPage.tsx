import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Info, PlusCircle } from "lucide-react";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { useToast } from "../../contexts/ToastContext";
import { customerApi } from "../../services/api";
import type { TransactionReceipt } from "../../types/api";
import { extractErrorMessage, formatDateTime, formatINR, newIdempotencyKey } from "../../utils/format";

const PRESETS = [500, 1000, 2500, 5000];

export const AddMoneyPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [amountStr, setAmountStr] = useState("1000");
  const [note, setNote] = useState("Simulated Demo Wallet Top-Up");
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [idempotencyKey, setIdempotencyKey] = useState(() => newIdempotencyKey("topup"));
  const [receipt, setReceipt] = useState<TransactionReceipt | null>(null);

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });

  const maxLimit = Number(wallet?.max_topup_limit ?? 50000);
  const parsedAmount = parseFloat(amountStr);

  const topupMutation = useMutation({
    mutationFn: () =>
      customerApi.topup({
        amount: parsedAmount,
        idempotency_key: idempotencyKey,
        note: note.trim() || "Simulated Demo Wallet Top-Up",
      }),
    onSuccess: (data) => {
      setReceipt(data);
      setConfirmOpen(false);
      setIdempotencyKey(newIdempotencyKey("topup"));
      queryClient.invalidateQueries({ queryKey: ["wallet"] });
      queryClient.invalidateQueries({ queryKey: ["wallet-ledger"] });
      queryClient.invalidateQueries({ queryKey: ["customer-analytics"] });
      queryClient.invalidateQueries({ queryKey: ["customer-recent-tx"] });
      showToast(`Added ${formatINR(data.amount)} simulated funds!`, "success");
    },
    onError: (err) => {
      setConfirmOpen(false);
      showToast(extractErrorMessage(err, "Top-up failed."), "error");
    },
  });

  const handleReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (Number.isNaN(parsedAmount) || parsedAmount <= 0) {
      showToast("Enter a positive top-up amount.", "error");
      return;
    }
    if (parsedAmount > maxLimit) {
      showToast(`Amount exceeds single top-up limit of ${formatINR(maxLimit)}.`, "error");
      return;
    }
    setConfirmOpen(true);
  };

  return (
    <div className="max-w-2xl mx-auto space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Add Simulated Money</h1>
        <p className="text-sm text-slate-500 mt-1">
          Current Balance: <strong className="text-[#002970]">{formatINR(wallet?.balance ?? 0)}</strong>
        </p>
      </div>

      <div className="rounded-xl bg-sky-50 border border-sky-200 p-4 flex items-start gap-3 text-sm text-[#002970]">
        <Info className="h-5 w-5 text-[#00BAF2] shrink-0 mt-0.5" />
        <div>
          <strong>Simulated Money Disclosure:</strong> Top-ups add fictional INR credits to your
          Demo Wallet for testing payments and analytics. No real bank account or UPI is charged.
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-xs">
        <form onSubmit={handleReview} className="space-y-5">
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-2">
              Quick Amount Presets
            </label>
            <div className="grid grid-cols-4 gap-2.5">
              {PRESETS.map((amt) => (
                <button
                  type="button"
                  key={amt}
                  onClick={() => setAmountStr(String(amt))}
                  className={`py-2 rounded-xl border text-sm font-bold transition-colors ${
                    parsedAmount === amt
                      ? "border-[#002970] bg-sky-50 text-[#002970]"
                      : "border-slate-200 text-slate-700 hover:bg-slate-50"
                  }`}
                >
                  {formatINR(amt, 0)}
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Top-Up Amount (₹) — Max {formatINR(maxLimit, 0)}
            </label>
            <input
              type="number"
              step="0.01"
              min="1"
              max={maxLimit}
              value={amountStr}
              onChange={(e) => setAmountStr(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-4 py-3 text-lg font-bold text-[#0B2545] focus:outline-none focus:border-[#00BAF2]"
            />
          </div>

          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Note</label>
            <input
              type="text"
              maxLength={200}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>

          <button
            type="submit"
            className="w-full py-3 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white font-bold text-sm shadow-sm hover:opacity-95 flex items-center justify-center gap-2"
          >
            <PlusCircle className="h-4 w-4" />
            <span>Review &amp; Add Simulated Money</span>
          </button>
        </form>
      </div>

      {receipt && (
        <div className="bg-emerald-50/70 rounded-2xl border border-emerald-200 p-6">
          <div className="flex items-center gap-2 text-emerald-800 font-extrabold text-base">
            <CheckCircle2 className="h-5 w-5 text-emerald-600" />
            <span>Simulated Top-Up Receipt</span>
          </div>
          <dl className="grid grid-cols-2 gap-3 mt-4 text-sm">
            <div>
              <dt className="text-slate-500">Reference Code</dt>
              <dd className="font-bold">{receipt.reference_code}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Credited Amount</dt>
              <dd className="font-bold text-emerald-700">+{formatINR(receipt.amount)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Opening Balance</dt>
              <dd className="font-semibold">{formatINR(receipt.opening_balance)}</dd>
            </div>
            <div>
              <dt className="text-slate-500">Closing Balance</dt>
              <dd className="font-extrabold text-[#002970]">{formatINR(receipt.closing_balance)}</dd>
            </div>
            <div className="col-span-2 text-xs text-slate-500">
              Completed at {formatDateTime(receipt.created_at)}
            </div>
          </dl>
        </div>
      )}

      <ConfirmModal
        open={confirmOpen}
        title="Confirm Simulated Top-Up"
        description={`Add ${formatINR(parsedAmount || 0)} in simulated Demo Wallet funds?`}
        confirmLabel="Confirm Top-Up"
        loading={topupMutation.isPending}
        onConfirm={() => topupMutation.mutate()}
        onCancel={() => setConfirmOpen(false)}
      />
    </div>
  );
};
