# Paytm SmartWallet AI — Full-Stack Fintech & Hyperlocal Growth Platform

> **"Make Every Wallet Transaction Smarter."**  
> *Independent Hackathon Prototype — Simulated Demo Money Only*

Paytm SmartWallet AI is a full-stack, two-sided fintech intelligence and local merchant growth platform connecting **Customers** and **Merchants** on a shared append-only ledger. It combines real-time spending analytics, explainable Scikit-learn ML, grounded Google Gemini AI, viral post-payment reward loops, reverse budget auctions, live group cashback ladders, and a multilingual Money Coach (**English, हिन्दी, ಕನ್ನಡ**).

> **Important Financial Disclaimer:** This is an independent hackathon prototype using **simulated INR demo balances**. It does **not** connect to real bank accounts, process real UPI transfers, move real funds, or claim official affiliation with Paytm.

---

## 1. Problem Statement & Proposed Solution

### Problem Statement
- **For Everyday Customers:** Digital wallets act like a silent passbook — showing money leaving without explaining *why* funds finish before month-end, what can safely be spent *today*, or which subscriptions quietly raised prices.
- **For Local Merchants:** Neighbourhood shops (cafes, chai stalls, tiffin centres, kiranas, salons) lack repeat-buyer analytics, slow-hour demand tools, and digital word-of-mouth referral loops.

### Proposed Solution
A decoupled **React 18 + TypeScript** frontend and **FastAPI + SQLAlchemy + PostgreSQL/SQLite** backend where:
1. Users instantly create or switch **Customer** and **Merchant** profiles (`X-Profile-Id` role-enforced isolation).
2. Customers start with a simulated INR Demo Wallet, top up funds, log expenses, and pay merchants on an **atomic append-only ledger** (`Decimal` arithmetic + idempotency keys).
3. Every payment updates Customer and Merchant dashboards immediately and triggers **post-payment growth loops** (viral referral coupons, cross-merchant combo passes, and group cashback ladders).
4. Pandas/NumPy analytics, Scikit-learn ML, Gemini AI (with deterministic local fallback), and a multilingual Money Coach analyze authorized live records.

---

## 2. Key Features

### Core Wallet & Intelligence
- **Instant Profile Setup & Role Isolation:** Create/switch Customer and Merchant profiles with strict backend RBAC (`require_customer` / `require_merchant`).
- **Atomic Demo Wallet & Append-Only Ledger:** Simulated INR top-ups and merchant payments using `Decimal` (`ROUND_HALF_UP`), row locking (`SELECT ... FOR UPDATE` on PostgreSQL / `RLock` on SQLite), idempotency keys, and immutable `opening_balance` / `closing_balance` ledger rows.
- **Customer Analytics & Budgets:** Live spending breakdown with date/month/category/status filters, overall & category monthly budgets with warning thresholds, and rule-based personalized offers.
- **Merchant Studio:** Live simulated revenue, ATV, unique vs. repeat customer rate, daily/monthly revenue charts, offer CRUD & active toggles, and redemption tracking.
- **Explainable Machine Learning:**
  - **K-Means Clustering** (`StandardScaler`, Silhouette evaluation for `K=2..6`, persisted via `joblib`) with honest insufficient-data gates (`>= 6` active paying customers).
  - **Isolation Forest** statistical outlier detection (`>= 15` completed payments) with explicit non-fraud informational framing.
- **Grounded AI Assistant:** Google Gemini SDK grounded in authorized live metrics, with a deterministic local fallback when `GEMINI_API_KEY` is omitted.

### Unique Differentiators
1. **Pass the Treat (Post-Payment Viral Referral Chain):** Every qualifying merchant payment auto-mints a shareable `TREAT-XXXXXX` coupon. When a *different* customer pays with it, both earn instant atomic cashback on the ledger (with anti-self-referral guards).
2. **Neighborhood Combo Swaps:** Paying at Shop A unlocks a timed `COMBO-XXXXXX` pass at a non-competing nearby Shop B to drive mutual walk-ins with ₹0 ad spend.
3. **Dead-Hour Filler Flash Offers (Simulated Paytm Soundbox):** Merchants launch capped slow-hour deals targeted to ML segments, complete with browser Web Audio + Speech Synthesis (`en-IN`) Soundbox announcements.
4. **Safe-to-Spend Today & Silent Drain Watchdog:** Calculates one live daily allowance after subtracting upcoming recurring bills, plus 3-day renewal alerts, unused subscription flags, silent price-hike warnings, and auto-detected repeat spend jumps.
5. **Flip-the-Menu Live Reverse Auction:** Customers broadcast a live budget + craving (*"₹120 Lunch within 1 km"*); nearby merchants compete with counter-bids (`<= budget_amount`) for 1-tap **Accept & Pay**.
6. **Crowd-Drop Pricing:** Merchants launch timed cashback ladders (*e.g., 2 friends → ₹15, 3 → ₹25, 5 → ₹40*). As friends join & pay with a `CROWD-XXXXXX` code, **every participant** receives retroactive incremental cashback credits and Soundbox level-up announcements.
7. **Multilingual Money Coach (`English` | `हिन्दी` | `ಕನ್ನಡ`):** Natural floating tip pop-up + full interactive compound-growth calculator, voice read-aloud, and 30-second financial literacy lessons with quizzes.
8. **Pre-PIN Smart Intercept:** Evaluates every pending payment against the customer's live **Safe-to-Spend Today** allowance *before* confirmation, warning on daily overages and surfacing cheaper nearby merchant deals with 1-tap switching.

