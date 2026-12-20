import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Handshake,
  IndianRupee,
  Power,
  Share2,
  Users,
  Volume2,
  Zap,
} from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { growthApi } from "../../services/api";
import { extractErrorMessage, formatINR } from "../../utils/format";
import { playSoundboxAnnouncement } from "../../utils/soundbox";

export const MerchantGrowthStudioPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const { data: hub, isLoading } = useQuery({
    queryKey: ["merchant-growth-hub"],
    queryFn: growthApi.getMerchantHub,
  });

  // Pass the Treat Settings State
  const [refEnabled, setRefEnabled] = useState(true);
  const [friendDisc, setFriendDisc] = useState("40");
  const [refReward, setRefReward] = useState("25");
  const [minQual, setMinQual] = useState("100");

  useEffect(() => {
    if (hub?.settings) {
      setRefEnabled(hub.settings.referral_enabled);
      setFriendDisc(String(Number(hub.settings.friend_discount_amount)));
      setRefReward(String(Number(hub.settings.referrer_reward_amount)));
      setMinQual(String(Number(hub.settings.min_qualifying_spend)));
    }
  }, [hub?.settings]);

  // Combo Form State
  const [partnerId, setPartnerId] = useState("");
  const [comboTitle, setComboTitle] = useState("");
  const [comboDisc, setComboDisc] = useState("30");
  const comboMinSpend = 100;
  const comboHours = 2;

  // Flash Offer Form State
  const [flashTitle, setFlashTitle] = useState("Afternoon Chai & Snack Rush");
  const [flashDisc, setFlashDisc] = useState("40");
  const [flashMin, setFlashMin] = useState("120");
  const [flashStart, setFlashStart] = useState("14");
  const [flashEnd, setFlashEnd] = useState("17");
  const [flashCap, setFlashCap] = useState("20");
  const [flashSegment, setFlashSegment] = useState("Food & Grocery Regulars");
  const [soundMsg, setSoundMsg] = useState("Paytm Flash Offer claimed! Flat 40 rupees off unlocked.");

  const invalidate = () => {
    queryClient.invalidateQueries({ queryKey: ["merchant-growth-hub"] });
    queryClient.invalidateQueries({ queryKey: ["merchant-analytics"] });
  };

  const settingsMutation = useMutation({
    mutationFn: () =>
      growthApi.saveMerchantSettings({
        referral_enabled: refEnabled,
        friend_discount_amount: parseFloat(friendDisc),
        referrer_reward_amount: parseFloat(refReward),
        min_qualifying_spend: parseFloat(minQual),
      }),
    onSuccess: () => {
      invalidate();
      showToast("Pass the Treat referral rules saved!", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const comboMutation = useMutation({
    mutationFn: () =>
      growthApi.createCombo({
        partner_merchant_id: partnerId,
        title: comboTitle.trim(),
        discount_amount: parseFloat(comboDisc),
        min_partner_spend: comboMinSpend,
        valid_hours: comboHours,
      }),
    onSuccess: () => {
      setComboTitle("");
      invalidate();
      showToast("Neighborhood Combo Swap activated!", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const toggleComboMutation = useMutation({
    mutationFn: (id: string) => growthApi.toggleCombo(id),
    onSuccess: () => {
      invalidate();
      showToast("Combo status updated.", "info");
    },
  });

  const flashMutation = useMutation({
    mutationFn: () =>
      growthApi.createFlashOffer({
        title: flashTitle.trim(),
        discount_amount: parseFloat(flashDisc),
        min_spend_amount: parseFloat(flashMin),
        start_hour: parseInt(flashStart, 10),
        end_hour: parseInt(flashEnd, 10),
        max_claims: parseInt(flashCap, 10),
        target_segment: flashSegment,
        soundbox_message: soundMsg.trim() || undefined,
      }),
    onSuccess: (created) => {
      invalidate();
      playSoundboxAnnouncement(created.soundbox_message);
      showToast(`Flash Offer "${created.title}" is LIVE!`, "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const toggleFlashMutation = useMutation({
    mutationFn: (id: string) => growthApi.toggleFlashOffer(id),
    onSuccess: () => {
      invalidate();
      showToast("Flash Offer updated.", "info");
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
    <div className="space-y-8">
      <div>
        <h1 className="text-2xl sm:text-3xl font-extrabold text-[#0B2545]">
          Merchant Growth Studio
        </h1>
        <p className="text-sm text-slate-500 mt-1">
          Turn every single customer payment into viral referrals, partner foot traffic, and packed slow hours with Soundbox Flash Offers.
        </p>
      </div>

      {/* Viral Referral KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Share2 className="h-4 w-4 text-[#00BAF2]" />
            <span>Coupons Auto-Issued</span>
          </div>
          <div className="text-2xl font-extrabold text-[#0B2545] mt-2">
            {hub?.settings.total_coupons_issued ?? 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Users className="h-4 w-4 text-emerald-600" />
            <span>New Customers Won</span>
          </div>
          <div className="text-2xl font-extrabold text-emerald-700 mt-2">
            {hub?.settings.new_customers_acquired ?? 0}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <IndianRupee className="h-4 w-4 text-[#0070E0]" />
            <span>Referral Revenue</span>
          </div>
          <div className="text-2xl font-extrabold text-[#002970] mt-2">
            {formatINR(hub?.settings.total_referral_revenue ?? 0)}
          </div>
        </div>
        <div className="bg-white rounded-2xl border border-slate-200 p-5">
          <div className="flex items-center gap-2 text-xs font-bold uppercase text-slate-500">
            <Zap className="h-4 w-4 text-amber-500" />
            <span>Active Flash Offers</span>
          </div>
          <div className="text-2xl font-extrabold text-[#0B2545] mt-2">
            {(hub?.flash_offers || []).filter((f) => f.is_active).length}
          </div>
        </div>
      </div>

      {/* SECTION 1: Pass the Treat Configuration */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <div>
            <h2 className="text-lg font-extrabold text-[#0B2545] flex items-center gap-2">
              <Share2 className="h-5 w-5 text-[#0070E0]" />
              <span>1. Pass the Treat — Auto Referral Engine</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Whenever someone buys from you, SmartWallet automatically gives them a coupon to share with a friend.
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-sm font-bold text-[#002970] cursor-pointer">
            <input
              type="checkbox"
              checked={refEnabled}
              onChange={(e) => setRefEnabled(e.target.checked)}
              className="h-4 w-4 rounded"
            />
            <span>{refEnabled ? "Enabled" : "Paused"}</span>
          </label>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            settingsMutation.mutate();
          }}
          className="grid grid-cols-1 sm:grid-cols-4 gap-4 items-end"
        >
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Friend Gets Off (₹)</label>
            <input
              type="number"
              min={1}
              value={friendDisc}
              onChange={(e) => setFriendDisc(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Referrer Earns (₹)</label>
            <input
              type="number"
              min={0}
              value={refReward}
              onChange={(e) => setRefReward(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-bold text-slate-600 mb-1">Min Spend (₹)</label>
            <input
              type="number"
              min={0}
              value={minQual}
              onChange={(e) => setMinQual(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
          <button
            type="submit"
            disabled={settingsMutation.isPending}
            className="py-2.5 rounded-xl bg-[#002970] text-white text-sm font-bold hover:bg-[#003da5]"
          >
            {settingsMutation.isPending ? "Saving..." : "Save Rules"}
          </button>
        </form>
      </section>

      {/* SECTION 2: Dead-Hour Filler Soundbox Flash Offers */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
          <h2 className="text-lg font-extrabold text-[#0B2545] flex items-center gap-2">
            <Zap className="h-5 w-5 text-[#00BAF2]" />
            <span>2. Dead-Hour Filler (Soundbox)</span>
          </h2>
          <p className="text-xs text-slate-500 -mt-2">
            Launch a capped flash deal during slow hours (e.g. 2–5 PM) with a Paytm Soundbox voice announcement!
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              flashMutation.mutate();
            }}
            className="space-y-3"
          >
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Flash Deal Title</label>
              <input
                required
                value={flashTitle}
                onChange={(e) => setFlashTitle(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Flat Off (₹)</label>
                <input
                  type="number"
                  min={1}
                  value={flashDisc}
                  onChange={(e) => setFlashDisc(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Min Spend</label>
                <input
                  type="number"
                  min={0}
                  value={flashMin}
                  onChange={(e) => setFlashMin(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Max Slots</label>
                <input
                  type="number"
                  min={1}
                  max={500}
                  value={flashCap}
                  onChange={(e) => setFlashCap(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Start Hour (0–23)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={flashStart}
                  onChange={(e) => setFlashStart(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">End Hour (0–23)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={flashEnd}
                  onChange={(e) => setFlashEnd(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Target ML Segment</label>
              <select
                value={flashSegment}
                onChange={(e) => setFlashSegment(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option>All Nearby Users</option>
                <option>Food &amp; Grocery Regulars</option>
                <option>Frequent Small Spenders</option>
                <option>High-Value Spenders</option>
                <option>Shopping-Focused Users</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Soundbox Chime Message</label>
              <input
                value={soundMsg}
                onChange={(e) => setSoundMsg(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => playSoundboxAnnouncement(soundMsg)}
                className="px-3.5 py-2.5 rounded-xl border border-sky-200 bg-sky-50 text-[#002970] text-xs font-bold flex items-center gap-1.5"
              >
                <Volume2 className="h-4 w-4" />
                Test Soundbox
              </button>
              <button
                type="submit"
                disabled={flashMutation.isPending}
                className="flex-1 py-2.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-xs font-bold"
              >
                {flashMutation.isPending ? "Launching..." : "Launch Flash Offer"}
              </button>
            </div>
          </form>
        </div>

        <div className="lg:col-span-7 space-y-3">
          <h3 className="font-bold text-[#0B2545]">Your Flash Offers ({hub?.flash_offers.length ?? 0})</h3>
          {!hub?.flash_offers?.length ? (
            <EmptyState
              icon={Zap}
              title="No Flash Offers launched yet"
              description="Click 'Launch Flash Offer' to fill your slow hours and test the Paytm Soundbox announcement!"
            />
          ) : (
            hub.flash_offers.map((fo) => (
              <div
                key={fo.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F7FF] text-[#002970] text-xs font-extrabold">
                      ₹{Number(fo.discount_amount)} OFF
                    </span>
                    <span className="text-xs font-bold text-slate-600">{fo.window_label}</span>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${fo.is_active ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-500"}`}>
                      {fo.is_active ? "LIVE" : "PAUSED"}
                    </span>
                  </div>
                  <div className="font-bold text-[#0B2545] mt-1.5">{fo.title}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    {fo.claimed_count}/{fo.max_claims} slots claimed &bull; Segment: {fo.target_segment}
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => playSoundboxAnnouncement(fo.soundbox_message)}
                    className="p-2 rounded-xl border border-sky-200 text-[#0070E0] hover:bg-sky-50"
                    title="Preview Soundbox"
                  >
                    <Volume2 className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleFlashMutation.mutate(fo.id)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-bold flex items-center gap-1"
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{fo.is_active ? "Pause" : "Resume"}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </section>

      {/* SECTION 3: Neighborhood Combo Builder */}
      <section className="bg-white rounded-2xl border border-slate-200 p-6 space-y-4">
        <div>
          <h2 className="text-lg font-extrabold text-[#0B2545] flex items-center gap-2">
            <Handshake className="h-5 w-5 text-amber-600" />
            <span>3. Neighborhood Combo Swaps</span>
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Pair up with another non-competing local shop so every purchase at your store unlocks a timed offer at theirs!
          </p>
        </div>

        {!hub?.available_partners?.length ? (
          <div className="rounded-xl bg-amber-50 border border-amber-200 p-4 text-xs text-amber-900">
            Create a second Merchant profile (e.g. a Cafe or Kirana) from the profile selector to pair up for custom Neighborhood Combos!
          </div>
        ) : (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              comboMutation.mutate();
            }}
            className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
          >
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Partner Shop</label>
              <select
                required
                value={partnerId}
                onChange={(e) => setPartnerId(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
              >
                <option value="">Choose local partner...</option>
                {hub.available_partners.map((p) => (
                  <option key={p.merchant_id} value={p.merchant_id}>
                    {p.business_name} ({p.business_category})
                  </option>
                ))}
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="block text-xs font-bold text-slate-600 mb-1">Combo Title</label>
              <input
                required
                value={comboTitle}
                onChange={(e) => setComboTitle(e.target.value)}
                placeholder="₹30 off coffee next door!"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Off (₹)</label>
              <input
                type="number"
                min={1}
                value={comboDisc}
                onChange={(e) => setComboDisc(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={!partnerId || comboMutation.isPending}
              className="py-2.5 rounded-xl bg-amber-600 text-white text-xs font-bold disabled:opacity-50"
            >
              Link Combo
            </button>
          </form>
        )}

        {hub?.combos?.length ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
            {hub.combos.map((c) => (
              <div
                key={c.id}
                className="rounded-xl border border-amber-200 bg-amber-50/40 p-4 flex items-center justify-between gap-3"
              >
                <div>
                  <div className="text-sm font-extrabold text-[#0B2545]">{c.title}</div>
                  <div className="text-xs text-slate-600 mt-0.5">
                    {c.trigger_merchant_name} → <strong>{c.partner_merchant_name}</strong> ({formatINR(c.discount_amount)} off, {c.valid_hours}h) &bull; {c.swap_count} swaps
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleComboMutation.mutate(c.id)}
                  className="px-2.5 py-1.5 rounded-lg bg-white border border-amber-300 text-xs font-bold text-amber-800 shrink-0"
                >
                  {c.is_active ? "Active" : "Paused"}
                </button>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    </div>
  );
};
