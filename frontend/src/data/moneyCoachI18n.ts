export type CoachLang = "en" | "hi" | "kn";

export interface LessonCardContent {
  id: string;
  tag: string;
  title: string;
  summary: string;
  example: string;
  quizQuestion: string;
  quizOptions: string[];
  correctIndex: number;
  quizExplain: string;
}

export interface MoneyCoachCopy {
  langName: string;
  nativeLabel: string;
  speechLocale: string;
  pageTitle: string;
  pageSubtitle: string;
  disclaimer: string;
  popupLabel: string;
  popupDismiss: string;
  popupOpenCoach: string;
  listenBtn: string;
  idleTitle: string;
  idleBody: (idleAmt: string, earnYr: string) => string;
  savingsTitle: string;
  savingsBody: (monthly: string, tenYr: string) => string;
  calcTitle: string;
  calcSubtitle: string;
  monthlyLabel: string;
  yearsLabel: string;
  rateLabel: string;
  investedLabel: string;
  growthLabel: string;
  totalLabel: string;
  readinessLabel: string;
  completedText: (done: number, total: number) => string;
  lessonsHeading: string;
  markLearned: string;
  learnedBadge: string;
  quizHeading: string;
  quizCorrect: string;
  quizTryAgain: string;
  tipBtn: string;
  lessons: LessonCardContent[];
}

export const COACH_STORAGE_LANG_KEY = "sw_money_coach_lang";
export const COACH_STORAGE_DONE_KEY = "sw_money_coach_done";

