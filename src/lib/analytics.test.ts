import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { analyticsPage, analyticsProperties, campaignProperties } from "../../shared/analytics";
import { inject, pageview } from "@vercel/analytics";

const client = vi.hoisted(() => ({ init: vi.fn(), capture: vi.fn(), identify: vi.fn(), reset: vi.fn(), opt_in_capturing: vi.fn(), opt_out_capturing: vi.fn(), get_property: vi.fn() }));
vi.mock("posthog-js/dist/module.slim", () => ({ default: client }));
vi.mock("@vercel/analytics", () => ({ inject: vi.fn(), pageview: vi.fn() }));
const storage = () => {
  const data = new Map<string, string>();
  return { getItem: (key: string) => data.get(key) ?? null, setItem: (key: string, value: string) => data.set(key, value), removeItem: (key: string) => data.delete(key) };
};
beforeEach(() => {
  vi.resetModules(); vi.clearAllMocks();
  client.init.mockReturnValue(client); client.get_property.mockReturnValue(undefined);
  vi.stubGlobal("localStorage", storage()); vi.stubGlobal("sessionStorage", storage());
  vi.stubGlobal("location", { pathname: "/", origin: "https://www.ezjobs.company", search: "?utm_source=instagram&utm_medium=social&utm_campaign=london_launch&email=private@example.com#token", hash: "#access_token=secret" });
  vi.stubGlobal("window", new EventTarget());
  vi.stubEnv("VITE_POSTHOG_KEY", "test-project-token"); vi.stubEnv("VITE_POSTHOG_HOST", "https://eu.i.posthog.com");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
const settle = () => vi.dynamicImportSettled();

describe("consent-gated analytics", () => {
  it("attributes guide entries only to known public paths", async () => {
    const guide = "/guides/jobs-in-kings-cross";
    location.pathname = guide;
    const a = await import("./analytics");
    a.initialiseAnalytics();
    a.track("page_view");
    expect(client.capture).not.toHaveBeenCalled();
    a.setAnalyticsConsent("accepted");
    await settle();
    location.pathname = "/job/example";
    a.track("directory_preview");
    expect(client.capture).toHaveBeenCalledWith("directory_preview",
      expect.objectContaining({ landing_page: guide, page: "/job" }));
    for (const path of [guide + "?token=private", guide + "#notes", "/guides/private@example.com"])
      expect(analyticsProperties({ landing_page: path }).landing_page).toBe("/guides");
  });
  it("sends one Vercel page view per route after acceptance and stops on revocation", async () => {
    vi.stubEnv("VITE_VERCEL_ENV", "production");
    const a = await import("./analytics");
    a.initialiseAnalytics();
    window.dispatchEvent(new Event("popstate"));
    expect(inject).not.toHaveBeenCalled();
    expect(pageview).not.toHaveBeenCalled();

    a.setAnalyticsConsent("accepted");
    await settle();
    const options = vi.mocked(inject).mock.calls[0]?.[0];
    expect(options).toMatchObject({ disableAutoTrack: true });
    const event = { type: "pageview", url: `${location.origin}/map?q=private#secret` } as const;
    expect(options?.beforeSend?.(event)).toEqual({ type: "pageview", url: `${location.origin}/map` });

    location.pathname = "/map";
    window.dispatchEvent(new Event("popstate"));
    window.dispatchEvent(new Event("popstate"));
    await settle();
    expect(vi.mocked(pageview).mock.calls).toEqual([[{ path: "/" }], [{ path: "/map" }]]);

    a.setAnalyticsConsent("declined");
    location.pathname = "/tracker";
    window.dispatchEvent(new Event("popstate"));
    expect(pageview).toHaveBeenCalledTimes(2);
    expect(options?.beforeSend?.(event)).toBeNull();
    await settle();
  });
  it("never initialises or sends when pending or declined, including navigation and login", async () => {
    const a = await import("./analytics");
    a.initialiseAnalytics(); a.track("page_view"); a.trackHub("london");
    a.setAnalyticsUser("10000000-0000-4000-8000-000000000001");
    a.setAnalyticsConsent("declined"); window.dispatchEvent(new Event("popstate"));
    await settle();
    expect(client.init).not.toHaveBeenCalled(); expect(client.capture).not.toHaveBeenCalled(); expect(client.identify).not.toHaveBeenCalled();
    expect(JSON.parse(localStorage.getItem(a.CONSENT_KEY)!)).toMatchObject({ choice: "declined", version: 1 });
  });
  it("initialises exactly once, reports the accepted page with safe UTM tags, and ignores map query changes", async () => {
    location.search = "?utm_source=instagram&utm_medium=social&utm_campaign=london_launch&email=private@example.com";
    const a = await import("./analytics");
    a.initialiseAnalytics(); a.initialiseAnalytics(); a.setAnalyticsConsent("accepted");
    await settle();
    expect(client.init).toHaveBeenCalledTimes(1);
    expect(client.capture).toHaveBeenCalledWith("page_view", { page: "/", landing_page: "/", source_evidence: "tag", utm_source: "instagram", utm_medium: "social", utm_campaign: "london_launch" });
    location.pathname = "/map"; location.search = "?q=private@example.com&lat=51.51";
    window.dispatchEvent(new Event("popstate")); window.dispatchEvent(new Event("popstate"));
    a.trackHub("london"); a.trackHub("london");
    expect(client.capture.mock.calls.filter(([name]) => name === "page_view")).toHaveLength(2);
    expect(client.capture.mock.calls.filter(([name]) => name === "hub_viewed")).toHaveLength(1);
    expect(JSON.stringify(client.capture.mock.calls)).not.toContain("private@example.com");
    expect(client.init.mock.calls[0][1]).toMatchObject({ autocapture: false, capture_pageview: false, disable_session_recording: true, advanced_disable_flags: true, save_campaign_params: false, save_referrer: false });
  });
  it("links with only the account id, keeps the anonymous id for identify, and resets on logout/account switch", async () => {
    const a = await import("./analytics"); a.initialiseAnalytics(); a.setAnalyticsConsent("accepted"); await settle();
    const id = "10000000-0000-4000-8000-000000000001";
    a.setAnalyticsUser(id); a.setAnalyticsUser(id);
    expect(client.identify).toHaveBeenCalledExactlyOnceWith(id);
    a.setAnalyticsUser(null); expect(client.reset).toHaveBeenCalledExactlyOnceWith(true);
    a.setAnalyticsUser("private@example.com"); expect(client.identify).toHaveBeenCalledTimes(1);
  });
  it("drops unknown events and all personal SDK metadata while preserving anonymous account linking", async () => {
    const a = await import("./analytics"); a.setAnalyticsConsent("accepted"); await settle();
    const event = a.sanitiseAnalyticsEvent({ event: "$identify", properties: {
      distinct_id: "10000000-0000-4000-8000-000000000001", $anon_distinct_id: "anonymous-id", token: "public-project-token", $process_person_profile: true,
      email: "private@example.com", name: "Private Person", $set: { email: "private@example.com" }, $set_once: { $initial_current_url: "https://example.com/?email=private@example.com" },
      $current_url: "https://example.com/?access_token=secret", $referrer: "https://example.com/?email=private@example.com", $ip: "192.0.2.1", $elements: [{ text: "private text" }],
    }, $set: { email: "private@example.com" } } as any);
    expect(event).toEqual({ event: "$identify", properties: { distinct_id: "10000000-0000-4000-8000-000000000001", $anon_distinct_id: "anonymous-id", token: "public-project-token", $process_person_profile: true, $ip: "0.0.0.0", $geoip_disable: true } });
    expect(a.sanitiseAnalyticsEvent({ event: "$autocapture", properties: {} } as any)).toBeNull();
    a.setAnalyticsConsent("declined");
    expect(a.sanitiseAnalyticsEvent({ event: "page_view", properties: {} } as any)).toBeNull();
    expect(client.opt_out_capturing).toHaveBeenCalledTimes(1);
  });
  it("discards events during a consent/import race and allows a later opt-in", async () => {
    const a = await import("./analytics"); a.initialiseAnalytics();
    a.setAnalyticsConsent("accepted"); a.track("company_opened", { company: "Example Company" }); a.setAnalyticsConsent("declined"); await settle();
    expect(client.init).not.toHaveBeenCalled(); expect(client.capture).not.toHaveBeenCalled();
    a.setAnalyticsConsent("accepted"); await settle();
    expect(client.init).toHaveBeenCalledTimes(1);
    expect(client.capture.mock.calls.map(([name]) => name)).toEqual(["page_view"]);
  });
  it("deduplicates verified checkout receipts and does not remember declined purchases", async () => {
    const a = await import("./analytics"); const receipt = "a".repeat(64);
    a.trackCheckoutCompleted({ plan: "week", price: 1.99, currency: "GBP" }, receipt);
    a.setAnalyticsConsent("accepted"); await settle();
    a.trackCheckoutCompleted({ plan: "week", price: 1.99, currency: "GBP" }, receipt);
    a.trackCheckoutCompleted({ plan: "week", price: 1.99, currency: "GBP" }, receipt);
    expect(client.capture.mock.calls.filter(([name]) => name === "checkout_completed")).toHaveLength(1);
    expect(client.capture.mock.calls.find(([name]) => name === "checkout_completed")?.[1]).toMatchObject({ price: 1.99, plan: "week", currency: "GBP" });
    expect(client.capture.mock.calls.find(([name]) => name === "checkout_completed")?.[2]).toMatchObject({ uuid: expect.stringMatching(/^[a-f0-9-]{36}$/) });
  });
});

describe("analytics property contract", () => {
  it("drops free text, contact details, tokens, URL secrets and unknown properties", () => {
    expect(analyticsProperties({ query: "Private Person", email: "private@example.com", notes: "my notes", company: "Example Company", role_title: "Engineer", hub: "london", plan: "week", price: 3.99 })).toEqual({ company: "Example Company", role_title: "Engineer", hub: "london", plan: "week", price: 3.99 });
    expect(campaignProperties("?utm_source=private%40example.com&utm_medium=%2B44-7911-123456&utm_campaign=good-campaign&access_token=secret")).toEqual({ utm_campaign: "good-campaign" });
    expect(analyticsPage("/about")).toBe("/about");
    expect(analyticsPage("/about?private=1")).toBe("/other");
    expect(analyticsPage("/person/private@example.com")).toBe("/other");
  });
});

it.each([
  ["", "https://www.reddit.com/r/private", "reddit", "referrer"],
  ["", "https://out.reddit.com/private", "reddit", "referrer"],
  ["?utm_source=Reddit&utm_medium=social", "https://old.reddit.com/r/private", "reddit", "both"],
  ["", "https://reddit.com.example.org/private", "unknown", "unknown"],
  ["?utm_source=chatgpt.com", "", "chatgpt", "tag"],
  ["?utm_source=chatgpt", "https://chatgpt.com/c/private", "chatgpt", "both"],
  ["?utm_source=chatgpt", "https://bing.com/search?q=private", "chatgpt", "tag"],
  ["", "https://chatgpt.com/c/private", "chatgpt", "referrer"],
  ["", "https://claude.ai/chat/private", "claude", "referrer"],
  ["?utm_source=claude.ai", "", "claude", "tag"],
  ["", "https://claude.ai.example.org/chat/private", "unknown", "unknown"],
  ["", "https://www.google.nl/search?q=private", "google", "referrer"],
  ["", "https://www.google.de/search?q=private", "google", "referrer"],
  ["", "https://www.google.de.example.org/private", "unknown", "unknown"],
  ["", "https://www.perplexity.ai/search/private", "perplexity", "referrer"],
  ["?utm_source=Perplexity", "https://www.perplexity.ai/private", "perplexity", "both"],
  ["", "https://gemini.google.com/private", "gemini", "referrer"],
  ["", "https://copilot.microsoft.com/private", "copilot", "referrer"],
  ["", "https://www.google.co.uk/search?q=private", "google", "referrer"],
  ["", "https://bing.com/search?q=private", "bing", "referrer"],
  ["", "https://chatgpt.com.example.org/private", "unknown", "unknown"],
])("keeps consented attribution for %s %s without raw paths", async (query, referrer, source, evidence) => {
  location.pathname = "/jobs/united-kingdom/london/design";
  location.search = query;
  vi.stubGlobal("document", { referrer });
  const a = await import("./analytics");
  a.initialiseAnalytics();
  location.pathname = "/job/private";
  location.search = "";
  expect(sessionStorage.getItem("ezjobs.analytics-campaign.v1")).toBeNull();
  a.setAnalyticsConsent("accepted");
  await settle();
  a.track("role_saved");
  expect(client.capture).toHaveBeenCalledWith("role_saved", expect.objectContaining({
    page: "/job", landing_page: "/jobs/united-kingdom/london/design", utm_source: source, source_evidence: evidence,
  }));
  expect(JSON.stringify(client.capture.mock.calls)).not.toContain("private");
  if (source === "reddit") expect(client.capture).toHaveBeenCalledWith("role_saved",
    expect.objectContaining({ utm_medium: "social" }));
  expect(analyticsProperties({landing_page:"/jobs/private"})).toEqual({landing_page:"/jobs"});
  expect(analyticsProperties({source_evidence:referrer})).toEqual({});
});

it("preserves only approved markets and strips individual role identifiers", () => {
  const landing = (landing_page: string) => analyticsProperties({landing_page}).landing_page;
  expect(landing("/jobs/netherlands/amsterdam")).toBe("/jobs/netherlands/amsterdam");
  expect(landing("/jobs/germany?email=private")).toBe("/jobs");
  expect(landing("/job/private")).toBe("/job");
  expect(landing("/role/private-x0123456789ab")).toBe("/job");
});

it("records a map landing and a switch to the list without sending filters", async () => {
  location.hash = "";
  location.search = "?utm_source=bing";
  const a = await import("./analytics");
  a.initialiseAnalytics((await import("./cityAtlas")).workspacePath);
  a.setAnalyticsConsent("accepted");
  await settle();
  for (const search of ["?list=1", "?q=private"]) {
    location.search = search;
    window.dispatchEvent(new Event("popstate"));
  }
  const views = client.capture.mock.calls.filter(([event]) => event === "page_view").map(([, props]) => [props.page, props.landing_page]);
  expect(views).toEqual([["/map", "/map"], ["/", "/map"]]);
});
