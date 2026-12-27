import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { createHmac } from "node:crypto";
import billing from "../api/billing";
import webhook from "../api/stripe-webhook";
import { stripe } from "./stripe";
import { serviceRpc } from "./serviceRpc";
import { sessionUser, userRpc } from "./session";
vi.mock("./serviceRpc.ts", () => ({ serviceRpc: vi.fn() }));
vi.mock("./stripe.ts", async (actual) => ({ ...await actual(), stripe: vi.fn() }));
vi.mock("./session.ts", async (actual) => ({ ...await actual(), sessionUser: vi.fn(), userRpc: vi.fn() }));
const owner = "10000000-0000-4000-8000-000000000001";
const sub = { id: "sub_synthetic", customer: "cus_synthetic", metadata: { user_id: owner }, status: "active", created: 1794000000, cancel_at_period_end: true, canceled_at: 1794000200, items: { data: [{ price: { lookup_key: "ezjobs_weekly", unit_amount: 399, currency: "gbp" } }] } };
function response() {
  return { statusCode: 200, body: "", setHeader() {}, end(value: string) { this.body = value; } };
}
beforeEach(() => {
  vi.clearAllMocks();
  for (const [key, value] of Object.entries({ STRIPE_SECRET_KEY: "sk_test_synthetic", STRIPE_WEBHOOK_SECRET: "whsec_synthetic", SUPABASE_SECRET_KEY: "server-synthetic", VITE_POSTHOG_KEY: "public-project-token", VITE_POSTHOG_HOST: "https://eu.i.posthog.com" })) vi.stubEnv(key, value);
  vi.mocked(sessionUser).mockResolvedValue({ id: owner, email: "private@example.invalid", authorization: "Bearer synthetic" });
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("billing analytics trust boundaries", () => {
  it("refuses another user's checkout before returning any conversion properties", async () => {
    vi.mocked(stripe).mockResolvedValue({ id: "cs_test_0123456789", client_reference_id: "another-user", status: "complete", payment_status: "paid", currency: "gbp", amount_total: 399, subscription: sub });
    const res = response();
    await billing({ method: "POST", headers: { "content-type": "application/json" }, body: { action: "sync", session_id: "cs_test_0123456789" } } as unknown as IncomingMessage, res as unknown as ServerResponse);
    expect(res.statusCode).toBe(403); expect(JSON.parse(res.body).analytics).toBeUndefined();
    expect(serviceRpc).not.toHaveBeenCalled();
  });
  it("returns only verified plan, discounted GBP total and an opaque receipt, without customer/card data", async () => {
    vi.mocked(stripe).mockResolvedValue({ id: "cs_test_0123456789", livemode: true, client_reference_id: owner, status: "complete", payment_status: "paid", currency: "gbp", amount_total: 299, subscription: sub, customer_details: { email: "private@example.invalid", name: "Private Person" }, payment_method: { card: { last4: "4242" } } });
    const res = response();
    await billing({ method: "POST", headers: { "content-type": "application/json" }, body: { action: "sync", session_id: "cs_test_0123456789" } } as unknown as IncomingMessage, res as unknown as ServerResponse);
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).analytics).toMatchObject({ plan: "week", price: 2.99, currency: "GBP", occurred_at: "2026-11-06T21:20:00.000Z", receipt: expect.stringMatching(/^[a-f0-9]{64}$/) });
    expect(JSON.parse(res.body).return_key).toMatch(/^[a-f0-9]{64}$/);
    expect(res.body).not.toMatch(/private|Private|4242|cus_synthetic/);
  });
  it("requires a valid Stripe signature before cancellation analytics can be sent", async () => {
    const fetch = vi.fn().mockResolvedValue(Response.json({ status: 1 })); vi.stubGlobal("fetch", fetch);
    vi.mocked(stripe).mockResolvedValue(sub); vi.mocked(serviceRpc).mockImplementation(async (name) => name === "ezjobs_analytics_consent");
    const payload = JSON.stringify({ id: "evt_synthetic", type: "customer.subscription.updated", data: { object: sub, previous_attributes: { cancel_at_period_end: false } } });
    const req = (signature: string) => ({ method: "POST", headers: { "stripe-signature": signature }, async *[Symbol.asyncIterator]() { yield Buffer.from(payload); } }) as unknown as IncomingMessage;
    const rejected = response(); await webhook(req("invalid"), rejected as unknown as ServerResponse);
    expect(rejected.statusCode).toBe(400); expect(stripe).not.toHaveBeenCalled(); expect(fetch).not.toHaveBeenCalled();
    const now = Math.floor(Date.now() / 1000), signature = createHmac("sha256", "whsec_synthetic").update(`${now}.${payload}`).digest("hex");
    const accepted = response(); await webhook(req(`t=${now},v1=${signature}`), accepted as unknown as ServerResponse);
    expect(accepted.statusCode).toBe(200);
    expect(serviceRpc).toHaveBeenCalledWith("ezjobs_billing_sync_subscription", { p: expect.objectContaining({ user_id: owner }) });
    expect(JSON.parse(fetch.mock.calls[0][1].body)).toMatchObject({ event: "subscription_cancelled", properties: { distinct_id: owner, plan: "week" } });
  });
});

