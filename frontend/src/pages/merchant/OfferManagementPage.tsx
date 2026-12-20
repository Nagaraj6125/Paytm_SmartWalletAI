import React, { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Edit3, Plus, Power, Tag } from "lucide-react";
import { EmptyState } from "../../components/ui/EmptyState";
import { CardSkeleton } from "../../components/ui/Skeleton";
import { useToast } from "../../contexts/ToastContext";
import { merchantApi } from "../../services/api";
import type { Offer } from "../../types/api";
import { CATEGORIES, extractErrorMessage, formatDateShort, formatINR } from "../../utils/format";

function defaultExpiry(): string {
  const d = new Date();
  d.setDate(d.getDate() + 30);
  return d.toISOString().slice(0, 10);
}

export const OfferManagementPage: React.FC = () => {
  const queryClient = useQueryClient();
  const { showToast } = useToast();

  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [category, setCategory] = useState("Food");
  const [discountPct, setDiscountPct] = useState("15");
  const [minAmount, setMinAmount] = useState("250");
  const [expiryDate, setExpiryDate] = useState(defaultExpiry);

  const [editingOffer, setEditingOffer] = useState<Offer | null>(null);

  const { data: offers, isLoading } = useQuery({
    queryKey: ["merchant-offers"],
    queryFn: merchantApi.listOffers,
  });

  const createMutation = useMutation({
    mutationFn: () =>
      merchantApi.createOffer({
        title: title.trim(),
        description: description.trim() || undefined,
        category,
        discount_percentage: parseFloat(discountPct),
        min_transaction_amount: parseFloat(minAmount),
        expiry_date: expiryDate,
      }),
    onSuccess: (created) => {
      setTitle("");
      setDescription("");
      queryClient.invalidateQueries({ queryKey: ["merchant-offers"] });
      queryClient.invalidateQueries({ queryKey: ["merchant-analytics"] });
      showToast(`Published offer "${created.title}"!`, "success");
    },
    onError: (err) => showToast(extractErrorMessage(err, "Failed to create offer."), "error"),
  });

  const updateMutation = useMutation({
    mutationFn: ({ id, payload }: { id: string; payload: Record<string, unknown> }) =>
      merchantApi.updateOffer(id, payload),
    onSuccess: () => {
      setEditingOffer(null);
      queryClient.invalidateQueries({ queryKey: ["merchant-offers"] });
      queryClient.invalidateQueries({ queryKey: ["merchant-analytics"] });
      showToast("Offer updated.", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err, "Failed to update offer."), "error"),
  });

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold text-[#0B2545]">Merchant Offer Management</h1>
        <p className="text-sm text-slate-500 mt-1">
          Create, edit, activate/deactivate promotional offers and track customer redemptions.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Create Form */}
        <div className="lg:col-span-4 bg-white rounded-2xl border border-slate-200 p-6 h-fit">
          <div className="flex items-center gap-2 font-bold text-[#0B2545] mb-4">
            <Plus className="h-5 w-5 text-[#00BAF2]" />
            <span>Create Promotional Offer</span>
          </div>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              createMutation.mutate();
            }}
            className="space-y-3.5"
          >
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Offer Title *</label>
              <input
                required
                minLength={3}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="15% Weekend Cashback"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
              <textarea
                rows={2}
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Valid on orders above minimum spend..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
                <select
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm bg-white"
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Discount (%)</label>
                <input
                  type="number"
                  min="1"
                  max="90"
                  step="0.5"
                  value={discountPct}
                  onChange={(e) => setDiscountPct(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Min Spend (₹)</label>
                <input
                  type="number"
                  min="0"
                  step="10"
                  value={minAmount}
                  onChange={(e) => setMinAmount(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-slate-700 mb-1">Expiry Date</label>
                <input
                  type="date"
                  required
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={createMutation.isPending}
              className="w-full py-2.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white font-bold text-sm"
            >
              {createMutation.isPending ? "Publishing..." : "Publish Offer"}
            </button>
          </form>
        </div>

        {/* Offer List */}
        <div className="lg:col-span-8 space-y-4">
          {isLoading ? (
            <CardSkeleton count={3} />
          ) : !offers?.length ? (
            <EmptyState
              icon={Tag}
              title="No offers created yet"
              description="Publish your first promotional offer to appear in customer recommendations."
            />
          ) : (
            offers.map((off) => (
              <div
                key={off.id}
                className="bg-white rounded-2xl border border-slate-200 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
              >
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 rounded-lg bg-[#E0F7FF] text-[#002970] text-xs font-extrabold">
                      {Number(off.discount_percentage)}% OFF
                    </span>
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                        off.is_active
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {off.is_active ? "Active" : "Inactive"}
                    </span>
                    <span className="text-xs font-semibold text-slate-500">
                      {off.category} &bull; {off.redemption_count} redemptions
                    </span>
                  </div>
                  <h3 className="font-bold text-[#0B2545] mt-2">{off.title}</h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    Min Spend: {formatINR(off.min_transaction_amount)} &bull; Expires{" "}
                    {formatDateShort(off.expiry_date)}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => setEditingOffer(off)}
                    className="px-3 py-2 rounded-xl border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1"
                  >
                    <Edit3 className="h-3.5 w-3.5" />
                    <span>Edit</span>
                  </button>
                  <button
                    onClick={() =>
                      updateMutation.mutate({
                        id: off.id,
                        payload: { is_active: !off.is_active },
                      })
                    }
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1 ${
                      off.is_active
                        ? "bg-amber-50 text-amber-800 border border-amber-200"
                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{off.is_active ? "Deactivate" : "Activate"}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Edit Modal */}
      {editingOffer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/45 p-4">
          <div className="bg-white rounded-2xl border border-slate-200 max-w-md w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-[#0B2545] mb-4">Edit Offer</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateMutation.mutate({
                  id: editingOffer.id,
                  payload: {
                    title: editingOffer.title,
                    discount_percentage: Number(editingOffer.discount_percentage),
                    min_transaction_amount: Number(editingOffer.min_transaction_amount),
                    expiry_date: editingOffer.expiry_date,
                  },
                });
              }}
              className="space-y-3"
            >
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Title</label>
                <input
                  value={editingOffer.title}
                  onChange={(e) => setEditingOffer({ ...editingOffer, title: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Discount %</label>
                  <input
                    type="number"
                    min="1"
                    max="90"
                    value={editingOffer.discount_percentage}
                    onChange={(e) =>
                      setEditingOffer({ ...editingOffer, discount_percentage: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Min Spend (₹)</label>
                  <input
                    type="number"
                    min="0"
                    value={editingOffer.min_transaction_amount}
                    onChange={(e) =>
                      setEditingOffer({ ...editingOffer, min_transaction_amount: e.target.value })
                    }
                    className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Expiry Date</label>
                <input
                  type="date"
                  value={editingOffer.expiry_date.slice(0, 10)}
                  onChange={(e) => setEditingOffer({ ...editingOffer, expiry_date: e.target.value })}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingOffer(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-sm font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-xl bg-[#002970] text-white text-sm font-bold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
