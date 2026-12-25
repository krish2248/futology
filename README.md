<div align="center">

# FUTOLOGY ⚽

### *Every Goal. Every Emotion. Every Insight.*

A football site with a **public, honest prediction tracker** on real data — and a larger app (scores, clubs, prediction game, ML pages) that is still running on demo data.

[![Live Demo](https://img.shields.io/badge/Live_Demo-00D563?style=for-the-badge&logo=githubpages&logoColor=black)](https://krish2248.github.io/futology/)
[![Deploy](https://github.com/krish2248/futology/actions/workflows/deploy.yml/badge.svg)](https://github.com/krish2248/futology/actions/workflows/deploy.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-FFD700.svg)](./LICENSE)

![Next.js](https://img.shields.io/badge/Next.js-14-000000?logo=next.js)
![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind-3.4-06B6D4?logo=tailwindcss&logoColor=white)
![React Query](https://img.shields.io/badge/TanStack_Query-5-FF4154?logo=reactquery&logoColor=white)
![Zustand](https://img.shields.io/badge/Zustand-5-1A202C)

</div>

---

## Status, honestly

| Part | Data | Where |
|---|---|---|
| **Prediction tracker** — Bundesliga + Premier League tables, results, Elo, win/draw/loss predictions logged before kickoff and scored against bookmakers' closing odds | **Real** (football-data.co.uk, refreshed daily by GitHub Actions) | [krish2248.github.io/futology](https://krish2248.github.io/futology/) |
| Full app — scores, fixtures, clubs, players, prediction game, leagues, intelligence pages | **Demo data** (seeded, labelled with a banner) until API keys and Supabase are configured | [krish2248.github.io/futology/app](https://krish2248.github.io/futology/app/) |
| ML service (FastAPI, XGBoost predictor, KMeans clusterer, transfer value) | Trained, not deployed | `ml-service/` |

**Model performance (backtest, 2024/25 + 2025/26, 1,372 matches the model never saw):** log-loss 1.004 vs 1.081 for a naive baseline and 0.981 for the bookmakers' closing odds — better than naive, not as good as the market. The tracker page recomputes these numbers every day.

## 📋 Table of contents

- [What you can do](#-what-you-can-do)
- [Live demo](#-live-demo)
- [Quick start](#-quick-start)
- [Tech stack](#-tech-stack)
- [Project layout](#-project-layout)
- [Roadmap](#-roadmap)
- [Design principles](#-design-principles)
- [Documentation](#-documentation)
- [Contributing](#-contributing)

---

## 🎯 What you can do

### Core experience

| Surface | What it does |
|---|---|
| **🏠 Home** | Personalised live strip, snapshot stats, "For you" news ranking |
| **🏆 Scores** | Live / scheduled / finished filters, grouped by league, click any match for full detail |
| **📊 League standings** | UCL / UEL / Conference / relegation bands, form pills, position arrows — SSG'd for all 20 leagues |
| **📰 News feed** | 5 categories, "Everything / For you" scope toggle, personalisation against followed clubs/players |
| **👤 Club / Player profiles** | 6-tab club view, 8-stat player view with form chart and similar-players grid |

### 🎮 Predictions game loop

- **Make a prediction** with a 44-px score picker, ML hint chip, confetti on save
- **Auto-settle** when matches finish — 3 pts exact / 1 pt winner / 0 pts miss
- **Prediction Leagues** — create with 8-char invite codes, join public leagues, see live leaderboards
- **Community polls** with vote-once + animated bar fills, trending picks, accuracy leaders

### 🧠 Intelligence Hub (6 pages, demo data)

| Feature | What it shows |
|---|---|
| **Match Predictor** | Win-probability bar, predicted score, confidence pill, plain-English key factors |
| **Player Pulse** | KMeans cluster scatter (6 styles), comparison radar, similar-player suggestions |
| **Sentiment Storm** | Live sentiment timeline, dual gauges, excitement meter, fan reactions |
| **TacticBoard** | xG shot maps, pass networks, PPDA, field tilt, possession |
| **Transfer Oracle** | Predicted EUR value with 80% confidence band + SHAP-style factor breakdown |
| **Fantasy IQ** | Greedy LP-style optimiser respecting £105M budget, formation, risk tolerance |

### 🎁 Phase 6 wishlist features

Tournament Simulator (10k Monte Carlo runs) · Match Momentum (rolling xG) · Press Intensity (PPDA heatmap) · Referee Bias · Weather Impact · Injury Intelligence · Odds Movement Alerts

---

## 🚀 Live demo

**[krish2248.github.io/futology](https://krish2248.github.io/futology/)** ← the prediction tracker, on real data

**[krish2248.github.io/futology/app](https://krish2248.github.io/futology/app/)** ← the full app, demo data, no login required

The tracker refreshes every morning through GitHub Actions. The app runs on fixed seed data, so it works without backend keys. Every push to `main` redeploys both.

> **Why GH Pages stays demo-only.** Pages is static — no middleware, no route handlers, no edge runtime. The Vercel target (planned) re-enables real Supabase auth and RapidAPI proxying. See [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md).

---

## ⚡ Quick start

```bash
git clone https://github.com/krish2248/futology.git
cd futology/futology
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The app boots into demo mode — no env file required.

### Useful scripts

```bash
npm run dev           # Next dev server with HMR
npm run typecheck     # tsc --noEmit
npm run lint          # next lint
npm run build:export  # Static export (what GH Pages builds)
npx playwright test   # E2E suite
```

---

## 🛠 Tech stack

**Frontend** · Next.js 14 (App Router) · TypeScript strict · Tailwind 3.4 · Framer Motion · TanStack Query · Zustand · Lucide

**Tracker (live)** · Python · Elo ratings and recent form · multinomial logistic regression · football-data.co.uk

**ML service (built, not deployed)** · FastAPI · XGBoost · KMeans + PCA · SHAP

**Planned** · Supabase Postgres + Auth + Realtime · API-Football

**Hosting** · GitHub Pages (demo, live) · Vercel and a host for the ML service (planned)

---

## 📂 Project layout

```
futology/
├── tracker/        # Real-data prediction tracker, deployed at the site root
│   ├── pipeline/   # Python: ratings, model, backtest, scoring
│   ├── data/       # ledger.json, every prediction written before kickoff
│   └── site/       # The static page
├── futology/       # Next.js app, deployed at /app/, demo data
│   ├── app/        # Pages: scores, predictions, clubs, leagues, intelligence
│   ├── components/ · hooks/ · lib/
│   └── e2e/        # Playwright tests
├── ml-service/     # FastAPI service with trained models, not deployed
├── supabase/       # Database schema
├── docs/           # Architecture, deployment, demo data
└── .github/        # Daily tracker run and deploy
```

For the deeper dive — architecture, cutover invariants, demo-data conventions — see [`docs/`](./docs).

---

## 🗺 Roadmap

| Phase | Title | Status |
|---|---|---|
| 0 | Repo & Environment Setup | ✅ Complete |
| 1 | Auth, Onboarding, Shell | ✅ Demo mode |
| 2 | Live Data Layer & Core Pages | ✅ Demo mode + deep pages |
| 3 | ML Service (FastAPI) | ✅ Built and trained, not deployed |
| 4 | Intelligence Hub & ML Pages | ✅ All 6 features |
| 5 | Predictions, Profile, Notifications | ✅ Demo mode (Resend pending) |
| 6 | Bonus / Wishlist Features | ✅ All 7 features |
| 7 | Polish, Performance, Deploy | 🔄 In progress |

The cutover from demo to real services is mechanical — every API surface has exactly one swap point. See [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md#cutover-friendly-invariants).

---

## 🎨 Design principles

1. **Dark mode only.** `#0A0A0A` background · `#00D563` accent · `#FFD700` premium · `#FF3B3B` live. No theme toggle.
2. **Mobile-first.** Test at 375px before declaring anything done.
3. **Functional over fancy.** Skeleton loaders, designed empty states, error boundaries, and keyboard parity are required, not optional.
4. **TypeScript strict.** No `any`, no `@ts-ignore`.
5. **Server-only API keys.** Only the Supabase URL + anon key ever reach the browser.
6. **Demo data is a contract.** IDs match the real API so the cutover is one-to-one. See [`docs/DEMO_DATA.md`](./docs/DEMO_DATA.md).

---

## 📖 Documentation

| Document | Purpose |
|---|---|
| [`CONTEXT.md`](./CONTEXT.md) | What each part does, its status and history |
| [`docs/ARCHITECTURE.md`](./docs/ARCHITECTURE.md) | High-level shape and cutover invariants |
| [`docs/DEPLOYMENT.md`](./docs/DEPLOYMENT.md) | GH Pages workflow, future Vercel target, rollback |
| [`docs/DEMO_DATA.md`](./docs/DEMO_DATA.md) | Seed data conventions and identity invariants |
| [`CONTRIBUTING.md`](./CONTRIBUTING.md) | How to set up and submit changes |
| [`CHANGELOG.md`](./CHANGELOG.md) | Release history (Keep a Changelog format) |
| [`CODE_OF_CONDUCT.md`](./CODE_OF_CONDUCT.md) | Contributor Covenant 2.1 |
| [`SECURITY.md`](./SECURITY.md) | Vulnerability disclosure policy |
| [`CONTRIBUTORS.md`](./CONTRIBUTORS.md) | People who have helped build this |

---

## 🤝 Contributing

This project is in active development. Contributions of any size are welcome — code, docs, design, testing, triage. Start with [`CONTRIBUTING.md`](./CONTRIBUTING.md), pick something from the [open issues](https://github.com/krish2248/futology/issues), and open a PR using the [template](./.github/pull_request_template.md).

For security-sensitive issues, please use the disclosure path in [`SECURITY.md`](./SECURITY.md) instead of a public issue.

---

<div align="center">

**Built for football fans everywhere.**

[Live demo](https://krish2248.github.io/futology/) · [Issues](https://github.com/krish2248/futology/issues) · [Roadmap](#-roadmap)

</div>
