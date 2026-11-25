import { useSyncExternalStore } from "react";
import { getAnalyticsConsent, setAnalyticsConsent, subscribeAnalyticsConsent } from "../lib/analytics";
import "../privacy.css";

export function useAnalyticsConsent() {
  return useSyncExternalStore(subscribeAnalyticsConsent, getAnalyticsConsent);
}
export function CookieChoices() {
  const consent = useAnalyticsConsent();
  return <div className="cookie-actions">
    <button type="button" className="cookie-button" aria-pressed={consent === "declined"} onClick={() => setAnalyticsConsent("declined")}>Reject optional cookies</button>
    <button type="button" className="cookie-button cookie-accept" aria-pressed={consent === "accepted"} onClick={() => setAnalyticsConsent("accepted")}>Accept analytics cookies</button>
  </div>;
}
export default function CookieConsent() {
  const consent = useAnalyticsConsent();
  if (consent !== "pending") return null;
  return <section className="cookie-banner" role="region" aria-label="Cookie choices">
    <div><strong>Your cookie choice</strong><p>With your permission, we use PostHog and Vercel to understand visits and improve EzJobs. Optional analytics stays off until you accept. <a href="/privacy">Privacy notice</a></p></div>
    <CookieChoices />
  </section>;
}
