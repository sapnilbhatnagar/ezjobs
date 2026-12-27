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

// Keep the search result trial separate from the daily monitoring sample.
// Only published first pages qualify. Change the date for a new editorial
// revision, never for the normal turnover of vacancies.
export const resultRevision = "2026-12-27";
export const resultPages = [
  "/jobs/company/mayo-clinic",
  "/jobs/company/credit-agricole/internships",
  "/jobs/role/php-developer",
  "/jobs/united-kingdom/london/role/hr-manager",
  "/jobs/internships/engineering",
  "/jobs/united-kingdom/internships/engineering",
  "/jobs/company/linkedin/ireland",
  "/jobs/company/standard-bank-group/south-africa",
  "/jobs/japan/tokyo/marketing",
  "/jobs/mexico/mexico-city/engineering",
  "/jobs/spain/madrid/engineering",
  "/jobs/united-states/fayetteville",
  "/jobs/role/business-analyst",
  "/jobs/mexico/role/customer-service",
  "/jobs/turkiye/istanbul/role/sales-representative",
  "/jobs/united-states/tech",
];
