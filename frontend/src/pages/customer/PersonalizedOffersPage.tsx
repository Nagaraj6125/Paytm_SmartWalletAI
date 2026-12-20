import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, Gift, Sparkles } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { customerApi } from "../../services/api";
import { extractErrorMessage, formatDateShort, formatDateTime, formatINR } from "../../utils/format";

export const PersonalizedOffersPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"recommended" | "history">("recommended");

  const { data: offers, isLoading } = useQuery({
    queryKey: ["recommended-offers"],
    queryFn: customerApi.getRecommendedOffers,
  });

  const { data: redemptions } = useQuery({
    queryKey: ["my-redemptions"],
    queryFn: customerApi.listRedemptions,
  });

  const redeemMutation = useMutation({
    mutationFn: (offerId: string) => customerApi.redeemOffer(offerId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["recommended-offers"] });
      queryClient.invalidateQueries({ queryKey: ["my-redemptions"] });
      showToast(`Offer "${res.offer_title}" redeemed in simulated mode!`, "success");
    },
    onError: (err) => {
      showToast(extractErrorMessage(err, "Cannot redeem offer."), "error");
    },
  });

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B2545]">Personalized Merchant Offers</h1>
          <p className="text-sm text-slate-500 mt-1">
            Powered by our transparent Rule-Based Recommendation Engine (excludes expired/inactive offers).
          </p>
        </div>
        <div className="flex gap-2 bg-white p-1 rounded-xl border border-slate-200">
          <button
            onClick={() => setTab("recommended")}
            className={`px-4 py-2 rounded-lg text-xs font-bold ${
              tab === "recommended" ? "bg-[#002970] text-white" : "text-slate-600"
            }`}
          >
            Recommended Offers
          </button>
          <button
            onClick={() => setTab("history")}
            className={`px-4 py-2 rounded-lg text-xs font-bold ${
              tab === "history" ? "bg-[#002970] text-white" : "text-slate-600"
            }`}
          >
            Redemption History ({redemptions?.length ?? 0})
          </button>
        </div>
      </div>

      {tab === "recommended" ? (
        isLoading ? (
          <CardSkeleton count={3} />
        ) : !offers?.length ? (
          <EmptyState
            icon={Gift}
            title="No active offers available"
            description="Merchants haven't published active offers yet. Check back soon!"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {offers.map((off) => (
              <div
                key={off.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4"
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 rounded-lg bg-[#E0F7FF] text-[#002970] text-xs font-extrabold">
                        {Number(off.discount_percentage)}% OFF
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 text-xs font-semibold">
                        {off.category}
                      </span>
                    </div>
                    <span className="text-xs font-bold text-[#0070E0] flex items-center gap-1">
                      <Sparkles className="h-3.5 w-3.5" />
                      {off.relevance_score}/100
                    </span>
                  </div>

                  <h3 className="text-base font-extrabold text-[#0B2545] mt-3">{off.title}</h3>
                  <p className="text-xs font-bold text-[#002970] mt-0.5">
                    {off.merchant_name} &bull; Min Spend: {formatINR(off.min_transaction_amount)} &bull;
                    Expires {formatDateShort(off.expiry_date)}
                  </p>
                  {off.description && (
                    <p className="text-xs text-slate-600 mt-2">{off.description}</p>
                  )}
                  <div className="mt-3 rounded-xl bg-sky-50/70 border border-sky-100 p-2.5 text-xs text-slate-700">
                    {off.why_recommended}
                  </div>
                </div>

                <div className="flex items-center justify-between pt-2 border-t border-slate-100">
                  <span className="text-[11px] font-medium text-slate-500">{off.engine_type}</span>
                  {off.already_redeemed ? (
                    <span className="inline-flex items-center gap-1 text-xs font-bold text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" />
                      Redeemed
                    </span>
                  ) : (
                    <button
                      onClick={() => redeemMutation.mutate(off.id)}
                      disabled={redeemMutation.isPending}
                      className="px-4 py-2 rounded-xl bg-[#002970] text-white text-xs font-bold hover:bg-[#003da5] disabled:opacity-50"
                    >
                      Redeem Offer
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        )
      ) : !redemptions?.length ? (
        <EmptyState
          icon={Gift}
          title="No redemptions yet"
          description="Qualify for an active merchant offer and click Redeem Offer to record it here."
        />
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 p-6 overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-left text-xs uppercase text-slate-500">
                <th className="py-3 pr-4">Offer</th>
                <th className="py-3 pr-4">Merchant</th>
                <th className="py-3 pr-4">Discount</th>
                <th className="py-3 pr-4">Redeemed At</th>
                <th className="py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {redemptions.map((r) => (
                <tr key={r.id}>
                  <td className="py-3 pr-4 font-bold">{r.offer_title}</td>
                  <td className="py-3 pr-4">{r.merchant_name}</td>
                  <td className="py-3 pr-4 font-semibold text-[#0070E0]">
                    {Number(r.discount_percentage)}% OFF
                  </td>
                  <td className="py-3 pr-4 text-slate-500">{formatDateTime(r.redeemed_at)}</td>
                  <td className="py-3">
                    <span className="px-2.5 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-xs font-bold">
                      {r.status}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
