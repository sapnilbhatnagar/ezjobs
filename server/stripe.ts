import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import type { IncomingMessage } from "node:http";

// A deliberately small Stripe REST client. The functions only need a handful of
// endpoints, and fetch keeps the server bundle free of a large SDK.
export const STRIPE_VERSION = "2026-08-26.dahlia";

export const PLANS = {
  weekly: { amount: 399, interval: "week", count: 1, label: "Weekly access" },
  monthly: { amount: 1199, interval: "month", count: 1, label: "Monthly access" },
  quarterly: { amount: 2799, interval: "month", count: 3, label: "Quarterly access" },
} as const;
export type PlanId = keyof typeof PLANS;
export const isPlan = (value: unknown): value is PlanId =>
  typeof value === "string" && Object.hasOwn(PLANS, value);
export const lookupKey = (plan: PlanId | "lifetime") => `ezjobs_${plan}`;
export const planFromLookupKey = (key: unknown): PlanId | null => {
  if (typeof key !== "string" || !key.startsWith("ezjobs_")) return null;
  const plan = key.slice("ezjobs_".length);
  return isPlan(plan) ? plan : null;
};

// One account owns all live operations. The local sandbox cannot be a fallback.
export function stripeConfig() {
  const fabric = process.env.STRIPE_MERCHANT === "fabric";
  const sandbox = !process.env.STRIPE_MERCHANT &&
    process.env.NODE_ENV !== "production" && process.env.VERCEL_ENV !== "production";
  const key = (fabric ? process.env.STRIPE_FABRIC_SECRET_KEY : process.env.STRIPE_SECRET_KEY)?.trim() ?? "";
  const secret = (fabric ? process.env.STRIPE_DIRECT_WEBHOOK_SECRET : process.env.STRIPE_WEBHOOK_SECRET)?.trim() ?? "";
  const portal = process.env.STRIPE_EZJOBS_PORTAL_CONFIGURATION?.trim() ?? "";
  const valid = fabric ? /^rk_live_[a-zA-Z0-9]+$/.test(key) : sandbox && /^(sk|rk)_test_[a-zA-Z0-9]+$/.test(key);
  return {
    fabric,
    key: valid ? key : undefined,
    webhookSecret: valid && /^whsec_[a-zA-Z0-9]+$/.test(secret) ? secret : undefined,
    portal: fabric && /^bpc_[a-zA-Z0-9]+$/.test(portal) ? portal : undefined,
  };
}

export function form(
  input: Record<string, unknown>,
  prefix = "",
  out = new URLSearchParams(),
) {
  for (const [key, value] of Object.entries(input)) {
    if (value === undefined || value === null) continue;
    const name = prefix ? `${prefix}[${key}]` : key;
    if (Array.isArray(value))
      value.forEach((item, i) =>
        typeof item === "object" && item
          ? form(item as Record<string, unknown>, `${name}[${i}]`, out)
          : out.append(`${name}[${i}]`, String(item)),
      );
    else if (typeof value === "object")
      form(value as Record<string, unknown>, name, out);
    else out.append(name, String(value));
  }
  return out;
}

export class StripeError extends Error {
  constructor(
    message: string,
    public status: number,
    public code?: string,
  ) {
    super(message);
  }
}

export async function stripe<T = Record<string, any>>(
  method: "GET" | "POST" | "DELETE",
  path: string,
  params: Record<string, unknown> = {},
): Promise<T> {
  const { key } = stripeConfig();
  if (!key) throw Error("stripe_not_configured");
  const body = form(params).toString();
  const response = await fetch(
    `https://api.stripe.com/v1/${path}${method === "GET" && body ? `?${body}` : ""}`,
    {
      method,
      redirect: "error",
      headers: {
        Authorization: `Bearer ${key}`,
        "Stripe-Version": STRIPE_VERSION,
        ...(method === "POST"
          ? { "Content-Type": "application/x-www-form-urlencoded" }
          : {}),
      },
      body: method === "POST" ? body : undefined,
      signal: AbortSignal.timeout(10000),
    },
  );
  const data = await response.json();
  if (!response.ok)
    throw new StripeError(
      data?.error?.message ?? "Stripe request failed",
      response.status,
      data?.error?.code,
    );
  return data as T;
}

