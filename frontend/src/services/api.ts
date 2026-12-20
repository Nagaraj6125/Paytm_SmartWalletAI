import axios, { InternalAxiosRequestConfig } from "axios";
import type {
  AIQuestionResponse,
  AcceptBidResponse,
  AnomalyResponse,
  BudgetStatus,
  CrowdDropActionResponse,
  CrowdDropCampaign,
  CustomerAnalytics,
  CustomerGrowthHub,
  CustomerLiveMarket,
  CustomerProfile,
  DemandRequest,
  FlashClaimResponse,
  FlashOffer,
  MerchantAnalytics,
  MerchantBid,
  MerchantDirectoryItem,
  MerchantGrowthHub,
  MerchantGrowthSettings,
  MerchantLiveMarket,
  MerchantProfile,
  NeighborhoodCombo,
  Offer,
  PrePinIntercept,
  ProfileSummary,
  RecommendedOffer,
  RecurringBill,
  Redemption,
  SafeToSpend,
  SegmentationResponse,
  TransactionItem,
  TransactionReceipt,
  UserSummary,
  Wallet,
  WalletLedgerEntry,
  WatchdogSummary,
} from "../types/api";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "/api/v1";

const ACTIVE_PROFILE_KEY = "sw_active_profile";

export const profileStore = {
  getProfile: (): UserSummary | null => {
    const raw = localStorage.getItem(ACTIVE_PROFILE_KEY);
    if (!raw) return null;
    try {
      return JSON.parse(raw) as UserSummary;
    } catch {
      return null;
    }
  },
  setProfile: (user: UserSummary) => {
    localStorage.setItem(ACTIVE_PROFILE_KEY, JSON.stringify(user));
  },
  clear: () => {
    localStorage.removeItem(ACTIVE_PROFILE_KEY);
  },
};

export const apiClient = axios.create({
  baseURL: API_BASE_URL,
  headers: { "Content-Type": "application/json" },
});

apiClient.interceptors.request.use((config: InternalAxiosRequestConfig) => {
  const active = profileStore.getProfile();
  if (active?.id) {
    config.headers["X-Profile-Id"] = active.id;
  }
  return config;
});

export const profilesApi = {
  list: () => apiClient.get<ProfileSummary[]>("/profiles").then((r) => r.data),
  createCustomer: (payload: {
    full_name: string;
    email?: string;
    city?: string;
    preferred_category?: string;
    initial_balance?: number;
    monthly_budget?: number;
  }) => apiClient.post<ProfileSummary>("/profiles/customer", payload).then((r) => r.data),
  createMerchant: (payload: {
    owner_name: string;
    business_name: string;
    business_category: string;
    business_description?: string;
    business_address?: string;
    contact_phone?: string;
    email?: string;
  }) => apiClient.post<ProfileSummary>("/profiles/merchant", payload).then((r) => r.data),
  remove: (profileId: string) =>
    apiClient.delete<{ message: string }>(`/profiles/${profileId}`).then((r) => r.data),
  me: () => apiClient.get<UserSummary>("/users/me").then((r) => r.data),
  deactivate: () => apiClient.post<{ message: string }>("/users/me/deactivate").then((r) => r.data),
};

