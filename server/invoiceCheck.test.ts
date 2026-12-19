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

it("denies invoice access before querying any billing records", async () => {
  vi.mocked(userRpc).mockResolvedValue(false);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler(
    { method: "GET", url: "/api/admin?view=invoices" } as IncomingMessage,
    res as unknown as ServerResponse,
  );
  expect(res.statusCode).toBe(403);
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(serviceRpc).not.toHaveBeenCalled();
});

it("reads the legacy invoice once and returns only a summary", async () => {
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  vi.stubEnv("STRIPE_MERCHANT", "fabric");
  vi.stubEnv("STRIPE_LEGACY_CUSTOMER", row.stripe_customer_id);
  vi.mocked(serviceRpc).mockResolvedValue([row]);
  const get = vi.fn().mockResolvedValue(Response.json(invoice));
  vi.stubGlobal("fetch", get);
  const report = await invoiceCheck();
  expect(get).toHaveBeenCalledExactlyOnceWith(
    "https://api.stripe.com/v1/invoices/in_sample",
    expect.objectContaining({ method: "GET" }),
  );
  expect(report).toEqual({ checkedAt: expect.any(String), matched: 1, different: 0, unavailable: 0, total: 1 });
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
    .mockRejectedValueOnce(Error("timeout"));
  vi.stubGlobal("fetch", get);
  expect(await invoiceCheck()).toMatchObject({ unavailable: 1 });
  expect(get).not.toHaveBeenCalled();
  vi.stubEnv("STRIPE_SECRET_KEY", "sk_live_fixture");
  vi.mocked(serviceRpc).mockResolvedValue([row, row, row, row]);
  expect(await invoiceCheck()).toMatchObject({ matched: 0, different: 3, unavailable: 1 });
});
