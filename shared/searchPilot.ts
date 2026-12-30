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
export const internationalRevision = "2026-12-30";
// Fixed pairs from the December 30 snapshot. Only the first page receives new copy.
export const internationalPairs = [
  ["/jobs/united-kingdom/role/sales-representative", "/jobs/united-kingdom/role/consultant"],
  ["/jobs/united-kingdom/role/business-development", "/jobs/united-kingdom/role/project-manager"],
  ["/jobs/united-kingdom/role/software-engineer", "/jobs/united-kingdom/role/administrator"],
  ["/jobs/united-kingdom/role/sales-manager", "/jobs/united-kingdom/role/strategy"],
  ["/jobs/united-kingdom/role/customer-service", "/jobs/united-kingdom/role/research-scientist"],
  ["/jobs/united-kingdom/role/security-engineer", "/jobs/united-kingdom/role/marketing-manager"],
  ["/jobs/germany/role/sales-representative", "/jobs/germany/role/project-manager"],
  ["/jobs/germany/role/civil-engineer", "/jobs/germany/role/hr-manager"],
  ["/jobs/germany/role/sales-manager", "/jobs/germany/role/account-manager"],
  ["/jobs/europe/role/sales-representative", "/jobs/europe/role/consultant"],
  ["/jobs/europe/role/software-engineer", "/jobs/europe/role/account-manager"],
  ["/jobs/europe/role/business-development", "/jobs/europe/role/hr-manager"],
  ["/jobs/india/role/software-engineer", "/jobs/india/role/sap-consultant"],
  ["/jobs/india/role/sales-representative", "/jobs/india/role/architect"],
  ["/jobs/india/role/security-engineer", "/jobs/india/role/change-manager"],
  ["/jobs/india/role/cloud-engineer", "/jobs/india/role/engineering-manager"],
  ["/jobs/india/role/data-engineer", "/jobs/india/role/project-manager"],
  ["/jobs/india/role/ai-engineer", "/jobs/india/role/qa-engineer"],
  ["/jobs/nigeria/tech", "/jobs/nigeria/team/engineering"],
  ["/jobs/kenya/tech", "/jobs/kenya/team/engineering"],
  ["/jobs/egypt/tech", "/jobs/egypt/team/engineering"],
  ["/jobs/remote/role/sales-representative", "/jobs/remote/role/account-manager"],
  ["/jobs/remote/role/business-development", "/jobs/remote/role/account-executive"],
  ["/jobs/remote/role/software-engineer", "/jobs/remote/role/consultant"],
] as const;
export const internationalPages: string[] = internationalPairs.map(([page]) => page);
export const trackedCollections = [
  ...internationalPairs.flat(),
  "/jobs/role/communications", "/jobs/saudi-arabia", "/jobs/saudi-arabia/riyadh",
  "/jobs/united-states/remote/role/software-engineer", "/jobs/europe/english-speaking/role/it-support",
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
