# CONTEXT — FUTOLOGY

## What this is
Football site. Two parts:
1. `tracker/` — real-data prediction tracker (Bundesliga + Premier League). Python pipeline + static site, deployed at the Pages root and refreshed daily by `.github/workflows/deploy.yml`.
2. `futology/` — Next 14 app (TypeScript strict, Tailwind, TanStack Query, Zustand, PWA) exported statically to `/futology/app/`; runs on seeded demo data (see `docs/DEMO_DATA.md`), now with a global "Demo app" banner. `ml-service/` — FastAPI + trained models (not deployed).

## History
- 2026 (476 commits): ambitious "intelligence platform" spec (`PROJECT_Sick-Boy.md`), Next app + ML service + Supabase schema; every page on demo data; ML service and Supabase auth never deployed. Separate repo Fut-Score (Next 16) had server routes for live data.
- Dec 2026 audit (brief 09) + 2026-12-06 work:
  - Removed root prompt/session files (`PROJECT_Sick-Boy.md`, `SESSION.md`, `CONTRIBUTIONS_SUMMARY.md`).
  - Fixed "model files modified on checkout": real cause was `ml-service/.gitattributes` (Hugging Face template) routing `*.pkl`/`*.joblib` through Git LFS while they were committed as plain blobs. Now `binary`, no LFS (files are 2–3 MB). Root `.gitattributes` added.
  - Built the tracker: Elo (home advantage, margin-weighted) + 5-game goal-difference form + rest days → multinomial logistic regression; time-based split; backtest vs naive baseline and bookmakers' closing odds (overround removed); reliability diagram; season-to-date check with a frozen model; append-only ledger `tracker/data/ledger.json` (predictions written before kickoff, scored afterwards; nothing backfilled).
  - Added demo banner to the Next app; app moved to `/futology/app/`.
  - **Correction to the brief:** Fut-Score's "real API routes" are a SofaScore wrapper via RapidAPI (unofficial), not API-Football. Not ported. Recommended: official API-Football key if live scores are wanted.

## Page status (Next app)
| Page | Status |
|---|---|
| Home, Scores, Leagues/Standings, Clubs, Players, Match detail | demo data (API-Football-shaped seeds) |
| Predictions game + private leagues | demo; needs Supabase tables + auth |
| Intelligence: match predictor | in-bundle synthetic predictor unless `NEXT_PUBLIC_ML_API_URL` is set |
| Intelligence: player clusters, transfer value | demo; models exist in ml-service |
| Intelligence: sentiment, tactics, fantasy, extras (odds, weather, referee) | demo — candidates to hide behind a flag (cut scope) |
| News, tournaments, profile, onboarding, login | demo / Supabase-dependent |

## Proposed launch scope (needs Krish's OK)
Home, Scores, Standings, Match detail, Club page, Predictions game + private leagues, Match Predictor — BVB / Bundesliga first. Hide sentiment, fantasy, tactics, extras behind a feature flag (don't delete).

## Needs Krish
- API-Football account (free tier is ~100 requests/day — design: one scheduled job writes fixtures/standings to Supabase, site reads Supabase only).
- Supabase: run `supabase/` migrations, enable magic link, RLS on follows/predictions/leagues.
- ml-service hosting (Hugging Face Space or Railway) → set `NEXT_PUBLIC_ML_API_URL` / `TOKEN` secrets.
- football-data.co.uk data is free for non-commercial use; keep the site non-commercial or ask them. No betting ads/affiliates (German gambling rules).
