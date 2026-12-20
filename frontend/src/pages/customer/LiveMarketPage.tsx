import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  Copy,
  Flame,
  Gavel,
  MapPin,
  Sparkles,
  Users,
  Volume2,
  XCircle,
} from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { customerApi, liveMarketApi } from "../../services/api";
import { CATEGORIES, extractErrorMessage, formatDateTime, formatINR } from "../../utils/format";
import { playSoundboxAnnouncement } from "../../utils/soundbox";

export const LiveMarketPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();
  const [tab, setTab] = useState<"auction" | "crowd">("auction");

  // Reverse Auction Form
  const [category, setCategory] = useState("Food");
  const [budget, setBudget] = useState("120");
  const [craving, setCraving] = useState("Quick spicy lunch near campus");
  const [radiusKm, setRadiusKm] = useState("1.0");

  // Crowd-Drop State
  const [joinCode, setJoinCode] = useState("");
  const [joinAmount, setJoinAmount] = useState("150");
  const [startAmounts, setStartAmounts] = useState<Record<string, string>>({});
  const [soundboxBanner, setSoundboxBanner] = useState<{ text: string; leveled: boolean } | null>(null);

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });

  const { data: hub, isLoading } = useQuery({
    queryKey: ["customer-live-market"],
    queryFn: liveMarketApi.getCustomerHub,
    refetchInterval: 8000,
  });

  const invalidateAll = () => {
    queryClient.invalidateQueries({ queryKey: ["customer-live-market"] });
    queryClient.invalidateQueries({ queryKey: ["wallet"] });
    queryClient.invalidateQueries({ queryKey: ["wallet-ledger"] });
    queryClient.invalidateQueries({ queryKey: ["customer-analytics"] });
    queryClient.invalidateQueries({ queryKey: ["customer-recent-tx"] });
    queryClient.invalidateQueries({ queryKey: ["customer-transactions"] });
    queryClient.invalidateQueries({ queryKey: ["customer-safe-to-spend"] });
  };

  const createDemandMutation = useMutation({
    mutationFn: () =>
      liveMarketApi.createDemand({
        category,
        budget_amount: parseFloat(budget),
        craving_note: craving.trim(),
        radius_km: parseFloat(radiusKm) || 1.0,
        duration_minutes: 30,
      }),
    onSuccess: () => {
      invalidateAll();
      showToast("Your budget broadcast is LIVE! Nearby shops can now bid for you.", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const cancelDemandMutation = useMutation({
    mutationFn: (id: string) => liveMarketApi.cancelDemand(id),
    onSuccess: () => {
      invalidateAll();
      showToast("Request cancelled.", "info");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const acceptBidMutation = useMutation({
    mutationFn: ({ demandId, bidId }: { demandId: string; bidId: string }) =>
      liveMarketApi.acceptBid(demandId, bidId),
    onSuccess: (res) => {
      invalidateAll();
      playSoundboxAnnouncement(
        `Reverse Auction deal confirmed! Paid ${Number(res.amount_paid)} rupees to ${res.merchant_name}.`
      );
      showToast(res.message, "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const startCrowdMutation = useMutation({
    mutationFn: ({ campaignId, amount }: { campaignId: string; amount: number }) =>
      liveMarketApi.startCrowdDrop(campaignId, amount),
    onSuccess: (res) => {
      invalidateAll();
      setJoinCode(res.session.join_code);
      playSoundboxAnnouncement(res.soundbox_message);
      setSoundboxBanner({ text: res.soundbox_message, leveled: false });
      showToast(res.message, "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const joinCrowdMutation = useMutation({
    mutationFn: () => liveMarketApi.joinCrowdDrop(joinCode.trim().toUpperCase(), parseFloat(joinAmount)),
    onSuccess: (res) => {
      invalidateAll();
      setJoinCode("");
      playSoundboxAnnouncement(res.soundbox_message);
      setSoundboxBanner({ text: res.soundbox_message, leveled: res.leveled_up });
      showToast(res.message, "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const copyText = (txt: string, label: string) => {
    navigator.clipboard?.writeText(txt).catch(() => undefined);
    showToast(`${label} ${txt} copied!`, "info");
  };

  if (isLoading) {
    return (
      <div className="space-y-6">
        <CardSkeleton count={3} />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Clean Header Card */}
      <div className="sw-card p-6 sm:p-7">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <span className="text-[11px] font-semibold uppercase tracking-wider text-[#0070E0]">
              Hyperlocal Deals &amp; Group Pricing
            </span>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#0F172A] mt-1 tracking-tight">
              Flip-the-Menu &amp; Crowd-Drop Pricing
            </h1>
            <p className="text-sm text-slate-500 mt-1.5 max-w-2xl">
              Post your budget so nearby merchants bid for your order, or join a friend&apos;s Crowd-Drop session to unlock group cashback.
            </p>
          </div>
          <div className="flex flex-col items-start lg:items-end gap-1 shrink-0 rounded-xl bg-slate-50 border border-slate-200 px-4 py-3">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Available Balance
            </div>
            <div className="text-2xl font-bold text-[#002970] tabular-nums">
              {formatINR(wallet?.balance ?? 0)}
            </div>
          </div>
        </div>

        {/* Clean Segmented Tab Switch */}
        <div className="inline-flex mt-5 p-1 rounded-xl bg-slate-100 border border-slate-200/80 gap-1">
          <button
            type="button"
            onClick={() => setTab("auction")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 ${
              tab === "auction"
                ? "bg-white text-[#002970] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Gavel className="h-3.5 w-3.5" />
            <span>Flip-the-Menu Auction ({hub?.my_demands.length ?? 0})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("crowd")}
            className={`px-4 py-2 rounded-lg text-xs font-semibold flex items-center gap-2 ${
              tab === "crowd"
                ? "bg-white text-[#002970] shadow-2xs"
                : "text-slate-600 hover:text-slate-900"
            }`}
          >
            <Users className="h-3.5 w-3.5" />
            <span>Crowd-Drop Pricing ({hub?.live_sessions.length ?? 0} Live)</span>
          </button>
        </div>
      </div>

      {/* Live Soundbox Celebration Banner */}
      {soundboxBanner && (
        <div
          className={`rounded-2xl p-5 text-white flex items-center justify-between gap-4 shadow-md animate-fade-up ${
            soundboxBanner.leveled
              ? "bg-gradient-to-r from-emerald-600 via-teal-600 to-[#0070E0]"
              : "bg-gradient-to-r from-[#002970] to-[#0070E0]"
          }`}
        >
          <div className="flex items-center gap-3.5">
            <div className="p-3 rounded-2xl bg-white/15 shrink-0">
              <Volume2 className="h-5 w-5 text-amber-300" />
            </div>
            <div>
              <div className="text-[10px] font-extrabold uppercase tracking-widest text-white/80">
                {soundboxBanner.leveled
                  ? "Crowd-Drop Level-Up • Paytm Soundbox Live"
                  : "Paytm Soundbox Announcement"}
              </div>
              <div className="text-sm font-bold mt-0.5">{soundboxBanner.text}</div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSoundboxBanner(null)}
            className="text-xs font-bold px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {tab === "auction" ? (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Post Demand Form */}
          <div className="lg:col-span-5 sw-card p-6 border-t-4 border-t-orange-500 space-y-4 h-fit">
            <div>
              <h2 className="text-lg font-bold text-[#111827] flex items-center gap-2">
                <Gavel className="h-5 w-5 text-orange-600" />
                <span>Post Your Budget Request</span>
              </h2>
              <p className="text-xs text-slate-500 mt-1">
                Stop scrolling expensive menus. Name your price and let nearby shops pitch combos straight to you!
              </p>
            </div>

            <div className="flex flex-wrap gap-1.5">
              {[
                { label: "₹120 Lunch", amt: "120", note: "Quick filling lunch near campus", cat: "Food" },
                { label: "₹90 Chai + Snack", amt: "90", note: "Evening chai and hot snack", cat: "Food" },
                { label: "₹250 Dinner", amt: "250", note: "Combo meal for two friends", cat: "Food" },
              ].map((q) => (
                <button
                  key={q.label}
                  type="button"
                  onClick={() => {
                    setBudget(q.amt);
                    setCraving(q.note);
                    setCategory(q.cat);
                  }}
                  className="text-[11px] font-bold px-2.5 py-1 rounded-full bg-sky-50 text-[#002970] border border-sky-200 hover:bg-sky-100"
                >
                  {q.label}
                </button>
              ))}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                createDemandMutation.mutate();
              }}
              className="space-y-3.5"
            >
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Your Max Budget (₹)</label>
                  <input
                    type="number"
                    min={10}
                    step="1"
                    required
                    value={budget}
                    onChange={(e) => setBudget(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-lg font-extrabold text-[#002970] tabular-nums focus:outline-none focus:border-[#00BAF2]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full rounded-xl border border-slate-300 px-3 py-2.5 text-sm bg-white"
                  >
                    {CATEGORIES.map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">What are you craving?</label>
                <input
                  required
                  minLength={3}
                  value={craving}
                  onChange={(e) => setCraving(e.target.value)}
                  placeholder="Veg biryani, coffee + wrap, quick dinner..."
                  className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00BAF2]"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Radius (km)</label>
                <select
                  value={radiusKm}
                  onChange={(e) => setRadiusKm(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  <option value="0.5">0.5 km (Walking distance)</option>
                  <option value="1.0">1.0 km (Nearby belt)</option>
                  <option value="2.0">2.0 km (Quick ride)</option>
                </select>
              </div>
              <button
                type="submit"
                disabled={createDemandMutation.isPending}
                className="w-full py-3 rounded-xl bg-orange-600 hover:bg-orange-700 text-white font-semibold text-sm shadow-2xs flex items-center justify-center gap-2"
              >
                <Flame className="h-4 w-4 text-amber-200" />
                <span>{createDemandMutation.isPending ? "Broadcasting..." : "Broadcast My Budget Live"}</span>
              </button>
            </form>
          </div>

          {/* Active Requests & Competing Merchant Bids */}
          <div className="lg:col-span-7 space-y-4">
            <h2 className="font-extrabold text-[#0B2545] text-lg">
              Your Live Requests &amp; Shop Bids
            </h2>
            {!hub?.my_demands?.length ? (
              <EmptyState
                icon={Gavel}
                title="No budget broadcasts yet"
                description="Post your ₹120 budget on the left, then switch to a Merchant profile → 'Auction & Crowd-Drop' to drop a competing bid!"
              />
            ) : (
              hub.my_demands.map((d) => (
                <div key={d.id} className="sw-card p-5 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="px-2.5 py-0.5 rounded-lg bg-[#002970] text-white text-xs font-extrabold tabular-nums">
                          Max {formatINR(d.budget_amount)}
                        </span>
                        <span className="px-2.5 py-0.5 rounded-full bg-sky-50 text-[#0070E0] text-[11px] font-bold">
                          {d.category}
                        </span>
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${
                            d.status === "OPEN"
                              ? "bg-emerald-50 text-emerald-700"
                              : d.status === "ACCEPTED"
                                ? "bg-sky-100 text-[#002970]"
                                : "bg-slate-100 text-slate-500"
                          }`}
                        >
                          {d.status}
                        </span>
                      </div>
                      <h3 className="font-extrabold text-[#0B2545] mt-2">{d.craving_note}</h3>
                      <div className="text-xs text-slate-500 flex items-center gap-3 mt-1">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5" /> {d.radius_km} km
                        </span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> Ends {formatDateTime(d.expires_at)}
                        </span>
                      </div>
                    </div>
                    {d.status === "OPEN" && (
                      <button
                        type="button"
                        onClick={() => cancelDemandMutation.mutate(d.id)}
                        className="text-xs font-bold text-rose-600 hover:underline flex items-center gap-1"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        Cancel
                      </button>
                    )}
                  </div>

                  {/* Merchant Bids */}
                  {d.bids.length === 0 ? (
                    <div className="rounded-xl bg-slate-50 border border-dashed border-slate-300 p-4 text-xs text-slate-500 flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[#00BAF2] shrink-0" />
                      <span>Waiting for local shops to bid within your {formatINR(d.budget_amount)} budget...</span>
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
                        {d.bids.length} Competing Bid{d.bids.length > 1 ? "s" : ""} (Sorted Lowest Price First)
                      </div>
                      {d.bids.map((b) => (
                        <div
                          key={b.id}
                          className={`rounded-xl border p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
                            b.status === "ACCEPTED"
                              ? "bg-emerald-50/70 border-emerald-200"
                              : b.status === "OUTBID"
                                ? "bg-slate-50 border-slate-200 opacity-60"
                                : "bg-sky-50/40 border-sky-200"
                          }`}
                        >
                          <div>
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-extrabold text-sm text-[#0B2545]">{b.merchant_name}</span>
                              {Number(b.savings_amount) > 0 && (
                                <span className="px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 text-[10px] font-extrabold">
                                  SAVE {formatINR(b.savings_amount)}
                                </span>
                              )}
                            </div>
                            <div className="text-xs font-semibold text-slate-700 mt-0.5">{b.offer_title}</div>
                            <div className="text-[11px] text-slate-500 mt-0.5">
                              Ready in {b.pickup_minutes} min &bull; {b.slots_available} left
                            </div>
                          </div>

                          <div className="flex items-center gap-3 shrink-0">
                            <div className="text-right">
                              <div className="text-lg font-extrabold text-[#002970] tabular-nums">
                                {formatINR(b.bid_price)}
                              </div>
                              {b.original_price && (
                                <div className="text-[11px] text-slate-400 line-through tabular-nums">
                                  {formatINR(b.original_price)}
                                </div>
                              )}
                            </div>
                            {d.status === "OPEN" && b.status === "ACTIVE" ? (
                              <button
                                type="button"
                                disabled={acceptBidMutation.isPending}
                                onClick={() => acceptBidMutation.mutate({ demandId: d.id, bidId: b.id })}
                                className="px-4 py-2 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-xs font-bold shadow-xs hover:opacity-95"
                              >
                                Accept &amp; Pay
                              </button>
                            ) : b.status === "ACCEPTED" ? (
                              <span className="inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                                <CheckCircle2 className="h-4 w-4" />
                                Won
                              </span>
                            ) : null}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Join a Friend's Crowd-Drop Code */}
          <div className="sw-card p-6 bg-[#F8F6FF] border-violet-200/80 border-t-4 border-t-violet-600">
            <h2 className="font-bold text-[#111827] text-lg flex items-center gap-2">
              <Users className="h-5 w-5 text-violet-700" />
              <span>Join a Friend&apos;s Live Crowd-Drop</span>
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Got a <code>CROWD-XXXXXX</code> code on WhatsApp? Enter it here, pay your share, and unlock instant cashback for <strong>everyone</strong> in the group!
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                joinCrowdMutation.mutate();
              }}
              className="grid grid-cols-1 sm:grid-cols-12 gap-3 mt-4"
            >
              <input
                required
                value={joinCode}
                onChange={(e) => setJoinCode(e.target.value.toUpperCase())}
                placeholder="CROWD-AB12CD"
                className="sm:col-span-5 rounded-xl border border-dashed border-[#0070E0] bg-white px-4 py-2.5 text-sm font-mono font-bold uppercase"
              />
              <input
                required
                type="number"
                min={1}
                value={joinAmount}
                onChange={(e) => setJoinAmount(e.target.value)}
                placeholder="Amount (₹)"
                className="sm:col-span-3 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-bold"
              />
              <button
                type="submit"
                disabled={joinCrowdMutation.isPending}
                className="sm:col-span-4 py-2.5 rounded-xl bg-violet-700 hover:bg-violet-800 text-white text-sm font-semibold shadow-2xs"
              >
                {joinCrowdMutation.isPending ? "Joining..." : "Join & Trigger Cashback"}
              </button>
            </form>
          </div>

          {/* Live Crowd-Drop Sessions */}
          {hub?.live_sessions?.length ? (
            <div className="space-y-3">
              <h3 className="font-bold text-[#0F172A] text-base flex items-center gap-2">
                <span>Live Crowd Sessions ({hub.live_sessions.length})</span>
              </h3>
              <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                {hub.live_sessions.map((s) => {
                  const pct = Math.min(100, (s.participant_count / Math.max(1, s.tier3_count)) * 100);
                  return (
                    <div key={s.id} className="sw-card p-5 space-y-4">
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="px-2.5 py-0.5 rounded-full bg-gradient-to-r from-amber-500 to-orange-500 text-white text-[10px] font-extrabold uppercase">
                              Level {s.current_level}
                            </span>
                            <span className="text-xs font-bold text-[#0070E0]">{s.merchant_name}</span>
                          </div>
                          <h4 className="font-extrabold text-[#0B2545] mt-1.5">{s.campaign_title}</h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            {s.participant_count} friend{s.participant_count !== 1 ? "s" : ""} in &bull; Ends {formatDateTime(s.expires_at)}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(s.join_code, "Crowd code")}
                          className="px-2.5 py-1.5 rounded-xl bg-sky-50 border border-sky-200 font-mono text-xs font-extrabold text-[#002970] flex items-center gap-1.5 shrink-0"
                        >
                          {s.join_code}
                          <Copy className="h-3 w-3" />
                        </button>
                      </div>

                      {/* Ladder Progress Bar */}
                      <div className="space-y-2">
                        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
                          <div
                            className="h-full rounded-full bg-gradient-to-r from-[#00BAF2] via-[#0070E0] to-emerald-500 transition-all duration-500"
                            style={{ width: `${pct}%` }}
                          />
                        </div>
                        <div className="grid grid-cols-3 gap-2 text-center text-[11px]">
                          {[
                            { lvl: 1, cnt: s.tier1_count, cb: s.tier1_cashback },
                            { lvl: 2, cnt: s.tier2_count, cb: s.tier2_cashback },
                            { lvl: 3, cnt: s.tier3_count, cb: s.tier3_cashback },
                          ].map((t) => {
                            const unlocked = s.current_level >= t.lvl;
                            return (
                              <div
                                key={t.lvl}
                                className={`rounded-lg py-1.5 border font-bold ${
                                  unlocked
                                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                                    : "bg-slate-50 border-slate-200 text-slate-500"
                                }`}
                              >
                                {t.cnt} friends → {formatINR(t.cb)}
                              </div>
                            );
                          })}
                        </div>
                      </div>

                      {/* Participants */}
                      <div className="flex flex-wrap gap-1.5">
                        {s.participants.map((p, idx) => (
                          <span
                            key={idx}
                            className="px-2.5 py-1 rounded-full bg-sky-50 text-[#002970] text-[11px] font-bold"
                          >
                            {p.first_name} • +{formatINR(p.cashback_credited)} back
                          </span>
                        ))}
                      </div>

                      <div className="flex items-center justify-between pt-2 border-t border-slate-100 gap-2">
                        {s.soundbox_message && (
                          <button
                            type="button"
                            onClick={() => {
                              playSoundboxAnnouncement(s.soundbox_message!);
                              setSoundboxBanner({ text: s.soundbox_message!, leveled: s.current_level > 0 });
                            }}
                            className="text-xs font-bold text-[#0070E0] flex items-center gap-1 hover:underline"
                          >
                            <Volume2 className="h-3.5 w-3.5" />
                            Hear Soundbox
                          </button>
                        )}
                        {s.already_joined ? (
                          <span className="text-xs font-extrabold text-emerald-700">
                            You&apos;re in! Share code to level up
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setJoinCode(s.join_code);
                              setJoinAmount(String(Number(s.min_spend_amount) || 150));
                            }}
                            className="px-3.5 py-1.5 rounded-xl bg-[#002970] text-white text-xs font-bold"
                          >
                            Fill Code to Join
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : null}

          {/* Active Merchant Crowd-Drop Campaigns */}
          <div className="space-y-3">
            <h3 className="font-extrabold text-[#0B2545] text-base">
              Start a New Crowd-Drop at a Local Shop
            </h3>
            {!hub?.active_campaigns?.length ? (
              <EmptyState
                icon={Users}
                title="No Crowd-Drop campaigns yet"
                description="Switch to a Merchant profile → 'Auction & Crowd-Drop' to launch your first Squad Cashback Ladder!"
              />
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                {hub.active_campaigns.map((c) => {
                  const amtVal = startAmounts[c.id] ?? String(Number(c.min_spend_amount) || 150);
                  return (
                    <div key={c.id} className="sw-card sw-card-hover p-5 flex flex-col justify-between gap-4">
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F7FF] text-[#002970] text-[11px] font-extrabold">
                            {c.window_minutes} MIN WINDOW
                          </span>
                          <span className="text-xs font-bold text-slate-500">{c.category}</span>
                        </div>
                        <h4 className="font-extrabold text-[#0B2545] mt-2.5">{c.title}</h4>
                        <p className="text-xs font-semibold text-[#0070E0] mt-0.5">
                          {c.merchant_name} &bull; Min {formatINR(c.min_spend_amount)}
                        </p>
                        <div className="mt-3 space-y-1 text-xs text-slate-600">
                          <div>Lvl 1: <strong>{c.tier1_count} friends</strong> → {formatINR(c.tier1_cashback)} each</div>
                          <div>Lvl 2: <strong>{c.tier2_count} friends</strong> → {formatINR(c.tier2_cashback)} each</div>
                          <div>Lvl 3: <strong>{c.tier3_count} friends</strong> → <strong className="text-emerald-700">{formatINR(c.tier3_cashback)} each</strong></div>
                        </div>
                      </div>
                      <div className="flex gap-2">
                        <input
                          type="number"
                          min={Number(c.min_spend_amount)}
                          value={amtVal}
                          onChange={(e) => setStartAmounts((p) => ({ ...p, [c.id]: e.target.value }))}
                          className="w-24 rounded-xl border border-slate-300 px-2.5 py-2 text-xs font-bold tabular-nums"
                        />
                        <button
                          type="button"
                          disabled={startCrowdMutation.isPending}
                          onClick={() =>
                            startCrowdMutation.mutate({ campaignId: c.id, amount: parseFloat(amtVal) })
                          }
                          className="flex-1 py-2 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-xs font-bold"
                        >
                          Pay &amp; Start Squad
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
