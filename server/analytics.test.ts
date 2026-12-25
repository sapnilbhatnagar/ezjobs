import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { checkoutAnalytics, captureSubscriptionCancelled } from "./analytics";
import { serviceRpc } from "./serviceRpc";
vi.mock("./serviceRpc.ts", () => ({ serviceRpc: vi.fn() }));
const user = "10000000-0000-4000-8000-000000000001";
const subscription = { id: "sub_synthetic", metadata: { user_id: user, email: "private@example.com" }, canceled_at: 1794000000, cancel_at_period_end: true, items: { data: [{ price: { lookup_key: "ezjobs_monthly", unit_amount: 1199, currency: "gbp" } }] } };
beforeEach(() => {
  vi.clearAllMocks(); vi.stubEnv("VITE_POSTHOG_KEY", "public-project-token"); vi.stubEnv("VITE_POSTHOG_HOST", "https://eu.i.posthog.com");
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("verified billing analytics", () => {
  it("requires a completed paid GBP checkout, returns the discounted total and no Stripe/contact details", () => {
    const session = { id: "cs_live_synthetic", livemode: true, status: "complete", payment_status: "paid", currency: "gbp", amount_total: 959, customer_details: { email: "private@example.com", name: "Private Person" } };
    expect(checkoutAnalytics(session, "monthly")).toMatchObject({ plan: "month", price: 9.59, currency: "GBP", receipt: expect.stringMatching(/^[a-f0-9]{64}$/) });
    for (const change of [{ livemode: false }, { amount_total: 0 }, { payment_status: "no_payment_required" }, { status: "open" }, { payment_status: "unpaid" }, { currency: "usd" }, { amount_total: -1 }, { amount_total: undefined }]) expect(checkoutAnalytics({ ...session, ...change }, "monthly")).toBeNull();
    expect(checkoutAnalytics(session, "unknown")).toBeNull();
    expect(JSON.stringify(checkoutAnalytics(session, "monthly"))).not.toMatch(/private|cs_test|customer/);
  });
  it.each([false, "false", null])("sends no cancellation event without recorded account consent (%j)", async (result) => {
    vi.mocked(serviceRpc).mockResolvedValue(result); const fetch = vi.fn(); vi.stubGlobal("fetch", fetch);
    await captureSubscriptionCancelled(subscription, { type: "customer.subscription.deleted", id: "evt_synthetic" });
    expect(fetch).not.toHaveBeenCalled();
  });
  it("records confirmed cancellation with safe properties and a stable retry/scheduled-end deduplication id", async () => {
    vi.mocked(serviceRpc).mockResolvedValue(true); const fetch = vi.fn().mockResolvedValue(Response.json({ status: 1 })); vi.stubGlobal("fetch", fetch);
    await captureSubscriptionCancelled(subscription, { type: "customer.subscription.updated", id: "evt_schedule", data: { previous_attributes: { cancel_at_period_end: false } } });
    await captureSubscriptionCancelled(subscription, { type: "customer.subscription.deleted", id: "evt_end" });
    const events = fetch.mock.calls.map(([, init]) => JSON.parse(init.body));
    expect(events[0]).toMatchObject({ event: "subscription_cancelled", properties: { plan: "month", currency: "GBP", price: 11.99, distinct_id: user, $ip: "0.0.0.0", $geoip_disable: true } });
    expect(events[0].uuid).toMatch(/^[a-f0-9-]{36}$/);
    expect(events[0].uuid).toBe(events[1].uuid);
    expect(events[0].timestamp).toBe(events[1].timestamp);
    expect(JSON.stringify(events)).not.toMatch(/private|@|sub_synthetic|evt_schedule/);
    expect(serviceRpc).toHaveBeenCalledWith("ezjobs_analytics_consent", { p_user: user });
  });
  it("ignores unrelated subscription updates and retries a rejected ingestion after the billing mirror is safe", async () => {
    vi.mocked(serviceRpc).mockResolvedValue(true); const fetch = vi.fn().mockResolvedValue(new Response("", { status: 503 })); vi.stubGlobal("fetch", fetch);
    await captureSubscriptionCancelled(subscription, { type: "customer.subscription.updated", data: { previous_attributes: { status: "trialing" } } });
    expect(fetch).not.toHaveBeenCalled();
    await expect(captureSubscriptionCancelled(subscription, { type: "customer.subscription.deleted", id: "evt_synthetic" })).rejects.toThrow("billing_analytics_unavailable");
  });
});
