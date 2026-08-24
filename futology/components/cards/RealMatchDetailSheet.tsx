"use client";

import { useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, MapPin, Info } from "lucide-react";
import { useRealMatchOverview } from "@/hooks/useLiveScores";
import { useEscapeKey } from "@/hooks/useEscapeKey";
import { LiveBadge } from "@/components/shared/LiveBadge";
import {
  formatKickoff,
  formatRelativeMinute,
  formatScore,
} from "@/lib/utils/format";
import type { DemoMatch } from "@/lib/data/demoMatches";
import type { RealMatchOverview } from "@/lib/api/matchOverviewAuto";
import { cn } from "@/lib/utils/cn";

type Props = {
  /** The clicked real fixture (`detailAvailable === false`). `null` = closed. */
  match: DemoMatch | null;
  onClose: () => void;
};

/**
 * Overview-only detail sheet for REAL fixtures (proxy-sourced via
 * football-data.org). Deliberately not the six-tab MatchDetailSheet:
 * the free tier carries no lineups/stats/events, so instead of five empty
 * tabs this renders what actually exists — kickoff, venue, matchday,
 * referee(s), half-time score and the last meetings — plus a note setting
 * expectations.
 *
 * The header renders instantly from the clicked card's data; the overview
 * query enriches it with facts + meetings. Closes on Esc / backdrop click /
 * the close button, same as the demo sheet.
 */
