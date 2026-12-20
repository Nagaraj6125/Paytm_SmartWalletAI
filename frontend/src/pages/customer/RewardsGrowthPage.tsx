import React, { useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Check,
  Clock,
  Copy,
  Gift,
  Handshake,
  Share2,
  Sparkles,
  Users,
  Volume2,
  Zap,
} from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { growthApi } from "../../services/api";
import { extractErrorMessage, formatDateTime, formatINR } from "../../utils/format";
import { playSoundboxAnnouncement } from "../../utils/soundbox";

export const RewardsGrowthPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [soundboxBanner, setSoundboxBanner] = useState<string | null>(null);

  const { data: hub, isLoading } = useQuery({
    queryKey: ["customer-growth-hub"],
    queryFn: growthApi.getCustomerHub,
  });

  const claimFlashMutation = useMutation({
    mutationFn: (flashId: string) => growthApi.claimFlashOffer(flashId),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["customer-growth-hub"] });
      playSoundboxAnnouncement(res.soundbox_message);
      setSoundboxBanner(`Paytm Soundbox: "${res.soundbox_message}" — Code: ${res.claim_code}`);
      showToast(`Flash Deal claimed! Show code ${res.claim_code} at ${res.merchant_name}.`, "success");
    },
    onError: (err) => showToast(extractErrorMessage(err, "Could not claim flash offer."), "error"),
  });

  const copyCode = async (code: string, label: string) => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      // Fallback ignored
    }
    setCopiedCode(code);
    showToast(`${label} code ${code} copied!`, "info");
    setTimeout(() => setCopiedCode(null), 2000);
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={3} />
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545]">
            Viral Rewards &amp; Flash Deals
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Share Pass the Treat coupons with friends, swap Neighborhood Combo passes, and grab Soundbox-powered Flash Offers.
          </p>
        </div>
        <Link
          to="/customer/pay"
          className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-sm font-bold shadow-sm hover:opacity-95 text-center"
        >
          Pay Merchant &amp; Unlock More
        </Link>
      </div>

      {/* Soundbox Banner when claimed */}
      {soundboxBanner && (
        <div className="rounded-2xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white p-5 flex items-center justify-between gap-4 shadow-md">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-white/15 shrink-0">
              <Volume2 className="h-5 w-5 text-[#00BAF2]" />
            </div>
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-sky-200">
                Simulated Paytm Soundbox Announcement
              </div>
              <div className="text-sm font-bold mt-0.5">{soundboxBanner}</div>
            </div>
          </div>
          <button
            onClick={() => setSoundboxBanner(null)}
            className="text-xs font-bold px-3 py-1.5 rounded-lg bg-white/15 hover:bg-white/25"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Summary KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-sky-50 text-[#002970]">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Friends Brought In</div>
            <div className="text-2xl font-extrabold text-[#0B2545]">{hub?.friends_converted ?? 0}</div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-emerald-50 text-emerald-700">
            <Gift className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Cashback Earned</div>
            <div className="text-2xl font-extrabold text-emerald-700">
              {formatINR(hub?.referral_earnings ?? 0)}
            </div>
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5 flex items-center gap-4">
          <div className="p-3 rounded-xl bg-amber-50 text-amber-700">
            <Handshake className="h-5 w-5" />
          </div>
          <div>
            <div className="text-xs font-bold uppercase text-slate-500">Active Combo Passes</div>
            <div className="text-2xl font-extrabold text-[#0B2545]">
              {(hub?.combo_passes || []).filter((p) => p.status === "ACTIVE").length}
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: Pass the Treat Viral Referral Coupons */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Share2 className="h-5 w-5 text-[#0070E0]" />
          <h2 className="text-lg font-extrabold text-[#0B2545]">
            1. Pass the Treat — Share &amp; Both Win
          </h2>
        </div>
        <p className="text-xs text-slate-500 -mt-2">
          Every payment to a registered merchant unlocks a shareable coupon. When a friend pays using your code, they get instant cashback AND you automatically earn a reward!
        </p>

        {!hub?.my_referral_coupons?.length ? (
          <EmptyState
            icon={Share2}
            title="No Pass the Treat coupons yet"
            description="Pay any registered merchant from 'Add Spending / Pay' to unlock a shareable friend coupon automatically."
            action={
              <Link
                to="/customer/pay"
                className="px-4 py-2 rounded-xl bg-[#002970] text-white text-xs font-bold"
              >
                Pay a Merchant
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {hub.my_referral_coupons.map((c) => {
              const isActive = c.status === "ACTIVE";
              return (
                <div
                  key={c.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-4 ${
                    isActive
                      ? "bg-gradient-to-br from-white to-sky-50/70 border-sky-200"
                      : "bg-slate-50 border-slate-200 opacity-80"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-full bg-[#002970] text-white text-[10px] font-bold uppercase">
                        {c.merchant_category}
                      </span>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                          c.status === "CLAIMED"
                            ? "bg-emerald-100 text-emerald-700"
                            : isActive
                              ? "bg-sky-100 text-[#0070E0]"
                              : "bg-slate-200 text-slate-600"
                        }`}
                      >
                        {c.status === "CLAIMED" ? "FRIEND JOINED ✓" : c.status}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-[#0B2545] mt-2.5">{c.merchant_name}</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Friend gets <strong>{formatINR(c.friend_discount_amount)}</strong> off (min {formatINR(c.min_spend_amount)}) &bull; You earn{" "}
                      <strong className="text-emerald-700">{formatINR(c.referrer_reward_amount)}</strong>!
                    </p>
                  </div>

                  <div className="space-y-2 pt-2 border-t border-slate-200/70">
                    <div className="flex items-center justify-between gap-2 bg-white rounded-xl border border-dashed border-[#0070E0] px-3 py-2">
                      <code className="font-mono font-extrabold text-sm text-[#002970] tracking-wider">
                        {c.code}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyCode(c.code, "Treat")}
                        className="text-xs font-bold text-[#0070E0] flex items-center gap-1 hover:underline"
                      >
                        {copiedCode === c.code ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                        <span>{copiedCode === c.code ? "Copied" : "Copy"}</span>
                      </button>
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {c.status === "CLAIMED"
                        ? `Reward credited ${c.claimed_at ? formatDateTime(c.claimed_at) : ""}`
                        : `Valid until ${formatDateTime(c.expires_at)}`}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Neighborhood Combo Swaps */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Handshake className="h-5 w-5 text-amber-600" />
          <h2 className="text-lg font-extrabold text-[#0B2545]">
            2. Neighborhood Combo Passes — Timed Local Swaps
          </h2>
        </div>
        <p className="text-xs text-slate-500 -mt-2">
          Pay at one neighborhood shop and immediately unlock a timed bonus discount at a nearby partner shop.
        </p>

        {!hub?.combo_passes?.length ? (
          <EmptyState
            icon={Handshake}
            title="No Combo Passes unlocked yet"
            description="When you pay a merchant (and another local shop exists), a timed cross-merchant pass appears here automatically."
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {hub.combo_passes.map((p) => {
              const active = p.status === "ACTIVE";
              return (
                <div
                  key={p.id}
                  className={`rounded-2xl border p-5 flex flex-col justify-between gap-3 ${
                    active ? "bg-amber-50/40 border-amber-200" : "bg-slate-50 border-slate-200 opacity-80"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2.5 py-0.5 rounded-lg bg-amber-100 text-amber-800 text-xs font-extrabold">
                        FLAT {formatINR(p.discount_amount)} OFF
                      </span>
                      <span className="text-[11px] font-bold text-slate-600 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-amber-600" />
                        {active ? `Use before ${formatDateTime(p.expires_at)}` : p.status}
                      </span>
                    </div>
                    <h3 className="font-extrabold text-[#0B2545] mt-2">{p.title}</h3>
                    <p className="text-xs text-slate-600 mt-1">
                      Unlocked via <strong>{p.trigger_merchant_name}</strong> → Redeem at{" "}
                      <strong className="text-[#002970]">{p.partner_merchant_name}</strong> ({p.partner_category}) on {formatINR(p.min_partner_spend)}+
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-amber-200/60">
                    <div className="flex items-center gap-2">
                      <code className="px-2.5 py-1 rounded-lg bg-white border border-amber-300 font-mono text-xs font-extrabold text-amber-900">
                        {p.pass_code}
                      </code>
                      <button
                        type="button"
                        onClick={() => copyCode(p.pass_code, "Combo")}
                        className="text-xs font-bold text-amber-800 hover:underline flex items-center gap-1"
                      >
                        <Copy className="h-3 w-3" />
                        Copy
                      </button>
                    </div>
                    {active && (
                      <Link
                        to="/customer/pay"
                        className="px-3 py-1.5 rounded-lg bg-[#002970] text-white text-xs font-bold"
                      >
                        Use at Checkout →
                      </Link>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 3: Dead-Hour Filler Flash Offers */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Zap className="h-5 w-5 text-[#00BAF2]" />
          <h2 className="text-lg font-extrabold text-[#0B2545]">
            3. Dead-Hour Flash Offers — Soundbox Live Deals
          </h2>
        </div>
        <p className="text-xs text-slate-500 -mt-2">
          Limited-slot off-peak offers launched by local shops to fill slow hours — hear the Paytm Soundbox confirm your claim!
        </p>

        {!hub?.flash_offers?.length ? (
          <EmptyState
            icon={Zap}
            title="No live Flash Offers right now"
            description="Switch to a Merchant profile and launch a 1-tap Dead-Hour Filler deal from Growth Studio!"
          />
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {hub.flash_offers.map((fo) => {
              const soldOut = fo.remaining_slots <= 0;
              return (
                <div
                  key={fo.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col justify-between gap-4 shadow-xs"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 flex-wrap">
                      <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F7FF] text-[#002970] text-xs font-extrabold">
                        ₹{Number(fo.discount_amount)} OFF
                      </span>
                      <span className="text-[11px] font-bold text-slate-500 flex items-center gap-1">
                        <Clock className="h-3.5 w-3.5 text-[#00BAF2]" />
                        {fo.window_label}
                      </span>
                    </div>
                    {fo.matches_user_habit && (
                      <div className="inline-flex items-center gap-1 mt-2 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 text-[10px] font-bold">
                        <Sparkles className="h-3 w-3" />
                        Matches your {fo.category} habit
                      </div>
                    )}
                    <h3 className="font-extrabold text-[#0B2545] mt-2">{fo.title}</h3>
                    <p className="text-xs font-semibold text-[#0070E0] mt-0.5">
                      {fo.merchant_name} &bull; Min {formatINR(fo.min_spend_amount)}
                    </p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Target: {fo.target_segment}
                    </p>

                    {/* Slot Meter */}
                    <div className="mt-3">
                      <div className="flex justify-between text-[11px] font-bold text-slate-600 mb-1">
                        <span>{fo.claimed_count}/{fo.max_claims} claimed</span>
                        <span className={soldOut ? "text-rose-600" : "text-emerald-700"}>
                          {soldOut ? "Sold Out" : `${fo.remaining_slots} left`}
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-[#00BAF2] to-[#0070E0] transition-all"
                          style={{
                            width: `${Math.min(100, (fo.claimed_count / Math.max(1, fo.max_claims)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                  </div>

                  {fo.already_claimed ? (
                    <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 flex items-center justify-between gap-2">
                      <div>
                        <div className="text-[10px] font-bold text-emerald-700 uppercase">Claimed Code</div>
                        <code className="font-mono text-xs font-extrabold text-emerald-900">
                          {fo.claim_code}
                        </code>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          playSoundboxAnnouncement(fo.soundbox_message);
                          setSoundboxBanner(`Paytm Soundbox: "${fo.soundbox_message}" — Code: ${fo.claim_code}`);
                        }}
                        className="px-2.5 py-1.5 rounded-lg bg-white border border-emerald-200 text-xs font-bold text-emerald-700 flex items-center gap-1"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                        Replay
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={soldOut || claimFlashMutation.isPending}
                      onClick={() => claimFlashMutation.mutate(fo.id)}
                      className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-xs font-bold disabled:opacity-50 flex items-center justify-center gap-1.5"
                    >
                      <Zap className="h-3.5 w-3.5" />
                      <span>{soldOut ? "All Spots Claimed" : "Claim Flash Deal (Soundbox)"}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
};
