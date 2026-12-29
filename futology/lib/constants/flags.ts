/**
 * Pages that only show made-up demo data and have no real source yet (sentiment, tactics,
 * fantasy, extras) are left out of the navigation and of search engines. Their URLs still work.
 * Build with NEXT_PUBLIC_EXPERIMENTAL=1 to list them again.
 */
export const SHOW_EXPERIMENTAL = process.env.NEXT_PUBLIC_EXPERIMENTAL === "1";
