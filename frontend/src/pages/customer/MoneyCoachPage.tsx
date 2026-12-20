import React, { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  CheckCircle2,
  Languages,
  Lightbulb,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Volume2,
} from "lucide-react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import {
  calcSipFutureValue,
  COACH_STORAGE_DONE_KEY,
  getSavedCoachLang,
  MONEY_COACH_COPY,
  saveCoachLang,
  speakCoachText,
  type CoachLang,
} from "../../data/moneyCoachI18n";
import { customerApi, growthApi } from "../../services/api";
import { formatINR } from "../../utils/format";

function loadDoneIds(): string[] {
  try {
    const raw = localStorage.getItem(COACH_STORAGE_DONE_KEY);
    return raw ? (JSON.parse(raw) as string[]) : [];
  } catch {
    return [];
  }
}

export const MoneyCoachPage: React.FC = () => {
  const [lang, setLang] = useState<CoachLang>(getSavedCoachLang);
  const [monthly, setMonthly] = useState(1000);
  const [years, setYears] = useState(10);
  const [rate, setRate] = useState(10);
  const [doneIds, setDoneIds] = useState<string[]>(loadDoneIds);
  const [quizState, setQuizState] = useState<Record<string, number>>({});

  const { data: wallet } = useQuery({
    queryKey: ["wallet"],
    queryFn: customerApi.getWallet,
  });
  const { data: watchdog } = useQuery({
    queryKey: ["customer-watchdog"],
    queryFn: growthApi.getWatchdog,
  });

  const changeLang = (next: CoachLang) => {
    setLang(next);
    saveCoachLang(next);
  };

  const toggleDone = (id: string) => {
    const next = doneIds.includes(id)
      ? doneIds.filter((x) => x !== id)
      : [...doneIds, id];
    setDoneIds(next);
    try {
      localStorage.setItem(COACH_STORAGE_DONE_KEY, JSON.stringify(next));
    } catch {
      // ignore
    }
  };

  const copy = MONEY_COACH_COPY[lang];
  const sim = useMemo(() => calcSipFutureValue(monthly, rate, years), [monthly, rate, years]);
  const walletBal = Number(wallet?.balance ?? 0);
  const upcomingBills = Number(watchdog?.safe_to_spend?.upcoming_bills_total ?? 0);
  const idleAmt = Math.max(0, walletBal - upcomingBills - 2000);
  const idleEarnYr = Math.round(idleAmt * 0.065);
  const readinessPct = Math.round((doneIds.length / copy.lessons.length) * 100);

  return (
    <div className="space-y-6">
      {/* Executive Header with 3-Language Switcher */}
      <div className="relative overflow-hidden rounded-3xl bg-gradient-to-br from-[#001F54] via-[#002970] to-[#0070E0] p-6 sm:p-7 text-white shadow-lg">
        <div className="absolute -right-10 -top-10 h-52 w-52 rounded-full bg-[#00BAF2]/20 blur-3xl pointer-events-none" />
        <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div>
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[11px] font-bold uppercase tracking-wider text-sky-200">
              <Languages className="h-3.5 w-3.5 text-[#00BAF2]" />
              <span>English &bull; हिन्दी &bull; ಕನ್ನಡ</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-extrabold mt-2.5 tracking-tight">
              {copy.pageTitle}
            </h1>
            <p className="text-sm text-sky-100/90 mt-1 max-w-2xl">{copy.pageSubtitle}</p>
          </div>

          <div className="inline-flex p-1.5 rounded-2xl bg-white/15 border border-white/20 backdrop-blur-sm gap-1.5 shrink-0">
            {(["en", "hi", "kn"] as CoachLang[]).map((code) => (
              <button
                key={code}
                type="button"
                onClick={() => changeLang(code)}
                className={`px-4 py-2 rounded-xl text-xs font-extrabold ${
                  lang === code
                    ? "bg-white text-[#002970] shadow-sm"
                    : "text-white/90 hover:bg-white/10"
                }`}
              >
                {MONEY_COACH_COPY[code].nativeLabel}
              </button>
            ))}
          </div>
        </div>

        {/* SEBI-safe Educational Disclaimer */}
        <div className="relative mt-5 rounded-xl bg-amber-400/15 border border-amber-300/35 px-4 py-2.5 flex items-start gap-2.5 text-xs text-amber-100">
          <ShieldCheck className="h-4 w-4 shrink-0 mt-0.5 text-amber-300" />
          <span>{copy.disclaimer}</span>
        </div>
      </div>

      {/* Personalized Live Nudge + Readiness Score */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 sw-card p-6 bg-gradient-to-br from-sky-50/70 to-white flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="p-3 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-white shadow-xs shrink-0">
              <Lightbulb className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-extrabold text-[#0B2545] text-base">
                {idleAmt >= 5000 ? copy.idleTitle : copy.savingsTitle}
              </h2>
              <p className="text-sm text-slate-600 mt-1 leading-relaxed">
                {idleAmt >= 5000
                  ? copy.idleBody(formatINR(idleAmt), formatINR(idleEarnYr))
                  : copy.savingsBody(formatINR(1000), formatINR(calcSipFutureValue(1000, 10, 10).total))}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => {
              const t = idleAmt >= 5000 ? copy.idleTitle : copy.savingsTitle;
              const b =
                idleAmt >= 5000
                  ? copy.idleBody(formatINR(idleAmt), formatINR(idleEarnYr))
                  : copy.savingsBody(formatINR(1000), formatINR(calcSipFutureValue(1000, 10, 10).total));
              speakCoachText(`${t}. ${b}`, lang);
            }}
            className="shrink-0 px-4 py-2.5 rounded-xl bg-[#002970] text-white text-xs font-bold flex items-center gap-1.5"
          >
            <Volume2 className="h-4 w-4 text-[#00BAF2]" />
            <span>{copy.listenBtn}</span>
          </button>
        </div>

        <div className="lg:col-span-4 sw-card p-6 flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase tracking-wider text-slate-500">
              {copy.readinessLabel}
            </span>
            <Sparkles className="h-4 w-4 text-[#00BAF2]" />
          </div>
          <div className="text-3xl font-extrabold text-[#002970] tabular-nums mt-2">
            {readinessPct}%
          </div>
          <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden mt-3">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#00BAF2] via-[#0070E0] to-emerald-500 transition-all duration-500"
              style={{ width: `${readinessPct}%` }}
            />
          </div>
          <p className="text-xs text-slate-500 mt-2">
            {copy.completedText(doneIds.length, copy.lessons.length)}
          </p>
        </div>
      </div>

      {/* Interactive Future-You Calculator */}
      <div className="sw-card p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="text-lg font-extrabold text-[#0B2545] flex items-center gap-2">
              <TrendingUp className="h-5 w-5 text-emerald-600" />
              <span>{copy.calcTitle}</span>
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">{copy.calcSubtitle}</p>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-center">
          <div className="lg:col-span-5 space-y-5">
            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-600">{copy.monthlyLabel}</span>
                <span className="text-[#002970] tabular-nums">{formatINR(monthly)}</span>
              </div>
              <input
                type="range"
                min={200}
                max={20000}
                step={200}
                value={monthly}
                onChange={(e) => setMonthly(Number(e.target.value))}
                className="w-full accent-[#0070E0]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-600">{copy.yearsLabel}</span>
                <span className="text-[#002970] tabular-nums">{years}</span>
              </div>
              <input
                type="range"
                min={1}
                max={30}
                value={years}
                onChange={(e) => setYears(Number(e.target.value))}
                className="w-full accent-[#0070E0]"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs font-bold mb-1.5">
                <span className="text-slate-600">{copy.rateLabel}</span>
                <span className="text-[#002970] tabular-nums">{rate}%</span>
              </div>
              <input
                type="range"
                min={4}
                max={15}
                step={0.5}
                value={rate}
                onChange={(e) => setRate(Number(e.target.value))}
                className="w-full accent-[#0070E0]"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5 pt-2">
              <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
                <div className="text-[10px] font-bold text-slate-500 uppercase">{copy.investedLabel}</div>
                <div className="text-sm font-extrabold text-[#0B2545] tabular-nums mt-1">
                  {formatINR(sim.invested)}
                </div>
              </div>
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3">
                <div className="text-[10px] font-bold text-emerald-700 uppercase">{copy.growthLabel}</div>
                <div className="text-sm font-extrabold text-emerald-700 tabular-nums mt-1">
                  {formatINR(sim.growth)}
                </div>
              </div>
              <div className="rounded-xl bg-sky-50 border border-sky-200 p-3">
                <div className="text-[10px] font-bold text-[#0070E0] uppercase">{copy.totalLabel}</div>
                <div className="text-sm font-extrabold text-[#002970] tabular-nums mt-1">
                  {formatINR(sim.total)}
                </div>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={sim.series}>
                <defs>
                  <linearGradient id="swTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#00BAF2" stopOpacity={0.45} />
                    <stop offset="95%" stopColor="#0070E0" stopOpacity={0.05} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                <XAxis dataKey="year" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={(v) => `₹${Math.round(v / 1000)}k`} />
                <Tooltip formatter={(val: number) => formatINR(val)} />
                <Area
                  type="monotone"
                  dataKey="invested"
                  name={copy.investedLabel}
                  stroke="#002970"
                  strokeWidth={2}
                  fill="#E2E8F0"
                />
                <Area
                  type="monotone"
                  dataKey="total"
                  name={copy.totalLabel}
                  stroke="#0070E0"
                  strokeWidth={2.5}
                  fill="url(#swTotalGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* 30-Second Bite-Sized Multilingual Lessons */}
      <div className="space-y-4">
        <h2 className="text-lg font-extrabold text-[#0B2545] flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[#0070E0]" />
          <span>{copy.lessonsHeading}</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {copy.lessons.map((lesson) => {
            const isDone = doneIds.includes(lesson.id);
            const chosen = quizState[lesson.id];
            const isCorrect = chosen === lesson.correctIndex;
            return (
              <div
                key={lesson.id}
                className={`sw-card p-6 flex flex-col justify-between gap-4 ${
                  isDone ? "border-emerald-200 bg-emerald-50/20" : ""
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2.5 py-0.5 rounded-full bg-sky-100 text-[#002970] text-[10px] font-extrabold uppercase">
                      {lesson.tag}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakCoachText(`${lesson.title}. ${lesson.summary} ${lesson.example}`, lang)}
                      className="text-xs font-bold text-[#0070E0] flex items-center gap-1 hover:underline"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>{copy.listenBtn}</span>
                    </button>
                  </div>

                  <h3 className="text-base font-extrabold text-[#0B2545] leading-snug">
                    {lesson.title}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{lesson.summary}</p>
                  <div className="rounded-xl bg-sky-50/80 border border-sky-100 p-3 text-xs font-semibold text-[#002970]">
                    {lesson.example}
                  </div>

                  {/* Mini Quiz */}
                  <div className="pt-2 space-y-2">
                    <div className="text-xs font-bold text-slate-700">
                      {copy.quizHeading} {lesson.quizQuestion}
                    </div>
                    <div className="space-y-1.5">
                      {lesson.quizOptions.map((opt, idx) => (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => {
                            setQuizState((prev) => ({ ...prev, [lesson.id]: idx }));
                            if (idx === lesson.correctIndex && !doneIds.includes(lesson.id)) {
                              toggleDone(lesson.id);
                            }
                          }}
                          className={`w-full text-left px-3 py-2 rounded-xl border text-xs font-semibold transition-all ${
                            chosen === idx
                              ? idx === lesson.correctIndex
                                ? "bg-emerald-50 border-emerald-400 text-emerald-800"
                                : "bg-rose-50 border-rose-300 text-rose-700"
                              : "bg-white border-slate-200 text-slate-700 hover:border-sky-300"
                          }`}
                        >
                          {opt}
                        </button>
                      ))}
                    </div>
                    {chosen !== undefined && (
                      <div
                        className={`text-[11px] font-bold ${
                          isCorrect ? "text-emerald-700" : "text-rose-600"
                        }`}
                      >
                        {isCorrect ? `${copy.quizCorrect} ${lesson.quizExplain}` : copy.quizTryAgain}
                      </div>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-slate-100 flex justify-end">
                  <button
                    type="button"
                    onClick={() => toggleDone(lesson.id)}
                    className={`px-4 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 ${
                      isDone
                        ? "bg-emerald-100 text-emerald-800"
                        : "bg-[#002970] text-white hover:bg-[#003da5]"
                    }`}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>{isDone ? copy.learnedBadge : copy.markLearned}</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
