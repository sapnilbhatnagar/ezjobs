import type { PostHog, CaptureResult } from "posthog-js/dist/module.slim";
import type { Company, Job } from "../data/companies";
import { analyticsEvents, analyticsPage, analyticsProperties, analyticsUuid, landingPage, referral, consentVersion, type AnalyticsEvent, type AnalyticsProperties } from "../../shared/analytics";

export type Consent = "accepted" | "declined" | "pending";
export const CONSENT_KEY = "ezjobs.analytics-consent.v1";
const CAMPAIGN_KEY = "ezjobs.analytics-campaign.v1";
const listeners = new Set<() => void>();
let consent = readConsent(), started = false, sdk: PostHog | undefined;
let loading: Promise<void> | undefined, userId: string | null = null, identified: string | null = null;
let identityReady = false;
let campaign: AnalyticsProperties = {}, entryCampaign: AnalyticsProperties = {};
let entryPage = "", page = "", hub: string | undefined;
let vercelStarted = false;
let vercelClient: Promise<typeof import("@vercel/analytics")> | undefined;
let consentRevision = 0;
type EventOptions = { uuid?: string; timestamp?: Date };
let pending: { event: AnalyticsEvent; properties: AnalyticsProperties; options?: EventOptions }[] = [];

function readConsent(): Consent {
  try {
    const record = JSON.parse(localStorage.getItem(CONSENT_KEY) ?? "null");
    if (record?.version === consentVersion && ["accepted", "declined"].includes(record.choice)) return record.choice;
  } catch {}
  return "pending";
}
export const getAnalyticsConsent = () => consent;
export function subscribeAnalyticsConsent(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Strip SDK metadata too: no form text, raw URLs, referrers, person properties or IPs. */
export function sanitiseAnalyticsEvent(event: CaptureResult | null): CaptureResult | null {
  if (!event || consent !== "accepted" || ![...analyticsEvents, "$identify"].includes(event.event as AnalyticsEvent)) return null;
  const original = event.properties ?? {};
  const properties: Record<string, unknown> = { ...analyticsProperties(original), $ip: "0.0.0.0", $geoip_disable: true };
  for (const key of ["token", "distinct_id", "$device_id", "$anon_distinct_id", "$user_id", "$session_id", "$window_id", "$lib", "$lib_version"]) {
    const value = original[key];
    if (typeof value === "string" && value.length <= 150 && !/@|https?:/i.test(value)) properties[key] = value;
  }
  for (const key of ["$is_identified", "$process_person_profile"]) if (typeof original[key] === "boolean") properties[key] = original[key];
  if (properties.page) {
    properties.$pathname = properties.page;
    properties.$current_url = location.origin + properties.page;
  }
  // Rebuild rather than spreading the SDK payload: $set/$set_once may be top-level.
  return { event: event.event, properties, ...(typeof event.uuid === "string" && /^[a-f0-9-]{36}$/i.test(event.uuid) ? { uuid: event.uuid } : {}), ...(event.timestamp ? { timestamp: event.timestamp } : {}) } as CaptureResult;
}

function identify() {
  if (!sdk || consent !== "accepted" || !identityReady) return;
  if (userId === identified) return;
  if (identified) sdk.reset(true);
  identified = userId;
  if (userId) sdk.identify(userId); // Only the opaque Supabase user id, never user metadata.
}
export function setAnalyticsUser(id: string | null) {
  identityReady = true;
  userId = id && /^[a-f0-9-]{36}$/i.test(id) ? id : null;
  identify();
}
function updateCampaign() {
  if (campaign.landing_page) return;
  const source = referral("", typeof document === "undefined" ? "" : document.referrer);
  const tags = entryCampaign.utm_source ? {} : source;
  if (!entryCampaign.utm_source && !source.utm_source) {
    try {
      const previous = analyticsProperties(JSON.parse(sessionStorage.getItem(CAMPAIGN_KEY) ?? "{}"));
      if (previous.landing_page) campaign = previous;
    } catch { /* Storage may be unavailable. */ }
  }
  if (!campaign.landing_page) {
    const evidence = entryCampaign.utm_source
      ? entryCampaign.utm_source === source.utm_source ? "both" : "tag"
      : source.utm_source ? "referrer" : "unknown";
    campaign = { utm_source: "unknown", ...tags, ...entryCampaign, source_evidence: evidence,
      landing_page: entryPage || landingPage(surface()) };
  }
  try { sessionStorage.setItem(CAMPAIGN_KEY, JSON.stringify(campaign)); } catch {}
}
async function start() {
  if (sdk || loading || consent !== "accepted") return loading;
  const key = import.meta.env.VITE_POSTHOG_KEY, host = import.meta.env.VITE_POSTHOG_HOST;
  if (!key || !host || !/^https:\/\/(eu|us)\.i\.posthog\.com\/?$/.test(host)) return;
  loading = import("posthog-js/dist/module.slim").then(({ default: posthog }) => {
    if (consent !== "accepted") return;
    sdk = posthog.init(key, {
      api_host: host,
      persistence: "localStorage",
      person_profiles: "identified_only",
      // Page views are automatic below, with the exact page_view name and no raw URL.
      capture_pageview: false,
      capture_pageleave: false,
      autocapture: false,
      disable_session_recording: true,
      session_recording: { maskAllInputs: true, maskTextSelector: "*", maskAllElementAttributes: true },
      mask_all_text: true,
      mask_all_element_attributes: true,
      disable_surveys: true,
      enable_heatmaps: false,
      capture_dead_clicks: false,
      capture_performance: false,
      capture_exceptions: false,
      advanced_disable_flags: true,
      advanced_disable_toolbar_metrics: true,
      disable_external_dependency_loading: true,
      save_campaign_params: false,
      save_referrer: false,
      custom_blocked_useragents: [],
      before_send: sanitiseAnalyticsEvent,
    });
    identified = sdk?.get_property("$user_id") ?? null;
    sdk?.opt_in_capturing({ captureEventName: false });
    identify();
    const queued = pending;
    pending = [];
    for (const item of queued) send(item.event, item.properties, item.options);
  }).catch(() => { pending = []; }).finally(() => { loading = undefined; });
  return loading;
}

export function setAnalyticsConsent(choice: Exclude<Consent, "pending">) {
  if (choice === consent) return;
  consent = choice;
  consentRevision += 1;
  try { localStorage.setItem(CONSENT_KEY, JSON.stringify({ version: consentVersion, choice, at: new Date().toISOString() })); } catch {}
  if (choice === "declined") {
    pending = [];
    sdk?.opt_out_capturing(); // Discards buffered events and clears SDK persistence.
    identified = null;
    campaign = {};
    entryCampaign = {};
    try { sessionStorage.removeItem(CAMPAIGN_KEY); } catch {}
  } else {
    sdk?.opt_in_capturing({ captureEventName: false });
    identify();
    page = "";
    hub = undefined;
    recordPage();
    void start();
  }
  listeners.forEach((listener) => listener());
}

function send(event: AnalyticsEvent, properties: AnalyticsProperties, options?: EventOptions) {
  if (event === "checkout_started") sdk?.capture(event, properties, { ...options, transport: "sendBeacon", send_instantly: true });
  else if (options) sdk?.capture(event, properties, options);
  else sdk?.capture(event, properties);
}
let surface = () => location.pathname;
export function track(event: AnalyticsEvent, properties: AnalyticsProperties = {}, options?: EventOptions) {
  if (consent !== "accepted") return;
  updateCampaign();
  const safe = analyticsProperties({ ...campaign, page: analyticsPage(surface()), ...properties });
  if (sdk) send(event, safe, options);
  else if (import.meta.env.VITE_POSTHOG_KEY && pending.length < 40) {
    pending.push({ event, properties: safe, options });
    void start();
  }
}
export function trackCheckoutCompleted(properties: AnalyticsProperties, receipt: string, occurredAt?: string) {
  if (consent !== "accepted" || !/^[a-f0-9]{64}$/.test(receipt)) return;
  const key = `ezjobs.analytics-checkout.${receipt}`;
  try { if (localStorage.getItem(key)) return; } catch {}
  const timestamp = occurredAt ? new Date(occurredAt) : undefined;
  track("checkout_completed", properties, { uuid: analyticsUuid(receipt), ...(timestamp && Number.isFinite(timestamp.getTime()) ? { timestamp } : {}) });
  try { localStorage.setItem(key, "sent"); } catch {}
}
export function trackRole(event: "role_opened" | "role_saved" | "locked_role_clicked", job: Job, company?: Company) {
  track(event, { hub: company?.city, company: company?.name, company_id: company?.canonicalId ?? job.companyId, role_id: job.id, role_title: job.title });
}
function recordPage() {
  if (consent !== "accepted") return;
  const path = analyticsPage(surface());
  // Compare the actual route locally, including navigation between two
  // previews. Never send arbitrary path segments, query strings or hashes.
  if (surface() !== page) {
    page = surface();
    void recordVercelPage(path);
    track("page_view", { page: path });
  }
}
async function recordVercelPage(path: string) {
  const environment = import.meta.env.VITE_VERCEL_ENV;
  if (environment !== "production" && environment !== "preview") return;
  const revision = consentRevision;
  vercelClient ??= import("@vercel/analytics");
  const client = await vercelClient.catch(() => undefined);
  if (!client || revision !== consentRevision) return;
  if (!vercelStarted) {
    client.inject({
      mode: "production",
      disableAutoTrack: true,
      beforeSend(event) {
        if (consent !== "accepted" || event.type !== "pageview") return null;
        const url = new URL(event.url, location.origin);
        return { type: "pageview", url: location.origin + analyticsPage(url.pathname) };
      },
    });
    vercelStarted = true;
  }
  client.pageview({ path });
}
/** Hub means the selected city catalogue, not the visitor's location or map coordinates. */
export function trackHub(id: string) {
  if (consent !== "accepted" || id === hub) return;
  hub = id;
  track("hub_viewed", { hub: id });
}

/** Called once by each document's entry point, outside React StrictMode. */
export function initialiseAnalytics(readPath = surface) {
  if (started) return;
  surface = readPath;
  started = true;
  entryPage = landingPage(surface());
  entryCampaign = referral(location.search, "");
  // Listen only to navigation. Map pan, filters and history.replaceState remain untouched.
  window.addEventListener("popstate", () => { recordPage(); if (surface() !== "/map") hub = undefined; });
  window.addEventListener("storage", (event) => {
    if (event.key !== CONSENT_KEY) return;
    const next = readConsent();
    if (next !== consent) setAnalyticsConsent(next === "accepted" ? "accepted" : "declined");
  });
  if (consent === "accepted") { recordPage(); void start(); }
}
