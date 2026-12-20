import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Flame,
  Gavel,
  Power,
  Send,
  Users,
  Volume2,
} from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { liveMarketApi } from "../../services/api";
import { extractErrorMessage, formatDateTime, formatINR } from "../../utils/format";
import { playSoundboxAnnouncement } from "../../utils/soundbox";

export const MerchantLiveStudioPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [bidFormOpen, setBidFormOpen] = useState<string | null>(null);
  const [offerTitle, setOfferTitle] = useState("Hot Combo + Cold Coffee");
  const [bidPrice, setBidPrice] = useState("120");
  const [origPrice, setOrigPrice] = useState("180");
  const [pickupMin, setPickupMin] = useState("15");
  const [slots, setSlots] = useState("8");

  // Crowd-Drop Campaign Form
  const [campTitle, setCampTitle] = useState("Squad Coffee & Snacks Drop");
  const [minSpend, setMinSpend] = useState("100");
  const [windowMin, setWindowMin] = useState("15");
  const [t1Count, setT1Count] = useState("2");
  const [t1Cb, setT1Cb] = useState("15");
  const [t2Count, setT2Count] = useState("3");
  const [t2Cb, setT2Cb] = useState("25");
  const [t3Count, setT3Count] = useState("5");
  const [t3Cb, setT3Cb] = useState("40");

  const { data: hub, isLoading } = useQuery({
    queryKey: ["merchant-live-market"],
    queryFn: liveMarketApi.getMerchantHub,
    refetchInterval: 8000,
  });

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["merchant-live-market"] });
    queryClient.invalidateQueries({ queryKey: ["merchant-analytics"] });
  };

  const bidMutation = useMutation({
    mutationFn: (demandId: string) =>
      liveMarketApi.submitBid(demandId, {
        offer_title: offerTitle.trim(),
        bid_price: parseFloat(bidPrice),
        original_price: origPrice.trim() ? parseFloat(origPrice) : undefined,
        slots_available: parseInt(slots, 10) || 5,
        pickup_minutes: parseInt(pickupMin, 10) || 15,
      }),
    onSuccess: () => {
      setBidFormOpen(null);
      invalidate();
      showToast("Your counter-bid is LIVE for the customer!", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const campMutation = useMutation({
    mutationFn: () =>
      liveMarketApi.createCampaign({
        title: campTitle.trim(),
        min_spend_amount: parseFloat(minSpend),
        window_minutes: parseInt(windowMin, 10) || 15,
        tier1_count: parseInt(t1Count, 10),
        tier1_cashback: parseFloat(t1Cb),
        tier2_count: parseInt(t2Count, 10),
        tier2_cashback: parseFloat(t2Cb),
        tier3_count: parseInt(t3Count, 10),
        tier3_cashback: parseFloat(t3Cb),
      }),
    onSuccess: () => {
      invalidate();
      showToast("Crowd-Drop Pricing Ladder launched!", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const toggleMutation = useMutation({
    mutationFn: (id: string) => liveMarketApi.toggleCampaign(id),
    onSuccess: () => {
      invalidate();
      showToast("Campaign updated.", "info");
    },
  });

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={3} />
      </div>
    );
  }

  return (
    <div className="space-y-7">
      {/* Clean Merchant Header */}
      <div className="sw-card p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0070E0]">
              Merchant Demand &amp; Group Offers
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1 tracking-tight">
              Reverse Auction Board &amp; Crowd-Drop Studio
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-2xl">
              Respond to nearby buyer budget requests with targeted offers, and configure Crowd-Drop group cashback ladders.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-3 shrink-0">
            <div className="rounded-xl bg-slate-50 border border-slate-200 px-4 py-3 text-center">
              <div className="text-2xl font-bold text-[#0F172A] tabular-nums">
                {hub?.auction_board.open_demands.length ?? 0}
              </div>
              <div className="text-[10px] font-semibold uppercase text-slate-500">Open Buyers</div>
            </div>
            <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-3 text-center">
              <div className="text-2xl font-bold text-emerald-700 tabular-nums">
                {hub?.auction_board.my_accepted_bids ?? 0}
              </div>
              <div className="text-[10px] font-semibold uppercase text-emerald-700">Bids Won</div>
            </div>
          </div>
        </div>
      </div>

      {/* SECTION 1: Live Reverse Auction Board */}
      <section className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-lg font-bold text-[#111827] flex items-center gap-2">
            <Gavel className="h-5 w-5 text-orange-600" />
            <span>1. Flip-the-Menu — Live Buyer Demand Board</span>
          </h2>
          {hub?.auction_board.demand_pools.length ? (
            <div className="flex flex-wrap gap-2">
              {hub.auction_board.demand_pools.map((p) => (
                <span
                  key={p.category}
                  className="px-3 py-1 rounded-full bg-amber-50 border border-amber-200 text-xs font-extrabold text-amber-800"
                >
                  {p.active_buyers} buyer{p.active_buyers > 1 ? "s" : ""} in {p.category} ({formatINR(p.min_budget)}–{formatINR(p.max_budget)})
                </span>
              ))}
            </div>
          ) : null}
        </div>

        {!hub?.auction_board.open_demands.length ? (
          <EmptyState
            icon={Gavel}
            title="No live buyer requests right now"
            description="Switch to a Customer profile → 'Auction & Crowd-Drop' → broadcast a ₹120 budget request to watch it appear live here!"
          />
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {hub.auction_board.open_demands.map((d) => {
              const isOpen = bidFormOpen === d.id;
              return (
                <div key={d.id} className="sw-card p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#002970] text-white text-xs font-extrabold tabular-nums">
                          Budget {formatINR(d.budget_amount)}
                        </span>
                        <span className="text-xs font-bold text-[#0070E0]">{d.category}</span>
                        <span className="text-xs text-slate-400">&bull; {d.radius_km} km</span>
                      </div>
                      <h3 className="font-extrabold text-[#0B2545] mt-2">{d.craving_note}</h3>
                      <p className="text-[11px] text-slate-500 mt-0.5">
                        {d.bid_count} bid{d.bid_count !== 1 ? "s" : ""} placed &bull; Expires {formatDateTime(d.expires_at)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setBidFormOpen(isOpen ? null : d.id);
                        setBidPrice(String(Number(d.budget_amount)));
                        setOrigPrice(String(Math.round(Number(d.budget_amount) * 1.4)));
                      }}
                      className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-xs font-bold shrink-0"
                    >
                      {isOpen ? "Close" : "Drop Bid"}
                    </button>
                  </div>

                  {isOpen && (
                    <form
                      onSubmit={(e) => {
                        e.preventDefault();
                        bidMutation.mutate(d.id);
                      }}
                      className="rounded-xl bg-sky-50/70 border border-sky-200 p-4 space-y-3"
                    >
                      <input
                        required
                        value={offerTitle}
                        onChange={(e) => setOfferTitle(e.target.value)}
                        placeholder="e.g. Veg Wrap + Cold Coffee Combo"
                        className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                      />
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500">Bid Price (₹)</label>
                          <input
                            type="number"
                            required
                            max={Number(d.budget_amount)}
                            value={bidPrice}
                            onChange={(e) => setBidPrice(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm font-bold"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500">Menu Price (₹)</label>
                          <input
                            type="number"
                            value={origPrice}
                            onChange={(e) => setOrigPrice(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500">Pickup (min)</label>
                          <input
                            type="number"
                            value={pickupMin}
                            onChange={(e) => setPickupMin(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500">Left</label>
                          <input
                            type="number"
                            value={slots}
                            onChange={(e) => setSlots(e.target.value)}
                            className="w-full rounded-lg border border-slate-300 bg-white px-2.5 py-1.5 text-sm"
                          />
                        </div>
                      </div>
                      <button
                        type="submit"
                        disabled={bidMutation.isPending}
                        className="w-full py-2 rounded-xl bg-[#002970] text-white text-xs font-bold flex items-center justify-center gap-1.5"
                      >
                        <Send className="h-3.5 w-3.5" />
                        <span>{bidMutation.isPending ? "Sending..." : "Send Counter-Bid to Buyer"}</span>
                      </button>
                    </form>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* SECTION 2: Crowd-Drop Pricing Campaigns */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 sw-card p-6 border-t-4 border-t-emerald-600 space-y-4 h-fit">
          <div>
            <h2 className="text-lg font-bold text-[#111827] flex items-center gap-2">
              <Users className="h-5 w-5 text-emerald-700" />
              <span>2. Launch Crowd-Drop Ladder</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              The more friends scan &amp; pay inside your time window, the higher cashback EVERYBODY gets — announced live on your Soundbox!
            </p>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              campMutation.mutate();
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Campaign Title</label>
              <input
                required
                value={campTitle}
                onChange={(e) => setCampTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Min Bill (₹)</label>
                <input
                  type="number"
                  value={minSpend}
                  onChange={(e) => setMinSpend(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Window (mins)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={windowMin}
                  onChange={(e) => setWindowMin(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {[
                { label: "Lvl 1", c: t1Count, sc: setT1Count, b: t1Cb, sb: setT1Cb },
                { label: "Lvl 2", c: t2Count, sc: setT2Count, b: t2Cb, sb: setT2Cb },
                { label: "Lvl 3", c: t3Count, sc: setT3Count, b: t3Cb, sb: setT3Cb },
              ].map((row) => (
                <div key={row.label} className="rounded-xl bg-slate-50 border border-slate-200 p-2.5 space-y-1.5">
                  <div className="text-[10px] font-extrabold uppercase text-[#002970]">{row.label}</div>
                  <input
                    type="number"
                    value={row.c}
                    onChange={(e) => row.sc(e.target.value)}
                    placeholder="Buyers"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs"
                  />
                  <input
                    type="number"
                    value={row.b}
                    onChange={(e) => row.sb(e.target.value)}
                    placeholder="₹ Back"
                    className="w-full rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs font-bold text-emerald-700"
                  />
                </div>
              ))}
            </div>
            <button
              type="submit"
              disabled={campMutation.isPending}
              className="w-full py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-semibold"
            >
              {campMutation.isPending ? "Launching..." : "Launch Crowd-Drop Campaign"}
            </button>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-4">
          <h3 className="font-extrabold text-[#0B2545]">
            Your Crowd-Drop Campaigns ({hub?.campaigns.length ?? 0})
          </h3>
          {!hub?.campaigns.length ? (
            <EmptyState
              icon={Users}
              title="No Crowd-Drop campaigns launched yet"
              description="Click 'Launch Crowd-Drop Campaign' so customers can bring their squads into your shop!"
            />
          ) : (
            hub.campaigns.map((c) => (
              <div key={c.id} className="sw-card p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-extrabold text-[#0B2545]">{c.title}</span>
                    <span
                      className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        c.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {c.is_active ? "LIVE" : "PAUSED"}
                    </span>
                  </div>
                  <div className="text-xs text-slate-600 mt-1">
                    {c.tier1_count}→{formatINR(c.tier1_cashback)} &bull; {c.tier2_count}→{formatINR(c.tier2_cashback)} &bull; {c.tier3_count}→{formatINR(c.tier3_cashback)} ({c.window_minutes} min window)
                  </div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {c.live_sessions_count} live squad{c.live_sessions_count !== 1 ? "s" : ""} &bull; {c.total_participants} total walk-ins
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleMutation.mutate(c.id)}
                  className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold flex items-center gap-1 shrink-0"
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{c.is_active ? "Pause" : "Resume"}</span>
                </button>
              </div>
            ))
          )}

          {hub?.active_sessions.length ? (
            <div className="space-y-2.5 pt-2">
              <h3 className="text-sm font-extrabold text-[#0B2545]">Active Squad Sessions In Your Shop</h3>
              {hub.active_sessions.map((s) => (
                <div key={s.id} className="rounded-xl bg-emerald-50/60 border border-emerald-200 p-4 flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-extrabold text-emerald-800">
                      {s.join_code} &bull; Level {s.current_level} &bull; {s.participant_count} Friends In
                    </div>
                    <div className="text-[11px] text-emerald-700 mt-0.5">
                      Each earned {formatINR(s.current_cashback_each)} cashback
                    </div>
                  </div>
                  {s.soundbox_message && (
                    <button
                      type="button"
                      onClick={() => playSoundboxAnnouncement(s.soundbox_message!)}
                      className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-xs font-bold text-emerald-800 flex items-center gap-1 shrink-0"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      Play Soundbox
                    </button>
                  )}
                </div>
              ))}
            </div>
          ) : null}
        </div>
      </section>
    </div>
  );
};
