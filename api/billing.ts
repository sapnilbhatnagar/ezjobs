import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
import { analyticsReceipt, checkoutAnalytics } from "../server/analytics.ts";
import {
  sameOrigin,
  sessionUser,
  siteOrigin,
  userRpc,
  type Entitlement,
} from "../server/session.ts";
import {
  integrationIdentifier,
  isLiveKey,
  isPlan,
  lookupKey,
  stripe,
  stripeKey,
  subscriptionRecord,
  StripeError,
  type PlanId,
} from "../server/stripe.ts";

async function billingPortal(customer: string, origin: string) {
  const fabric = process.env.STRIPE_MERCHANT === "fabric";
  const configuration = fabric ? process.env.STRIPE_EZJOBS_PORTAL_CONFIGURATION : undefined;
  if (fabric && !configuration) throw Error("missing_portal");
  return stripe("POST", "billing_portal/sessions", {
    customer, return_url: `${origin}/account`, configuration,
  });
}

// Scheduled subscriptions can precede their first entitlement webhook.
async function hasMigration(customer: string) {
  if (process.env.STRIPE_MERCHANT !== "fabric" ||
      customer !== process.env.STRIPE_LEGACY_CUSTOMER) return false;
  const schedules = await stripe("GET", "subscription_schedules", { customer, limit: 100 });
  return schedules.has_more || schedules.data.some(
    (schedule: { status: string }) => ["not_started", "active"].includes(schedule.status),
  );
}

const prices = new Map<string, string>();
async function priceFor(plan: PlanId) {
  const key = lookupKey(plan);
  if (!prices.has(key)) {
    const list = await stripe<{ data: { id: string }[] }>("GET", "prices", {
      lookup_keys: [key],
      active: true,
      limit: 1,
    });
    if (!list.data[0]) throw Error("price_missing");
    prices.set(key, list.data[0].id);
  }
  return prices.get(key)!;
}

async function customerFor(user: { id: string; email: string }) {
  const live = isLiveKey(stripeKey());
  const existing = await serviceRpc<string | null>("ezjobs_billing_customer", {
    p_user: user.id,
    p_livemode: live,
  });
  if (existing) return existing;
  const customer = await stripe("POST", "customers", {
    email: user.email,
    metadata: { user_id: user.id },
  });
  await serviceRpc("ezjobs_billing_link_customer", {
    p_user: user.id,
    p_customer: customer.id,
    p_livemode: live,
  });
  return customer.id as string;
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== "POST") {
    json(res, 405, { error: "Use POST." });
    return;
  }
  if (!process.env.STRIPE_SECRET_KEY || !process.env.SUPABASE_SECRET_KEY) {
    json(res, 503, { error: "Payments are being configured." });
    return;
  }
  if (!sameOrigin(req)) {
    json(res, 403, { error: "Open EzJobs to continue." });
    return;
  }
  try {
    const body = await readObject(req);
    const user = await sessionUser(req);
    if (!user) {
      json(res, 401, { error: "Sign in to choose a plan." });
      return;
    }
    const origin = siteOrigin(req);
    if (body.action === "checkout") {
      if (!isPlan(body.plan)) {
        json(res, 400, { error: "Choose a plan." });
        return;
      }
      const current = await userRpc<Entitlement>(
        user.authorization,
        "ezjobs_entitlement",
      );
      if (current.admin) {
        json(res, 409, {
          error:
            "Administrators already have full access. Switch between Free and full in the admin portal.",
        });
        return;
      }
      const customer = await customerFor(user);
      if ((current.active && current.plan) || await hasMigration(customer)) {
        // Already paying: plan changes and cancellations happen in the billing portal.
        const portal = await billingPortal(customer, origin);
        json(res, 200, { url: portal.url, portal: true });
        return;
      }
      const session = await stripe("POST", "checkout/sessions", {
        mode: "subscription",
        customer,
        client_reference_id: user.id,
        line_items: [{ price: await priceFor(body.plan), quantity: 1 }],
        allow_promotion_codes: true,
        billing_address_collection: "auto",
        customer_update: { address: "auto", name: "auto" },
        metadata: { user_id: user.id, plan: body.plan },
        subscription_data: { metadata: { user_id: user.id, plan: body.plan } },
        success_url: `${origin}/map?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
        cancel_url: `${origin}/pricing?checkout=cancelled`,
        integration_identifier: integrationIdentifier(),
      });
      json(res, 200, { url: session.url, return_key: analyticsReceipt("return", session.id) });
      return;
    }
    if (body.action === "portal") {
      const customer = await serviceRpc<string | null>(
        "ezjobs_billing_customer",
        { p_user: user.id, p_livemode: isLiveKey(stripeKey()) },
      );
      if (!customer) {
        json(res, 404, { error: "You have no billing history yet." });
        return;
      }
      const portal = await billingPortal(customer, origin);
      json(res, 200, { url: portal.url });
      return;
    }
    if (body.action === "sync") {
      // Called on return from Checkout so access unlocks at once, even if the
      // webhook is still in flight. The webhook remains the source of truth.
      if (
        typeof body.session_id !== "string" ||
        !/^cs_(test|live)_[A-Za-z0-9]{10,200}$/.test(body.session_id)
      ) {
        json(res, 400, { error: "Unknown checkout." });
        return;
      }
      const session = await stripe(
        "GET",
        `checkout/sessions/${body.session_id}`,
        { expand: ["subscription"] },
      );
      if (session.client_reference_id !== user.id) {
        json(res, 403, { error: "This checkout belongs to another account." });
        return;
      }
      const record =
        session.subscription && typeof session.subscription === "object"
          ? subscriptionRecord(session.subscription)
          : null;
      if (record)
        await serviceRpc("ezjobs_billing_sync_subscription", {
          p: { ...record, user_id: user.id },
        });
      json(res, 200, {
        status: session.status,
        return_key: analyticsReceipt("return", session.id),
        payment_status: session.payment_status,
        analytics: checkoutAnalytics(session, record?.plan),
      });
      return;
    }
    json(res, 400, { error: "Unknown billing action." });
  } catch (error) {
    const invalid =
      error instanceof SyntaxError ||
      (error as Error).message === "invalid_body";
    if (!invalid)
      console.warn(
        JSON.stringify({
          event: "billing_failure",
          kind:
            error instanceof StripeError
              ? `stripe_${error.status}_${error.code ?? "error"}`
              : (error as Error).message.slice(0, 80),
        }),
      );
    json(res, invalid ? 400 : 503, {
      error: invalid
        ? "Check the billing request."
        : "Payments could not be reached. Please retry.",
    });
  }
}
