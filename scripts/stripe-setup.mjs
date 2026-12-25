// Idempotent Stripe catalogue setup: one product, three GBP prices found by lookup key,
// the customer billing portal and (with --webhook URL) the webhook endpoint.
// Usage: STRIPE_SECRET_KEY=... node scripts/stripe-setup.mjs [--webhook https://www.ezjobs.company/api/stripe-webhook]
const key = process.env.STRIPE_SECRET_KEY;
if (!key) throw Error("Set STRIPE_SECRET_KEY");
const at = process.argv.indexOf("--webhook");
if (at > 0 && process.argv[at + 1] !== "https://www.ezjobs.company/api/stripe-webhook")
  throw Error("Expected the production EzJobs webhook endpoint.");
const VERSION = "2026-08-26.dahlia";
const plans = [
  { id: "weekly", amount: 399, interval: "week", count: 1, name: "Weekly access" },
  { id: "monthly", amount: 1199, interval: "month", count: 1, name: "Monthly access" },
  { id: "quarterly", amount: 2799, interval: "month", count: 3, name: "Quarterly access" },
];
function form(input, prefix = "", out = new URLSearchParams()) {
  for (const [k, v] of Object.entries(input)) {
    if (v === undefined || v === null) continue;
    const name = prefix ? `${prefix}[${k}]` : k;
    if (Array.isArray(v)) v.forEach((item, i) => (typeof item === "object" ? form(item, `${name}[${i}]`, out) : out.append(`${name}[${i}]`, String(item))));
    else if (typeof v === "object") form(v, name, out);
    else out.append(name, String(v));
  }
  return out;
}
async function stripe(method, path, params = {}) {
  const body = form(params).toString();
  const res = await fetch(`https://api.stripe.com/v1/${path}${method === "GET" && body ? `?${body}` : ""}`, {
    method, redirect: "error", signal: AbortSignal.timeout(20000),
    headers: { Authorization: `Bearer ${key}`, "Stripe-Version": VERSION, ...(method === "POST" ? { "Content-Type": "application/x-www-form-urlencoded" } : {}) },
    body: method === "POST" ? body : undefined,
  });
  const data = await res.json();
  if (!res.ok) throw Error(`${path}: ${data.error?.message}`);
  return data;
}

const live = /^(sk|rk)_live_/.test(key);
const expectedAccount = process.env.STRIPE_EXPECTED_ACCOUNT_ID;
if (expectedAccount) {
  const account = await stripe("GET", "account");
  if (account.id !== expectedAccount) throw Error("Stripe key belongs to a different merchant account");
}
const existing = await stripe("GET", "prices", { lookup_keys: plans.map((p) => `ezjobs_${p.id}`), limit: 10, expand: ["data.product"] });
let product = existing.data[0]?.product;
if (!product) {
  const found = await stripe("GET", "products/search", { query: "metadata['app']:'ezjobs'" }).catch(() => ({ data: [] }));
  product = found.data[0] ?? (await stripe("POST", "products", { name: "EzJobs pass", description: "Every role and employer link on the EzJobs map.", metadata: { app: "ezjobs" } }));
}
const prices = {};
for (const plan of plans) {
  const lookup = `ezjobs_${plan.id}`;
  const current = existing.data.find((p) => p.lookup_key === lookup);
  if (current && current.unit_amount === plan.amount && current.recurring?.interval === plan.interval && current.recurring?.interval_count === plan.count) {
    prices[plan.id] = current.id;
    continue;
  }
  const price = await stripe("POST", "prices", {
    product: product.id,
    currency: "gbp",
    unit_amount: plan.amount,
    nickname: plan.name,
    recurring: { interval: plan.interval, interval_count: plan.count },
    lookup_key: lookup,
    transfer_lookup_key: true,
    tax_behavior: "inclusive",
    metadata: { plan: plan.id },
  });
  prices[plan.id] = price.id;
}
console.log(`${live ? "Live" : "Test"} product ${product.id}`, prices);

const portal = {
  business_profile: { headline: "Manage your EzJobs pass" },
  default_return_url: "https://www.ezjobs.company/account",
  features: {
    customer_update: { enabled: true, allowed_updates: ["email", "address", "name"] },
    invoice_history: { enabled: true },
    payment_method_update: { enabled: true },
    subscription_cancel: { enabled: true, mode: "at_period_end", cancellation_reason: { enabled: true, options: ["too_expensive", "missing_features", "switched_service", "unused", "other"] } },
    subscription_update: { enabled: true, default_allowed_updates: ["price"], proration_behavior: "create_prorations", products: [{ product: product.id, prices: Object.values(prices) }] },
  },
  metadata: { app: "ezjobs" },
};
const configs = await stripe("GET", "billing_portal/configurations", { limit: 20 });
// The merchant can host other products. Update only the EzJobs portal.
const mine = configs.data.find((c) => c.metadata?.app === "ezjobs");
const config = mine ? await stripe("POST", `billing_portal/configurations/${mine.id}`, portal) : await stripe("POST", "billing_portal/configurations", portal);
console.log("Portal configuration", config.id, config.is_default ? "(default)" : "");

if (at > 0) {
  const url = process.argv[at + 1];
  const events = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "customer.subscription.created",
    "customer.subscription.updated",
    "customer.subscription.deleted",
    "customer.subscription.paused",
    "customer.subscription.resumed",
    "invoice.paid",
  ];
  const hooks = await stripe("GET", "webhook_endpoints", { limit: 50 });
  const hook = hooks.data.find((h) => h.url === url);
  if (hook) {
    await stripe("POST", `webhook_endpoints/${hook.id}`, { enabled_events: events });
    console.log("Webhook updated", hook.id, "(signing secret unchanged; read it in the Dashboard)");
  } else {
    const created = await stripe("POST", "webhook_endpoints", { url, enabled_events: events, api_version: VERSION, description: "EzJobs billing" });
    console.log("Webhook created", created.id);
    console.log("Read the signing secret in the Stripe Dashboard.");
  }
}
