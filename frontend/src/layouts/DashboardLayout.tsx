import React, { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  BarChart3,
  Bot,
  BrainCircuit,
  CreditCard,
  Flame,
  Gift,
  LayoutDashboard,
  Lightbulb,
  LogOut,
  Menu,
  PlusCircle,
  ReceiptText,
  Send,
  ShieldAlert,
  ShieldCheck,
  Store,
  Tag,
  Target,
  UserCircle2,
  Wallet,
  X,
  Zap,
} from "lucide-react";
import { Logo } from "../components/ui/Logo";
import { MoneyCoachPopup } from "../components/ui/MoneyCoachPopup";
import { useAuth } from "../contexts/AuthContext";
import { useToast } from "../contexts/ToastContext";

interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ className?: string }>;
  iconColor?: string;
  badge?: string;
}

interface NavGroup {
  heading: string;
  items: NavItem[];
}

const CUSTOMER_NAV_GROUPS: NavGroup[] = [
  {
    heading: "Wallet & Pay",
    items: [
      { to: "/customer/dashboard", label: "Dashboard", icon: LayoutDashboard, iconColor: "text-indigo-600" },
      { to: "/customer/wallet", label: "Wallet & Ledger", icon: Wallet, iconColor: "text-teal-600" },
      { to: "/customer/add-money", label: "Add Demo Money", icon: PlusCircle, iconColor: "text-emerald-600" },
      { to: "/customer/pay", label: "Add Spending / Pay", icon: Send, iconColor: "text-sky-600" },
      { to: "/customer/transactions", label: "Transactions", icon: ReceiptText, iconColor: "text-stone-500" },
    ],
  },
  {
    heading: "Local Deals & Savings",
    items: [
      { to: "/customer/live-deals", label: "Auction & Crowd-Drop", icon: Flame, iconColor: "text-orange-600", badge: "New" },
      { to: "/customer/rewards", label: "Flash Deals & Treats", icon: Zap, iconColor: "text-amber-600" },
      { to: "/customer/watchdog", label: "Safe Spend & Watchdog", icon: ShieldAlert, iconColor: "text-rose-600" },
      { to: "/customer/offers", label: "Personalized Offers", icon: Gift, iconColor: "text-emerald-600" },
    ],
  },
  {
    heading: "Insights & Coach",
    items: [
      { to: "/customer/money-coach", label: "Money Coach", icon: Lightbulb, iconColor: "text-amber-600", badge: "EN/हि/ಕ" },
      { to: "/customer/analytics", label: "Spending Analytics", icon: BarChart3, iconColor: "text-indigo-600" },
      { to: "/customer/budgets", label: "Budget Manager", icon: Target, iconColor: "text-teal-600" },
      { to: "/customer/ai-assistant", label: "AI Assistant", icon: Bot, iconColor: "text-violet-600" },
      { to: "/customer/ml-insights", label: "ML Insights", icon: BrainCircuit, iconColor: "text-purple-600" },
      { to: "/customer/profile", label: "Profile & Security", icon: UserCircle2, iconColor: "text-stone-500" },
    ],
  },
];

const MERCHANT_NAV_GROUPS: NavGroup[] = [
  {
    heading: "Storefront",
    items: [
      { to: "/merchant/dashboard", label: "Merchant Dashboard", icon: Store, iconColor: "text-indigo-600" },
      { to: "/merchant/live-studio", label: "Auction & Crowd-Drop", icon: Flame, iconColor: "text-orange-600", badge: "New" },
      { to: "/merchant/growth", label: "Growth Studio", icon: Zap, iconColor: "text-amber-600" },
      { to: "/merchant/offers", label: "Offer Management", icon: Tag, iconColor: "text-emerald-600" },
    ],
  },
  {
    heading: "Analytics & AI",
    items: [
      { to: "/merchant/analytics", label: "Business Analytics", icon: BarChart3, iconColor: "text-teal-600" },
      { to: "/merchant/ai-assistant", label: "Merchant AI Advisor", icon: Bot, iconColor: "text-violet-600" },
      { to: "/merchant/ml-insights", label: "ML Insights", icon: BrainCircuit, iconColor: "text-purple-600" },
      { to: "/merchant/profile", label: "Business Profile", icon: UserCircle2, iconColor: "text-stone-500" },
    ],
  },
];

