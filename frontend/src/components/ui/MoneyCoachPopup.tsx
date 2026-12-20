import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, Languages, Lightbulb, Volume2, X } from "lucide-react";
import {
  calcSipFutureValue,
  getSavedCoachLang,
  MONEY_COACH_COPY,
  saveCoachLang,
  speakCoachText,
  type CoachLang,
} from "../../data/moneyCoachI18n";
import { customerApi, growthApi } from "../../services/api";
import { formatINR } from "../../utils/format";

export const MoneyCoachPopup: React.FC = () => {
  const [lang, setLang] = useState<CoachLang>(getSavedCoachLang);
  const [open, setOpen] = useState(false);

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });

  const { data: watchdog } = useQuery({
    queryKey: ["customer-watchdog"],
    queryFn: growthApi.getWatchdog,
  });

  // Gently pop up after a short delay on load (natural, non-intrusive)
  useEffect(() => {
    const dismissed = sessionStorage.getItem("sw_coach_popup_seen");
    if (!dismissed) {
      const t = setTimeout(() => setOpen(true), 1200);
      return () => clearTimeout(t);
    }
  }, []);

  const changeLang = (next: CoachLang) => {
    setLang(next);
    saveCoachLang(next);
  };

  const dismiss = () => {
    setOpen(false);
    try {
      sessionStorage.setItem("sw_coach_popup_seen", "1");
    } catch {
      // ignore
    }
  };

  const copy = MONEY_COACH_COPY[lang];
  const walletBal = Number(wallet?.balance ?? 0);
  const upcomingBills = Number(watchdog?.safe_to_spend?.upcoming_bills_total ?? 0);
  const potentialSavings = Number(watchdog?.potential_monthly_savings ?? 0);
  const idleAmt = Math.max(0, walletBal - upcomingBills - 2000);

  let title = copy.savingsTitle;
  let body = "";
  if (potentialSavings >= 100) {
    const fv = calcSipFutureValue(potentialSavings, 10, 10).total;
    title = copy.savingsTitle;
    body = copy.savingsBody(formatINR(potentialSavings), formatINR(fv));
  } else if (idleAmt >= 5000) {
    const earnYr = Math.round(idleAmt * 0.065);
    title = copy.idleTitle;
    body = copy.idleBody(formatINR(idleAmt), formatINR(earnYr));
  } else {
    const fv = calcSipFutureValue(1000, 10, 10).total;
    title = copy.savingsTitle;
    body = copy.savingsBody(formatINR(1000), formatINR(fv));
  }

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="fixed bottom-5 right-5 z-40 px-4 py-2.5 rounded-full bg-gradient-to-r from-[#002970] to-[#0070E0] text-white text-xs font-extrabold shadow-xl hover:scale-105 flex items-center gap-2 border border-sky-300/40"
        title="Open Multilingual Money Coach Tip"
      >
        <Lightbulb className="h-4 w-4 text-amber-300" />
        <span>Money Tip</span>
        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-full bg-white/20">
          EN/हि/ಕ
        </span>
      </button>
    );
  }

  return (
    <div className="fixed bottom-5 right-5 z-40 w-[340px] max-w-[calc(100vw-2rem)] rounded-2xl bg-white border border-sky-200 shadow-[0_18px_50px_-14px_rgba(0,41,112,0.45)] overflow-hidden animate-fade-up">
      {/* Accent Header */}
      <div className="bg-gradient-to-r from-[#002970] via-[#0056B3] to-[#0070E0] px-4 py-3 text-white flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <div className="p-1.5 rounded-lg bg-white/15">
            <Lightbulb className="h-4 w-4 text-amber-300" />
          </div>
          <span className="text-xs font-extrabold tracking-wide uppercase">
            {copy.popupLabel}
          </span>
        </div>
        <button
          type="button"
          onClick={dismiss}
          className="p-1 rounded-lg hover:bg-white/15"
          aria-label="Close tip"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="p-4 space-y-3">
        {/* Instant 3-Language Switcher */}
        <div className="flex items-center gap-1 bg-slate-100 p-1 rounded-xl">
          <Languages className="h-3.5 w-3.5 text-slate-400 ml-1.5 mr-0.5 shrink-0" />
          {(["en", "hi", "kn"] as CoachLang[]).map((code) => (
            <button
              key={code}
              type="button"
              onClick={() => changeLang(code)}
              className={`flex-1 py-1 rounded-lg text-[11px] font-bold ${
                lang === code
                  ? "bg-white text-[#002970] shadow-xs"
                  : "text-slate-500 hover:text-[#002970]"
              }`}
            >
              {MONEY_COACH_COPY[code].nativeLabel}
            </button>
          ))}
        </div>

        <div>
          <h3 className="text-sm font-extrabold text-[#0B2545] leading-snug">{title}</h3>
          <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">{body}</p>
        </div>

        <p className="text-[10px] text-amber-800 bg-amber-50 border border-amber-200/80 rounded-lg px-2.5 py-1.5 leading-snug">
          {copy.disclaimer}
        </p>

        <div className="flex items-center justify-between gap-2 pt-1">
          <button
            type="button"
            onClick={() => speakCoachText(`${title}. ${body}`, lang)}
            className="px-3 py-1.5 rounded-xl border border-sky-200 bg-sky-50 text-[#002970] text-xs font-bold flex items-center gap-1 hover:bg-sky-100"
          >
            <Volume2 className="h-3.5 w-3.5 text-[#0070E0]" />
            <span>{copy.listenBtn}</span>
          </button>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={dismiss}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold text-slate-500 hover:bg-slate-100"
            >
              {copy.popupDismiss}
            </button>
            <Link
              to="/customer/money-coach"
              onClick={dismiss}
              className="px-3 py-1.5 rounded-xl bg-[#002970] text-white text-xs font-bold flex items-center gap-1 hover:bg-[#003da5]"
            >
              <span>{copy.popupOpenCoach}</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};