export const MONEY_COACH_COPY: Record<CoachLang, MoneyCoachCopy> = {
  en: {
    langName: "English",
    nativeLabel: "English",
    speechLocale: "en-IN",
    pageTitle: "Money Coach & Future-You Growth",
    pageSubtitle:
      "Simple financial literacy in English, Hindi & Kannada — powered by your live wallet numbers.",
    disclaimer:
      "Educational illustration only — pure compound-interest math, not investment advice, stock tips, or guaranteed returns.",
    popupLabel: "Smart Money Tip",
    popupDismiss: "Got it",
    popupOpenCoach: "Learn More",
    listenBtn: "Listen",
    idleTitle: "Your Extra Cash Is Sleeping at 0%",
    idleBody: (idleAmt, earnYr) =>
      `About ${idleAmt} looks idle after upcoming bills. For illustration, at 6.5% p.a. (like a typical FD/savings benchmark), it could earn ~${earnYr}/year instead of losing value to inflation.`,
    savingsTitle: "Small Savings Become Big Wealth",
    savingsBody: (monthly, tenYr) =>
      `Redirecting just ${monthly}/month (like a paused unused plan or extra treats) at an illustrative 10% p.a. compounding rate could grow to ~${tenYr} in 10 years.`,
    calcTitle: "Future-You Growth Calculator",
    calcSubtitle: "Drag the sliders to see how steady monthly saving grows over time.",
    monthlyLabel: "Monthly Saving (₹)",
    yearsLabel: "Time Horizon (Years)",
    rateLabel: "Illustrative Rate (% p.a.)",
    investedLabel: "Money You Put In",
    growthLabel: "Compounding Growth",
    totalLabel: "Estimated Value",
    readinessLabel: "Money Readiness Score",
    completedText: (done, total) => `${done} of ${total} bite-sized lessons completed`,
    lessonsHeading: "30-Second Money Lessons",
    markLearned: "Mark Learned",
    learnedBadge: "Learned ✓",
    quizHeading: "Quick Check:",
    quizCorrect: "Spot on! Keep building smart money habits.",
    quizTryAgain: "Not quite — try another option!",
    tipBtn: "Show Smart Tip Popup",
    lessons: [
      {
        id: "emergency",
        tag: "Safety First",
        title: "Build an Emergency Fund First",
        summary:
          "Before thinking about any market investment, keep 3 to 6 months of basic expenses (rent, food, bills) in a safe, easy-to-withdraw account.",
        example: "If your monthly basics are ₹10,000, aim for ₹30,000–₹60,000 as a safety cushion.",
        quizQuestion: "Why should an emergency fund come before investing?",
        quizOptions: [
          "So you don't borrow at high interest during surprises",
          "Because emergency cash doubles every month",
        ],
        correctIndex: 0,
        quizExplain: "A safety buffer protects you from sudden medical or job gaps without debt.",
      },
      {
        id: "compounding",
        tag: "Superpower",
        title: "Why Starting Early Beats Investing More",
        summary:
          "Compounding means your growth earns its own growth. Starting at age 20 with small amounts can beat starting at age 30 with double the money.",
        example: "₹1,000/month at 10% p.a. illustrative rate grows to ~₹2.04L in 10 yrs, but ~₹7.6L in 20 yrs!",
        quizQuestion: "What makes compounding grow much faster over 20 years?",
        quizOptions: [
          "Time — earlier growth starts earning its own growth",
          "Checking your balance every single hour",
        ],
        correctIndex: 0,
        quizExplain: "Time is the biggest multiplier in compound growth.",
      },
      {
        id: "inflation",
        tag: "Hidden Tax",
        title: "Inflation Quietly Shrinks Idle Cash",
        summary:
          "If prices rise 6% a year while cash sits idle at 0%, you lose buying power every year — the same ₹100 buys less tea, groceries, or rent later.",
        example: "₹10,000 kept in a cupboard buys about ₹7,400 worth of goods after 5 years at 6% inflation.",
        quizQuestion: "If inflation is 6% and your cash earns 0%, what happens?",
        quizOptions: [
          "Your money buys less over time",
          "Your money grows automatically",
        ],
        correctIndex: 0,
        quizExplain: "Idle cash keeps the same number, but its real buying power shrinks.",
      },
      {
        id: "wants",
        tag: "Daily Habit",
        title: "50 / 30 / 20 Simple Rule",
        summary:
          "Try splitting monthly income into roughly 50% Needs (food, rent, travel), 30% Wants (outings, shopping), and 20% Savings/Safety.",
        example: "On ₹15,000/month: ₹7,500 needs, ₹4,500 wants, ₹3,000 saved automatically.",
        quizQuestion: "In the 50/30/20 rule, what is the 20% part for?",
        quizOptions: [
          "Savings, emergency buffer, and future goals",
          "Impulse weekend flash sales",
        ],
        correctIndex: 0,
        quizExplain: "Paying yourself first (20%) turns saving into an automatic habit.",
      },
    ],
  },

  hi: {
    langName: "Hindi",
    nativeLabel: "हिन्दी",
    speechLocale: "hi-IN",
    pageTitle: "मनी कोच और भविष्य की ग्रोथ",
    pageSubtitle:
      "अंग्रेज़ी, हिन्दी और कन्नड़ में आसान वित्तीय शिक्षा — आपके लाइव वॉलेट डेटा के आधार पर।",
    disclaimer:
      "केवल शैक्षिक उदाहरण — यह चक्रवृद्धि ब्याज (कम्पाउंडिंग) की सामान्य गणना है, निवेश सलाह या गारंटीड रिटर्न नहीं।",
    popupLabel: "स्मार्ट मनी टिप",
    popupDismiss: "समझ गया",
    popupOpenCoach: "और जानें",
    listenBtn: "सुनें",
    idleTitle: "आपका खाली पैसा 0% पर सो रहा है",
    idleBody: (idleAmt, earnYr) =>
      `आगामी बिलों के बाद लगभग ${idleAmt} बिना काम के पड़े हैं। उदाहरण के लिए, 6.5% सालाना (सामान्य FD/बचत दर) पर यह ~${earnYr}/साल कमा सकता है।`,
    savingsTitle: "छोटी बचत बनती है बड़ी पूँजी",
    savingsBody: (monthly, tenYr) =>
      `सिर्फ़ ${monthly}/महीना (जैसे बंद किया हुआ अनुपयोगी सब्सक्रिप्शन) 10% सालाना उदाहरण दर से 10 साल में लगभग ~${tenYr} बन सकता है।`,
    calcTitle: "फ्यूचर-यू ग्रोथ कैलकुलेटर",
    calcSubtitle: "स्लाइडर हिलाएँ और देखें हर महीने की छोटी बचत कैसे बढ़ती है।",
    monthlyLabel: "मासिक बचत (₹)",
    yearsLabel: "समय अवधि (वर्ष)",
    rateLabel: "उदाहरण दर (% सालाना)",
    investedLabel: "आपकी जमा राशि",
    growthLabel: "कम्पाउंडिंग ग्रोथ",
    totalLabel: "अनुमानित राशि",
    readinessLabel: "वित्तीय तैयारी स्कोर",
    completedText: (done, total) => `${total} में से ${done} छोटे पाठ पूरे हुए`,
    lessonsHeading: "30-सेकंड मनी लेसन",
    markLearned: "सीख लिया",
    learnedBadge: "पूरा ✓",
    quizHeading: "छोटा सवाल:",
    quizCorrect: "बिल्कुल सही! ऐसे ही स्मार्ट आदतें बनाए रखें।",
    quizTryAgain: "फिर से कोशिश करें — दूसरा विकल्प चुनें!",
    tipBtn: "मनी टिप पॉप-अप दिखाएँ",
    lessons: [
      {
        id: "emergency",
        tag: "सुरक्षा पहले",
        title: "पहले इमरजेंसी फंड बनाएँ",
        summary:
          "किसी भी निवेश से पहले 3 से 6 महीने के ज़रूरी खर्च (किराया, खाना, बिल) सुरक्षित और आसानी से निकलने वाले खाते में रखें।",
        example: "अगर मासिक ज़रूरी खर्च ₹10,000 हैं, तो ₹30,000–₹60,000 सुरक्षित रखें।",
        quizQuestion: "निवेश से पहले इमरजेंसी फंड क्यों ज़रूरी है?",
        quizOptions: [
          "ताकि अचानक ज़रूरत पर महँगा कर्ज़ न लेना पड़े",
          "क्योंकि यह हर महीने दोगुना हो जाता है",
        ],
        correctIndex: 0,
        quizExplain: "इमरजेंसी फंड बीमारी या अचानक खर्च में आपको कर्ज़ से बचाता है।",
      },
      {
        id: "compounding",
        tag: "सुपरपावर",
        title: "जल्दी शुरुआत ज़्यादा रकम से बेहतर है",
        summary:
          "कम्पाउंडिंग का मतलब है मुनाफ़े पर भी मुनाफ़ा। 20 की उम्र में थोड़ी बचत करना, 30 की उम्र में दोगुनी बचत से आगे निकल सकता है।",
        example: "₹1,000/महीना (10% उदाहरण दर): 10 साल में ~₹2.04 लाख, पर 20 साल में ~₹7.6 लाख!",
        quizQuestion: "20 साल में कम्पाउंडिंग तेज़ी से क्यों बढ़ती है?",
        quizOptions: [
          "समय — पुरानी ग्रोथ खुद नई ग्रोथ कमाती है",
          "हर घंटे बैलेंस चेक करने से",
        ],
        correctIndex: 0,
        quizExplain: "कम्पाउंडिंग में समय सबसे बड़ा जादूगर है।",
      },
      {
        id: "inflation",
        tag: "छिपा टैक्स",
        title: "महँगाई चुपचाप खाली पैसे को घटाती है",
        summary:
          "अगर महँगाई 6% सालाना बढ़े और पैसा 0% पर पड़ा रहे, तो उसकी खरीदने की ताकत हर साल कम होती है।",
        example: "6% महँगाई में आज के ₹10,000 की कीमत 5 साल बाद लगभग ₹7,400 के सामान जितनी रह जाती है।",
        quizQuestion: "महँगाई 6% हो और कैश 0% कमाए तो क्या होगा?",
        quizOptions: [
          "पैसे से समय के साथ कम सामान खरीदा जा सकेगा",
          "पैसा अपने आप बढ़ जाएगा",
        ],
        correctIndex: 0,
        quizExplain: "संख्या वही रहती है, लेकिन खरीदने की ताकत घट जाती है।",
      },
      {
        id: "wants",
        tag: "रोज़ की आदत",
        title: "आसान 50 / 30 / 20 नियम",
        summary:
          "महीने की आय को मोटे तौर पर 50% ज़रूरतें (खाना, किराया), 30% इच्छाएँ (शॉपिंग, बाहर खाना) और 20% बचत में बाँटें।",
        example: "₹15,000 आय में: ₹7,500 ज़रूरतें, ₹4,500 इच्छाएँ, ₹3,000 बचत।",
        quizQuestion: "50/30/20 नियम में 20% हिस्सा किसके लिए है?",
        quizOptions: [
          "बचत, सुरक्षा फंड और भविष्य के लक्ष्य",
          "सिर्फ़ वीकेंड सेल शॉपिंग",
        ],
        correctIndex: 0,
        quizExplain: "पहले खुद के लिए 20% अलग रखने से बचत आसान आदत बन जाती है।",
      },
    ],
  },

  kn: {
    langName: "Kannada",
    nativeLabel: "ಕನ್ನಡ",
    speechLocale: "kn-IN",
    pageTitle: "ಮನಿ ಕೋಚ್ ಮತ್ತು ಭವಿಷ್ಯದ ಬೆಳವಣಿಗೆ",
    pageSubtitle:
      "ಕನ್ನಡ, ಹಿಂದಿ ಮತ್ತು ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಸರಳ ಹಣಕಾಸು ಶಿಕ್ಷಣ — ನಿಮ್ಮ ಲೈವ್ ವ್ಯಾಲೆಟ್ ಮಾಹಿತಿಯ ಆಧಾರದ ಮೇಲೆ.",
    disclaimer:
      "ಶೈಕ್ಷಣಿಕ ಉದಾಹರಣೆ ಮಾತ್ರ — ಇದು ಸಾಮಾನ್ಯ ಚಕ್ರಬಡ್ಡಿ (ಕಾಂಪೌಂಡಿಂಗ್) ಗಣಿತ, ಹೂಡಿಕೆ ಸಲಹೆ ಅಥವಾ ಖಚಿತ ಲಾಭವಲ್ಲ.",
    popupLabel: "ಸ್ಮಾರ್ಟ್ ಮನಿ ಟಿಪ್",
    popupDismiss: "ಅರ್ಥವಾಯಿತು",
    popupOpenCoach: "ಹೆಚ್ಚು ತಿಳಿಯಿರಿ",
    listenBtn: "ಕೇಳಿ",
    idleTitle: "ನಿಮ್ಮ ಹೆಚ್ಚುವರಿ ಹಣ 0% ನಲ್ಲಿ ಮಲಗಿದೆ",
    idleBody: (idleAmt, earnYr) =>
      `ಮುಂಬರುವ ಬಿಲ್‌ಗಳ ನಂತರ ಸುಮಾರು ${idleAmt} ಉಪಯೋಗವಾಗದೆ ಉಳಿದಿದೆ. ಉದಾಹರಣೆಗೆ, 6.5% ವಾರ್ಷಿಕ ದರದಲ್ಲಿ (ಸಾಮಾನ್ಯ FD/ಉಳಿತಾಯ ದರ) ಅದು ವರ್ಷಕ್ಕೆ ~${earnYr} ಗಳಿಸಬಹುದು.`,
    savingsTitle: "ಸಣ್ಣ ಉಳಿತಾಯವೇ ದೊಡ್ಡ ಸಂಪತ್ತು",
    savingsBody: (monthly, tenYr) =>
      `ತಿಂಗಳಿಗೆ ಕೇವಲ ${monthly} (ಬಳಸದ ಚಂದಾದಾರಿಕೆಯನ್ನು ನಿಲ್ಲಿಸಿದಂತೆ) 10% ವಾರ್ಷಿಕ ಉದಾಹರಣಾ ದರದಲ್ಲಿ 10 ವರ್ಷಗಳಲ್ಲಿ ~${tenYr} ಆಗಬಹುದು.`,
    calcTitle: "ಭವಿಷ್ಯದ ಬೆಳವಣಿಗೆ ಕ್ಯಾಲ್ಕುಲೇಟರ್",
    calcSubtitle: "ಸ್ಲೈಡರ್‌ಗಳನ್ನು ಬದಲಾಯಿಸಿ ಪ್ರತಿ ತಿಂಗಳ ಸಣ್ಣ ಉಳಿತಾಯ ಹೇಗೆ ಬೆಳೆಯುತ್ತದೆ ಎಂಬುದನ್ನು ನೋಡಿ.",
    monthlyLabel: "ತಿಂಗಳ ಉಳಿತಾಯ (₹)",
    yearsLabel: "ಅವಧಿ (ವರ್ಷಗಳು)",
    rateLabel: "ಉದಾಹರಣಾ ದರ (% ವಾರ್ಷಿಕ)",
    investedLabel: "ನೀವು ಇಟ್ಟ ಹಣ",
    growthLabel: "ಚಕ್ರಬಡ್ಡಿ ಬೆಳವಣಿಗೆ",
    totalLabel: "ಅಂದಾಜು ಮೊತ್ತ",
    readinessLabel: "ಹಣಕಾಸು ಸಿದ್ಧತೆ ಸ್ಕೋರ್",
    completedText: (done, total) => `${total} ರಲ್ಲಿ ${done} ಸಣ್ಣ ಪಾಠಗಳು ಪೂರ್ಣ`,
    lessonsHeading: "30-ಸೆಕೆಂಡ್ ಹಣದ ಪಾಠಗಳು",
    markLearned: "ಕಲಿತೆ ಎಂದು ಗುರುತಿಸಿ",
    learnedBadge: "ಪೂರ್ಣ ✓",
    quizHeading: "ಸಣ್ಣ ಪ್ರಶ್ನೆ:",
    quizCorrect: "ಅದ್ಭುತ! ಹೀಗೆಯೇ ಸ್ಮಾರ್ಟ್ ಹಣದ ಅಭ್ಯಾಸಗಳನ್ನು ಬೆಳೆಸಿಕೊಳ್ಳಿ.",
    quizTryAgain: "ಮತ್ತೊಮ್ಮೆ ಪ್ರಯತ್ನಿಸಿ — ಬೇರೆ ಆಯ್ಕೆಯನ್ನು ಆರಿಸಿ!",
    tipBtn: "ಮನಿ ಟಿಪ್ ಪಾಪ್-ಅಪ್ ತೋರಿಸಿ",
    lessons: [
      {
        id: "emergency",
        tag: "ಸುರಕ್ಷತೆ ಮೊದಲು",
        title: "ಮೊದಲು ತುರ್ತು ನಿಧಿಯನ್ನು ನಿರ್ಮಿಸಿ",
        summary:
          "ಯಾವುದೇ ಹೂಡಿಕೆಗೆ ಮುನ್ನ 3 ರಿಂದ 6 ತಿಂಗಳ ಮೂಲ ಖರ್ಚುಗಳನ್ನು (ಬಾಡಿಗೆ, ಊಟ, ಬಿಲ್‌ಗಳು) ಸುರಕ್ಷಿತ ಮತ್ತು ಸುಲಭವಾಗಿ ತೆಗೆಯಬಹುದಾದ ಖಾತೆಯಲ್ಲಿಡಿ.",
        example: "ತಿಂಗಳ ಮೂಲ ಖರ್ಚು ₹10,000 ಆಗಿದ್ದರೆ, ₹30,000–₹60,000 ಸುರಕ್ಷತಾ ನಿಧಿಯಾಗಿಡಿ.",
        quizQuestion: "ಹೂಡಿಕೆಗೆ ಮೊದಲು ತುರ್ತು ನಿಧಿ ಏಕೆ ಮುಖ್ಯ?",
        quizOptions: [
          "ತುರ್ತು ಸಂದರ್ಭಗಳಲ್ಲಿ ಹೆಚ್ಚಿನ ಬಡ್ಡಿಯ ಸಾಲ ತಪ್ಪಿಸಲು",
          "ಏಕೆಂದರೆ ಅದು ಪ್ರತಿ ತಿಂಗಳು ದ್ವಿಗುಣಗೊಳ್ಳುತ್ತದೆ",
        ],
        correctIndex: 0,
        quizExplain: "ಸುರಕ್ಷತಾ ನಿಧಿಯು ಅನಿರೀಕ್ಷಿತ ಖರ್ಚುಗಳಲ್ಲಿ ಸಾಲದ ಒತ್ತಡದಿಂದ ರಕ್ಷಿಸುತ್ತದೆ.",
      },
      {
        id: "compounding",
        tag: "ಸೂಪರ್‌ಪವರ್",
        title: "ಬೇಗ ಆರಂಭಿಸುವುದು ದೊಡ್ಡ ಮೊತ್ತಕ್ಕಿಂತ ಉತ್ತಮ",
        summary:
          "ಚಕ್ರಬಡ್ಡಿ ಎಂದರೆ ಲಾಭದ ಮೇಲೂ ಲಾಭ. 20 ನೇ ವಯಸ್ಸಿನಲ್ಲಿ ಸಣ್ಣ ಮೊತ್ತದಿಂದ ಆರಂಭಿಸಿದರೆ, 30 ನೇ ವಯಸ್ಸಿನಲ್ಲಿ ದುಪ್ಪಟ್ಟು ಹಣ ಹಾಕುವವರಿಗಿಂತ ಹೆಚ್ಚು ಬೆಳೆಯಬಹುದು.",
        example: "ತಿಂಗಳಿಗೆ ₹1,000 (10% ಉದಾಹರಣಾ ದರ): 10 ವರ್ಷದಲ್ಲಿ ~₹2.04 ಲಕ್ಷ, 20 ವರ್ಷದಲ್ಲಿ ~₹7.6 ಲಕ್ಷ!",
        quizQuestion: "20 ವರ್ಷಗಳಲ್ಲಿ ಚಕ್ರಬಡ್ಡಿ ವೇಗವಾಗಿ ಬೆಳೆಯಲು ಕಾರಣವೇನು?",
        quizOptions: [
          "ಸಮಯ — ಹಿಂದಿನ ಬೆಳವಣಿಗೆಯೂ ಹೊಸ ಲಾಭ ಗಳಿಸುತ್ತದೆ",
          "ಪ್ರತಿ ಗಂಟೆಗೆ ಬ್ಯಾಲೆನ್ಸ್ ನೋಡುವುದರಿಂದ",
        ],
        correctIndex: 0,
        quizExplain: "ಚಕ್ರಬಡ್ಡಿ ಬೆಳವಣಿಗೆಯಲ್ಲಿ ಸಮಯವೇ ಅತಿದೊಡ್ಡ ಶಕ್ತಿ.",
      },
      {
        id: "inflation",
        tag: "ಗುಪ್ತ ತೆರಿಗೆ",
        title: "ಹಣದುಬ್ಬರ ಸುಮ್ಮನೆ ಇಟ್ಟ ಹಣವನ್ನು ಕಡಿಮೆ ಮಾಡುತ್ತದೆ",
        summary:
          "ವಸ್ತುಗಳ ಬೆಲೆ ವರ್ಷಕ್ಕೆ 6% ಏರಿದರೆ ಮತ್ತು ಹಣ 0% ಬಡ್ಡಿಯಲ್ಲಿ ಇದ್ದರೆ, ಅದೇ ₹100 ರಲ್ಲಿ ವರ್ಷದಿಂದ ವರ್ಷಕ್ಕೆ ಕಡಿಮೆ ವಸ್ತುಗಳು ಸಿಗುತ್ತವೆ.",
        example: "6% ಹಣದುಬ್ಬರದಲ್ಲಿ ಇಂದಿನ ₹10,000 ಮೌಲ್ಯ 5 ವರ್ಷಗಳ ನಂತರ ₹7,400 ರಷ್ಟು ಆಗುತ್ತದೆ.",
        quizQuestion: "ಹಣದುಬ್ಬರ 6% ಇದ್ದು, ಹಣ 0% ಗಳಿಸಿದರೆ ಏನಾಗುತ್ತದೆ?",
        quizOptions: [
          "ಕಾಲಕ್ರಮೇಣ ಆ ಹಣದಿಂದ ಕಡಿಮೆ ವಸ್ತುಗಳನ್ನು ಕೊಳ್ಳಬಹುದು",
          "ಹಣ ತಾನಾಗಿಯೇ ಬೆಳೆಯುತ್ತದೆ",
        ],
        correctIndex: 0,
        quizExplain: "ನೋಟಿನ ಸಂಖ್ಯೆ ಅದೇ ಇದ್ದರೂ, ಅದರ ಖರೀದಿಸುವ ಶಕ್ತಿ ಕಡಿಮೆಯಾಗುತ್ತದೆ.",
      },
      {
        id: "wants",
        tag: "ದೈನಂದಿನ ಅಭ್ಯಾಸ",
        title: "ಸರಳ 50 / 30 / 20 ನಿಯಮ",
        summary:
          "ತಿಂಗಳ ಆದಾಯವನ್ನು ಸುಮಾರು 50% ಅಗತ್ಯಗಳಿಗೆ (ಊಟ, ಬಾಡಿಗೆ), 30% ಆಸೆಗಳಿಗೆ (ಶಾಪಿಂಗ್, ಸಿನಿಮಾ), ಮತ್ತು 20% ಉಳಿತಾಯಕ್ಕೆ ಹಂಚಿಕೊಳ್ಳಿ.",
        example: "₹15,000 ಆದಾಯದಲ್ಲಿ: ₹7,500 ಅಗತ್ಯಗಳು, ₹4,500 ಆಸೆಗಳು, ₹3,000 ಉಳಿತಾಯ.",
        quizQuestion: "50/30/20 ನಿಯಮದಲ್ಲಿ 20% ಭಾಗ ಯಾವುದಕ್ಕೆ?",
        quizOptions: [
          "ಉಳಿತಾಯ, ತುರ್ತು ನಿಧಿ ಮತ್ತು ಭವಿಷ್ಯದ ಗುರಿಗಳಿಗೆ",
          "ವೀಕೆಂಡ್ ಶಾಪಿಂಗ್ ಆಫರ್‌ಗಳಿಗೆ",
        ],
        correctIndex: 0,
        quizExplain: "ಮೊದಲು 20% ಉಳಿಸುವ ಅಭ್ಯಾಸವು ಆರ್ಥಿಕ ಶಕ್ತಿ ನೀಡುತ್ತದೆ.",
      },
    ],
  },
};

