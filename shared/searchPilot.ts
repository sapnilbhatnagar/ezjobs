// Canonical job collections selected for the organic search pilot.
export const pilotPaths = [
  "/jobs/united-kingdom/london/design",
  "/jobs/united-kingdom/london/engineering",
  "/jobs/united-states/new-york/product",
  "/jobs/united-states/new-york/engineering",
  "/jobs/united-states/san-francisco/marketing",
  "/jobs/remote/engineering",
  "/jobs/united-kingdom/london/hybrid",
];

// Public collections linked from Job Maps. Kept separate from the daily SEO pilot.
export const featuredMarkets = [
  ["/jobs/united-kingdom/london", "London jobs"],
  ["/jobs/germany", "Jobs in Germany"],
  ["/jobs/germany/berlin", "Berlin jobs"],
  ["/jobs/netherlands/amsterdam", "Amsterdam jobs"],
  ["/jobs/spain/barcelona/engineering", "Engineering jobs in Barcelona"],
] as const;
export const trackedCollections = [
  ...pilotPaths, ...featuredMarkets.map(([path]) => path), "/jobs/united-kingdom",
  "/jobs/netherlands", "/jobs/remote",
];
