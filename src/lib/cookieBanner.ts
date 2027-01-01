import { getAnalyticsConsent, setAnalyticsConsent, subscribeAnalyticsConsent } from "./analytics";

// A static guide needs the same consent prompt without booting the product.
export function mountCookieBanner() {
  if (getAnalyticsConsent() !== "pending") return;
  const banner = document.createElement("section");
  banner.className = "cookie-banner";
  banner.setAttribute("aria-label", "Cookie choices");
  banner.innerHTML = `
    <div><strong>Optional analytics</strong>
      <p>Help us understand how people use EzJobs. PostHog analytics stays off until you accept.
        <a href="/privacy">Privacy notice</a></p></div>
    <div class="cookie-actions">
      <button type="button" class="cookie-button">Reject optional cookies</button>
      <button type="button" class="cookie-button cookie-accept">Accept analytics cookies</button>
    </div>`;
  const [reject, accept] = banner.querySelectorAll("button");
  reject.addEventListener("click", () => setAnalyticsConsent("declined"));
  accept.addEventListener("click", () => setAnalyticsConsent("accepted"));
  const remove = () => {
    unsubscribe();
    banner.remove();
  };
  const unsubscribe = subscribeAnalyticsConsent(remove);
  document.body.append(banner);
  return remove;
}
