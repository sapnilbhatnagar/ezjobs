import { createHash } from "node:crypto";
import { analyticsPlan, analyticsProperties, analyticsUuid } from "../shared/analytics.ts";
import { serviceRpc } from "./serviceRpc.ts";
import { isPlan } from "./stripe.ts";

export const analyticsReceipt = (kind: string, id: string) => createHash("sha256").update(`${kind}:${id}`).digest("hex");

/** Stripe verifies both the owner and amount before this is returned to the browser. */
export function checkoutAnalytics(session: Record<string, any>, plan: unknown) {
  if (session.livemode !== true || session.status !== "complete" || session.payment_status !== "paid" || session.currency !== "gbp" || (!isPlan(plan) && plan !== "lifetime") || !Number.isSafeInteger(session.amount_total) || session.amount_total <= 0) return null;
  const occurred = session.subscription?.created ?? session.created;
  return { plan: analyticsPlan(plan), price: session.amount_total / 100, currency: "GBP", receipt: analyticsReceipt("checkout_completed", session.id), ...(Number.isFinite(occurred) ? { occurred_at: new Date(occurred * 1000).toISOString() } : {}) };
}

/** Called only after the webhook's signature verification and subscription sync. */
export async function captureSubscriptionCancelled(sub: Record<string, any>, event: Record<string, any>) {
  const key = process.env.VITE_POSTHOG_KEY, host = process.env.VITE_POSTHOG_HOST;
  if (!key || !host || !/^https:\/\/(eu|us)\.i\.posthog\.com\/?$/.test(host)) return;
  const previous = event.data?.previous_attributes ?? {};
  const changed = event.type === "customer.subscription.deleted" ||
    (event.type === "customer.subscription.updated" &&
      ((sub.cancel_at_period_end && previous.cancel_at_period_end === false) ||
       (sub.cancel_at && Object.hasOwn(previous, "cancel_at") && !previous.cancel_at)));
  const user = sub.metadata?.user_id;
  const item = sub.items?.data?.[0]?.price;
  const plan = item?.lookup_key?.replace(/^ezjobs_/, "");
  if (!changed || !isPlan(plan) || typeof user !== "string" || !/^[a-f0-9-]{36}$/i.test(user)) return;
  if (await serviceRpc<boolean>("ezjobs_analytics_consent", { p_user: user }) !== true) return;
  const properties = {
    ...analyticsProperties({ plan: analyticsPlan(plan), ...(item.currency === "gbp" ? { price: item.unit_amount / 100, currency: "GBP" } : {}) }),
    distinct_id: user,
    $ip: "0.0.0.0", $geoip_disable: true,
  };
  const uuid = analyticsUuid(analyticsReceipt("subscription_cancelled", `${sub.id}:${sub.canceled_at ?? event.id}`));
  const occurred = sub.canceled_at ?? event.created;
  const response = await fetch(`${host.replace(/\/$/, "")}/capture/`, {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ api_key: key, event: "subscription_cancelled", properties, uuid, ...(Number.isFinite(occurred) ? { timestamp: new Date(occurred * 1000).toISOString() } : {}) }),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error("billing_analytics_unavailable");
}
