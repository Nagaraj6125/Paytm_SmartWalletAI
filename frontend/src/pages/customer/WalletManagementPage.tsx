import React from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowDownLeft, ArrowUpRight, PlusCircle, Send, ShieldAlert, Wallet } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { customerApi } from "../../services/api";
import { formatDateTime, formatINR } from "../../utils/format";

export const WalletManagementPage: React.FC = () => {
  const { data: wallet, isLoading: wLoading } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });

  const { data: ledger, isLoading: lLoading } = useQuery({
    queryKey: ["wallet-ledger"],
    queryFn: customerApi.getLedger,
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Wallet &amp; Append-Only Ledger</h1>
        <p className="text-sm text-slate-500 mt-1">
          Every simulated credit and debit is recorded with exact opening and closing balances.
        </p>
      </div>

      {wLoading ? (
        <CardSkeleton count={2} />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 rounded-2xl bg-gradient-to-br from-[#002970] via-[#0050A8] to-[#00BAF2] text-white p-7 shadow-lg">
            <div className="inline-block px-3 py-1 rounded-full bg-white/15 text-[11px] font-bold tracking-wider">
              SIMULATED DEMO WALLET
            </div>
            <div className="text-4xl font-extrabold mt-3">{formatINR(wallet?.balance ?? 0)}</div>
            <p className="text-xs text-sky-100 mt-2 max-w-lg">{wallet?.simulated_disclaimer}</p>
            <div className="flex flex-wrap gap-3 mt-6">
              <Link
                to="/customer/add-money"
                className="px-4 py-2.5 rounded-xl bg-white text-[#002970] text-sm font-bold flex items-center gap-2 hover:bg-sky-50"
              >
                <PlusCircle className="h-4 w-4" />
                <span>Add Demo Money</span>
              </Link>
              <Link
                to="/customer/pay"
                className="px-4 py-2.5 rounded-xl bg-white/15 border border-white/30 text-white text-sm font-bold flex items-center gap-2 hover:bg-white/25"
              >
                <Send className="h-4 w-4" />
                <span>Pay Merchant</span>
              </Link>
            </div>
          </div>

          <div className="bg-white rounded-2xl border border-slate-200 p-6 flex flex-col justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-[#002970]">
                <ShieldAlert className="h-4 w-4 text-[#00BAF2]" />
                <span>Wallet Controls &amp; Limits</span>
              </div>
              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between">
                  <dt className="text-slate-500">Currency</dt>
                  <dd className="font-bold">{wallet?.currency || "INR"}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Max Top-Up Limit</dt>
                  <dd className="font-bold">{formatINR(wallet?.max_topup_limit ?? 50000)}</dd>
                </div>
                <div className="flex justify-between">
                  <dt className="text-slate-500">Negative Balance</dt>
                  <dd className="font-bold text-emerald-600">Prevented (DB Constraint)</dd>
                </div>
              </dl>
            </div>
            <p className="text-xs text-slate-400 mt-4">
              Simulated funds cannot be withdrawn or transferred to real bank accounts.
            </p>
          </div>
        </div>
      )}

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h2 className="font-bold text-[#0B2545] mb-4">Wallet Ledger History</h2>
        {lLoading ? (
          <CardSkeleton count={3} />
        ) : !ledger?.length ? (
          <EmptyState
            icon={Wallet}
            title="Ledger is empty"
            description="Add simulated money or complete a merchant payment to view ledger entries."
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                  <th className="py-3 pr-4">Date</th>
                  <th className="py-3 pr-4">Type</th>
                  <th className="py-3 pr-4">Description</th>
                  <th className="py-3 pr-4 text-right">Opening</th>
                  <th className="py-3 pr-4 text-right">Amount</th>
                  <th className="py-3 text-right">Closing</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {ledger.map((entry) => (
                  <tr key={entry.id} className="hover:bg-slate-50/70">
                    <td className="py-3 pr-4 whitespace-nowrap text-slate-600">
                      {formatDateTime(entry.created_at)}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          entry.entry_type === "CREDIT"
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-amber-50 text-amber-800"
                        }`}
                      >
                        {entry.entry_type === "CREDIT" ? (
                          <ArrowDownLeft className="h-3 w-3" />
                        ) : (
                          <ArrowUpRight className="h-3 w-3" />
                        )}
                        {entry.entry_type}
                      </span>
                    </td>
                    <td className="py-3 pr-4 text-slate-700">{entry.description}</td>
                    <td className="py-3 pr-4 text-right text-slate-500">
                      {formatINR(entry.opening_balance)}
                    </td>
                    <td
                      className={`py-3 pr-4 text-right font-bold ${
                        entry.entry_type === "CREDIT" ? "text-emerald-600" : "text-[#0B2545]"
                      }`}
                    >
                      {entry.entry_type === "CREDIT" ? "+" : "-"}
                      {formatINR(entry.amount)}
                    </td>
                    <td className="py-3 text-right font-bold text-[#002970]">
                      {formatINR(entry.closing_balance)}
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
