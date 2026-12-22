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
// The lists people search for most, linked from the homepage. Large enough that none should ever empty.
export const popularSearches = [
  ["/jobs/united-kingdom", "Jobs in the UK"], ["/jobs/united-states", "Jobs in the US"], ["/jobs/ireland", "Jobs in Ireland"], ["/jobs/netherlands", "Jobs in the Netherlands"], ["/jobs/europe", "Jobs in Europe"],
  ["/jobs/remote", "Remote jobs"], ["/jobs/united-states/remote", "Remote jobs in the US"], ["/jobs/united-kingdom/remote", "Remote jobs in the UK"], ["/jobs/europe/remote", "Remote jobs in Europe"], ["/jobs/germany/remote", "Remote jobs in Germany"], ["/jobs/canada/remote", "Remote jobs in Canada"], ["/jobs/india/remote", "Remote jobs in India"],
  ["/jobs/europe/english-speaking", "English-speaking jobs in Europe"], ["/jobs/visa-sponsorship", "Jobs with visa sponsorship"], ["/jobs/relocation-support", "Jobs with relocation support"],
  ["/jobs/internships", "Internships"], ["/jobs/graduate-jobs", "Graduate jobs"], ["/jobs/role/software-engineer", "Software engineer jobs"], ["/jobs/role/product-manager", "Product manager jobs"], ["/jobs/role/project-manager", "Project manager jobs"],
  ["/jobs/companies", "All employers"], ["/jobs/statistics", "Job market statistics"],
] as const;
export const trackedCollections = [
  ...pilotPaths, ...featuredMarkets.map(([path]) => path), "/jobs/united-kingdom",
  "/jobs/netherlands", "/jobs/remote",
];

// Launch sites that list EzJobs free in return for a link on the homepage. Checkers read
// the built page, so build-product.mjs writes this list too. Keep it short: many swapped links look like a link scheme.
export const launchSites: [url: string, name: string][] = [
  ["https://www.scrolllaunch.com/products/ezjobs", "ScrollLaunch"],
  ["https://www.betterlaunch.co/", "BetterLaunch"],
  ["https://nicklaunches.com/", "Nick Launches"],
  ["https://www.foundrlist.com/", "FoundrList"],
  ["https://fazier.com/", "Fazier"],
  ["https://twelve.tools/", "Twelve Tools"],
  ["https://startupbase.io/products/ezjobs", "StartupBase"],
];
