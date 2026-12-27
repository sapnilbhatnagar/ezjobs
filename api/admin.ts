import { redditCheck } from "../server/worldStorage.ts";
import { notifyPage } from "../server/indexNow.ts";
import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "../server/http.ts";
import { sameOrigin, sessionUser, userRpc } from "../server/session.ts";
import { stripe, stripeConfig, StripeError } from "../server/stripe.ts";
import { startGoogle, finishGoogle } from "../server/searchOAuth.ts";
import { fetchGoogleTotals, searchReport } from "../server/searchConsole.ts";
import { visitorSummary } from "../server/posthogRead.ts";
import { marketingTemplates } from "../server/marketingTemplates.ts";
import { trafficPlan } from "../server/trafficPlan.ts";
import { invoiceCheck } from "../server/invoiceCheck.ts";
import { growthSummary, searchLandings } from "../server/growth.ts";

// Administrator coupon management. The user list itself is read straight from
// the database through ezjobs_admin_overview, which enforces the same check.
interface Coupon {
  id: string;
  code: string;
  active: boolean;
  times_redeemed: number;
  max_redemptions: number | null;
  expires_at: number | null;
  created: number;
  percent_off: number | null;
  amount_off: number | null;
  currency: string | null;
  duration: string;
  duration_in_months: number | null;
}

function shape(code: Record<string, any>): Coupon {
  const coupon = code.promotion?.coupon ?? {};
  return {
    id: code.id,
    code: code.code,
    active: code.active,
    times_redeemed: code.times_redeemed,
    max_redemptions: code.max_redemptions,
    expires_at: code.expires_at,
    created: code.created,
    percent_off: coupon.percent_off ?? null,
    amount_off: coupon.amount_off ?? null,
    currency: coupon.currency ?? null,
    duration: coupon.duration ?? "once",
    duration_in_months: coupon.duration_in_months ?? null,
  };
}

const int = (value: unknown, min: number, max: number) =>
  Number.isInteger(value) && Number(value) >= min && Number(value) <= max;

