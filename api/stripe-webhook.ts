import type { IncomingMessage, ServerResponse } from "node:http";
import { json } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
import { captureSubscriptionCancelled } from "../server/analytics.ts";
import {
  isPlan,
  lifetimeRecord,
  paymentRecord,
  rawBody,
  stripe,
  stripeKey,
  subscriptionRecord,
  verifySignature,
} from "../server/stripe.ts";

// Stripe calls this for every billing change. Access is granted from the
// subscription state it reports, never from the browser's return page.
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== "POST") {
    json(res, 405, { error: "Use POST." });
    return;
  }
  const secrets = (process.env.STRIPE_WEBHOOK_SECRET ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  if (!secrets.length || !process.env.SUPABASE_SECRET_KEY) {
    json(res, 503, { error: "Webhook is being configured." });
    return;
  }
  let payload: string;
  try {
    payload = await rawBody(req);
  } catch {
    json(res, 400, { error: "Invalid payload." });
    return;
  }
  const signature = req.headers["stripe-signature"];
  const header = Array.isArray(signature) ? signature[0] : signature;
  const direct = process.env.STRIPE_DIRECT_WEBHOOK_SECRET;
  const fabric = process.env.STRIPE_MERCHANT === "fabric" && !!direct &&
    verifySignature(payload, header, [direct]);
  if (!fabric && !verifySignature(payload, header, secrets)) {
    json(res, 400, { error: "Invalid signature." });
    return;
  }
  try {
    const key = fabric ? stripeKey() : process.env.STRIPE_SECRET_KEY;
    if (!key) throw Error("missing_merchant");
    const event = JSON.parse(payload);
    const object = event.data?.object ?? {};
    // The shared account also sends events for other products.
    if (fabric && (event.livemode !== true || event.account)) {
      json(res, 400, { error: "Unexpected event source." });
      return;
    }
    if (!fabric && process.env.STRIPE_MERCHANT === "fabric" &&
        (!object.customer || object.customer !== process.env.STRIPE_LEGACY_CUSTOMER)) {
      json(res, 200, { received: true });
      return;
    }
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        const lifetime = lifetimeRecord(object);
        if (lifetime) {
          await serviceRpc("ezjobs_billing_sync_subscription", { p: lifetime.access });
          await serviceRpc("ezjobs_billing_record_payment", { p: lifetime.payment });
          break;
        }
        if (fabric && (!object.metadata?.user_id ||
            object.metadata.user_id !== object.client_reference_id ||
            !isPlan(object.metadata.plan) || object.metadata.ezpost_lookup_key)) break;
        if (object.mode !== "subscription" || !object.subscription) break;
        if (object.payment_status !== "paid" && object.payment_status !== "no_payment_required")
          break;
        const sub = await stripe(
          "GET",
          `subscriptions/${object.subscription}`, {}, key,
        );
        const record = subscriptionRecord(sub);
        if (record)
          await serviceRpc("ezjobs_billing_sync_subscription", {
            p: {
              ...record,
              user_id: record.user_id || object.client_reference_id || "",
            },
          });
        break;
      }
      case "customer.subscription.created":
      case "customer.subscription.updated":
      case "customer.subscription.deleted":
      case "customer.subscription.paused":
      case "customer.subscription.resumed": {
        if (fabric && (object.items?.has_more || object.items?.data?.length !== 1 ||
            !subscriptionRecord(object))) break;
        // Events can arrive out of order, so mirror the current state rather than the payload.
        const subscription = await stripe("GET", `subscriptions/${object.id}`, {}, key);
        const record = subscriptionRecord(subscription);
        if (!record) break;
        await serviceRpc("ezjobs_billing_sync_subscription", { p: record });
        await captureSubscriptionCancelled(subscription, event);
        break;
      }
      case "invoice.paid": {
        // Stripe sends invoice events for every product on a shared merchant account.
        const metadata = object.parent?.subscription_details?.metadata;
        if (fabric && (!metadata?.user_id || metadata.workspace_id || !isPlan(metadata.plan))) break;
        const payment = paymentRecord(object);
        if (!payment.subscription) break;
        const subscription = await stripe("GET", `subscriptions/${payment.subscription}`, {}, key);
        const record = subscriptionRecord(subscription);
        if (record && record.customer === payment.customer)
          await serviceRpc("ezjobs_billing_record_payment", {
            p: { ...payment, user_id: record.user_id || payment.user_id },
          });
        break;
      }
    }
    json(res, 200, { received: true });
  } catch (error) {
    console.warn(
      JSON.stringify({
        event: "stripe_webhook_failure",
        kind: (error as Error).message.slice(0, 80),
      }),
    );
    // A non-2xx response asks Stripe to retry with backoff.
    json(res, 500, { error: "Webhook could not be processed." });
  }
}