---

## 3. System Architecture & Technology Stack

```
+----------------------------------------------------------------------+
|       Frontend: React 18 + Vite + TypeScript + Tailwind CSS v4       |
|  React Router | TanStack Query v5 | React Hook Form + Zod | Recharts |
|  Web Audio & Speech Soundbox | Multilingual Money Coach (EN/HI/KN)   |
+----------------------------------------------------------------------+
                                  |  REST JSON (/api/v1)
                                  v
+----------------------------------------------------------------------+
|            Backend: Python + FastAPI + Pydantic v2 + SQLAlchemy 2    |
|  Atomic Decimal Wallet & Ledger | Growth & Live Market Services      |
|  Analytics (Pandas/NumPy) | ML (Scikit-learn/Joblib) | Gemini SDK    |
+----------------------------------------------------------------------+
                                  |
                                  v
+----------------------------------------------------------------------+
|   Database (25 Tables): PostgreSQL 16 (Docker) or SQLite (Local Dev) |
+----------------------------------------------------------------------+
```

---

## 4. Folder Structure

```
smartwallet-ai/
├── assets/                 # Pitch deck generator & brand logo SVG
├── backend/
│   ├── app/
│   │   ├── api/            # 13 FastAPI route modules + RBAC deps
│   │   ├── core/           # Settings & security helpers
│   │   ├── database/       # SQLAlchemy engine, Base, session
│   │   ├── ml/             # K-Means & Isolation Forest engine
│   │   ├── models/         # 25 ORM tables across user, wallet, engagement, growth & live_market
│   │   ├── schemas/        # Pydantic v2 request/response schemas
│   │   ├── services/       # Wallet, Analytics, Budgets, Offers, Growth, LiveMarket, AI, Audit
│   │   └── main.py         # FastAPI entry point + lifespan table sync
│   ├── migrations/         # Alembic configuration & versions
│   ├── tests/              # Pytest API, accounting, concurrency, ML, growth & live-market tests
│   └── requirements.txt
├── frontend/
│   ├── src/
│   │   ├── components/     # Reusable UI cards, FormattedText, MoneyCoachPopup, modals
│   │   ├── contexts/       # AuthContext & ToastContext
│   │   ├── data/           # Multilingual Money Coach dictionary (EN/HI/KN)
│   │   ├── layouts/        # Role-based responsive DashboardLayout
│   │   ├── pages/          # Customer, Merchant & shared ML pages
│   │   ├── services/       # Axios API client
│   │   ├── test/           # Vitest component tests
│   │   ├── types/          # TypeScript API interfaces
│   │   └── utils/          # INR formatting, Soundbox audio/speech, helpers
│   ├── package.json
│   └── vite.config.ts
├── docker-compose.yml      # PostgreSQL 16 service
├── .env.example
└── README.md
```

---

## 5. Windows Setup & Running Instructions

### Step 1: Configure Environment Variables
```powershell
Copy-Item .env.example backend\.env
```
Key variables in `backend/.env`:
- `DATABASE_URL=sqlite:///./smartwallet.db` (default no-Docker dev) or PostgreSQL URL (`postgresql+psycopg://smartwallet:smartwallet@localhost:5432/smartwallet`).
- `GEMINI_API_KEY` *(optional)* — uses deterministic local fallback if omitted.

### Step 2: Start Backend (Terminal 1)
```powershell
cd backend
python -m pip install -r requirements.txt
python -m uvicorn app.main:app --reload --port 8000
```
- Swagger API Docs: `http://localhost:8000/docs`

### Step 3: Start Frontend (Terminal 2)
```powershell
cd frontend
npm install
npm run dev
```
- Open the web app: **`http://localhost:5173`**

---

## 6. Running Tests & Production Build

```powershell
# Backend Tests (Pytest)
cd backend
python -m pytest -v

# Frontend Build & Tests (TypeScript + Vite + Vitest)
cd frontend
npm run build
npm test
```
