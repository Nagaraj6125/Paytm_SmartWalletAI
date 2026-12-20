import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, Store } from "lucide-react";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { merchantApi, profilesApi } from "../../services/api";
import { CATEGORIES, extractErrorMessage } from "../../utils/format";

export const MerchantProfilePage: React.FC = () => {
  const { refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ["merchant-profile"],
    queryFn: merchantApi.getProfile,
  });

  const [ownerName, setOwnerName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("Food");
  const [description, setDescription] = useState("");
  const [address, setAddress] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [contactEmail, setContactEmail] = useState("");
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  useEffect(() => {
    if (profile) {
      setOwnerName(profile.owner_name || "");
      setBusinessName(profile.business_name || "");
      setBusinessCategory(profile.business_category || "Food");
      setDescription(profile.business_description || "");
      setAddress(profile.business_address || "");
      setContactPhone(profile.contact_phone || "");
      setContactEmail(profile.contact_email || "");
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () =>
      merchantApi.updateProfile({
        full_name: ownerName,
        business_name: businessName,
        business_category: businessCategory,
        business_description: description,
        business_address: address,
        contact_phone: contactPhone,
        contact_email: contactEmail || undefined,
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["merchant-profile"] });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      await refreshUser();
      showToast("Business profile updated.", "success");
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  const deactivateMutation = useMutation({
    mutationFn: profilesApi.deactivate,
    onSuccess: async (res) => {
      setDeactivateOpen(false);
      showToast(res.message, "info");
      await logout();
    },
    onError: (err) => showToast(extractErrorMessage(err), "error"),
  });

  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="flex items-center gap-3">
        <Store className="h-7 w-7 text-[#002970]" />
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B2545]">Merchant Business Profile</h1>
          <p className="text-sm text-slate-500">Update storefront details visible in the customer payment directory.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h2 className="font-bold text-[#0B2545] mb-4">Business Information</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-3.5"
        >
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Owner Name</label>
            <input
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Business Name</label>
              <input
                value={businessName}
                onChange={(e) => setBusinessName(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Category</label>
              <select
                value={businessCategory}
                onChange={(e) => setBusinessCategory(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm bg-white"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Description</label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Address</label>
            <input
              value={address}
              onChange={(e) => setAddress(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Contact Phone</label>
              <input
                value={contactPhone}
                onChange={(e) => setContactPhone(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Contact Email</label>
              <input
                type="email"
                value={contactEmail}
                onChange={(e) => setContactEmail(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-[#002970] text-white text-sm font-bold"
          >
            {updateMutation.isPending ? "Saving..." : "Save Business Profile"}
          </button>
        </form>
      </div>

      <div className="bg-red-50/60 rounded-2xl border border-red-200 p-6">
        <div className="flex items-center gap-2 text-red-800 font-bold">
          <ShieldAlert className="h-5 w-5" />
          <span>Deactivate Merchant Profile</span>
        </div>
        <p className="text-xs text-red-700 mt-1.5">
          Deactivating removes your merchant storefront from the active payment directory.
        </p>
        <button
          onClick={() => setDeactivateOpen(true)}
          className="mt-4 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
        >
          Deactivate Merchant Profile
        </button>
      </div>

      <ConfirmModal
        open={deactivateOpen}
        title="Deactivate Merchant Profile?"
        description="Your storefront will stop appearing in the active directory."
        confirmLabel="Deactivate"
        danger
        loading={deactivateMutation.isPending}
        onConfirm={() => deactivateMutation.mutate()}
        onCancel={() => setDeactivateOpen(false)}
      />
    </div>
  );
};