function fabricOnly() {
  vi.stubEnv("STRIPE_MERCHANT", "fabric");
  vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", "rk_live_synthetic");
  vi.stubEnv("STRIPE_DIRECT_WEBHOOK_SECRET", "whsec_direct");
  vi.stubEnv("STRIPE_EZJOBS_PORTAL_CONFIGURATION", "bpc_fabric");
  vi.stubEnv("STRIPE_WEBHOOK_SECRET", undefined);
  vi.stubEnv("STRIPE_SECRET_KEY", undefined);
}

describe("Fabric checkout", () => {
  beforeEach(() => {
    fabricOnly();
    vi.mocked(userRpc).mockResolvedValue({ admin: false, active: false, plan: null });
  });

  async function checkout(plan = "weekly") {
    const res = response();
    await billing({
      method: "POST", headers: { "content-type": "application/json" },
      body: { action: "checkout", plan },
    } as unknown as IncomingMessage, res as unknown as ServerResponse);
    return { status: res.statusCode, ...JSON.parse(res.body) };
  }

  it.each(["STRIPE_FABRIC_SECRET_KEY", "STRIPE_DIRECT_WEBHOOK_SECRET", "STRIPE_EZJOBS_PORTAL_CONFIGURATION"])(
    "stops before creating a customer or session without %s", async (missing) => {
      vi.stubEnv(missing, undefined);
      vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_old");
      vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_old");
      expect((await checkout()).status).toBe(503);
      expect(stripe).not.toHaveBeenCalled();
      expect(serviceRpc).not.toHaveBeenCalled();
    },
  );

  it("uses the live customer mapping and the EzJobs price with only the Fabric key", async () => {
    vi.mocked(serviceRpc).mockResolvedValue(null);
    vi.mocked(stripe)
      .mockResolvedValueOnce({ id: sub.customer })
      .mockResolvedValueOnce({ data: [{ id: "price_weekly" }] })
      .mockResolvedValueOnce({ id: "cs_live_fixture", url: "https://checkout.stripe.com/test" });
    expect(await checkout()).toMatchObject({ status: 200, url: "https://checkout.stripe.com/test" });
    expect(serviceRpc).toHaveBeenCalledWith("ezjobs_billing_link_customer",
      { p_user: owner, p_customer: sub.customer, p_livemode: true });
    expect(stripe).toHaveBeenCalledWith("GET", "prices", { lookup_keys: ["ezjobs_weekly"], active: true, limit: 1 });
    expect(stripe).toHaveBeenCalledWith("POST", "checkout/sessions", expect.objectContaining({
      mode: "subscription", customer: sub.customer, client_reference_id: owner,
      line_items: [{ price: "price_weekly", quantity: 1 }],
    }));
  });

  it.each(["not_started", "active"])("protects a %s subscription schedule against duplicate checkout", async (status) => {
    vi.mocked(serviceRpc).mockResolvedValue(sub.customer);
    vi.mocked(stripe)
      .mockResolvedValueOnce({ data: [{ status }] })
      .mockResolvedValueOnce({ url: "https://billing.stripe.com/test" });
    expect(await checkout()).toMatchObject({ status: 200, portal: true });
    expect(vi.mocked(stripe).mock.calls.map(([, path]) => path)).toEqual(["subscription_schedules", "billing_portal/sessions"]);
  });
});

