import type { IncomingMessage, ServerResponse } from "node:http";
import { json } from "../server/http.ts";
import { serviceRpc } from "../server/serviceRpc.ts";
import { captureSubscriptionCancelled } from "../server/analytics.ts";
import {
  paymentRecord,
  rawBody,
  stripe,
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
  if (
    !verifySignature(
      payload,
      Array.isArray(signature) ? signature[0] : signature,
      secrets,
    )
  ) {
    json(res, 400, { error: "Invalid signature." });
    return;
  }
  try {
    const event = JSON.parse(payload);
    const object = event.data?.object ?? {};
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        if (object.mode !== "subscription" || !object.subscription) break;
        if (object.payment_status !== "paid" && object.payment_status !== "no_payment_required")
          break;
        const sub = await stripe(
          "GET",
          `subscriptions/${object.subscription}`,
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
        // Events can arrive out of order, so mirror the current state rather than the payload.
        const subscription = await stripe("GET", `subscriptions/${object.id}`);
        const record = subscriptionRecord(subscription);
        if (record)
          await serviceRpc("ezjobs_billing_sync_subscription", { p: record });
        await captureSubscriptionCancelled(subscription, event);
        break;
      }
      case "invoice.paid": {
        if (object.amount_paid > 0 || object.parent?.subscription_details)
          await serviceRpc("ezjobs_billing_record_payment", {
            p: paymentRecord(object),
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