export const customerApi = {
  getProfile: () => apiClient.get<CustomerProfile>("/customers/profile").then((r) => r.data),
  updateProfile: (payload: Partial<CustomerProfile>) =>
    apiClient.put<CustomerProfile>("/customers/profile", payload).then((r) => r.data),
  getWallet: () => apiClient.get<Wallet>("/wallets/me").then((r) => r.data),
  getLedger: () => apiClient.get<WalletLedgerEntry[]>("/wallets/ledger").then((r) => r.data),
  topup: (payload: { amount: number; idempotency_key: string; note?: string }) =>
    apiClient.post<TransactionReceipt>("/wallets/topup", payload).then((r) => r.data),
  listMerchants: (params?: { search?: string; category?: string }) =>
    apiClient.get<MerchantDirectoryItem[]>("/merchants/directory", { params }).then((r) => r.data),
  payMerchant: (payload: {
    merchant_id?: string | null;
    amount: number;
    category?: string;
    description?: string;
    idempotency_key: string;
    reward_code?: string;
  }) => apiClient.post<TransactionReceipt>("/transactions/pay", payload).then((r) => r.data),
  listTransactions: (params?: Record<string, string>) =>
    apiClient
      .get<{ items: TransactionItem[]; total_count: number }>("/transactions", { params })
      .then((r) => r.data),
  getAnalytics: (params?: Record<string, string>) =>
    apiClient.get<CustomerAnalytics>("/analytics/customer", { params }).then((r) => r.data),
  listBudgets: (month_key?: string) =>
    apiClient
      .get<BudgetStatus[]>("/budgets", { params: month_key ? { month_key } : undefined })
      .then((r) => r.data),
  upsertBudget: (payload: {
    month_key: string;
    category: string;
    budget_amount: number;
    warning_threshold_pct: number;
  }) => apiClient.put<BudgetStatus>("/budgets", payload).then((r) => r.data),
  getRecommendedOffers: () =>
    apiClient.get<RecommendedOffer[]>("/offers/recommended").then((r) => r.data),
  redeemOffer: (offerId: string) =>
    apiClient.post<Redemption>(`/redemptions/${offerId}`).then((r) => r.data),
  listRedemptions: () => apiClient.get<Redemption[]>("/redemptions").then((r) => r.data),
  askAI: (question: string) =>
    apiClient.post<AIQuestionResponse>("/ai/customer/ask", { question }).then((r) => r.data),
};

export const merchantApi = {
  getProfile: () => apiClient.get<MerchantProfile>("/merchants/profile").then((r) => r.data),
  updateProfile: (payload: Record<string, unknown>) =>
    apiClient.put<MerchantProfile>("/merchants/profile", payload).then((r) => r.data),
  getAnalytics: (params?: Record<string, string>) =>
    apiClient.get<MerchantAnalytics>("/analytics/merchant", { params }).then((r) => r.data),
  listTransactions: (params?: Record<string, string>) =>
    apiClient
      .get<{ items: TransactionItem[]; total_count: number }>("/transactions", { params })
      .then((r) => r.data),
  listOffers: () => apiClient.get<Offer[]>("/offers/merchant").then((r) => r.data),
  createOffer: (payload: {
    title: string;
    description?: string;
    category: string;
    discount_percentage: number;
    min_transaction_amount: number;
    expiry_date: string;
  }) => apiClient.post<Offer>("/offers/merchant", payload).then((r) => r.data),
  updateOffer: (offerId: string, payload: Record<string, unknown>) =>
    apiClient.patch<Offer>(`/offers/merchant/${offerId}`, payload).then((r) => r.data),
  askAI: (question: string) =>
    apiClient.post<AIQuestionResponse>("/ai/merchant/ask", { question }).then((r) => r.data),
};

export const mlApi = {
  getSegmentation: (retrain = false) =>
    apiClient
      .get<SegmentationResponse>("/ml/segmentation", { params: { retrain } })
      .then((r) => r.data),
  getAnomalies: (retrain = false) =>
    apiClient.get<AnomalyResponse>("/ml/anomalies", { params: { retrain } }).then((r) => r.data),
};

