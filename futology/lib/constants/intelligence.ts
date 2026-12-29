import {
  Sparkles,
  Users,
  Activity,
  Hexagon,
  Coins,
  Crown,
  type LucideIcon,
} from "lucide-react";
import { SHOW_EXPERIMENTAL } from "./flags";

export type IntelFeature = {
  slug: string;
  title: string;
  tagline: string;
  description: string;
  icon: LucideIcon;
  /** Demo-only page without a real data source; see SHOW_EXPERIMENTAL. */
  experimental?: boolean;
};

/**
 * The 6 ML-backed features shown on the Intelligence Hub. Slugs are stable
 * — changing one breaks deep links into `/intelligence/<slug>` pages, so
 * treat this list as URL-permanent.
 */
export const INTEL_FEATURES: readonly IntelFeature[] = [
  {
    slug: "match",
    title: "Match Predictor",
    tagline: "XGBoost · SHAP",
    description:
      "Win probabilities, predicted score and plain-English explanations for any fixture.",
    icon: Sparkles,
  },
  {
    slug: "players",
    title: "Player Pulse",
    tagline: "KMeans · 6 styles",
    description:
      "Cluster scatter, player comparison radar and similar-player suggestions.",
    icon: Users,
  },
  {
    slug: "sentiment",
    experimental: true,
    title: "Sentiment Storm",
    tagline: "Reddit · live",
    description:
      "Live sentiment timeline, gauges and excitement meter sourced from match threads.",
    icon: Activity,
  },
  {
    slug: "tactics",
    experimental: true,
    title: "TacticBoard",
    tagline: "StatsBomb",
    description:
      "xG shot maps, pass networks, heatmaps and pressing intensity (PPDA).",
    icon: Hexagon,
  },
  {
    slug: "transfer",
    title: "Transfer Oracle",
    tagline: "XGBoost regressor",
    description:
      "Predicted market value with low/high band, SHAP factors and comparable players.",
    icon: Coins,
  },
  {
    slug: "fantasy",
    experimental: true,
    title: "Fantasy IQ",
    tagline: "Linear programming",
    description:
      "Optimize a 15-player squad against budget, formation and risk tolerance.",
    icon: Crown,
  },
];

export const VISIBLE_INTEL_FEATURES = INTEL_FEATURES.filter(
  (f) => SHOW_EXPERIMENTAL || !f.experimental,
);
