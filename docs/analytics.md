# Visitor analytics

## Vercel Web Analytics

Historical after the 27 December 2026 move to Cloudflare. The production build leaves VITE_VERCEL_ENV unset. Use PostHog EU for current traffic. Each system counts visitors independently, so keep the series separate.

Enabled on 26 November 2026 for the `grapevine9/ezjobs` project. The shared app and guide initialiser starts Vercel after the visitor accepts optional analytics. Page views use the existing route allowlist, with guides grouped under `/guides` and unknown routes grouped under `/other`. Filters, query-only navigation and fragments are excluded. Revoking consent stops subsequent page views in the current tab and other tabs using the shared browser preference. Vercel receives page views on Production and Preview builds through `/_vercel/insights/*`. Use the environment filter to select either deployment type. [Vercel Analytics dashboard](https://vercel.com/grapevine9/ezjobs/analytics?environment=all)

## PostHog product analytics

Added 8 November 2026. PostHog EU Cloud project [339484](https://eu.posthog.com/project/339484/activity/events), organization EzJobs. This is the free product analytics allowance (up to 1 million events per month), with no payment method or paid plan added. The original supplied token belongs to a separate US project; it is not used by this integration. Tokens belong only in ignored local environment files and Vercel environment variables.

## Configuration and consent

`VITE_POSTHOG_KEY` is the public write-only project token. `VITE_POSTHOG_HOST` is `https://eu.i.posthog.com`. Supply the production values for the Cloudflare build. The verified Stripe cancellation webhook also reads these settings. Never commit actual values.

Admin uses a separate `POSTHOG_PERSONAL_API_KEY` secret on ezjobs-site, restricted to query read access for EU project 339484. Without it, Admin links to an aggregate daily query in the operator’s own PostHog session. The URL contains no credentials or staff IDs. Sign in to the EU region and run the query. Only days with measured public views appear.

Visitor reports count distinct IDs within each period. They exclude consent tests, Admin pages, Admin landing sessions and any ID with an Admin page view or Admin landing in the same 14 UTC dates. The server additionally excludes the confirmed staff roster and fails closed if that lookup fails. The direct query cannot use that roster. Shared browsers may be excluded and staff on other browsers can still count. The seven and fourteen day windows include today so far. The previous week is the seven dates before the current window.

`src/main.tsx` calls `initialiseAnalytics()` once outside React StrictMode. Static guides use `src/guideAnalytics.tsx`, built as a separate Vite entry and added by `scripts/seo/build-guides.mjs`. Neither document loads or initializes the SDK or makes any PostHog request before an explicit acceptance. Pre-consent actions are discarded rather than replayed on acceptance. Accepted actions occurring during the asynchronous SDK import have a bounded queue of 40.

The consent banner offers equal, visible Reject and Accept controls, and links to `/privacy`. Choice, notice version and timestamp are stored in `ezjobs.analytics-consent.v1`. Revocation opts out of capture, clears the SDK's analytics persistence and queued actions, and removes session campaign attribution. The privacy page is linked from the landing and guide footers and the workspace account menu. Cross-tab changes are applied through storage events.

For signed-in accounts, migration 038 stores the choice separately in `ezjobs.analytics_consent`, owned by the account. Anonymous callers cannot access it; accounts can only write/read their own choice, and only the service role can read another account's consent for a verified Stripe webhook. Writes are serialized, use fetch keepalive, and retry when connectivity returns. Account export includes the local account consent record. Deleting an account cascades that record. Declining analytics leaves login, saves, tracking and billing available.

## Event contract

Only these product events and the SDK's necessary `$identify` linkage are admitted by `before_send`. Route views are automated explicitly to use `page_view`, rather than the default `$pageview`; automatic DOM clicks, forms, replay, surveys, flags, heatmaps, exceptions and performance events are disabled. The slim SDK has no capture/replay extensions and loads only after consent.

| Event | Trigger and properties |
| --- | --- |
| `page_view` | Initial accepted page and SPA pathname navigation; allowlisted page path and sanitized `utm_source`, `utm_medium`, `utm_campaign`. Filter changes and camera moves do not produce page views. |
| `hub_viewed` | Entering the map or selecting a city catalogue. `hub` is the catalogue city ID, currently `london`, not the visitor's location or an inferred employer neighbourhood. |
| `company_opened` | An accessible company sheet opens; catalogue company name/ID and hub. |
| `role_opened` | A job description opens; public role title/ID, company and hub. |
| `role_saved` | A new save or priority action that saves a role; public role title/ID, company and hub. Unsave and changes to an already-saved role do not count as another save. |
| `locked_role_clicked` | A locked role or company is selected; only the information already available to that visitor. Masked companies remain masked. |
| `pass_viewed` | A pass is actually visible in landing pricing, the pricing page or paywall; normalized plan, displayed GBP price and surface. |
| `pass_clicked` | An explicit pass CTA; normalized plan. Automatic checkout resumption after login does not add another click. |
| `checkout_started` | Billing API returns an actual Stripe Checkout URL; plan and GBP currency. Opening an existing subscriber's billing portal does not count as a new checkout. Sent immediately before navigation. |
| `checkout_completed` | The authenticated sync API verifies session ownership, complete/paid status and GBP currency; normalized plan and actual Stripe amount after discounts, converted from pence to pounds. A URL parameter alone cannot create a conversion. |
| `subscription_cancelled` | A signature-verified Stripe subscription cancellation or scheduled cancellation, after billing state is mirrored and only when current account consent is true. Contains plan and available GBP subscription price, with user ID as the distinct ID. |
| `search_performed` | A nonempty query settles for 900 ms; hub, known role family/sector/workplace, senior flag, presence of leftover keywords and bounded query length. Never the query, names or leftover keywords themselves. |

Plans use `week`, `month`, `quarter` in analytics, mapped from the product's unchanged `weekly`, `monthly`, `quarterly` IDs. Money is always a GBP number, never card/customer details. Verified checkout receipts have a browser duplicate guard. Stripe events use deterministic event UUIDs and stable Stripe timestamps for eventual PostHog retry deduplication. This does not claim strict immediate exactly-once delivery.

Sanitized campaign attribution is retained in session storage only after acceptance, and attached to subsequent relevant events. The final allowlist in `shared/analytics.ts` removes unexpected application properties. The browser filter also removes SDK `$set`, `$set_once`, form/element content, raw referrers, URL queries, fragments, auth codes and precise coordinates. No user object, email, name, notes, password or search text is passed to PostHog. `identify` receives only the opaque Supabase account UUID; sign-out or account changes reset the analytics identity.

Every payload replaces `$ip` with `0.0.0.0` and sets `$geoip_disable: true`. The EU project's **Discard client IP data** setting was visually confirmed on. Connections necessarily expose a network address to the service; that address is not an event property and location enrichment is disabled. Identifiers are pseudonymous, as explained in the privacy notice.

## Verification and operations

- `npm test`: consent gating, payload filtering, identity, races, UTM tags, checkout amount/status/ownership, webhook signature and opt-out tests, alongside existing product checks.
- `npm run test:db`: isolated local Postgres tests, including consent ownership and service-only access.
- `npm run test:analytics`: browser journey with real catalogue data and a disposable confirmed account, without sending email. By default PostHog transport is intercepted; `ANALYTICS_LIVE=1` uses real EU ingestion. `PREVIEW_URL` selects the deployment. Credentials come from the ignored `.env.local`. The test never purchases a pass and removes its disposable account in `finally`.
- `npm run build`, `npm run check:performance`: SDK gets a separate, consent-only budget (55 KiB gzip). Existing initial/application/map budgets remain unchanged. Measured SDK: 51,627 bytes gzip. Initial JS: 177,278 bytes; all non-SDK/non-map application JS: 331,681 bytes; initial CSS: 31,472 bytes.

Browser reports under ignored `test-results/analytics*` omit the project token. Verification campaign tags identify test traffic. Activity is visible at [EU events](https://eu.posthog.com/project/339484/activity/events); account linkage is inspected under People and groups. Use `page_view` in Product analytics for this exact-name event contract. Billing conversion extraction and cancellation delivery have server integration tests; no live card charge or real customer subscription cancellation is performed for verification.

Review event volume in the free project. Do not add a billing method, paid plan, replay or broad autocapture as part of this integration.

Production release: application commit `89650b7`, https://www.ezjobs.company. All ten live browser acceptance checks pass, with real EU ingestion HTTP 200 acknowledgements, no runtime errors and successful opt-out. The 16 production guides and their links/metadata pass. Live-domain page, hub, company, role-open and role-save events were inspected directly in the EU activity feed; the anonymous and account IDs appear together on one PostHog profile, whose properties contain no name or email. The standalone guide consent event was separately acknowledged by EU ingestion before closing the test browser. See [release evidence](analytics-verification.json).
