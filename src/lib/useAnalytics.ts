import { useEffect, useRef, useSyncExternalStore } from "react";
import { analyticsPlan } from "../../shared/analytics";
import { PRICING, type PlanId } from "./accessRules";
import type { QueryIntent } from "./queryIntent";
import { getAnalyticsConsent, subscribeAnalyticsConsent, track } from "./analytics";

export function useAnalyticsConsent() {
  return useSyncExternalStore(subscribeAnalyticsConsent, getAnalyticsConsent);
}

/** Count plans only when visible, including acceptance while pricing is already visible. */
export function useTrackPassView(visible: boolean, plans: readonly PlanId[], surface: string) {
  const consent = useAnalyticsConsent(), seen = useRef(new Set<string>());
  const key = plans.join(",");
  useEffect(() => {
    if (!visible || consent !== "accepted") return;
    for (const id of key.split(",")) {
      if (seen.current.has(id)) continue;
      seen.current.add(id);
      const plan = PRICING.find((p) => p.id === id);
      if (plan) track("pass_viewed", { plan: analyticsPlan(id), price: plan.price, currency: "GBP", surface });
    }
  }, [visible, key, consent, surface]);
}

/** One event after typing settles. Never transmit the query or leftover keywords. */
export function useTrackSearch(query: string, hub: string, intent: QueryIntent, enabled: boolean) {
  const consent = useAnalyticsConsent(), last = useRef("");
  useEffect(() => {
    if (!enabled || consent !== "accepted" || !query.trim()) return;
    const key = hub + ":" + query.trim();
    if (key === last.current) return;
    const timer = setTimeout(() => {
      last.current = key;
      track("search_performed", { hub, role_family: intent.roleLabel, sector: intent.sectorLabel, workplace: intent.workplace, senior: !!intent.senior, has_keywords: !!intent.keywords, query_length: Math.min(query.length, 160) });
    }, 900);
    return () => clearTimeout(timer);
  }, [query, hub, intent, enabled, consent]);
}