export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  if (req.method !== "GET" && req.method !== "POST") {
    json(res, 405, { error: "Use GET or POST." });
    return;
  }
  // All read-only reports require the same confirmed administrator session.
  const view = new URL(req.url ?? "/", "https://x.invalid").searchParams.get("view");
  if (req.method === "GET" && view === "google-return") return finishGoogle(req, res, fetchGoogleTotals);
  const reports = { plan: trafficPlan, templates: marketingTemplates, search: searchReport, reddit: redditCheck, visitors: visitorSummary, growth: growthSummary, invoices: invoiceCheck, landings: searchLandings };
  if (req.method === "GET" && view && Object.hasOwn(reports, view)) {
    if (!sameOrigin(req)) return json(res, 403, { error: "Open EzJobs to continue." });
    try {
      const user = await sessionUser(req);
      if (!user || (await userRpc<boolean>(user.authorization, "ezjobs_is_admin")) !== true)
        return json(res, 403, { error: "Administrator access only." });
      const report = reports[view as keyof typeof reports];
      json(res, 200, await report(user.authorization));
    } catch {
      console.warn(JSON.stringify({ event: "admin_report_failure", view }));
      json(res, 503, { error: "The report could not be reached. Please retry." });
    }
    return;
  }
  if (!sameOrigin(req)) {
    json(res, 403, { error: "Open EzJobs to continue." });
    return;
  }
  try {
    const user = await sessionUser(req);
    if (
      !user ||
      (await userRpc<boolean>(user.authorization, "ezjobs_is_admin")) !== true
    ) {
      json(res, 403, { error: "Administrator access only." });
      return;
    }
    if (view === "google-connect") {
      if (req.method !== "POST") return json(res, 405, { error: "Use POST." });
      try {
        return json(res, 200, await startGoogle(req, res, user.id));
      } catch {
        return json(res, 503, { error: "Google connection unavailable." });
      }
    }
    if (view === "indexnow") {
      if (req.method !== "POST") return json(res, 405, { error: "Use POST." });
      const body = await readObject(req).catch(() => null);
      try {
        const status = await notifyPage(body?.path);
        if (!status) return json(res, 400, { error: "Select a public page." });
        return json(res, 200, { status });
      } catch {
        return json(res, 503, { error: "Check the page, ownership file and IndexNow availability." });
      }
    }
    if (!stripeConfig().key) {
      json(res, 503, { error: "Payments are being configured." });
      return;
    }
    if (req.method === "GET") {
      const list = await stripe<{ data: Record<string, any>[] }>(
        "GET",
        "promotion_codes",
        { limit: 100, expand: ["data.promotion.coupon"] },
      );
      // A promotion code whose coupon was deleted in Stripe can never be used again.
      json(res, 200, {
        coupons: list.data
          .filter((code) => typeof code.promotion?.coupon === "object" && code.promotion.coupon)
          .map(shape),
      });
      return;
    }
    const body = await readObject(req);
    if (body.action === "deactivate" || body.action === "activate") {
      if (typeof body.id !== "string" || !/^promo_[A-Za-z0-9]{6,80}$/.test(body.id)) {
        json(res, 400, { error: "Choose a coupon." });
        return;
      }
      const code = await stripe("POST", `promotion_codes/${body.id}`, {
        active: body.action === "activate",
        expand: ["promotion.coupon"],
      });
      json(res, 200, { coupon: shape(code) });
      return;
    }
    if (body.action !== "create") {
      json(res, 400, { error: "Unknown coupon action." });
      return;
    }
    const code = String(body.code ?? "").trim().toUpperCase();
    const percent = body.percent_off,
      amount = body.amount_off,
      duration = body.duration ?? "once";
    if (!/^[A-Z0-9_-]{3,40}$/.test(code)) {
      json(res, 400, { error: "Use 3 to 40 letters, numbers, - or _ for the code." });
      return;
    }
    if (
      (percent === undefined) === (amount === undefined) ||
      (percent !== undefined && !(typeof percent === "number" && percent > 0 && percent <= 100)) ||
      (amount !== undefined && !int(amount, 1, 100000))
    ) {
      json(res, 400, { error: "Give either a percentage (1 to 100) or an amount off in pence." });
      return;
    }
    if (
      !["once", "forever", "repeating"].includes(String(duration)) ||
      (duration === "repeating" && !int(body.duration_in_months, 1, 36))
    ) {
      json(res, 400, { error: "Choose how long the discount lasts." });
      return;
    }
    if (body.max_redemptions !== undefined && !int(body.max_redemptions, 1, 100000)) {
      json(res, 400, { error: "Redemption limit must be between 1 and 100,000." });
      return;
    }
    let expires: number | undefined;
    if (body.expires_at !== undefined) {
      expires = Math.floor(Date.parse(String(body.expires_at)) / 1000);
      if (!Number.isFinite(expires) || expires < Date.now() / 1000 + 60) {
        json(res, 400, { error: "Choose an expiry date in the future." });
        return;
      }
    }
    const coupon = await stripe("POST", "coupons", {
      name: code,
      duration,
      duration_in_months: duration === "repeating" ? body.duration_in_months : undefined,
      ...(percent !== undefined
        ? { percent_off: percent }
        : { amount_off: amount, currency: "gbp" }),
      metadata: { created_by: user.email },
    });
    const promotion = await stripe("POST", "promotion_codes", {
      promotion: { type: "coupon", coupon: coupon.id },
      code,
      max_redemptions: body.max_redemptions,
      expires_at: expires,
      expand: ["promotion.coupon"],
    });
    json(res, 200, { coupon: shape(promotion) });
  } catch (error) {
    const invalid =
      error instanceof SyntaxError ||
      (error as Error).message === "invalid_body";
    if (error instanceof StripeError && error.status === 400) {
      json(res, 400, { error: error.message });
      return;
    }
    if (!invalid)
      console.warn(
        JSON.stringify({
          event: "admin_failure",
          kind: error instanceof StripeError ? `stripe_${error.status}` : (error as Error).name,
        }),
      );
    json(res, invalid ? 400 : 503, {
      error: invalid ? "Check the coupon fields." : "Coupons could not be reached. Please retry.",
    });
  }
}
