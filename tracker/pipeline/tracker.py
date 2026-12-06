"""FUTOLOGY public prediction tracker.

Runs daily in GitHub Actions:
  1. Download match results + closing odds (football-data.co.uk) for the Bundesliga (D1) and
     Premier League (E0), and the upcoming fixtures list.
  2. Build pre-match features from information available BEFORE each match:
     Elo ratings (with home advantage), recent goal-difference form, rest days.
  3. Backtest honestly: train on older seasons, test on the most recent completed seasons,
     never using future data. Compare log-loss / Brier with a naive baseline and with the
     bookmakers' closing odds (overround removed).
  4. Refit on everything and predict upcoming fixtures. Each prediction is written to an
     append-only ledger with a timestamp before kickoff; once the result is in, it is scored.
  5. Write JSON for the static site (standings, results, predictions, accuracy, club pages).

Data: football-data.co.uk (free for non-commercial use; credited on the site).
"""

from __future__ import annotations

import io
import json
import math
import sys
import urllib.request
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "data"
SITE_DATA = ROOT / "site" / "data"
LEDGER = DATA / "ledger.json"
BASE = "https://football-data.co.uk/"
LEAGUES = {"D1": "Bundesliga", "E0": "Premier League"}
MODEL_VERSION = "elo-form-logit-v1"
UA = {"User-Agent": "Mozilla/5.0 (FUTOLOGY prediction tracker; github.com/krish2248/futology)"}

# ---------------------------------------------------------------- download


def season_codes(today: datetime, n: int) -> list[str]:
    """Season codes like '2627' for 2026/27, newest last."""
    start = today.year if today.month >= 7 else today.year - 1
    return [f"{(start - k) % 100:02d}{(start - k + 1) % 100:02d}" for k in range(n - 1, -1, -1)]


def fetch(path: str) -> str:
    req = urllib.request.Request(BASE + path, headers=UA)
    with urllib.request.urlopen(req, timeout=60) as r:
        return r.read().decode("utf-8-sig", errors="replace")


def load_results(today: datetime, seasons: int = 8) -> pd.DataFrame:
    frames = []
    for code in season_codes(today, seasons):
        for lg in LEAGUES:
            cache = DATA / "raw" / f"{lg}_{code}.csv"
            current = code == season_codes(today, 1)[0]
            if cache.exists() and not current:
                text = cache.read_text(encoding="utf-8")
            else:
                try:
                    text = fetch(f"mmz4281/{code}/{lg}.csv")
                except Exception as e:  # noqa: BLE001 - network errors are reported, not fatal for old seasons
                    print(f"  ! {lg} {code}: {e}", file=sys.stderr)
                    continue
                cache.parent.mkdir(parents=True, exist_ok=True)
                cache.write_text(text, encoding="utf-8")
            df = pd.read_csv(io.StringIO(text))
            wanted = ["Date", "HomeTeam", "AwayTeam", "FTHG", "FTAG"] + [c for c in df.columns if c[:-1] in ("PSC", "AvgC", "Avg", "B365") and c[-1] in "HDA"]
            df = df[[c for c in wanted if c in df.columns]].copy()
            df["league"] = lg
            df["season"] = code
            frames.append(df)
    df = pd.concat(frames, ignore_index=True)
    df = df.dropna(subset=["HomeTeam", "AwayTeam", "FTHG", "FTAG"])
    df["date"] = pd.to_datetime(df["Date"], dayfirst=True, errors="coerce")
    df = df.dropna(subset=["date"]).sort_values(["date", "league"]).reset_index(drop=True)
    df["FTHG"] = df["FTHG"].astype(int)
    df["FTAG"] = df["FTAG"].astype(int)
    df["outcome"] = np.select([df.FTHG > df.FTAG, df.FTHG == df.FTAG], [0, 1], 2)  # 0 home, 1 draw, 2 away
    # bookmaker closing odds: Pinnacle closing if present, else market average closing, else average pre-match
    for side, s in (("H", "h"), ("D", "d"), ("A", "a")):
        cols = [c for c in (f"PSC{side}", f"AvgC{side}", f"Avg{side}", f"B365{side}") if c in df.columns]
        df[f"odds_{s}"] = df[cols].bfill(axis=1).iloc[:, 0] if cols else np.nan
    return df


