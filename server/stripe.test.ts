import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";
import { stripe, stripeConfig, form, lifetimeRecord, paymentRecord, planFromLookupKey, subscriptionRecord, verifySignature } from "./stripe";

const sign = (payload: string, secret: string, t: number) =>
  `t=${t},v1=${createHmac("sha256", secret).update(`${t}.${payload}`).digest("hex")}`;

describe("Stripe webhook signatures", () => {
  const now = 1_790_000_000;
  it("accepts a fresh signature from any configured secret", () => {
    const header = sign("{}", "whsec_b", now);
    expect(verifySignature("{}", header, ["whsec_a", "whsec_b"], 300, now)).toBe(true);
  });
  it("rejects tampering, stale timestamps and missing headers", () => {
    expect(verifySignature("{\"x\":1}", sign("{}", "whsec_a", now), ["whsec_a"], 300, now)).toBe(false);
    expect(verifySignature("{}", sign("{}", "whsec_a", now - 301), ["whsec_a"], 300, now)).toBe(false);
    expect(verifySignature("{}", "t=" + now + ",v1=" + "é".repeat(64), ["whsec_a"], 300, now)).toBe(false);
    expect(verifySignature("{}", undefined, ["whsec_a"], 300, now)).toBe(false);
    expect(verifySignature("{}", sign("{}", "whsec_a", now), [], 300, now)).toBe(false);
  });
});

describe("Stripe records", () => {
  it("encodes nested parameters the way the API expects", () => {
    expect(form({ line_items: [{ price: "p", quantity: 1 }], metadata: { user_id: "u" }, skip: undefined }).toString()).toBe(
      "line_items%5B0%5D%5Bprice%5D=p&line_items%5B0%5D%5Bquantity%5D=1&metadata%5Buser_id%5D=u",
    );
  });
  it("reads the plan and the item-level period end", () => {
    expect(planFromLookupKey("ezjobs_quarterly")).toBe("quarterly");
    expect(planFromLookupKey("other")).toBeNull();
    expect(planFromLookupKey("monthly")).toBeNull();
    expect(planFromLookupKey("ezpost_pro_monthly")).toBeNull();
    const record = subscriptionRecord({
      id: "sub_1", customer: "cus_1", status: "active", livemode: false, metadata: { user_id: "u" },
      items: { data: [{ current_period_end: 123, price: { lookup_key: "ezjobs_weekly", unit_amount: 399, currency: "gbp" } }] },
    });
    expect(record).toMatchObject({ plan: "weekly", amount: 399, current_period_end: 123, user_id: "u", cancel_at_period_end: false });
  });
  it("records the amount actually paid after discounts", () => {
    expect(
      paymentRecord({
        id: "in_1", customer: "cus_1", amount_paid: 959, currency: "gbp", livemode: true,
        total_discount_amounts: [{ amount: 240 }], status_transitions: { paid_at: 9 },
        parent: { subscription_details: { subscription: "sub_1", metadata: { user_id: "u" } } },
      }),
    ).toMatchObject({ amount_paid: 959, discount: 240, subscription: "sub_1", user_id: "u", paid_at: 9 });
  });
});

describe("The lifetime pass", () => {
  const session = { id: "cs_live_1", mode: "payment", status: "complete", payment_status: "paid", currency: "gbp", livemode: true, created: 9, customer: "cus_1", client_reference_id: "u", amount_subtotal: 3900, amount_total: 3400, total_details: { amount_discount: 500 }, metadata: { user_id: "u", plan: "lifetime", app: "ezjobs" } };
  it("opens access without a renewal and records what was paid", () => {
    const { access, payment } = lifetimeRecord(session)!;
    expect(access).toMatchObject({ id: "cs_live_1", user_id: "u", plan: "lifetime", status: "active", cancel_at_period_end: true, livemode: true });
    expect(access.current_period_end).toBeGreaterThan(Date.UTC(2100, 0) / 1000);
    expect(payment).toMatchObject({ id: "cs_live_1", subscription: "cs_live_1", amount_paid: 3400, discount: 500, paid_at: 9 });
  });
  it("ignores unpaid sessions, other products on the account and a session whose owner does not match", () => {
    for (const change of [{ payment_status: "unpaid" }, { status: "open" }, { mode: "subscription" }, { currency: "usd" }, { client_reference_id: "other" }, { metadata: { ...session.metadata, app: "other" } }, { metadata: { ...session.metadata, plan: "monthly" } }])
      expect(lifetimeRecord({ ...session, ...change })).toBeNull();
  });
});

describe("Stripe account selection", () => {
  it("requires a single restricted Fabric key and never sends legacy or test credentials in production", async () => {
    const request = vi.fn().mockResolvedValue(Response.json({ data: [] }));
    try {
      vi.stubGlobal("fetch", request);
      vi.stubEnv("VERCEL_ENV", "production");
      vi.stubEnv("STRIPE_MERCHANT", "fabric");
      vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_old");
      vi.stubEnv("STRIPE_WEBHOOK_SECRET", "whsec_old");
      const sample = "rk_live_synthetic";
      for (const value of ["", sample + sample, "sk_live_synthetic", "rk_test_synthetic"]) {
        vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", value);
        await expect(stripe("GET", "prices")).rejects.toThrow("stripe_not_configured");
      }
      vi.stubEnv("STRIPE_MERCHANT", "");
      vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_synthetic");
      await expect(stripe("GET", "prices")).rejects.toThrow("stripe_not_configured");
      expect(request).not.toHaveBeenCalled();
      vi.stubEnv("STRIPE_MERCHANT", "fabric");
      vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", sample);
      expect(stripeConfig().webhookSecret).toBeUndefined();
      await stripe("GET", "prices");
      expect(request).toHaveBeenCalledExactlyOnceWith("https://api.stripe.com/v1/prices",
        expect.objectContaining({ headers: expect.objectContaining({ Authorization: "Bearer " + sample }) }));
    } finally {
      vi.unstubAllEnvs();
      vi.unstubAllGlobals();
    }
  });
});
