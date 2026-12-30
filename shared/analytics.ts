import { studyPath } from "./workPatterns.ts";
import { trackedCollections } from "./searchPilot.ts";
/** The complete product analytics contract. Never pass arbitrary application objects. */
export const analyticsEvents = [
  "directory_preview", "employer_visit", "page_view", "hub_viewed", "company_opened", "role_opened", "role_saved",
  "locked_role_clicked", "pass_viewed", "pass_clicked", "signup_requested", "checkout_started",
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
  if (["/", "/map", "/tracker", "/about", "/auto-apply", "/pricing", "/login", "/account", "/account/reset", "/admin", "/privacy"].includes(path)) return path;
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
  "/guides/remote-job-checklist",
  "/guides/job-search-alerts",
  "/guides/cv-keywords",
  "/guides/english-speaking-jobs-europe",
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
  "bing.com": "bing", "cn.bing.com": "bing", "m.bing.com": "bing",
}));
// Exact country hosts from https://www.google.com/supported_domains. Do
// not accept arbitrary subdomains, such as docs.google.com, as search.
const googleDomains = `com ad ae com.af com.ag al am co.ao com.ar as at com.au az ba com.bd be bf bg com.bh bi bj com.bn com.bo com.br bs bt
co.bw by com.bz ca cd cf cg ch ci co.ck cl cm cn com.co co.cr com.cu cv com.cy cz de dj dk dm com.do dz com.ec ee com.eg es com.et fi com.fj fm
fr ga ge gg com.gh com.gi gl gm gr com.gt gy com.hk hn hr ht hu co.id ie co.il im co.in iq is it je com.jm jo co.jp co.ke com.kh ki kg co.kr
com.kw kz la com.lb li lk co.ls lt lu lv com.ly co.ma md me mg mk ml com.mm mn com.mt mu mv mw com.mx com.my co.mz com.na com.ng com.ni ne nl
no com.np nr nu co.nz com.om com.pa com.pe com.pg com.ph com.pk pl pn com.pr ps pt com.py com.qa ro ru rw com.sa com.sb sc se com.sg sh si sk
com.sl sn so sm sr st com.sv td tg co.th com.tj tl tm tn to com.tr tt com.tw co.tz com.ua co.ug co.uk com.uy co.uz com.vc co.ve co.vi com.vn vu ws
rs co.za co.zm co.zw cat`;
for (const suffix of googleDomains.split(/\s+/)) sources.set("google." + suffix, "google");

export const knownSources = new Set(sources.values());
export function referral(search: string, referrer: string) {
  const tags = campaignProperties(search);
  if (tags.utm_source) return tags;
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
    const raw = params.get(key);
    // Recognise an allowlisted hostname before the generic URL guard
    // rejects "www.". A path, query or unrecognised URL still fails.
    const tag = key === "utm_source" && raw && raw.length <= 100 ? raw.trim().toLowerCase() : "";
    const source = sources.get(tag.replace(/^www\./, "")) ?? (knownSources.has(tag) ? tag : undefined);
    const value = source ?? publicText(raw, 100);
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
