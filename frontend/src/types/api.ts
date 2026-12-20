export type UserRole = "customer" | "merchant";

export interface UserSummary {
  id: string;
  full_name: string;
  email: string;
  role: UserRole;
  is_verified: boolean;
  is_active: boolean;
}

export interface ProfileSummary extends UserSummary {
  city?: string | null;
  preferred_category?: string | null;
  wallet_balance?: string | number | null;
  business_name?: string | null;
  business_category?: string | null;
  created_at: string;
}

export interface CustomerProfile {
  id: string;
  user_id: string;
  full_name: string;
  email: string;
  phone?: string | null;
  city?: string | null;
  age_group?: string | null;
  preferred_category?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MerchantProfile {
  id: string;
  user_id: string;
  owner_name: string;
  email: string;
  business_name: string;
  business_category: string;
  business_description?: string | null;
  business_address?: string | null;
  contact_phone?: string | null;
  contact_email?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface MerchantDirectoryItem {
  merchant_id: string;
  business_name: string;
  business_category: string;
  business_description?: string | null;
  business_address?: string | null;
}

export interface Wallet {
  wallet_id: string;
  user_id: string;
  balance: string | number;
  currency: string;
  max_topup_limit: string | number;
  simulated_disclaimer: string;
  updated_at: string;
}

export interface WalletLedgerEntry {
  id: string;
  transaction_id?: string | null;
  entry_type: "CREDIT" | "DEBIT";
  amount: string | number;
  opening_balance: string | number;
  closing_balance: string | number;
  description: string;
  created_at: string;
}

export interface UnlockedRewardsSummary {
  referral_coupon?: ReferralCoupon | null;
  combo_pass?: ComboPass | null;
  applied_code_message?: string | null;
  discount_credited: string | number;
}

export interface TransactionReceipt {
  transaction_id: string;
  reference_code: string;
  transaction_type: string;
  category: string;
  amount: string | number;
  status: string;
  description?: string | null;
  merchant_id?: string | null;
  merchant_name?: string | null;
  customer_id: string;
  customer_name?: string | null;
  opening_balance: string | number;
  closing_balance: string | number;
  idempotent_replay: boolean;
  created_at: string;
  unlocked_rewards?: UnlockedRewardsSummary | null;
}

export interface TransactionItem {
  id: string;
  reference_code: string;
  transaction_type: string;
  category: string;
  amount: string | number;
  status: string;
  failure_reason?: string | null;
  description?: string | null;
  merchant_id?: string | null;
  merchant_name?: string | null;
  customer_id: string;
  customer_name?: string | null;
  created_at: string;
}

export interface CategoryBreakdownItem {
  category: string;
  total_amount: number;
  transaction_count: number;
  share_pct: number;
}

export interface CustomerAnalytics {
  wallet_balance: number;
  total_spending: number;
  monthly_spending: number;
  previous_month_spending: number;
  mom_change_pct: number;
  weekly_spending: number;
  transaction_count: number;
  average_transaction_amount: number;
  highest_spending_category?: string | null;
  monthly_budget?: number | null;
  remaining_budget?: number | null;
  budget_utilization_pct?: number | null;
  category_breakdown: CategoryBreakdownItem[];
  daily_trend: { date: string; amount: number }[];
  monthly_trend: { month: string; amount: number; count: number }[];
  unusual_indicators: {
    transaction_id: string;
    reference_code: string;
    category: string;
    amount: number;
    baseline_avg: number;
    note: string;
    created_at: string;
  }[];
}

export interface MerchantAnalytics {
  merchant_id: string;
  business_name: string;
  total_revenue: number;
  transaction_count: number;
  average_transaction_amount: number;
  unique_customers: number;
  repeat_customers: number;
  repeat_rate_pct: number;
  active_offers_count: number;
  total_offer_redemptions: number;
  daily_revenue: { date: string; revenue: number }[];
  monthly_revenue: { month: string; revenue: number; transactions: number }[];
  popular_categories: { category: string; revenue: number; transactions: number }[];
  offer_performance: {
    offer_id: string;
    title: string;
    category: string;
    discount_percentage: number;
    is_active: boolean;
    expiry_date: string;
    redemption_count: number;
  }[];
  customer_segment_summary: { segment: string; customers: number; revenue: number }[];
  insights: string[];
}

export interface BudgetStatus {
  id: string;
  month_key: string;
  category: string;
  budget_amount: string | number;
  spent_amount: string | number;
  remaining_amount: string | number;
  utilization_pct: number;
  warning_threshold_pct: number;
  status_label: string;
  status_message: string;
  updated_at: string;
}

export interface Offer {
  id: string;
  merchant_id: string;
  merchant_name: string;
  title: string;
  description?: string | null;
  category: string;
  discount_percentage: string | number;
  min_transaction_amount: string | number;
  expiry_date: string;
  is_active: boolean;
  redemption_count: number;
  created_at: string;
}

export interface RecommendedOffer extends Offer {
  relevance_score: number;
  eligible_now: boolean;
  already_redeemed: boolean;
  why_recommended: string;
  engine_type: string;
}

export interface Redemption {
  id: string;
  offer_id: string;
  offer_title: string;
  merchant_name: string;
  discount_percentage: string | number;
  customer_id: string;
  status: string;
  redeemed_at: string;
}

export interface SegmentationResponse {
  status: "insufficient_data" | "trained";
  message: string;
  best_k?: number;
  active_customers: number;
  required_customers: number;
  your_transaction_count: number;
  your_segment?: {
    status: "collecting_activity" | "assigned";
    message?: string;
    segment_label?: string;
    business_significance?: string;
    avg_transaction_amount?: number;
    monthly_expenditure?: number;
    transaction_frequency?: number;
  } | null;
  silhouette_scores: Record<string, number>;
  clusters: {
    cluster_id: number;
    segment_label: string;
    business_significance: string;
    customer_count: number;
    avg_transaction_amount: number;
    avg_monthly_expenditure: number;
    avg_transaction_frequency: number;
    top_categories: Record<string, number>;
  }[];
}

export interface AnomalyResponse {
  status: "insufficient_data" | "collecting_activity" | "trained";
  message: string;
  total_transactions_analyzed: number;
  flagged_transactions: {
    transaction_id: string;
    reference_code: string;
    category: string;
    amount: number;
    customer_avg_amount: number;
    ratio_to_avg: number;
    anomaly_score: number;
    reason: string;
    created_at: string;
  }[];
  disclaimer: string;
}

export interface AIQuestionResponse {
  question: string;
  answer: string;
  engine: string;
  grounded_metrics: Record<string, unknown>;
}

// --- 5 Unique Growth & Intelligence Feature Types ---

export interface ReferralCoupon {
  id: string;
  code: string;
  merchant_id: string;
  merchant_name: string;
  merchant_category: string;
  friend_discount_amount: string | number;
  referrer_reward_amount: string | number;
  min_spend_amount: string | number;
  status: "ACTIVE" | "CLAIMED" | "EXPIRED";
  referrer_reward_credited: boolean;
  claimed_at?: string | null;
  expires_at: string;
  created_at: string;
}

export interface MerchantGrowthSettings {
  referral_enabled: boolean;
  friend_discount_amount: string | number;
  referrer_reward_amount: string | number;
  min_qualifying_spend: string | number;
  total_coupons_issued: number;
  total_coupons_claimed: number;
  new_customers_acquired: number;
  total_referral_revenue: string | number;
}

export interface NeighborhoodCombo {
  id: string;
  trigger_merchant_id: string;
  trigger_merchant_name: string;
  partner_merchant_id: string;
  partner_merchant_name: string;
  partner_category: string;
  title: string;
  description?: string | null;
  discount_amount: string | number;
  min_partner_spend: string | number;
  valid_hours: number;
  is_active: boolean;
  swap_count: number;
  created_at: string;
}

export interface ComboPass {
  id: string;
  pass_code: string;
  title: string;
  trigger_merchant_name: string;
  partner_merchant_id: string;
  partner_merchant_name: string;
  partner_category: string;
  discount_amount: string | number;
  min_partner_spend: string | number;
  status: "ACTIVE" | "REDEEMED" | "EXPIRED";
  expires_at: string;
  redeemed_at?: string | null;
  created_at: string;
}

export interface FlashOffer {
  id: string;
  merchant_id: string;
  merchant_name: string;
  title: string;
  category: string;
  discount_amount: string | number;
  min_spend_amount: string | number;
  start_hour: number;
  end_hour: number;
  window_label: string;
  max_claims: number;
  claimed_count: number;
  remaining_slots: number;
  target_segment: string;
  soundbox_message: string;
  is_active: boolean;
  already_claimed: boolean;
  claim_code?: string | null;
  in_active_window: boolean;
  matches_user_habit: boolean;
  expires_at: string;
  created_at: string;
}

export interface FlashClaimResponse {
  flash_offer_id: string;
  claim_code: string;
  merchant_name: string;
  title: string;
  discount_amount: string | number;
  soundbox_message: string;
  claimed_count: number;
  max_claims: number;
}

export interface RecurringBill {
  id: string;
  name: string;
  category: string;
  amount: string | number;
  previous_amount?: string | number | null;
  price_hike_amount: string | number;
  price_hike_pct: number;
  billing_day: number;
  days_until_due: number;
  due_soon: boolean;
  status: "ACTIVE" | "PAUSED" | "CANCELLED";
  is_unused_flagged: boolean;
  created_at: string;
}

export interface WatchdogAlert {
  id: string;
  alert_type: "PRICE_HIKE" | "RENEWAL_SOON" | "UNUSED_SUB" | "AUTO_DETECTED_HIKE";
  severity: "high" | "medium" | "info";
  title: string;
  message: string;
  potential_saving: string | number;
}

export interface SafeToSpend {
  basis: "monthly_budget" | "wallet_balance";
  available_pool: string | number;
  upcoming_bills_total: string | number;
  net_spendable: string | number;
  days_remaining_in_month: number;
  safe_daily_spend: string | number;
  weekday_allowance: string | number;
  weekend_allowance: string | number;
  spent_today: string | number;
  left_today: string | number;
  spent_this_month: string | number;
  monthly_budget?: string | number | null;
  runway_status: "COMFORTABLE" | "CAUTION" | "TIGHT" | "EXCEEDED";
  headline: string;
  guidance: string;
  upcoming_bills_count: number;
  potential_monthly_savings: string | number;
}

export interface WatchdogSummary {
  safe_to_spend: SafeToSpend;
  recurring_bills: RecurringBill[];
  alerts: WatchdogAlert[];
  total_active_monthly_bills: string | number;
  potential_monthly_savings: string | number;
}

export interface CustomerGrowthHub {
  my_referral_coupons: ReferralCoupon[];
  friends_converted: number;
  referral_earnings: string | number;
  combo_passes: ComboPass[];
  flash_offers: FlashOffer[];
  safe_to_spend: SafeToSpend;
  alerts_count: number;
}

export interface MerchantGrowthHub {
  settings: MerchantGrowthSettings;
  issued_coupons: ReferralCoupon[];
  combos: NeighborhoodCombo[];
  flash_offers: FlashOffer[];
  available_partners: {
    merchant_id: string;
    business_name: string;
    business_category: string;
  }[];
}

// --- Feature A & B: Flip-the-Menu Reverse Auction & Crowd-Drop Pricing ---

export interface MerchantBid {
  id: string;
  demand_id: string;
  merchant_id: string;
  merchant_name: string;
  merchant_category: string;
  offer_title: string;
  bid_price: string | number;
  original_price?: string | number | null;
  savings_amount: string | number;
  slots_available: number;
  pickup_minutes: number;
  status: string;
  created_at: string;
}

export interface DemandRequest {
  id: string;
  customer_id: string;
  category: string;
  budget_amount: string | number;
  craving_note: string;
  radius_km: number;
  status: string;
  accepted_bid_id?: string | null;
  expires_at: string;
  created_at: string;
  bids: MerchantBid[];
  bid_count: number;
}

export interface DemandPoolBucket {
  category: string;
  min_budget: string | number;
  max_budget: string | number;
  active_buyers: number;
}

export interface AcceptBidResponse {
  demand_id: string;
  bid_id: string;
  merchant_name: string;
  offer_title: string;
  amount_paid: string | number;
  closing_balance: string | number;
  reference_code: string;
  message: string;
}

export interface CrowdDropCampaign {
  id: string;
  merchant_id: string;
  merchant_name: string;
  title: string;
  category: string;
  min_spend_amount: string | number;
  window_minutes: number;
  tier1_count: number;
  tier1_cashback: string | number;
  tier2_count: number;
  tier2_cashback: string | number;
  tier3_count: number;
  tier3_cashback: string | number;
  is_active: boolean;
  live_sessions_count: number;
  total_participants: number;
  created_at: string;
}

export interface CrowdDropParticipantView {
  first_name: string;
  amount_paid: string | number;
  cashback_credited: string | number;
  joined_at: string;
}

export interface CrowdDropSession {
  id: string;
  campaign_id: string;
  campaign_title: string;
  merchant_id: string;
  merchant_name: string;
  category: string;
  min_spend_amount: string | number;
  join_code: string;
  current_level: number;
  participant_count: number;
  current_cashback_each: string | number;
  next_tier_target?: number | null;
  next_tier_cashback?: string | number | null;
  buyers_needed_for_next: number;
  tier1_count: number;
  tier1_cashback: string | number;
  tier2_count: number;
  tier2_cashback: string | number;
  tier3_count: number;
  tier3_cashback: string | number;
  status: string;
  already_joined: boolean;
  leveled_up: boolean;
  soundbox_message?: string | null;
  expires_at: string;
  created_at: string;
  participants: CrowdDropParticipantView[];
}

export interface CrowdDropActionResponse {
  session: CrowdDropSession;
  transaction_reference: string;
  closing_balance: string | number;
  cashback_credited_now: string | number;
  all_participants_rewarded: number;
  leveled_up: boolean;
  soundbox_message: string;
  message: string;
}

export interface CustomerLiveMarket {
  my_demands: DemandRequest[];
  active_campaigns: CrowdDropCampaign[];
  live_sessions: CrowdDropSession[];
}

export interface MerchantLiveMarket {
  auction_board: {
    open_demands: DemandRequest[];
    demand_pools: DemandPoolBucket[];
    my_bids_count: number;
    my_accepted_bids: number;
  };
  campaigns: CrowdDropCampaign[];
  active_sessions: CrowdDropSession[];
}


export interface InterceptAlternative {
  merchant_id: string;
  merchant_name: string;
  category: string;
  deal_title: string;
  estimated_spend: string | number;
  estimated_savings: string | number;
  source_type: "FLASH_OFFER" | "MERCHANT_OFFER";
}

export interface PrePinIntercept {
  amount: string | number;
  safe_daily_spend: string | number;
  left_today: string | number;
  days_of_allowance_used: number;
  is_over_daily_safe: boolean;
  overage_amount: string | number;
  status: "SAFE" | "OVER_DAILY_LIMIT";
  headline: string;
  guidance: string;
  unlock_preview?: string | null;
  alternatives: InterceptAlternative[];
}
