import React, { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { AlertTriangle, BrainCircuit, Info, RefreshCw } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { mlApi } from "../../services/api";
import { formatDateTime, formatINR } from "../../utils/format";

export const MLInsightsPage: React.FC = () => {
  const [retrainKey, setRetrainKey] = useState(0);

  const { data: seg, isLoading: segLoading } = useQuery({
    queryKey: ["ml-segmentation", retrainKey],
    queryFn: () => mlApi.getSegmentation(retrainKey > 0),
  });

  const { data: anom, isLoading: anomLoading } = useQuery({
    queryKey: ["ml-anomalies", retrainKey],
    queryFn: () => mlApi.getAnomalies(retrainKey > 0),
  });

  const silData = seg?.silhouette_scores
    ? Object.entries(seg.silhouette_scores).map(([k, score]) => ({
        k: `K=${k}`,
        score,
      }))
    : [];

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B2545]">
            Explainable Machine Learning Insights
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Scikit-learn K-Means Customer Segmentation &amp; Isolation Forest Anomaly Detection trained on live database activity.
          </p>
        </div>
        <button
          onClick={() => setRetrainKey((k) => k + 1)}
          className="px-4 py-2.5 rounded-xl border border-slate-200 bg-white text-xs font-bold text-[#002970] hover:bg-sky-50 flex items-center gap-2 self-start"
        >
          <RefreshCw className="h-4 w-4" />
          <span>Refresh / Retrain Models</span>
        </button>
      </div>

      {/* Section 1: K-Means Segmentation */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-5">
        <div className="flex items-center gap-2">
          <BrainCircuit className="h-5 w-5 text-[#00BAF2]" />
          <h2 className="text-lg font-extrabold text-[#0B2545]">
            1. Customer Segmentation (K-Means + StandardScaler)
          </h2>
        </div>

        {segLoading ? (
          <CardSkeleton count={3} />
        ) : seg?.status === "insufficient_data" ? (
          <div className="rounded-xl bg-sky-50 border border-sky-200 p-5 flex items-start gap-3">
            <Info className="h-5 w-5 text-[#0070E0] shrink-0 mt-0.5" />
            <div>
              <div className="font-bold text-sm text-[#002970]">
                Insufficient Data for Reliable Clustering
              </div>
              <p className="text-sm text-slate-700 mt-1">{seg.message}</p>
              <p className="text-xs text-slate-500 mt-2">
                Active paying customers: {seg.active_customers} / {seg.required_customers} required &bull;
                Your completed payments: {seg.your_transaction_count}
              </p>
            </div>
          </div>
        ) : (
          <>
            <p className="text-sm text-slate-600">{seg?.message}</p>

            {seg?.your_segment && (
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-4">
                {seg.your_segment.status === "collecting_activity" ? (
                  <p className="text-sm text-[#002970] font-medium">{seg.your_segment.message}</p>
                ) : (
                  <div>
                    <div className="text-xs font-bold uppercase text-[#0070E0]">
                      Your Assigned Segment
                    </div>
                    <div className="text-lg font-extrabold text-[#002970] mt-0.5">
                      {seg.your_segment.segment_label}
                    </div>
                    <p className="text-xs text-slate-600 mt-1">
                      {seg.your_segment.business_significance}
                    </p>
                  </div>
                )}
              </div>
            )}

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
              <div className="lg:col-span-5">
                <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Silhouette Score Evaluation (K=2..6)
                </h3>
                <div className="h-56">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={silData}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                      <XAxis dataKey="k" tick={{ fontSize: 12 }} />
                      <YAxis domain={[0, 1]} tick={{ fontSize: 12 }} />
                      <Tooltip />
                      <Bar dataKey="score" fill="#00BAF2" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>

              <div className="lg:col-span-7 overflow-x-auto">
                <h3 className="text-xs font-bold uppercase text-slate-500 mb-2">
                  Interpreted Behavioral Clusters
                </h3>
                <table className="w-full text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                      <th className="py-2 pr-3">Segment</th>
                      <th className="py-2 pr-3 text-right">Users</th>
                      <th className="py-2 pr-3 text-right">Avg Ticket</th>
                      <th className="py-2 pr-3 text-right">Monthly Spend</th>
                      <th className="py-2 text-right">Avg Txns</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {seg?.clusters.map((c) => (
                      <tr key={c.cluster_id}>
                        <td className="py-2.5 pr-3">
                          <div className="font-bold text-[#0B2545]">{c.segment_label}</div>
                          <div className="text-[11px] text-slate-500">{c.business_significance}</div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-semibold">{c.customer_count}</td>
                        <td className="py-2.5 pr-3 text-right">
                          {formatINR(c.avg_transaction_amount)}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-bold text-[#002970]">
                          {formatINR(c.avg_monthly_expenditure)}
                        </td>
                        <td className="py-2.5 text-right">{c.avg_transaction_frequency}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </>
        )}
      </div>

      {/* Section 2: Isolation Forest Anomaly Detection */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <AlertTriangle className="h-5 w-5 text-amber-500" />
          <h2 className="text-lg font-extrabold text-[#0B2545]">
            2. Unusual Spending Detection (Isolation Forest)
          </h2>
        </div>

        <div className="rounded-xl bg-amber-50 border border-amber-200 p-3 text-xs text-amber-900">
          {anom?.disclaimer ||
            "Statistical anomaly detection highlights unusual amounts only and does not establish fraud."}
        </div>

        {anomLoading ? (
          <CardSkeleton count={2} />
        ) : anom?.status !== "trained" ? (
          <div className="rounded-xl bg-slate-50 border border-slate-200 p-4 text-sm text-slate-700">
            {anom?.message}
          </div>
        ) : anom.flagged_transactions.length === 0 ? (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 text-sm text-emerald-800">
            No statistically unusual transactions flagged across {anom.total_transactions_analyzed}{" "}
            analyzed payments.
          </div>
        ) : (
          <div className="space-y-3">
            {anom.flagged_transactions.map((f) => (
              <div
                key={f.transaction_id}
                className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div>
                  <div className="font-bold text-sm text-[#0B2545]">
                    {f.reference_code} &bull; {f.category}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{f.reason}</p>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    {formatDateTime(f.created_at)} &bull; Isolation Score: {f.anomaly_score}
                  </p>
                </div>
                <div className="text-lg font-extrabold text-amber-700">
                  {formatINR(f.amount)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