export const DashboardLayout: React.FC = () => {
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navGroups = user?.role === "merchant" ? MERCHANT_NAV_GROUPS : CUSTOMER_NAV_GROUPS;

  const handleSwitchProfile = async () => {
    await logout();
    showToast("Switched back to profile selector.", "info");
    navigate("/");
  };

  const renderLinks = (onNavigate?: () => void) => (
    <nav className="px-3 py-4 space-y-5">
      {navGroups.map((group) => (
        <div key={group.heading} className="space-y-1">
          <div className="px-3.5 mb-1.5 text-[10px] font-extrabold uppercase tracking-[0.12em] text-slate-400">
            {group.heading}
          </div>
          {group.items.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={onNavigate}
                className={({ isActive }) =>
                  `group flex items-center justify-between gap-2.5 px-3 py-2 rounded-lg text-[13.5px] font-medium transition-all ${
                    isActive
                      ? "bg-[#002970] text-white font-semibold shadow-2xs"
                      : "text-slate-600 hover:bg-slate-100/80 hover:text-slate-900"
                  }`
                }
              >
                {({ isActive }) => (
                  <>
                    <span className="flex items-center gap-3 min-w-0">
                      <Icon
                        className={`h-4 w-4 shrink-0 ${
                          isActive ? "text-amber-300" : item.iconColor || "text-stone-400"
                        }`}
                      />
                      <span className="truncate">{item.label}</span>
                    </span>
                    {item.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[9px] font-semibold tracking-wide shrink-0 ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 text-slate-600 border border-slate-200"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </>
                )}
              </NavLink>
            );
          })}
        </div>
      ))}
    </nav>
  );

  return (
    <div className="min-h-screen flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col lg:w-68 bg-[#FDFCFA] border-r border-[#E7E5E0] shrink-0">
        <div className="p-5 border-b border-slate-100">
          <Logo />
        </div>
        <div className="flex-1 overflow-y-auto">{renderLinks()}</div>
        <div className="p-4 border-t border-slate-100 space-y-3 bg-slate-50/60">
          <div className="rounded-xl bg-gradient-to-br from-sky-50 to-white border border-sky-200/70 p-3">
            <div className="flex items-center gap-2 text-xs font-extrabold text-[#002970]">
              <ShieldCheck className="h-4 w-4 text-[#00BAF2]" />
              <span>Simulated Prototype</span>
            </div>
            <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
              Demo INR balances &amp; payments only. No real banks or UPI rails are connected.
            </p>
          </div>
          <button
            onClick={handleSwitchProfile}
            className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl bg-white border border-slate-200 text-xs font-bold text-slate-700 hover:bg-sky-50 hover:text-[#002970] hover:border-sky-200 shadow-2xs"
          >
            <LogOut className="h-3.5 w-3.5" />
            <span>Switch / Create Profile</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/50 backdrop-blur-[1px]"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative w-76 max-w-[85vw] bg-white h-full flex flex-col shadow-2xl z-10">
            <div className="p-4 border-b border-slate-100 flex items-center justify-between">
              <Logo compact />
              <button onClick={() => setMobileOpen(false)} className="p-1.5 text-slate-500">
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto">{renderLinks(() => setMobileOpen(false))}</div>
            <div className="p-4 border-t border-slate-100">
              <button
                onClick={handleSwitchProfile}
                className="w-full flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700"
              >
                <LogOut className="h-4 w-4" />
                <span>Switch / Create Profile</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col min-w-0">
        <header className="sticky top-0 z-30 bg-white/85 backdrop-blur-md border-b border-slate-200/75 px-4 sm:px-8 py-3 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              onClick={() => setMobileOpen(true)}
              className="lg:hidden p-2 rounded-xl border border-slate-200 text-slate-700 bg-white"
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="hidden sm:flex items-center gap-2 px-3 py-1 rounded-full bg-slate-50 border border-slate-200 text-xs font-medium text-slate-700">
              <CreditCard className="h-3.5 w-3.5 text-[#0070E0]" />
              <span>Demo Wallet &bull; Simulated INR Environment</span>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <div className="text-sm font-extrabold text-[#0B2545] leading-tight">
                {user?.full_name}
              </div>
              <div className="text-[11px] font-semibold text-[#0070E0] capitalize">
                {user?.role} Account
              </div>
            </div>
            <div className="h-9 w-9 rounded-full bg-gradient-to-br from-[#002970] via-[#0070E0] to-[#00BAF2] text-white font-extrabold text-sm flex items-center justify-center shadow-sm ring-2 ring-white">
              {user?.full_name?.charAt(0).toUpperCase() || "U"}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto animate-fade-up">
          <Outlet />
        </main>
      </div>
      {user?.role === "customer" && <MoneyCoachPopup />}
    </div>
  );
};
