import type { Metadata } from "next";
import { SHOW_EXPERIMENTAL } from "@/lib/constants/flags";

export const metadata: Metadata = SHOW_EXPERIMENTAL ? {} : { robots: { index: false } };

export default function ExperimentalLayout({ children }: { children: React.ReactNode }) {
  return children;
}
