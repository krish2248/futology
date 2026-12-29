import Link from "next/link";
import {
  Trophy,
  Target,
  Brain,
  ArrowRight,
  Sparkles,
} from "lucide-react";
import { Card } from "@/components/shared/Card";
import { StatTile } from "@/components/shared/StatTile";
import { HomeLive } from "./HomeLive";
import { HomeNews } from "./HomeNews";
import { APP } from "@/lib/constants/app";

const QUICK_LINKS = [
  {
    href: "/scores",
    icon: Trophy,
    title: "Scores",
    description: "How a match day looks, on demo fixtures.",
  },
  {
    href: "/predictions",
    icon: Target,
    title: "Predictions",
    description: "Pick scores. Climb the leaderboard.",
  },
  {
    href: "/intelligence",
    icon: Brain,
    title: "Intelligence",
    description: "Match predictions, player styles and transfer values.",
  },
] as const;

export default function HomePage() {
  return (
    <div className="space-y-8">
      <section className="surface relative overflow-hidden p-6 md:p-10">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-64 w-64 rounded-full bg-accent/10 blur-3xl"
        />
        <div className="relative">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent-muted px-2.5 py-1 text-[11px] font-medium uppercase tracking-wider text-accent">
            <Sparkles className="h-3 w-3" aria-hidden />
            Welcome to FUTOLOGY
          </span>
          <h1 className="mt-4 max-w-2xl text-3xl font-semibold leading-tight tracking-tight md:text-5xl">
            Every Goal.{" "}
            <span className="text-accent">Every Emotion.</span> Every Insight.
          </h1>
          <p className="mt-3 max-w-2xl text-text-secondary">
            Scores, match prediction, player styles and transfer values in one
            app. This is a demo on sample data. For predictions on real
            fixtures, see the{" "}
            <a href={APP.liveUrl} className="text-accent underline">
              prediction tracker
            </a>
            .
          </p>
          <div className="mt-6 flex flex-wrap gap-2">
            <Link
              href="/scores"
              className="inline-flex items-center gap-1.5 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-bg-primary transition-colors hover:bg-accent-hover"
            >
              View scores <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
            <Link
              href="/intelligence"
              className="inline-flex items-center gap-1.5 rounded-lg border border-border-strong px-4 py-2 text-sm font-medium text-text-primary transition-colors hover:border-accent/40"
            >
              Explore intelligence
            </Link>
          </div>
        </div>
      </section>

      <HomeLive />

      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-tight">Jump in</h2>
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {QUICK_LINKS.map((link) => {
            const Icon = link.icon;
            return (
              <Link key={link.href} href={link.href} className="group block">
                <Card hover className="flex h-full items-start gap-4">
                  <div
                    aria-hidden
                    className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-accent-muted text-accent"
                  >
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <p className="font-medium">{link.title}</p>
                    <p className="mt-0.5 text-sm text-text-secondary">
                      {link.description}
                    </p>
                  </div>
                  <ArrowRight
                    aria-hidden
                    className="ml-auto mt-1 h-4 w-4 shrink-0 text-text-muted transition-transform group-hover:translate-x-0.5 group-hover:text-accent"
                  />
                </Card>
              </Link>
            );
          })}
        </div>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold tracking-tight">
          Your snapshot
        </h2>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          <StatTile label="Predictions" value="0" hint="All time" />
          <StatTile label="Accuracy" value="—" hint="Pick your first match" />
          <StatTile label="Following" value="0" hint="Leagues, clubs, players" />
          <StatTile label="Streak" value="0" hint="Correct in a row" />
        </div>
      </section>

      <HomeNews />
    </div>
  );
}