def load_fixtures() -> pd.DataFrame:
    df = pd.read_csv(io.StringIO(fetch("fixtures.csv")))
    df = df[df["Div"].isin(LEAGUES)].copy()
    df["date"] = pd.to_datetime(df["Date"] + " " + df.get("Time", "15:30").fillna("15:30"), dayfirst=True, errors="coerce")
    df = df.rename(columns={"Div": "league"})
    for side, s in (("H", "h"), ("D", "d"), ("A", "a")):
        cols = [c for c in (f"PS{side}", f"Avg{side}", f"B365{side}") if c in df.columns]
        df[f"odds_{s}"] = df[cols].bfill(axis=1).iloc[:, 0] if cols else np.nan
    return df.dropna(subset=["date"])[["league", "date", "HomeTeam", "AwayTeam", "odds_h", "odds_d", "odds_a"]]


# ---------------------------------------------------------------- features

K = 20.0
HOME_ADV = 65.0


@dataclass
class TeamState:
    elo: float = 1500.0
    gd: list[int] = field(default_factory=list)  # goal difference of recent matches
    last: datetime | None = None
    history: list[tuple[str, float]] = field(default_factory=list)


def expected(home_elo: float, away_elo: float) -> float:
    return 1.0 / (1.0 + 10 ** ((away_elo + 0 - (home_elo + HOME_ADV)) / 400))


def feature_row(h: TeamState, a: TeamState, date: datetime) -> list[float]:
    form = lambda t: float(np.mean(t.gd[-5:])) if t.gd else 0.0  # noqa: E731
    rest = lambda t: min(14.0, (date - t.last).days) if t.last is not None else 7.0  # noqa: E731
    return [(h.elo + HOME_ADV - a.elo) / 100.0, form(h), form(a), (rest(h) - rest(a)) / 7.0]


FEATURES = ["elo_diff_100", "home_form_gd5", "away_form_gd5", "rest_diff_weeks"]


def build(df: pd.DataFrame) -> tuple[pd.DataFrame, dict[str, dict[str, TeamState]]]:
    """Walk matches in date order; features use only information from before each match."""
    states: dict[str, dict[str, TeamState]] = {lg: {} for lg in LEAGUES}
    feats = []
    for row in df.itertuples(index=False):
        st = states[row.league]
        h = st.setdefault(row.HomeTeam, TeamState())
        a = st.setdefault(row.AwayTeam, TeamState())
        feats.append(feature_row(h, a, row.date))
        # update after the match
        e = expected(h.elo, a.elo)
        s = 1.0 if row.FTHG > row.FTAG else 0.5 if row.FTHG == row.FTAG else 0.0
        margin = math.log1p(abs(row.FTHG - row.FTAG)) + 1  # bigger wins move ratings more
        h.elo += K * margin * (s - e)
        a.elo -= K * margin * (s - e)
        h.gd.append(row.FTHG - row.FTAG)
        a.gd.append(row.FTAG - row.FTHG)
        h.last = a.last = row.date
        h.history.append((row.date.strftime("%Y-%m-%d"), round(h.elo, 1)))
        a.history.append((row.date.strftime("%Y-%m-%d"), round(a.elo, 1)))
    out = df.copy()
    out[FEATURES] = np.array(feats)
    return out, states


# ---------------------------------------------------------------- evaluation


def logloss(p: np.ndarray, y: np.ndarray) -> float:
    return float(-np.mean(np.log(np.clip(p[np.arange(len(y)), y], 1e-12, 1))))


def brier(p: np.ndarray, y: np.ndarray) -> float:
    onehot = np.eye(3)[y]
    return float(np.mean(np.sum((p - onehot) ** 2, axis=1)))


