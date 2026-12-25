import { studyPath } from "./workPatterns.ts";
import { trackedCollections } from "./searchPilot.ts";
/** The complete product analytics contract. Never pass arbitrary application objects. */
export const analyticsEvents = [
  "directory_preview", "employer_visit", "page_view", "hub_viewed", "company_opened", "role_opened", "role_saved",
  "locked_role_clicked", "pass_viewed", "pass_clicked", "checkout_started",
  "checkout_completed", "subscription_cancelled", "search_performed",
] as const;
export type AnalyticsEvent = (typeof analyticsEvents)[number];
export type AnalyticsProperties = Record<string, string | number | boolean | undefined>;
export const consentVersion = 1;
export function analyticsUuid(receipt: string) {
  const hex = receipt.slice(0, 32);
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-5${hex.slice(13, 16)}-8${hex.slice(17, 20)}-${hex.slice(20, 32)}`;
}

export function analyticsPlan(plan: string): "week" | "month" | "quarter" | "lifetime" | undefined {
  return ({ weekly: "week", monthly: "month", quarterly: "quarter", lifetime: "lifetime" } as const)[plan as "weekly"];
}

/** URLs can contain auth codes, notes, email addresses and precise map positions. */
export function analyticsPage(path: string) {
  if (["/", "/map", "/tracker", "/about", "/pricing", "/login", "/account", "/account/reset", "/admin", "/privacy"].includes(path)) return path;
  if(path==="/job"||/^\/(?:job|role)\//.test(path)) return "/job";
  if(path==="/jobs"||path.startsWith("/jobs/"))return "/jobs";
  return path === "/guides" || path.startsWith("/guides/") ? "/guides" : "/other";
}

// Keep the existing consented funnel attributable to individual published
// guides. Never preserve arbitrary slugs, query parameters or fragments.
export const guidePaths = [
  "/guides/visa-sponsorship-jobs-london",
  "/guides/jobs-in-canary-wharf",
  "/guides/jobs-in-kings-cross",
  "/guides/jobs-in-shoreditch",
  "/guides/jobs-in-liverpool-street-city",
  "/guides/jobs-in-london-bridge",
  "/guides/graduate-jobs-london",
  "/guides/finding-founder-emails",
  "/guides/startup-jobs-in-bethnal-green",
  "/guides/startup-jobs-in-camden",
  "/guides/startup-jobs-in-canary-wharf",
  "/guides/startup-jobs-in-clerkenwell",
  "/guides/startup-jobs-in-kings-cross",
  "/guides/startup-jobs-in-liverpool-street",
  "/guides/startup-jobs-in-shoreditch",
  "/guides/startup-jobs-in-stratford",
  studyPath,
  "/guides/job-search-sites-compared",
  "/guides/find-jobs-on-company-career-pages",
  "/guides/work-visa-salary-thresholds",
  "/guides/companies-that-sponsor-work-visas",
  "/guides/hiringcafe-alternatives",
  "/guides/is-ezjobs-legit",
  "/guides/frontend-backend-full-stack",
  "/guides/data-analyst-engineer-scientist",
  "/guides/product-manager-vs-project-manager",
  "/guides/tech-sales-job-titles",
];
export function landingPage(path: string) {
  return trackedCollections.includes(path) || guidePaths.includes(path) ? path : analyticsPage(path);
}

const sources = new Map(Object.entries({
  "linkedin.com": "linkedin", "lnkd.in": "linkedin",
  "reddit.com": "reddit", "old.reddit.com": "reddit", "new.reddit.com": "reddit",
  "m.reddit.com": "reddit", "out.reddit.com": "reddit", "redd.it": "reddit",
  "chatgpt.com": "chatgpt", "chat.openai.com": "chatgpt", "perplexity.ai": "perplexity",
  "claude.ai": "claude", "gemini.google.com": "gemini", "copilot.microsoft.com": "copilot",
  "google.de": "google", "google.nl": "google", "google.es": "google",
  "google.fr": "google", "google.co.in": "google", "google.ca": "google", "google.com.au": "google",
  "bing.com": "bing", "google.com": "google", "google.co.uk": "google",
}));

export const knownSources = new Set(sources.values());
export function referral(search: string, referrer: string) {
  const tags = campaignProperties(search);
  if (typeof tags.utm_source === "string") {
    const tag = tags.utm_source.toLowerCase().replace(/^www\./, "");
    tags.utm_source = sources.get(tag) ?? (knownSources.has(tag) ? tag : tags.utm_source);
    return tags;
  }
  if (referrer) {
    try {
      const source = sources.get(new URL(referrer).hostname.replace(/^www\./, ""));
      if (source) {
        const medium = ["reddit","linkedin"].includes(source) ? "social" : ["google", "bing"].includes(source) ? "organic" : "ai_referral";
        return { utm_source: source, utm_medium: medium, ...tags };
      }
    } catch { /* Invalid referrers are unknown. */ }
  }
  return tags;
}

function publicText(value: unknown, max = 160): string | undefined {
  if (typeof value !== "string" || !value.trim() || value.length > max) return;
  // Defence in depth for accidentally supplied contact details, tokens or URLs.
  if (/@|https?:|www\.|\b(?:Bearer|phc_|sk_|rk_|eyJ)[\w.-]*|\b\d[\d ()+.-]{8,}\d\b/i.test(value)) return;
  return value.replace(/[\u0000-\u001f\u007f]/g, "").trim();
}

export function campaignProperties(search: string): AnalyticsProperties {
  const params = new URLSearchParams(search), out: AnalyticsProperties = {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    const value = publicText(params.get(key), 100);
    if (value && /^[a-z0-9][a-z0-9_.-]*$/i.test(value)) out[key] = value;
  }
  return out;
}

/** Final allowlist, applied to both browser and verified billing events. */
export function analyticsProperties(input: Record<string, unknown>): AnalyticsProperties {
  const out: AnalyticsProperties = {};
  for (const key of ["company", "company_id", "role_title", "role_id", "role_family", "sector", "surface", "priority"]) {
    const value = publicText(input[key]);
    if (value) out[key] = value;
  }
  if (typeof input.hub === "string" && /^[a-z][a-z-]{0,59}$/.test(input.hub)) out.hub = input.hub;
  if (typeof input.landing_page === "string") out.landing_page = landingPage(input.landing_page);
  if (typeof input.source_evidence === "string" && ["tag", "referrer", "both", "unknown"].includes(input.source_evidence))
    out.source_evidence = input.source_evidence;
  if (typeof input.page === "string") out.page = analyticsPage(input.page);
  for (const key of ["utm_source", "utm_medium", "utm_campaign"]) {
    const value = publicText(input[key], 100);
    if (value && /^[a-z0-9][a-z0-9_.-]*$/i.test(value)) out[key] = value;
  }
  if (["week", "month", "quarter", "lifetime"].includes(String(input.plan))) out.plan = String(input.plan);
  if (input.currency === "GBP") out.currency = "GBP";
  for (const key of ["price", "result_count", "query_length"]) {
    const value = input[key];
    if (typeof value === "number" && Number.isFinite(value) && value >= 0 && value <= 1e7) out[key] = value;
  }
  for (const key of ["has_keywords", "senior", "locked"]) if (typeof input[key] === "boolean") out[key] = input[key];
  if (["Remote", "Hybrid", "On-site"].includes(String(input.workplace))) out.workplace = String(input.workplace);
  return out;
}
