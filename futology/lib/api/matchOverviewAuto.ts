/**
 * Overview-only data for real (proxy-sourced) fixtures.
 *
 * Real fixtures arrive tagged `detailAvailable: false` — football-data.org's
 * free tier carries no lineups/stats/events, so the full six-tab
 * MatchDetailSheet would render five empty tabs. Instead, real fixtures open
 * a minimal sheet fed by this module: one upstream call to the ML service's
 * `/proxy/matches/{id}/head2head`, which returns both the current match's
 * overview fields and its previous meetings.
 *
 * Mirrors the other `*Auto` modules' discipline: no-op when
 * `NEXT_PUBLIC_ML_API_URL` is unset, `null` on any error so the caller can
 * show an error/retry state instead of breaking.
 */

export type RealMatchMeeting = {
  id: number;
  utcDate: string | null;
  status: string | null;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  competition: string | null;
};

export type RealMatchReferee = { name: string | null; role: string | null };

export type RealMatchOverview = {
  id: number;
  utcDate: string | null;
  status: string | null;
  minute: number | null;
  competition: string | null;
  homeTeam: string;
  awayTeam: string;
  homeScore: number | null;
  awayScore: number | null;
  winner: "home" | "away" | "draw" | null;
  venue: string | null;
  matchday: number | null;
  stage: string | null;
  referees: RealMatchReferee[];
  halfTime: { home: number | null; away: number | null };
  meetings: RealMatchMeeting[];
};

/** Shape of the ML-service `/proxy/matches/{id}/head2head` reshape. */
type ProxyHeadToHead = {
  count: number | null;
  match: {
    id: number | null;
    utcDate: string | null;
    status: string | null;
    minute: number | null;
    competition: string | null;
    venue: string | null;
    matchday: number | null;
    stage: string | null;
    referees: Array<{ name: string | null; role: string | null }>;
    halfTime: { home: number | null; away: number | null } | null;
    homeTeam: { name: string | null };
    awayTeam: { name: string | null };
    homeScore: number | null;
    awayScore: number | null;
    winner: string | null;
  };
  meetings: Array<{
    id: number | null;
    utcDate: string | null;
    status: string | null;
    competition: string | null;
    homeTeam: { name: string | null };
    awayTeam: { name: string | null };
    homeScore: number | null;
    awayScore: number | null;
  }>;
};

function toWinner(raw: string | null): RealMatchOverview["winner"] {
  switch (raw) {
    case "home":
      return "home";
    case "away":
      return "away";
    case "draw":
      return "draw";
    default:
      return null;
  }
}

export async function getMatchOverviewAuto(
  matchId: number,
): Promise<RealMatchOverview | null> {
  const baseUrl = process.env.NEXT_PUBLIC_ML_API_URL;
  if (!baseUrl) return null;

  try {
    const url = `${baseUrl.replace(/\/+$/, "")}/proxy/matches/${matchId}/head2head?limit=5`;
    const token = process.env.NEXT_PUBLIC_ML_API_TOKEN;
    const headers: Record<string, string> = {};
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(url, { headers });
    if (!res.ok) throw new Error(`proxy h2h responded ${res.status}`);

    const raw = (await res.json()) as ProxyHeadToHead;
    const m = raw.match;
    if (!m) return null;

    return {
      id: m.id ?? matchId,
      utcDate: m.utcDate,
      status: m.status,
      minute: m.minute,
      competition: m.competition,
      homeTeam: m.homeTeam.name ?? "TBD",
      awayTeam: m.awayTeam.name ?? "TBD",
      homeScore: m.homeScore,
      awayScore: m.awayScore,
      winner: toWinner(m.winner),
      venue: m.venue,
      matchday: m.matchday,
      stage: m.stage,
      referees: m.referees ?? [],
      halfTime: m.halfTime ?? { home: null, away: null },
      meetings: (raw.meetings ?? [])
        .filter((mt) => mt.id !== null)
        .map((mt) => ({
          id: mt.id as number,
          utcDate: mt.utcDate,
          status: mt.status,
          homeTeam: mt.homeTeam.name ?? "TBD",
          awayTeam: mt.awayTeam.name ?? "TBD",
          homeScore: mt.homeScore,
          awayScore: mt.awayScore,
          competition: mt.competition,
        })),
    };
  } catch (err) {
    if (process.env.NODE_ENV !== "production") {
      console.warn(`[matchOverviewAuto] proxy failed for match ${matchId}:`, err);
    }
    return null;
  }
}