def implied(df: pd.DataFrame) -> np.ndarray:
    inv = 1.0 / df[["odds_h", "odds_d", "odds_a"]].to_numpy(dtype=float)
    return inv / inv.sum(axis=1, keepdims=True)  # remove the overround proportionally


def reliability(p: np.ndarray, y: np.ndarray, bins: int = 10) -> list[dict]:
    """Calibration of the home-win probability."""
    ph = p[:, 0]
    out = []
    for b in range(bins):
        lo, hi = b / bins, (b + 1) / bins
        m = (ph >= lo) & (ph < hi if b < bins - 1 else ph <= hi)
        if m.sum() >= 15:
            out.append({"predicted": round(float(ph[m].mean()), 3), "observed": round(float((y[m] == 0).mean()), 3), "n": int(m.sum())})
    return out


def season_to_date(feat: pd.DataFrame, completed: list[str], current: str) -> dict | None:
    """Current season so far, scored with a model frozen at the start of the season."""
    train = feat[feat.season.isin(completed[1:])]
    cur = feat[feat.season == current].dropna(subset=["odds_h", "odds_d", "odds_a"])
    if len(cur) < 20:
        return None
    m = LogisticRegression(max_iter=2000, C=1.0).fit(train[FEATURES], train.outcome)
    p = m.predict_proba(cur[FEATURES])
    y = cur.outcome.to_numpy()
    b = implied(cur)
    base = np.tile(np.bincount(train.outcome, minlength=3) / len(train), (len(cur), 1))
    return {"n": int(len(cur)), "model": {"logLoss": logloss(p, y), "brier": brier(p, y)}, "bookmaker": {"logLoss": logloss(b, y), "brier": brier(b, y)}, "baseline": {"logLoss": logloss(base, y), "brier": brier(base, y)}}


def backtest(feat: pd.DataFrame, today: datetime) -> tuple[dict, LogisticRegression]:
    seasons = sorted(feat.season.unique())
    current = season_codes(today, 1)[0]
    completed = [s for s in seasons if s != current]
    test_seasons = completed[-2:]
    train = feat[feat.season.isin(completed[1:-2])]  # skip the first season: Elo still warming up
    test = feat[feat.season.isin(test_seasons)].dropna(subset=["odds_h", "odds_d", "odds_a"])
    model = LogisticRegression(max_iter=2000, C=1.0)
    model.fit(train[FEATURES], train.outcome)
    p_model = model.predict_proba(test[FEATURES])
    y = test.outcome.to_numpy()
    base_rates = np.bincount(train.outcome, minlength=3) / len(train)
    p_base = np.tile(base_rates, (len(test), 1))
    p_book = implied(test)
    res = {
        "trainSeasons": [s for s in completed[1:-2]],
        "testSeasons": test_seasons,
        "nTrain": int(len(train)),
        "nTest": int(len(test)),
        "model": {"logLoss": logloss(p_model, y), "brier": brier(p_model, y), "accuracy": float((p_model.argmax(1) == y).mean())},
        "baseline": {"logLoss": logloss(p_base, y), "brier": brier(p_base, y), "accuracy": float((p_base.argmax(1) == y).mean()), "rates": base_rates.round(3).tolist()},
        "bookmaker": {"logLoss": logloss(p_book, y), "brier": brier(p_book, y), "accuracy": float((p_book.argmax(1) == y).mean())},
        "reliability": reliability(p_model, y),
        "seasonToDate": season_to_date(feat, completed, current),
        "coefficients": dict(zip(FEATURES, model.coef_[0].round(3).tolist())),
    }
    return res, model


# ---------------------------------------------------------------- live predictions + ledger