it("opens the Fabric portal for the migrated customer", async () => {
  fabricOnly();
  vi.mocked(serviceRpc).mockResolvedValue(sub.customer);
  vi.mocked(stripe).mockResolvedValue({ url: "https://billing.stripe.com/test" });
  const res = response();
  await billing({ method: "POST", headers: { "content-type": "application/json" }, body: { action: "portal" } } as unknown as IncomingMessage, res as unknown as ServerResponse);
  expect(res.statusCode).toBe(200);
  expect(stripe).toHaveBeenCalledWith("POST", "billing_portal/sessions",
    expect.objectContaining({ customer: sub.customer, configuration: "bpc_fabric" }));
});

async function directDelivery(type: string, object: unknown, secret = "whsec_direct", live = true, account?: string) {
  fabricOnly();
  if (secret === "whsec_synthetic") vi.stubEnv("STRIPE_WEBHOOK_SECRET", secret);
  const payload = JSON.stringify({ livemode: live, type, account, data: { object } });
  const now = Math.floor(Date.now() / 1000);
  const signature = createHmac("sha256", secret).update(now + "." + payload).digest("hex");
  const res = response();
  await webhook({
    method: "POST", headers: { "stripe-signature": "t=" + now + ",v1=" + signature },
    async *[Symbol.asyncIterator]() { yield Buffer.from(payload); },
  } as unknown as IncomingMessage, res as unknown as ServerResponse);
  return res.statusCode;
}

it("rejects retired router signatures and sandbox deliveries", async () => {
  expect(await directDelivery("customer.subscription.updated", sub, "retired")).toBe(400);
  expect(await directDelivery("customer.subscription.updated", sub, "whsec_synthetic")).toBe(400);
  expect(await directDelivery("customer.subscription.updated", sub, "whsec_direct", false)).toBe(400);
  expect(await directDelivery("customer.subscription.updated", sub, "whsec_direct", true, "acct_other")).toBe(400);
  expect(stripe).not.toHaveBeenCalled();
  expect(serviceRpc).not.toHaveBeenCalled();
});

it.each([
  ["invoice.finalized", { customer: sub.customer }],
  ["customer.subscription.updated", { ...sub, items: { data: [{ price: { lookup_key: "ezpost_pro_monthly" } }] } }],
  ["checkout.session.completed", { mode: "subscription", payment_status: "paid", subscription: sub.id, metadata: { workspace_id: "other" } }],
  ["invoice.paid", { parent: { subscription_details: { subscription: sub.id, metadata: { workspace_id: "other" } } } }],
])("ignores unrelated direct %s events before fetching customer data", async (type, object) => {
  expect(await directDelivery(type, object)).toBe(200);
  expect(stripe).not.toHaveBeenCalled();
  expect(serviceRpc).not.toHaveBeenCalled();
});

it.each([
  ["checkout.session.completed", { mode: "subscription", payment_status: "paid", subscription: sub.id,
    client_reference_id: owner, metadata: { user_id: owner, plan: "weekly" } }, "ezjobs_billing_sync_subscription"],
  ["invoice.paid", { id: "in_synthetic", customer: sub.customer, amount_paid: 399, currency: "gbp",
    parent: { subscription_details: { subscription: sub.id, metadata: { user_id: owner, plan: "weekly" } } } }, "ezjobs_billing_record_payment"],
])("processes signed direct EzJobs %s using the verified subscription", async (type, object, rpc) => {
  vi.mocked(stripe).mockResolvedValue(sub);
  expect(await directDelivery(type, object)).toBe(200);
  expect(stripe).toHaveBeenCalledWith("GET", "subscriptions/" + sub.id);
  expect(serviceRpc).toHaveBeenCalledWith(rpc, { p: expect.objectContaining({ user_id: owner, customer: sub.customer }) });
});