export const growthApi = {
  // Customer
  getCustomerHub: () =>
    apiClient.get<CustomerGrowthHub>("/growth/customer/hub").then((r) => r.data),
  getSafeToSpend: () =>
    apiClient.get<SafeToSpend>("/growth/customer/safe-to-spend").then((r) => r.data),
  getWatchdog: () =>
    apiClient.get<WatchdogSummary>("/growth/customer/watchdog").then((r) => r.data),
  addBill: (payload: {
    name: string;
    category: string;
    amount: number;
    previous_amount?: number;
    billing_day: number;
    is_unused_flagged?: boolean;
  }) => apiClient.post<RecurringBill>("/growth/customer/bills", payload).then((r) => r.data),
  updateBill: (billId: string, payload: Record<string, unknown>) =>
    apiClient.patch<RecurringBill>(`/growth/customer/bills/${billId}`, payload).then((r) => r.data),
  deleteBill: (billId: string) =>
    apiClient.delete<{ message: string }>(`/growth/customer/bills/${billId}`).then((r) => r.data),
  claimFlashOffer: (flashId: string) =>
    apiClient.post<FlashClaimResponse>(`/growth/customer/flash/${flashId}/claim`).then((r) => r.data),
  checkIntercept: (params: { amount: number; category: string; merchant_id?: string | null }) =>
    apiClient
      .get<PrePinIntercept>("/growth/customer/intercept-check", {
        params: {
          amount: params.amount,
          category: params.category,
          ...(params.merchant_id ? { merchant_id: params.merchant_id } : {}),
        },
      })
      .then((r) => r.data),

  // Merchant
  getMerchantHub: () =>
    apiClient.get<MerchantGrowthHub>("/growth/merchant/hub").then((r) => r.data),
  saveMerchantSettings: (payload: {
    referral_enabled: boolean;
    friend_discount_amount: number;
    referrer_reward_amount: number;
    min_qualifying_spend: number;
  }) => apiClient.put<MerchantGrowthSettings>("/growth/merchant/settings", payload).then((r) => r.data),
  createCombo: (payload: {
    partner_merchant_id: string;
    title: string;
    description?: string;
    discount_amount: number;
    min_partner_spend: number;
    valid_hours: number;
  }) => apiClient.post<NeighborhoodCombo>("/growth/merchant/combos", payload).then((r) => r.data),
  toggleCombo: (comboId: string) =>
    apiClient.patch<NeighborhoodCombo>(`/growth/merchant/combos/${comboId}/toggle`).then((r) => r.data),
  createFlashOffer: (payload: {
    title: string;
    category?: string;
    discount_amount: number;
    min_spend_amount: number;
    start_hour: number;
    end_hour: number;
    max_claims: number;
    target_segment: string;
    soundbox_message?: string;
    valid_days?: number;
  }) => apiClient.post<FlashOffer>("/growth/merchant/flash", payload).then((r) => r.data),
  toggleFlashOffer: (flashId: string) =>
    apiClient.patch<FlashOffer>(`/growth/merchant/flash/${flashId}/toggle`).then((r) => r.data),
};

export const liveMarketApi = {
  // Customer
  getCustomerHub: () =>
    apiClient.get<CustomerLiveMarket>("/live/customer/hub").then((r) => r.data),
  createDemand: (payload: {
    category: string;
    budget_amount: number;
    craving_note: string;
    radius_km: number;
    duration_minutes: number;
  }) => apiClient.post<DemandRequest>("/live/customer/demands", payload).then((r) => r.data),
  cancelDemand: (demandId: string) =>
    apiClient.post<DemandRequest>(`/live/customer/demands/${demandId}/cancel`).then((r) => r.data),
  acceptBid: (demandId: string, bidId: string) =>
    apiClient
      .post<AcceptBidResponse>(`/live/customer/demands/${demandId}/bids/${bidId}/accept`)
      .then((r) => r.data),
  startCrowdDrop: (campaignId: string, amount: number) =>
    apiClient
      .post<CrowdDropActionResponse>(`/live/customer/crowd-drop/${campaignId}/start`, { amount })
      .then((r) => r.data),
  joinCrowdDrop: (join_code: string, amount: number) =>
    apiClient
      .post<CrowdDropActionResponse>("/live/customer/crowd-drop/join", { join_code, amount })
      .then((r) => r.data),

  // Merchant
  getMerchantHub: () =>
    apiClient.get<MerchantLiveMarket>("/live/merchant/hub").then((r) => r.data),
  submitBid: (
    demandId: string,
    payload: {
      offer_title: string;
      bid_price: number;
      original_price?: number;
      slots_available: number;
      pickup_minutes: number;
    }
  ) =>
    apiClient
      .post<MerchantBid>(`/live/merchant/demands/${demandId}/bid`, payload)
      .then((r) => r.data),
  createCampaign: (payload: {
    title: string;
    category?: string;
    min_spend_amount: number;
    window_minutes: number;
    tier1_count: number;
    tier1_cashback: number;
    tier2_count: number;
    tier2_cashback: number;
    tier3_count: number;
    tier3_cashback: number;
  }) =>
    apiClient.post<CrowdDropCampaign>("/live/merchant/crowd-drop", payload).then((r) => r.data),
  toggleCampaign: (campaignId: string) =>
    apiClient
      .patch<CrowdDropCampaign>(`/live/merchant/crowd-drop/${campaignId}/toggle`)
      .then((r) => r.data),
};
