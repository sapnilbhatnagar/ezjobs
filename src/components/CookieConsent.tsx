import { useEffect, useSyncExternalStore } from "react";
import { getAnalyticsConsent, setAnalyticsConsent, subscribeAnalyticsConsent } from "../lib/analytics";
import { mountCookieBanner } from "../lib/cookieBanner";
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
  useEffect(mountCookieBanner, []);
  return null;
}