describe("buying the lifetime pass", () => {
  const free = { admin: false, active: false, plan: null, cancel_at_period_end: false };
  async function choose(entitlement: Record<string, unknown>, sold = 3, at = "2027-01-05T09:00:00Z") {
    vi.useFakeTimers({ now: new Date(at), toFake: ["Date"] });
    try {
      vi.mocked(userRpc).mockResolvedValue({ ...free, ...entitlement });
      vi.mocked(serviceRpc).mockImplementation(async (name) => (name === "ezjobs_lifetime_sold" ? sold : "cus_synthetic"));
      vi.mocked(stripe).mockImplementation(async (_method, path) => (path === "prices" ? { data: [{ id: "price_lifetime" }] } : { id: "cs_live_1", url: "https://checkout.stripe.com/x" }));
      const res = response();
      await billing({ method: "POST", headers: { "content-type": "application/json" }, body: { action: "checkout", plan: "lifetime" } } as unknown as IncomingMessage, res as unknown as ServerResponse);
      return { status: res.statusCode, body: JSON.parse(res.body), sent: vi.mocked(stripe).mock.calls.find((call) => call[1] === "checkout/sessions")?.[2] as Record<string, unknown> | undefined };
    } finally { vi.useRealTimers(); }
  }
  it("takes one payment and names the product, plan and owner", async () => {
    const { status, body, sent } = await choose({});
    expect(status).toBe(200); expect(body.url).toContain("checkout.stripe.com");
    expect(sent).toMatchObject({ mode: "payment", client_reference_id: owner, line_items: [{ price: "price_lifetime", quantity: 1 }], metadata: { user_id: owner, plan: "lifetime", app: "ezjobs" } });
    expect(sent).not.toHaveProperty("subscription_data");
  });
  it("stops at the number sold and at the closing date", async () => {
    for (const { status, sent } of [await choose({}, 100), await choose({}, 0, "2027-02-01T00:00:00Z")]) { expect(status).toBe(409); expect(sent).toBeUndefined(); }
  });
  it("never sells it beside a pass that still renews, or twice", async () => {
    expect((await choose({ active: true, plan: "monthly" })).body.error).toContain("Cancel your current pass");
    expect((await choose({ active: true, plan: "lifetime", cancel_at_period_end: true })).status).toBe(409);
    expect((await choose({ active: true, plan: "monthly", cancel_at_period_end: true })).status).toBe(200);
  });
  it("opens access and records the payment from the signed event alone", async () => {
    const paid = { id: "cs_live_1", mode: "payment", status: "complete", payment_status: "paid", currency: "gbp", livemode: true, created: 9, customer: "cus_1", client_reference_id: owner, amount_subtotal: 3900, amount_total: 3900, metadata: { user_id: owner, plan: "lifetime", app: "ezjobs" } };
    expect(await directDelivery("checkout.session.completed", paid)).toBe(200);
    expect(serviceRpc).toHaveBeenCalledWith("ezjobs_billing_sync_subscription", { p: expect.objectContaining({ id: "cs_live_1", plan: "lifetime", user_id: owner }) });
    expect(serviceRpc).toHaveBeenCalledWith("ezjobs_billing_record_payment", { p: expect.objectContaining({ id: "cs_live_1", amount_paid: 3900, user_id: owner }) });
    vi.mocked(serviceRpc).mockClear();
    expect(await directDelivery("checkout.session.completed", { ...paid, metadata: { ...paid.metadata, app: "other" } })).toBe(200);
    expect(serviceRpc).not.toHaveBeenCalled();
  });
});
