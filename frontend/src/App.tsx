import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ProtectedRoute } from "./components/ui/ProtectedRoute";
import { AuthProvider } from "./contexts/AuthContext";
import { ToastProvider } from "./contexts/ToastContext";
import { DashboardLayout } from "./layouts/DashboardLayout";
import { ProfileSetupPage } from "./pages/ProfileSetupPage";
import { AddMoneyPage } from "./pages/customer/AddMoneyPage";
import { BudgetManagerPage } from "./pages/customer/BudgetManagerPage";
import { CustomerAIAssistantPage } from "./pages/customer/CustomerAIAssistantPage";
import { CustomerDashboardPage } from "./pages/customer/CustomerDashboardPage";
import { CustomerProfilePage } from "./pages/customer/CustomerProfilePage";
import { LiveMarketPage } from "./pages/customer/LiveMarketPage";
import { MerchantPaymentPage } from "./pages/customer/MerchantPaymentPage";
import { MoneyCoachPage } from "./pages/customer/MoneyCoachPage";
import { PersonalizedOffersPage } from "./pages/customer/PersonalizedOffersPage";
import { RewardsGrowthPage } from "./pages/customer/RewardsGrowthPage";
import { SpendingAnalyticsPage } from "./pages/customer/SpendingAnalyticsPage";
import { SubscriptionsWatchdogPage } from "./pages/customer/SubscriptionsWatchdogPage";
import { TransactionHistoryPage } from "./pages/customer/TransactionHistoryPage";
import { WalletManagementPage } from "./pages/customer/WalletManagementPage";
import { MerchantAIAssistantPage } from "./pages/merchant/MerchantAIAssistantPage";
import { MerchantAnalyticsPage } from "./pages/merchant/MerchantAnalyticsPage";
import { MerchantDashboardPage } from "./pages/merchant/MerchantDashboardPage";
import { MerchantGrowthStudioPage } from "./pages/merchant/MerchantGrowthStudioPage";
import { MerchantLiveStudioPage } from "./pages/merchant/MerchantLiveStudioPage";
import { MerchantProfilePage } from "./pages/merchant/MerchantProfilePage";
import { OfferManagementPage } from "./pages/merchant/OfferManagementPage";
import { MLInsightsPage } from "./pages/shared/MLInsightsPage";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      staleTime: 15_000,
    },
  },
});

export const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<ProfileSetupPage />} />

    <Route
      path="/customer"
      element={
        <ProtectedRoute allowedRole="customer">
          <DashboardLayout />
        </ProtectedRoute>
      }
    >
      <Route index element={<Navigate to="/customer/dashboard" replace />} />
      <Route path="dashboard" element={<CustomerDashboardPage />} />
      <Route path="wallet" element={<WalletManagementPage />} />
      <Route path="add-money" element={<AddMoneyPage />} />
      <Route path="pay" element={<MerchantPaymentPage />} />
      <Route path="transactions" element={<TransactionHistoryPage />} />
      <Route path="analytics" element={<SpendingAnalyticsPage />} />
      <Route path="budgets" element={<BudgetManagerPage />} />
      <Route path="watchdog" element={<SubscriptionsWatchdogPage />} />
      <Route path="offers" element={<PersonalizedOffersPage />} />
      <Route path="rewards" element={<RewardsGrowthPage />} />
      <Route path="live-deals" element={<LiveMarketPage />} />
      <Route path="money-coach" element={<MoneyCoachPage />} />
      <Route path="ai-assistant" element={<CustomerAIAssistantPage />} />
      <Route path="ml-insights" element={<MLInsightsPage />} />
      <Route path="profile" element={<CustomerProfilePage />} />
    </Route>

    <Route
      path="/merchant"
      element={
        <ProtectedRoute allowedRole="merchant">
          <DashboardLayout />
        </ProtectedRoute>
      }
    >
      <Route index element={<Navigate to="/merchant/dashboard" replace />} />
      <Route path="dashboard" element={<MerchantDashboardPage />} />
      <Route path="growth" element={<MerchantGrowthStudioPage />} />
      <Route path="live-studio" element={<MerchantLiveStudioPage />} />
      <Route path="offers" element={<OfferManagementPage />} />
      <Route path="analytics" element={<MerchantAnalyticsPage />} />
      <Route path="ai-assistant" element={<MerchantAIAssistantPage />} />
      <Route path="ml-insights" element={<MLInsightsPage />} />
      <Route path="profile" element={<MerchantProfilePage />} />
    </Route>

    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>
);

export const App: React.FC = () => (
  <QueryClientProvider client={queryClient}>
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <AppRoutes />
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  </QueryClientProvider>
);

export default App;