export function calcSipFutureValue(monthly: number, annualRatePct: number, years: number): {
  invested: number;
  total: number;
  growth: number;
  series: { year: string; invested: number; total: number }[];
} {
  const r = annualRatePct / 100 / 12;
  const series: { year: string; invested: number; total: number }[] = [];
  for (let y = 1; y <= years; y++) {
    const n = y * 12;
    const invested = Math.round(monthly * n);
    const total = r > 0 ? Math.round(monthly * ((Math.pow(1 + r, n) - 1) / r) * (1 + r)) : invested;
    series.push({ year: `Y${y}`, invested, total });
  }
  const last = series[series.length - 1] || { invested: 0, total: 0 };
  return {
    invested: last.invested,
    total: last.total,
    growth: Math.max(0, last.total - last.invested),
    series,
  };
}

export function getSavedCoachLang(): CoachLang {
  try {
    const v = localStorage.getItem(COACH_STORAGE_LANG_KEY);
    if (v === "en" || v === "hi" || v === "kn") return v;
  } catch {
    // ignore
  }
  return "en";
}

export function saveCoachLang(lang: CoachLang): void {
  try {
    localStorage.setItem(COACH_STORAGE_LANG_KEY, lang);
  } catch {
    // ignore
  }
}

export function speakCoachText(text: string, lang: CoachLang): void {
  try {
    if ("speechSynthesis" in window) {
      window.speechSynthesis.cancel();
      const utter = new SpeechSynthesisUtterance(text);
      utter.lang = MONEY_COACH_COPY[lang].speechLocale;
      utter.rate = 0.96;
      window.speechSynthesis.speak(utter);
    }
  } catch {
    // ignore
  }
}