export function RealMatchDetailSheet({ match, onClose }: Props) {
  const open = match !== null;
  const matchId = match?.id ?? null;
  const { data, isPending, refetch } = useRealMatchOverview(matchId);

  useEffect(() => {
    if (open) refetch();
  }, [matchId, open, refetch]);

  useEscapeKey(onClose, open);

  return (
    <AnimatePresence>
      {open && match ? (
        <motion.div
          className="fixed inset-0 z-40 flex items-end justify-center md:items-stretch md:justify-end"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onClick={onClose}
          role="dialog"
          aria-modal="true"
          aria-label={`Match overview: ${match.homeTeam} vs ${match.awayTeam}`}
        >
          <div className="absolute inset-0 bg-black/60 backdrop-blur-sm" aria-hidden />
          <motion.div
            className="surface-elevated relative flex max-h-[92vh] w-full flex-col overflow-hidden md:h-screen md:max-h-screen md:max-w-md"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 300, damping: 30 }}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <p className="text-sm font-medium">Match overview</p>
              <button
                type="button"
                aria-label="Close"
                onClick={onClose}
                className="rounded-md p-1 text-text-muted hover:bg-bg-raised hover:text-text-primary"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto">
              <Header match={match} />
              {isPending ? (
                <SheetSkeleton />
              ) : data ? (
                <Body overview={data} />
              ) : (
                <p className="px-4 py-6 text-center text-sm text-text-muted">
                  Could not load the overview for this match.{" "}
                  <button
                    type="button"
                    onClick={() => refetch()}
                    className="font-medium text-accent hover:text-accent-hover"
                  >
                    Retry
                  </button>
                </p>
              )}
            </div>
          </motion.div>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

function Header({ match }: { match: DemoMatch }) {
  const isLive = match.status === "live";
  const isFinished = match.status === "finished";
  return (
    <div className="border-b border-border px-4 py-5">
      <div className="mb-3 flex items-center justify-between text-[11px] uppercase tracking-wider text-text-muted">
        <span>{match.leagueName}</span>
        {isLive ? (
          <LiveBadge />
        ) : isFinished ? (
          <span className="rounded-full border border-border-strong px-2 py-0.5 text-[10px] text-text-secondary">
            FT
          </span>
        ) : (
          <span className="tabular text-text-secondary">
            {formatKickoff(match.kickoff)}
          </span>
        )}
      </div>
      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-4">
        <p className="truncate text-base font-semibold">{match.homeTeam}</p>
        <div className="text-center">
          {match.status === "scheduled" ? (
            <span className="tabular rounded-md bg-bg-elevated px-3 py-2 text-sm">vs</span>
          ) : (
            <span
              className={cn(
                "tabular text-2xl font-bold tracking-tight md:text-3xl",
                isLive && "text-live",
              )}
            >
              {formatScore(match.homeScore, match.awayScore)}
            </span>
          )}
          {isLive && match.minute ? (
            <p className="tabular mt-0.5 text-[11px] text-live">
              {formatRelativeMinute(match.minute)}
            </p>
          ) : null}
        </div>
        <p className="truncate text-right text-base font-semibold">{match.awayTeam}</p>
      </div>
    </div>
  );
}

function Body({ overview }: { overview: RealMatchOverview }) {
  const mainReferees = overview.referees.filter(
    (r) => r.role === "REFEREE" || !r.role,
  );
  const hasHalfTime =
    overview.halfTime &&
    (overview.status === "IN_PLAY" ||
      overview.status === "PAUSED" ||
      overview.status === "FINISHED") &&
    overview.halfTime.home !== null &&
    overview.halfTime.away !== null;

  return (
    <div className="space-y-5 px-4 py-4">
      <ul className="space-y-2 text-sm text-text-secondary">
        <li className="flex items-center gap-2">
          <span aria-hidden className="text-text-muted">🕒</span>
          <span>Kickoff:</span>
          <span className="tabular text-text-primary">
            {overview.utcDate
              ? new Date(overview.utcDate).toLocaleString(undefined, {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })
              : "—"}
          </span>
        </li>
        {overview.venue ? (
          <li className="flex items-center gap-2">
            <MapPin className="h-4 w-4 text-text-muted" aria-hidden />
            <span className="text-text-primary">{overview.venue}</span>
          </li>
        ) : null}
        {typeof overview.matchday === "number" ? (
          <li className="flex items-center gap-2">
            <span aria-hidden className="text-text-muted">📅</span>
            <span>Matchday {overview.matchday}</span>
          </li>
        ) : null}
        {mainReferees.length > 0 ? (
          <li className="flex items-center gap-2">
            <span aria-hidden className="text-text-muted">🟨</span>
            <span>Referee:</span>
            <span className="text-text-primary">{mainReferees[0].name}</span>
          </li>
        ) : null}
        {hasHalfTime ? (
          <li className="flex items-center gap-2">
            <span aria-hidden className="text-text-muted">⏸️</span>
            <span>Half-time:</span>
            <span className="tabular text-text-primary">
              {overview.halfTime.home} – {overview.halfTime.away}
            </span>
          </li>
        ) : null}
      </ul>

      {overview.meetings.length > 0 ? (
        <div>
          <p className="mb-2 text-[11px] uppercase tracking-wider text-text-muted">
            Last meetings
          </p>
          <ul className="space-y-2">
            {overview.meetings.map((mt) => (
              <li key={mt.id} className="surface flex items-center gap-3 px-3 py-2 text-sm">
                <span className="tabular w-20 shrink-0 text-[11px] text-text-muted">
                  {mt.utcDate
                    ? new Date(mt.utcDate).toLocaleDateString(undefined, {
                        day: "numeric",
                        month: "short",
                        year: "2-digit",
                      })
                    : ""}
                </span>
                <p className="min-w-0 flex-1 truncate">
                  {mt.homeTeam}{" "}
                  <span className="tabular font-semibold">
                    {mt.homeScore ?? "?"} – {mt.awayScore ?? "?"}
                  </span>{" "}
                  {mt.awayTeam}
                </p>
                <span className="text-[11px] text-text-muted">{mt.competition}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      <div className="surface flex items-start gap-2 p-3 text-xs text-text-secondary">
        <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-text-muted" aria-hidden />
        <p>
          Live stats, lineups and events aren&apos;t available for real fixtures on
          the free data tier — this sheet shows everything the source provides.
        </p>
      </div>
    </div>
  );
}

function SheetSkeleton() {
  return (
    <div className="space-y-4 p-4">
      <div className="skeleton h-6 w-40" />
      <div className="skeleton h-6 w-full" />
      <div className="skeleton h-6 w-52" />
      <div className="skeleton h-24 w-full" />
    </div>
  );
}
