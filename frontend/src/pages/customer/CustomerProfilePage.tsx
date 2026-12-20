import React, { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ShieldAlert, UserCircle2 } from "lucide-react";
import { ConfirmModal } from "../../components/ui/ConfirmModal";
import { useAuth } from "../../contexts/AuthContext";
import { useToast } from "../../contexts/ToastContext";
import { customerApi, profilesApi } from "../../services/api";
import { CATEGORIES, extractErrorMessage } from "../../utils/format";

export const CustomerProfilePage: React.FC = () => {
  const { refreshUser, logout } = useAuth();
  const { showToast } = useToast();
  const queryClient = useQueryClient();

  const { data: profile } = useQuery({
    queryKey: ["customer-profile"],
    queryFn: customerApi.getProfile,
  });

  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [city, setCity] = useState("");
  const [ageGroup, setAgeGroup] = useState("");
  const [preferredCat, setPreferredCat] = useState("Food");
  const [deactivateOpen, setDeactivateOpen] = useState(false);

  useEffect(() => {
    if (profile) {
      setFullName(profile.full_name || "");
      setPhone(profile.phone || "");
      setCity(profile.city || "");
      setAgeGroup(profile.age_group || "");
      setPreferredCat(profile.preferred_category || "Food");
    }
  }, [profile]);

  const updateMutation = useMutation({
    mutationFn: () =>
      customerApi.updateProfile({
        full_name: fullName,
        phone,
        city,
        age_group: ageGroup,
        preferred_category: preferredCat,
      }),
    onSuccess: async () => {
      queryClient.invalidateQueries({ queryKey: ["customer-profile"] });
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      await refreshUser();
      showToast("Customer profile updated.", "success");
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
        <UserCircle2 className="h-7 w-7 text-[#002970]" />
        <div>
          <h1 className="text-2xl font-extrabold text-[#0B2545]">Customer Profile</h1>
          <p className="text-sm text-slate-500">Edit your profile preferences or deactivate this profile.</p>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <h2 className="font-bold text-[#0B2545] mb-4">Personal Details</h2>
        <form
          onSubmit={(e) => {
            e.preventDefault();
            updateMutation.mutate();
          }}
          className="space-y-4"
        >
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Full Name</label>
            <input
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">Phone</label>
            <input
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+91-9800000000"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">City</label>
              <input
                value={city}
                onChange={(e) => setCity(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-sm font-semibold text-slate-700 mb-1">Age Group</label>
              <select
                value={ageGroup}
                onChange={(e) => setAgeGroup(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
              >
                <option value="">Select</option>
                {["18-24", "25-34", "35-44", "45-54", "55+"].map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-sm font-semibold text-slate-700 mb-1">
              Preferred Category
            </label>
            <select
              value={preferredCat}
              onChange={(e) => setPreferredCat(e.target.value)}
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
            >
              {CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
          <button
            type="submit"
            disabled={updateMutation.isPending}
            className="w-full py-2.5 rounded-xl bg-[#002970] text-white text-sm font-bold"
          >
            {updateMutation.isPending ? "Saving..." : "Save Profile"}
          </button>
        </form>
      </div>

      <div className="bg-red-50/60 rounded-2xl border border-red-200 p-6">
        <div className="flex items-center gap-2 text-red-800 font-bold">
          <ShieldAlert className="h-5 w-5" />
          <span>Deactivate Profile</span>
        </div>
        <p className="text-xs text-red-700 mt-1.5">
          Removes this profile from the active profile list while keeping ledger history intact.
        </p>
        <button
          onClick={() => setDeactivateOpen(true)}
          className="mt-4 px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold hover:bg-red-700"
        >
          Deactivate Profile
        </button>
      </div>

      <ConfirmModal
        open={deactivateOpen}
        title="Deactivate Customer Profile?"
        description="Are you sure you want to deactivate this profile?"
        confirmLabel="Deactivate"
        danger
        loading={deactivateMutation.isPending}
        onConfirm={() => deactivateMutation.mutate()}
        onCancel={() => setDeactivateOpen(false)}
      />
    </div>
  );
};
