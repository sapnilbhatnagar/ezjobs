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
  isPlan,
  lifetimeRecord,
  lookupKey,
  stripe,
  stripeConfig,
  subscriptionRecord,
  StripeError,
  type PlanId,
} from "../server/stripe.ts";
import { LIFETIME, lifetimeOpen } from "../src/lib/accessRules.ts";

async function billingPortal(customer: string, origin: string) {
  const { fabric, portal: configuration } = stripeConfig();
  if (fabric && !configuration) throw Error("missing_portal");
  return stripe("POST", "billing_portal/sessions", {
    customer, return_url: `${origin}/account`, configuration,
  });
}

// Scheduled subscriptions can precede their first entitlement webhook.
async function hasSchedule(customer: string) {
  const schedules = await stripe("GET", "subscription_schedules", { customer, limit: 100 });
  return schedules.has_more || schedules.data.some(
    (schedule: { status: string }) => ["not_started", "active"].includes(schedule.status),
  );
}

const prices = new Map<string, string>();
async function priceFor(plan: PlanId | "lifetime") {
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

async function customerFor(user: { id: string; email: string }, live: boolean) {
  const existing = await serviceRpc<string | null>("ezjobs_billing_customer", {
    p_user: user.id,
    p_livemode: live,
  });
  if (existing) return { customer: existing, existing: true };
  const customer = await stripe("POST", "customers", {
    email: user.email,
    metadata: { user_id: user.id },
  });
  await serviceRpc("ezjobs_billing_link_customer", {
    p_user: user.id,
    p_customer: customer.id,
    p_livemode: live,
  });
  return { customer: customer.id as string, existing: false };
}

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== "POST") {
    json(res, 405, { error: "Use POST." });
    return;
  }
  const { fabric, key, webhookSecret, portal: configuration } = stripeConfig();
  if (!key || !process.env.SUPABASE_SECRET_KEY) {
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
      if (fabric && (!webhookSecret || !configuration)) {
        json(res, 503, { error: "Payments are being configured." });
        return;
      }
      const once = body.plan === LIFETIME.id;
      if (!isPlan(body.plan) && !once) {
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
      if (once && (!lifetimeOpen() || (await serviceRpc<number>("ezjobs_lifetime_sold", {})) >= LIFETIME.seats)) {
        json(res, 409, { error: "The lifetime pass is no longer on sale. The weekly, monthly and quarterly passes are open." });
        return;
      }
      // A pass that renews would go on charging beside a lifetime one, so it has to be cancelled first.
      if (once && current.active && current.plan && (current.plan === LIFETIME.id || !current.cancel_at_period_end)) {
        json(res, 409, { error: current.plan === LIFETIME.id ? "You already have the lifetime pass." : "Cancel your current pass in your account first, so it does not renew. Then choose lifetime." });
        return;
      }
      const { customer, existing } = await customerFor(user, fabric);
      if ((!once && current.active && current.plan) || (fabric && existing && await hasSchedule(customer))) {
        // Already paying or scheduled. Avoid starting a second pass.
        const portal = await billingPortal(customer, origin);
        json(res, 200, { url: portal.url, portal: true });
        return;
      }
      if (once) {
        const metadata = { user_id: user.id, plan: LIFETIME.id, app: "ezjobs" };
        const session = await stripe("POST", "checkout/sessions", {
          mode: "payment",
          customer,
          client_reference_id: user.id,
          line_items: [{ price: await priceFor(LIFETIME.id), quantity: 1 }],
          allow_promotion_codes: true,
          billing_address_collection: "auto",
          customer_update: { address: "auto", name: "auto" },
          metadata,
          payment_intent_data: { metadata, description: "EzJobs lifetime pass" },
          // Nobody can hold one of the last passes, or an offer that has ended, for longer than this.
          expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
          success_url: `${origin}/map?checkout=success&session_id={CHECKOUT_SESSION_ID}`,
          cancel_url: `${origin}/pricing?checkout=cancelled`,
          integration_identifier: integrationIdentifier(),
        });
        json(res, 200, { url: session.url, return_key: analyticsReceipt("return", session.id) });
        return;
      }
      const session = await stripe("POST", "checkout/sessions", {
        mode: "subscription",
        customer,
        client_reference_id: user.id,
        line_items: [{ price: await priceFor(body.plan as PlanId), quantity: 1 }],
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
        { p_user: user.id, p_livemode: fabric },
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
      const lifetime = lifetimeRecord(session);
      if (lifetime) await serviceRpc("ezjobs_billing_sync_subscription", { p: lifetime.access });
      json(res, 200, {
        status: session.status,
        return_key: analyticsReceipt("return", session.id),
        payment_status: session.payment_status,
        analytics: checkoutAnalytics(session, record?.plan ?? (lifetime && LIFETIME.id)),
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