/** Tags Checkout sessions so flows can be compared in the Stripe Dashboard. */
export function integrationIdentifier() {
  const letters = [...randomBytes(8)]
    .map((b) => String.fromCharCode(97 + (b % 26)))
    .join("");
  return `ezjobs_pass_${letters}`;
}

export async function rawBody(req: IncomingMessage, max = 256 * 1024) {
  const chunks: Buffer[] = [];
  let bytes = 0;
  for await (const chunk of req) {
    const buffer = Buffer.from(chunk);
    bytes += buffer.length;
    if (bytes > max) throw Error("invalid_body");
    chunks.push(buffer);
  }
  return Buffer.concat(chunks).toString("utf8");
}

/** Verifies a Stripe-Signature header (v1 scheme) against one or more secrets. */
export function verifySignature(
  payload: string,
  header: string | undefined,
  secrets: string[],
  toleranceSeconds = 300,
  now = Math.floor(Date.now() / 1000),
) {
  if (!header || !secrets.length) return false;
  const parts = header.split(",").map((p) => p.split("="));
  const timestamp = Number(parts.find(([k]) => k === "t")?.[1]);
  const signatures = parts.filter(([k]) => k === "v1").map(([, v]) => v);
  if (!Number.isFinite(timestamp) || Math.abs(now - timestamp) > toleranceSeconds)
    return false;
  return secrets.some((secret) => {
    const expected = createHmac("sha256", secret)
      .update(`${timestamp}.${payload}`)
      .digest("hex");
    return signatures.some(
      (signature) =>
        /^[a-f0-9]{64}$/.test(signature) &&
        timingSafeEqual(Buffer.from(signature), Buffer.from(expected)),
    );
  });
}

/** The subset of a Stripe subscription the database mirrors. */
export function subscriptionRecord(sub: Record<string, any>) {
  const item = sub.items?.data?.[0];
  const plan = planFromLookupKey(item?.price?.lookup_key);
  if (!plan) return null;
  return {
    id: sub.id,
    user_id: sub.metadata?.user_id ?? "",
    customer: typeof sub.customer === "string" ? sub.customer : sub.customer?.id,
    plan,
    status: sub.status,
    amount: item.price.unit_amount ?? PLANS[plan].amount,
    currency: item.price.currency ?? "gbp",
    current_period_end: item.current_period_end ?? sub.current_period_end,
    cancel_at_period_end: !!sub.cancel_at_period_end || !!sub.cancel_at,
    livemode: !!sub.livemode,
  };
}

/** A paid checkout of the lifetime pass, as the access row and the payment it creates. The merchant account sells other
 *  products too, so the session has to name this one and its owner twice. */
export function lifetimeRecord(session: Record<string, any>) {
  const { app, plan, user_id } = session.metadata ?? {};
  if (session.mode !== "payment" || app !== "ezjobs" || plan !== "lifetime" || !user_id || user_id !== session.client_reference_id ||
      session.status !== "complete" || !["paid", "no_payment_required"].includes(session.payment_status) || session.currency !== "gbp") return null;
  const customer = typeof session.customer === "string" ? session.customer : session.customer?.id;
  const own = { id: session.id as string, user_id: user_id as string, customer, currency: "gbp", livemode: !!session.livemode };
  return {
    access: { ...own, plan: "lifetime", status: "active", amount: session.amount_subtotal ?? 0, current_period_end: Date.UTC(2126, 0, 1) / 1000, /* It never renews. */ cancel_at_period_end: true },
    payment: { ...own, subscription: session.id as string, amount_paid: session.amount_total ?? 0, discount: session.total_details?.amount_discount ?? 0, paid_at: session.created },
  };
}

export function paymentRecord(invoice: Record<string, any>) {
  const details = invoice.parent?.subscription_details;
  return {
    id: invoice.id,
    user_id: details?.metadata?.user_id ?? "",
    customer:
      typeof invoice.customer === "string"
        ? invoice.customer
        : invoice.customer?.id,
    subscription:
      typeof details?.subscription === "string"
        ? details.subscription
        : (details?.subscription?.id ?? ""),
    amount_paid: invoice.amount_paid ?? 0,
    discount: (invoice.total_discount_amounts ?? []).reduce(
      (sum: number, d: { amount: number }) => sum + (d.amount ?? 0),
      0,
    ),
    currency: invoice.currency,
    paid_at:
      invoice.status_transitions?.paid_at ?? invoice.created ?? Date.now() / 1000,
    livemode: !!invoice.livemode,
  };
}
