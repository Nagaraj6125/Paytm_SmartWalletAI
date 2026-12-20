import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ReceiptText } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { customerApi } from "../../services/api";
import { CATEGORIES, formatDateTime, formatINR } from "../../utils/format";

export const TransactionHistoryPage: React.FC = () => {
  const [category, setCategory] = useState("ALL");
  const [status, setStatus] = useState("ALL");
  const [txType, setTxType] = useState("ALL");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");

  const params: Record<string, string> = {};
  if (category !== "ALL") params.category = category;
  if (status !== "ALL") params.status = status;
  if (txType !== "ALL") params.transaction_type = txType;
  if (startDate) params.start_date = startDate;
  if (endDate) params.end_date = endDate;

  const { data, isLoading } = useQuery({
    queryKey: ["customer-transactions", params],
    queryFn: () => customerApi.listTransactions(params),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Transaction History</h1>
        <p className="text-sm text-slate-500 mt-1">
          Filter your central transaction records by category, type, status, or date range.
        </p>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
        <select
          value={txType}
          onChange={(e) => setTxType(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="ALL">All Types</option>
          <option value="MERCHANT_PAYMENT">Merchant Payments</option>
          <option value="TOPUP">Wallet Top-Ups</option>
        </select>
        <select
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="ALL">All Categories</option>
          {CATEGORIES.map((c) => (
            <option key={c} value={c}>
              {c}
            </option>
          ))}
        </select>
        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
        >
          <option value="ALL">All Statuses</option>
          <option value="COMPLETED">Completed</option>
          <option value="FAILED">Failed</option>
        </select>
        <input
          type="date"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
        <input
          type="date"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
          className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
        />
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        {isLoading ? (
          <CardSkeleton count={3} />
        ) : !data?.items?.length ? (
          <EmptyState
            icon={ReceiptText}
            title="No matching transactions"
            description="Try adjusting your filters or make a simulated transaction."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">Reference</th>
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Merchant / Description</th>
                  <th className="py-3 pr-4">Category</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.items.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 font-mono text-xs text-slate-600">{tx.reference_code}</td>
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-600">
                      {formatDateTime(tx.created_at)}
                    </td>
                    <td className="py-3 pr-4 text-xs font-semibold text-slate-600">
                      {tx.transaction_type}
                    </td>
                    <td className="py-3 pr-4 font-medium text-[#0B2545]">
                      {tx.merchant_name || tx.description || "-"}
                    </td>
                    <td className="py-3 pr-4">
                      <span className="px-2 py-0.5 rounded-full bg-sky-50 text-[#002970] text-xs font-semibold">
                        {tx.category}
                      </span>
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-bold ${
                        tx.transaction_type === "TOPUP" ? "text-emerald-600" : "text-[#0B2545]"
                      }`}
                    >
                      {tx.transaction_type === "TOPUP" ? "+" : "-"}
                      {formatINR(tx.amount)}
                    </td>
                    <td className="py-3 text-right">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                        {tx.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};