def update_ledger(feat: pd.DataFrame, states, fixtures: pd.DataFrame, model: LogisticRegression, now: datetime) -> list[dict]:
    ledger: list[dict] = json.loads(LEDGER.read_text()) if LEDGER.exists() else []
    known = {(e["league"], e["date"][:10], e["home"], e["away"]) for e in ledger}
    # 1) new predictions for fixtures that haven't kicked off
    for row in fixtures.itertuples(index=False):
        if row.date <= now.replace(tzinfo=None):
            continue
        key = (row.league, row.date.strftime("%Y-%m-%d"), row.HomeTeam, row.AwayTeam)
        if key in known:
            continue
        st = states[row.league]
        h, a = st.get(row.HomeTeam), st.get(row.AwayTeam)
        if h is None or a is None:
            continue  # promoted team with no history in our window: skip rather than guess
        x = pd.DataFrame([feature_row(h, a, row.date)], columns=FEATURES)
        p = model.predict_proba(x)[0]
        book = None
        if not any(pd.isna([row.odds_h, row.odds_d, row.odds_a])):
            inv = np.array([1 / row.odds_h, 1 / row.odds_d, 1 / row.odds_a])
            book = (inv / inv.sum()).round(4).tolist()
        ledger.append({
            "league": row.league, "date": row.date.strftime("%Y-%m-%dT%H:%M"), "home": row.HomeTeam, "away": row.AwayTeam,
            "p": [round(float(v), 4) for v in p], "book": book, "predictedAt": now.strftime("%Y-%m-%dT%H:%M:%SZ"), "model": MODEL_VERSION,
            "result": None,
        })
    # 2) settle predictions whose results are in
    res = {(r.league, r.date.strftime("%Y-%m-%d"), r.HomeTeam, r.AwayTeam): r for r in feat.itertuples(index=False)}
    for e in ledger:
        if e["result"] is not None:
            continue
        r = res.get((e["league"], e["date"][:10], e["home"], e["away"]))
        if r is None:
            continue
        y = int(r.outcome)
        p = np.array(e["p"])
        e["result"] = {"score": f"{r.FTHG}-{r.FTAG}", "outcome": y, "logLoss": round(float(-math.log(max(p[y], 1e-12))), 4), "brier": round(float(np.sum((p - np.eye(3)[y]) ** 2)), 4)}
        if e["book"]:
            b = np.array(e["book"])
            e["result"]["bookLogLoss"] = round(float(-math.log(max(b[y], 1e-12))), 4)
            e["result"]["bookBrier"] = round(float(np.sum((b - np.eye(3)[y]) ** 2)), 4)
    ledger.sort(key=lambda e: e["date"])
    LEDGER.parent.mkdir(parents=True, exist_ok=True)
    LEDGER.write_text(json.dumps(ledger, indent=1) + "\n")
    return ledger


# ---------------------------------------------------------------- site data


def standings(df: pd.DataFrame, league: str, season: str) -> list[dict]:
    t: dict[str, dict] = {}
    for r in df[(df.league == league) & (df.season == season)].itertuples(index=False):
        for team, gf, ga in ((r.HomeTeam, r.FTHG, r.FTAG), (r.AwayTeam, r.FTAG, r.FTHG)):
            s = t.setdefault(team, {"team": team, "p": 0, "w": 0, "d": 0, "l": 0, "gf": 0, "ga": 0, "pts": 0, "form": []})
            s["p"] += 1
            s["gf"] += gf
            s["ga"] += ga
            res = "W" if gf > ga else "D" if gf == ga else "L"
            s["w" if res == "W" else "d" if res == "D" else "l"] += 1
            s["pts"] += 3 if res == "W" else 1 if res == "D" else 0
            s["form"].append(res)
    rows = sorted(t.values(), key=lambda s: (-s["pts"], -(s["gf"] - s["ga"]), -s["gf"], s["team"]))
    for i, s in enumerate(rows):
        s["pos"] = i + 1
        s["gd"] = s["gf"] - s["ga"]
        s["form"] = s["form"][-5:]
    return rows


