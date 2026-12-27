import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/admin";
import { invoiceCheck } from "./invoiceCheck";
import { serviceRpc } from "./serviceRpc";
import { userRpc } from "./session";

vi.mock("./serviceRpc", () => ({ serviceRpc: vi.fn() }));
vi.mock("./session", () => ({
  sessionUser: async () => ({ authorization: "Bearer synthetic" }),
  userRpc: vi.fn(),
  sameOrigin: () => true,
}));
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.resetAllMocks();
});

const row = {
  invoice_id: "in_sample",
  amount_paid: 1199,
  currency: "gbp",
  subscription_id: "sub_sample",
  stripe_customer_id: "cus_sample",
};
const invoice = {
  id: row.invoice_id,
  status: "paid",
  amount_paid: 1199,
  currency: "gbp",
  livemode: true,
  customer: row.stripe_customer_id,
  parent: { subscription_details: { subscription: row.subscription_id } },
};

it.each([false, "false", null])("denies invoice access for an unconfirmed admin result %j", async (result) => {
  vi.mocked(userRpc).mockResolvedValue(result);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler(
    { method: "GET", url: "/api/admin?view=invoices" } as IncomingMessage,
    res as unknown as ServerResponse,
  );
  expect(res.statusCode).toBe(403);
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(serviceRpc).not.toHaveBeenCalled();
});

it("reads the current invoice with only Fabric and returns a summary", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", undefined);
  vi.stubEnv("STRIPE_MERCHANT", "fabric");
  vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", "rk_live_fixture");
  vi.mocked(serviceRpc).mockResolvedValue([row]);
  const get = vi.fn().mockResolvedValue(Response.json(invoice));
  vi.stubGlobal("fetch", get);
  const report = await invoiceCheck();
  expect(get).toHaveBeenCalledExactlyOnceWith(
    "https://api.stripe.com/v1/invoices/in_sample",
    expect.objectContaining({ method: "GET", headers: expect.objectContaining({ Authorization: "Bearer rk_live_fixture" }) }),
  );
  expect(report).toEqual({ checkedAt: expect.any(String), matched: 1, different: 0, unavailable: 0, total: 1 });
});

it("allows a confirmed admin to read offers with only the Fabric credential", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", undefined);
  vi.stubEnv("STRIPE_MERCHANT", "fabric");
  vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", "rk_live_fixture");
  vi.mocked(userRpc).mockResolvedValue(true);
  const get = vi.fn().mockResolvedValue(Response.json({ data: [] }));
  vi.stubGlobal("fetch", get);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler({ method: "GET", url: "/api/admin" } as IncomingMessage, res as unknown as ServerResponse);
  expect(res.statusCode).toBe(200);
  expect(get).toHaveBeenCalledExactlyOnceWith(expect.stringContaining("/v1/promotion_codes?"),
    expect.objectContaining({ method: "GET", headers: expect.objectContaining({ Authorization: "Bearer rk_live_fixture" }) }));
});

it("separates discrepancies from failed reads and refuses test credentials", async () => {
  vi.stubEnv("STRIPE_MERCHANT", "");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_test_fixture");
  vi.mocked(serviceRpc).mockResolvedValue([row]);
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ ...invoice, amount_paid: 99 }))
    .mockResolvedValueOnce(Response.json({ ...invoice, customer: "cus_another" }))
    .mockResolvedValueOnce(Response.json({ ...invoice, livemode: false }))
    .mockRejectedValueOnce(Error("timeout"))
    .mockResolvedValueOnce(Response.json({ error: { code: "resource_missing" } }, { status: 404 }));
  vi.stubGlobal("fetch", get);
  expect(await invoiceCheck()).toMatchObject({ unavailable: 1 });
  expect(get).not.toHaveBeenCalled();
  vi.stubEnv("STRIPE_MERCHANT", "fabric");
  vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", "rk_live_fixture");
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_old");
  vi.mocked(serviceRpc).mockResolvedValue([row, row, row, row, row]);
  expect(await invoiceCheck()).toMatchObject({ matched: 0, different: 3, unavailable: 2 });
  expect(get).toHaveBeenCalledTimes(5);
  for (const [, options] of get.mock.calls)
    expect(options.headers.Authorization).toBe("Bearer rk_live_fixture");
});

it("matches one-time passes against the paid Checkout session, never a subscription invoice", async () => {
  vi.stubEnv("STRIPE_MERCHANT", "fabric");
  vi.stubEnv("STRIPE_FABRIC_SECRET_KEY", "rk_live_fixture");
  const id = "cs_live_synthetic";
  const pass = { ...row, invoice_id: id, subscription_id: id, amount_paid: 3900 };
  const session = {
    id, mode: "payment", status: "complete", payment_status: "paid", livemode: true,
    customer: pass.stripe_customer_id, amount_total: 3900, currency: "gbp",
    client_reference_id: "owner", metadata: { app: "ezjobs", plan: "lifetime", user_id: "owner" },
  };
  vi.mocked(serviceRpc).mockResolvedValue([pass, pass, pass, { ...pass, subscription_id: "sub_other" }]);
  const get = vi.fn().mockResolvedValueOnce(Response.json(session))
    .mockResolvedValueOnce(Response.json({ ...session, customer: "cus_other" }))
    .mockResolvedValueOnce(Response.json({ ...session, payment_status: "unpaid" }));
  vi.stubGlobal("fetch", get);
  const report = await invoiceCheck();
  expect(get.mock.calls.map(([path]) => path)).toEqual(Array(3).fill("https://api.stripe.com/v1/checkout/sessions/" + id));
  expect(report).toMatchObject({ total: 4, matched: 1, different: 3, unavailable: 0 });
  expect(JSON.stringify(report)).not.toContain(id);
});
