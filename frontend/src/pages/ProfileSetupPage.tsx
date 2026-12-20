import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  PlusCircle,
  ShieldCheck,
  Store,
  User,
  Wallet,
} from "lucide-react";
import { Logo } from "../components/ui/Logo";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";
import { profilesApi } from "../services/api";
import type { ProfileSummary } from "../types/api";
import { CATEGORIES, extractErrorMessage, formatINR } from "../utils/format";

export const ProfileSetupPage: React.FC = () => {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { selectProfile } = useAuth();
  const { showToast } = useToast();

  const [role, setRole] = useState<"customer" | "merchant">("customer");

  // Customer creation fields
  const [fullName, setFullName] = useState("");
  const [city, setCity] = useState("");
  const [preferredCategory, setPreferredCategory] = useState("Food");
  const [initialBalance, setInitialBalance] = useState("5000");
  const [monthlyBudget, setMonthlyBudget] = useState("3000");

  // Merchant creation fields
  const [ownerName, setOwnerName] = useState("");
  const [businessName, setBusinessName] = useState("");
  const [businessCategory, setBusinessCategory] = useState("Food");
  const [businessAddress, setBusinessAddress] = useState("");
  const [contactPhone, setContactPhone] = useState("");
  const [businessDescription, setBusinessDescription] = useState("");

  const { data: profiles, isLoading: loadingProfiles } = useQuery({
    queryKey: ["profiles"],
    queryFn: profilesApi.list,
  });

  const openProfile = (p: ProfileSummary) => {
    selectProfile(p);
    showToast(`Opened ${p.full_name}'s ${p.role} profile`, "success");
    navigate(p.role === "merchant" ? "/merchant/dashboard" : "/customer/dashboard");
  };

  const createCustomerMutation = useMutation({
    mutationFn: () => {
      const bal = parseFloat(initialBalance || "0");
      const bud = monthlyBudget.trim() ? parseFloat(monthlyBudget) : undefined;
      return profilesApi.createCustomer({
        full_name: fullName.trim(),
        city: city.trim() || undefined,
        preferred_category: preferredCategory,
        initial_balance: Number.isNaN(bal) ? 0 : bal,
        monthly_budget: bud && !Number.isNaN(bud) && bud > 0 ? bud : undefined,
      });
    },
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      openProfile(created);
    },
    onError: (err) => showToast(extractErrorMessage(err, "Could not create customer profile."), "error"),
  });

  const createMerchantMutation = useMutation({
    mutationFn: () =>
      profilesApi.createMerchant({
        owner_name: ownerName.trim(),
        business_name: businessName.trim(),
        business_category: businessCategory,
        business_address: businessAddress.trim() || undefined,
        contact_phone: contactPhone.trim() || undefined,
        business_description: businessDescription.trim() || undefined,
      }),
    onSuccess: (created) => {
      queryClient.invalidateQueries({ queryKey: ["profiles"] });
      openProfile(created);
    },
    onError: (err) => showToast(extractErrorMessage(err, "Could not create merchant profile."), "error"),
  });

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (role === "customer") {
      if (fullName.trim().length < 2) {
        showToast("Please enter a name (at least 2 characters).", "error");
        return;
      }
      const bal = parseFloat(initialBalance || "0");
      if (Number.isNaN(bal) || bal < 0) {
        showToast("Starting balance cannot be negative.", "error");
        return;
      }
      createCustomerMutation.mutate();
    } else {
      if (ownerName.trim().length < 2 || businessName.trim().length < 2) {
        showToast("Please enter owner name and business name.", "error");
        return;
      }
      createMerchantMutation.mutate();
    }
  };

  const isSubmitting = createCustomerMutation.isPending || createMerchantMutation.isPending;

  return (
    <div className="min-h-screen bg-[#F5F8FC] text-[#0B2545]">
      <header className="bg-white border-b border-slate-200/80">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <Logo />
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-sky-50 border border-sky-200 text-xs font-semibold text-[#002970]">
            <ShieldCheck className="h-4 w-4 text-[#00BAF2]" />
            <span>Demo Wallet Prototype &bull; No Login Required</span>
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 sm:px-6 py-8 sm:py-10 space-y-8">
        <div className="rounded-3xl bg-gradient-to-r from-[#002970] via-[#004A9F] to-[#00BAF2] text-white p-6 sm:p-10 shadow-lg">
          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight">
            Create Your SmartWallet AI Profile
          </h1>
          <p className="text-sm sm:text-base text-sky-100 mt-2 max-w-2xl">
            Make Every Wallet Transaction Smarter. Set up a Customer or Merchant profile in seconds,
            add your own wallet balance, log your own spendings, and get instant AI &amp; ML insights.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Create Profile Form */}
          <div className="lg:col-span-7 bg-white rounded-2xl border border-slate-200 p-6 sm:p-8 shadow-xs">
            <div className="flex items-center gap-2 mb-1">
              <PlusCircle className="h-5 w-5 text-[#00BAF2]" />
              <h2 className="text-xl font-extrabold text-[#0B2545]">Create a New Profile</h2>
            </div>
            <p className="text-sm text-slate-500 mb-5">
              Choose whether you want to explore as a Customer or a Merchant.
            </p>

            <div className="grid grid-cols-2 gap-3 mb-6">
              <button
                type="button"
                onClick={() => setRole("customer")}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-bold transition-all ${
                  role === "customer"
                    ? "border-[#002970] bg-sky-50 text-[#002970]"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <User className="h-4 w-4" />
                <span>Customer Profile</span>
              </button>
              <button
                type="button"
                onClick={() => setRole("merchant")}
                className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-sm font-bold transition-all ${
                  role === "merchant"
                    ? "border-[#002970] bg-sky-50 text-[#002970]"
                    : "border-slate-200 text-slate-600 hover:bg-slate-50"
                }`}
              >
                <Store className="h-4 w-4" />
                <span>Merchant Profile</span>
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              {role === "customer" ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Your Name *
                      </label>
                      <input
                        required
                        value={fullName}
                        onChange={(e) => setFullName(e.target.value)}
                        placeholder="e.g., Aarav Sharma"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00BAF2]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        City (Optional)
                      </label>
                      <input
                        value={city}
                        onChange={(e) => setCity(e.target.value)}
                        placeholder="e.g., Bengaluru"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00BAF2]"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Starting Balance (₹)
                      </label>
                      <input
                        type="number"
                        min="0"
                        step="1"
                        value={initialBalance}
                        onChange={(e) => setInitialBalance(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm font-bold text-[#002970] focus:outline-none focus:border-[#00BAF2]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Monthly Budget (₹)
                      </label>
                      <input
                        type="number"
                        min="1"
                        step="1"
                        value={monthlyBudget}
                        onChange={(e) => setMonthlyBudget(e.target.value)}
                        placeholder="Optional"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm focus:outline-none focus:border-[#00BAF2]"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Preferred Category
                      </label>
                      <select
                        value={preferredCategory}
                        onChange={(e) => setPreferredCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white focus:outline-none focus:border-[#00BAF2]"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>
                </>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Owner Name *
                      </label>
                      <input
                        required
                        value={ownerName}
                        onChange={(e) => setOwnerName(e.target.value)}
                        placeholder="e.g., Vikram Nair"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Business Name *
                      </label>
                      <input
                        required
                        value={businessName}
                        onChange={(e) => setBusinessName(e.target.value)}
                        placeholder="e.g., Chai & Bite Cafe"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Category *
                      </label>
                      <select
                        value={businessCategory}
                        onChange={(e) => setBusinessCategory(e.target.value)}
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm bg-white"
                      >
                        {CATEGORIES.map((c) => (
                          <option key={c} value={c}>
                            {c}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Address (Optional)
                      </label>
                      <input
                        value={businessAddress}
                        onChange={(e) => setBusinessAddress(e.target.value)}
                        placeholder="Indiranagar, Bengaluru"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                    <div>
                      <label className="block text-sm font-semibold text-slate-700 mb-1">
                        Phone (Optional)
                      </label>
                      <input
                        value={contactPhone}
                        onChange={(e) => setContactPhone(e.target.value)}
                        placeholder="+91-9800000000"
                        className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-sm font-semibold text-slate-700 mb-1">
                      Business Description (Optional)
                    </label>
                    <textarea
                      rows={2}
                      value={businessDescription}
                      onChange={(e) => setBusinessDescription(e.target.value)}
                      placeholder="Short note about your shop or service..."
                      className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm"
                    />
                  </div>
                </>
              )}

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full py-3.5 rounded-xl bg-gradient-to-r from-[#002970] to-[#0070E0] text-white font-bold text-sm shadow-sm hover:opacity-95 disabled:opacity-60 flex items-center justify-center gap-2"
              >
                <span>
                  {isSubmitting
                    ? "Creating Profile..."
                    : role === "customer"
                      ? "Create Customer Profile & Open Wallet"
                      : "Create Merchant Profile & Open Dashboard"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* Existing Profiles Switcher */}
          <div className="lg:col-span-5 bg-white rounded-2xl border border-slate-200 p-6 sm:p-7 shadow-xs flex flex-col">
            <div className="flex items-center gap-2 mb-1">
              <Wallet className="h-5 w-5 text-[#002970]" />
              <h2 className="text-lg font-extrabold text-[#0B2545]">Saved Profiles</h2>
            </div>
            <p className="text-xs text-slate-500 mb-4">
              Click any existing profile to jump straight into its dashboard.
            </p>

            {loadingProfiles ? (
              <p className="text-sm text-slate-500">Loading profiles...</p>
            ) : !profiles?.length ? (
              <div className="flex-1 rounded-xl border border-dashed border-slate-300 p-6 text-center flex flex-col items-center justify-center">
                <p className="text-sm font-semibold text-slate-700">No profiles created yet</p>
                <p className="text-xs text-slate-500 mt-1">
                  Create your first Customer or Merchant profile using the form on the left.
                </p>
              </div>
            ) : (
              <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                {profiles.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => openProfile(p)}
                    className="w-full text-left p-4 rounded-xl border border-slate-200 hover:border-[#0070E0] hover:bg-sky-50/60 transition-all flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-sm text-[#0B2545] truncate">
                          {p.role === "merchant" ? p.business_name || p.full_name : p.full_name}
                        </span>
                        <span
                          className={`text-[10px] font-bold uppercase px-2 py-0.5 rounded-full ${
                            p.role === "merchant"
                              ? "bg-amber-50 text-amber-800"
                              : "bg-sky-100 text-[#002970]"
                          }`}
                        >
                          {p.role}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 mt-0.5 truncate">
                        {p.role === "merchant"
                          ? `${p.business_category} • Owner: ${p.full_name}`
                          : `${p.city || "India"} • Balance: ${formatINR(p.wallet_balance ?? 0)}`}
                      </p>
                    </div>
                    <ArrowRight className="h-4 w-4 text-[#0070E0] shrink-0" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
};