def write_site(df, states, bt, ledger, today: datetime) -> None:
    SITE_DATA.mkdir(parents=True, exist_ok=True)
    current = season_codes(today, 1)[0]
    settled = [e for e in ledger if e["result"]]
    weekly: dict[str, dict] = {}
    for e in settled:
        wk = datetime.fromisoformat(e["date"]).strftime("%G-W%V")
        w = weekly.setdefault(wk, {"week": wk, "n": 0, "model": 0.0, "book": 0.0, "nBook": 0})
        w["n"] += 1
        w["model"] += e["result"]["brier"]
        if "bookBrier" in e["result"]:
            w["book"] += e["result"]["bookBrier"]
            w["nBook"] += 1
    weekly_rows = [{"week": w["week"], "n": w["n"], "modelBrier": round(w["model"] / w["n"], 4), "bookBrier": round(w["book"] / w["nBook"], 4) if w["nBook"] else None} for w in sorted(weekly.values(), key=lambda w: w["week"])]
    summary = {
        "n": len(settled),
        "modelLogLoss": round(float(np.mean([e["result"]["logLoss"] for e in settled])), 4) if settled else None,
        "modelBrier": round(float(np.mean([e["result"]["brier"] for e in settled])), 4) if settled else None,
        "bookLogLoss": round(float(np.mean([e["result"]["bookLogLoss"] for e in settled if "bookLogLoss" in e["result"]])), 4) if any("bookLogLoss" in e["result"] for e in settled) else None,
        "bookBrier": round(float(np.mean([e["result"]["bookBrier"] for e in settled if "bookBrier" in e["result"]])), 4) if any("bookBrier" in e["result"] for e in settled) else None,
    }
    leagues = {}
    for lg, name in LEAGUES.items():
        cur = df[(df.league == lg) & (df.season == current)]
        recent = cur.sort_values("date").tail(30)
        leagues[lg] = {
            "name": name,
            "season": f"20{current[:2]}/{current[2:]}",
            "table": standings(df, lg, current),
            "results": [{"date": r.date.strftime("%Y-%m-%d"), "home": r.HomeTeam, "away": r.AwayTeam, "score": f"{r.FTHG}-{r.FTAG}"} for r in recent.itertuples(index=False)][::-1],
            "elo": sorted([{"team": t, "elo": round(s.elo, 1), "history": s.history[-60:]} for t, s in states[lg].items() if t in set(cur.HomeTeam) | set(cur.AwayTeam)], key=lambda x: -x["elo"]),
        }
    upcoming = [e for e in ledger if not e["result"] and datetime.fromisoformat(e["date"]) >= today.replace(tzinfo=None) - timedelta(days=1)]
    payload = {
        "updated": today.strftime("%Y-%m-%dT%H:%M:%SZ"),
        "model": MODEL_VERSION,
        "features": FEATURES,
        "backtest": bt,
        "live": {"summary": summary, "weekly": weekly_rows, "settled": settled[-200:][::-1]},
        "upcoming": upcoming,
        "leagues": leagues,
    }
    (SITE_DATA / "tracker.json").write_text(json.dumps(payload, separators=(",", ":")))


def main() -> None:
    now = datetime.now(timezone.utc)
    print("downloading results…")
    df = load_results(now)
    print(f"  {len(df)} matches, seasons {sorted(df.season.unique())}")
    feat, states = build(df)
    bt, _ = backtest(feat, now)
    print(f"backtest {bt['testSeasons']}: model logloss {bt['model']['logLoss']:.4f} · baseline {bt['baseline']['logLoss']:.4f} · bookmaker {bt['bookmaker']['logLoss']:.4f} (n={bt['nTest']})")
    live_model = LogisticRegression(max_iter=2000, C=1.0).fit(feat[feat.season != sorted(feat.season.unique())[0]][FEATURES], feat[feat.season != sorted(feat.season.unique())[0]].outcome)
    try:
        fixtures = load_fixtures()
    except Exception as e:  # noqa: BLE001
        print(f"  ! fixtures: {e}", file=sys.stderr)
        fixtures = pd.DataFrame(columns=["league", "date", "HomeTeam", "AwayTeam", "odds_h", "odds_d", "odds_a"])
    ledger = update_ledger(feat, states, fixtures, live_model, now)
    print(f"ledger: {len(ledger)} predictions, {sum(1 for e in ledger if e['result'])} settled")
    write_site(feat, states, bt, ledger, now)
    print("site data written")


if __name__ == "__main__":
    main()
