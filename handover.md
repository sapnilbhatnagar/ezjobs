# EzJobs handover

## Primary domain

Use **https://www.ezjobs.company** as the primary product domain. The user purchased it and confirmed it is already added to Vercel on 19 October 2026. This is the authoritative domain for future public links and production configuration. The user deleted ezjobs-woad.vercel.app from Vercel. It is historical only and must not be recommended as a fallback. Auth site/redirect URLs and scheduled collection now use www.ezjobs.company.

## Current objective and authorization

The user approved the real product build. Continue the London-first web product, using the approved Iris/white/glass Apple and Material direction. Latest planning target is 100,000 registered users by next year; this is not measured capacity. Native companions are a later discovery/filter/save/prioritise phase. The user additionally requested a deep NextMove aggregation/database review and larger London coverage. The initial source expansion is released; the latest request addresses visible coverage and personal workspace colours.

## Current implementation

- Dedicated Supabase project `jwazxgxywjnlldufrowx`, organisation `tnudjegffatifajfqvar`, Frankfurt, existing Free plan. CLI access resolved. Migrations001–018 applied remotely (018: tracker order and removal, 19 October 2026). Leave NextMove unchanged.
- React/Vite on GitHub `sapnilbhatnagar/ezjobs`, main, Vercel project `ezjobs` in `grapevine9`. Primary public URL https://www.ezjobs.company; deleted legacy alias https://ezjobs-woad.vercel.app (historical only). Current runtime1a9cadd, Ready and verified in deployment `dpl_AdbRMiJncX5n2tcBqA6TeNN6tRtT`. Later documentation-only commits retain identical application code.
- Real email/password/PKCE auth, confirmation/recovery, private account workspace, separate guest state/import, paginated full account export and password-confirmed own-account deletion. Deletion validates remote identity, rejects target IDs and respects enrolled-factor assurance. Shared roles remain. Google OAuth hidden until configured; native apps remain future work.
- Atomic/idempotent Top pick creates one application. Unsave/lower priority never deletes work. Employer visits never mark Applied. Plans use expected versions,409 conflicts, retained drafts and explicit account-version resolution. Offline retries retain request keys.
- 385 reviewed public source entries across eight ATS providers. Current observed4223 fresh London roles,353 canonical employers,354 map locations. Sources refresh8h, public freshness3days, four bounded workers, leases/backoff and confirmed-empty protection. Descriptions stored once, incremental changed-content indexing, separate freshness updates, current apply URLs/offices and bounded retention.
- Public search/keyset pages max100, map aggregate max500, on-demand descriptions and exact employer URLs. Public CDN proxy receives no user tokens. Private RLS tables13. Protected health reports source lag, both scheduler outcomes, HTTP failures and DB size without user data.
- Collection every15min and maintenance every5min are active; scheduled runs/HTTP200 verified. Do not reinstall them unnecessarily.

## Fresh roles and live feed (21 October 2026)

Discovery shows roles posted in the last 21 days (`ezjobs._eligible`, migrations 026 and 029); company sheets request `include_older` and get `company_summary`. Collection runs every 5 minutes (migration 027) with per-board cadence of 1, 2 or 6 hours by posting activity; unchanged feeds are confirmed by fingerprint (`sources.feed_hash`, `ezjobs_touch_source`). Clients poll `/api/catalogue?pulse=1` every 2 minutes. To inspect: `select status,count(*),min(next_poll_at) from ezjobs.sources where enabled group by 1` and `select public.ezjobs_pulse('london')`. Boards that move ATS (404 on every read) should be re-pointed like Wayve, Too Good To Go and Amplitude in migration 026, and the registry JSON kept in step.

## Job sources admin (22 October 2026)

/admin has a Job sources section: summary, Refresh all boards, per-board Refresh and Switch off/on, and Add an employer (Test board first). The API is `api/sources.ts` (admin JWT, same origin); database functions `ezjobs_admin_sources`, `ezjobs_admin_queue_sources`, `ezjobs_admin_set_source`, `ezjobs_admin_add_source`. Big employers (Big Four, Capgemini, Google, Meta, Microsoft, Amazon) need connectors for SuccessFactors, Eightfold or their own sites before they can be added; Workday boards can be added today.

## Account menu (20 October 2026)

The avatar opens `src/components/AccountMenu.tsx` (lazy chunk) on the map and tracker. /login and /account redirect signed-in people to /map, except while a chosen pass opens checkout. Admin preview (Full access/Free view) is available both here and in /admin. Paid passes show days left from `current_period_end` against the plan length in `PRICING`.

## Current follow-up: coverage visibility and workspace colours

User's recording and signed-in Safari show NextMove186 companies/200 roles with Week selected and open-only off. Source includes curated employers with no matching jobs and scatters coordinate stacks. EzJobs was showing only40 roles/29 employers in the prominent result header, while354 locations were on the map and279 were in one dense group. See docs/nextmove-aggregation-review.md.

New client changes use full bounded map summaries for a separate40-at-a-time employer directory, full role/employer header totals, correct company-card counts, an immediately searchable/paged dense-location chooser and full selected-company role paging. Geographic uncertainty remains visible; no invented office coordinates. Complete city responses are reused on pan/zoom. Cities over500 switch to viewport requests; explicit Search this area bounds stay fixed.

Shared `WorkspaceColourPicker` gives six panel previews on map and tracker: Iris(default), Graphite, Forest, Olive, Sand, Orchid. Browser preference persists across routes/reloads and updates other open tabs. Tinted chrome, white reading cards, neutral edges, no red/blue controls, no forbidden symbols. Existing glossy spring/sound/reduced-preference behavior remains. ES2022-capable browser build removes downlevel overhead and retains original bundle budgets.

Current scripts/verify-discovery-coverage.mjs passed all eight coverage/cache/paging/palette checks, including cross-tab colour updates; existing12-state UI check and106 unit tests pass. All live follow-up checks now pass:8 discovery,15 new palette/cluster accessibility states,12 regression UI states,8 deployment/API checks, protected health OK. Production build/type/noUnused, packaged four native ESM handlers and budgets pass. Local bundle164306/27821/234486 bytes gzip(entryJS/CSS/allJS), font84884. Runtime is committed/pushed and live-verified. Non-sensitive evidence is in docs/production-verification.json; latest raw reports in discovery-coverage-live/, discovery-ui-live/, deployment-verification.json and operational-health.json. Next: operated-beta roadmap below, keeping progress/design/handover current. No disposable account credentials currently exist, and no emails should be sent.

## Resend and secrets

User selected **EzJobs <ezjobs@ezpost.tech>**, explicitly confirmed a dedicated sending-only key restricted to ezpost.tech and its Supabase SMTP use. Resend sending DKIM/SPF records are verified. Its “Partially Failed” domain warning concerns receiving MX; no DNS changes were made. Supabase SMTP is configured with branded confirmation/recovery HTML templates. TLS and SMTP authentication pass. **User declined test emails. Do not send delivery checks. Inbox delivery remains untested.**

Ignored mode-0600 `.env.local` contains public Vite URL/key, server Supabase URL/publishable/secret keys, CRON_SECRET and RESEND_API_KEY. Never print values or pass them in shell argv. The Resend credential is needed only for Supabase config push, not browser/Vercel application code. Vercel production has the six Supabase/cron environment variables configured via stdin. Google OAuth credentials and native apps do not exist.

Do not use the old NextMove env management token: it reaches only NextMove. The current Supabase CLI credential reaches EzJobs and is linked correctly. `supabase db push` applies successfully, then warns about its optional pg-delta cache because Docker is absent. This is not a migration failure. Do not repeatedly try Docker or upgrade plans.

## Verification and operating limits

Runtime90368f6 passed106 unit tests, local PostgreSQL/RLS/mutation/export tests,8 cloud API checks,8 browser account journeys,5 conflict/offline checks,12 UI states,5 live account-control API checks,4 live account-control browser checks and8 deployment/API/cache/collection checks. Disposable accounts were deleted via tested app/API; cleanup removed the fixture. No real customer test account or delivery email was used. Raw ignored reports are under test-results/production. See docs/operations.md.

Local synthetic DB benchmark:50k roles/100k accounts/1m applications, medians33.71ms search/9.86ms viewport/.73ms own workspace,484MB synthetic storage. Current cloud DB about64MB. Small cloud measurement initially saw one503 in a cold batch; cause unconfirmed. Follow-up20 warm/12 cold/12 private reads/5 sequential private writes passed, medians13/244/105/61ms. Warm responses were STALE cache served during revalidation, not misses. Native bbox plan72.9ms versus939.8ms scalar alternative; slower change rejected. Preserve initial failure and do not claim sustained capacity.

## Resume commands

- `npm test`; `npm run build`; `npm run check:performance`; `npx tsc --noEmit --noUnusedLocals`; `git diff --check`.
- For backend changes: `npm run db:local`; `npm run test:db`. Isolated PG17, socket `/tmp/ezjobs-pg-501`, port56117, Unix only, test-results/postgres. Never use NextMove DB for tests.
- `vercel build --prod --yes --scope grapevine9`; `node scripts/check-server-package.mjs`. Tests belong outside api/. API imports use explicit.ts paths with emitted-relative rewriting. Rebuild via normal npm build before comparing frontend assets to Git deployment; Vercel local injection can change hashes.
- `node scripts/verify-discovery-coverage.mjs`; `node scripts/verify-live-ui.mjs`. PREVIEW_URL selects local5174 or live. Original test:ui uses an unconfigured fixture server, not real catalogue. Source review of NextMove remains read-only.
- `node --env-file=.env.local scripts/backend/verify-deployment.mjs`; `node --env-file=.env.local scripts/backend/health.mjs`. Never print secrets.
- Account tests require freshly recreated no-email disposable fixtures from backend/verify-cloud.mjs, followed by verify-production/resilience/account-controls scripts and strict cleanup. Account-control tests refresh sessions after global sign-out checks. Do not recreate accounts merely for this visual release.

## Remaining roadmap

External alert ownership/vendor, backup/restore rehearsal, map-provider terms/capacity, retention policy, realistic sustained cloud load/soak/failure tests, rollout controls and measured resource/cost decisions remain broad-launch gates. Existing Free resources are beta infrastructure, not100000-user proof. Email rate limit2/hour and provider capacity need planning before opening registrations widely. Inbox delivery remains untested by explicit user instruction. No paid commitment is authorised. OAuth/MFA UX and native companions require their own implementation. New geographies use reviewed source/location data and enabled city/country configuration.


## Active geographic plotting release

User rejected the remaining centroid stack. New London display positions now persist through migration016 for city-only offices, preserving39 source-located registry entries and all metadata/roles.346 registry city points distributed across London; live locations remain354. See server/cityMapLayout.ts (server only, ID seeded, London-only), tests, migration016 and updated importer. Explicit map-area search passes located_only through API/RPC; SQL excludes city-only points from proximity evidence, while automatic viewport requests retain display points. Compact overview pins and progressive hover/focus labels reduce clutter.111 unit tests, expanded SQL, first9-check browser suite and budgets pass; source/type checks pass. Final local17-state screenshot/a11y checks and12-state regression suite pass, all four packaged handlers load. Overview100 rendered markers,353 distinct coordinates/354 live locations. All39 source-located entries exactly match previous committed data. Source publishing; live10-check suite including actual located-only API verification follows. No emails/accounts used.

Geographic release1a9cadd is Ready and verified in dpl_AdbRMiJncX5n2tcBqA6TeNN6tRtT. Live:10 focused checks,17 new geographic/palette/cluster screenshot/a11y states,12 regression UI states and8 API/deployment checks all pass; health OK.111 unit tests and SQL through016 pass. Browser review selected Beam from a distributed pin and verified all20 roles.100 overview markers at1440px,353 distinct coordinates/354 locations,353 employers/4223 roles. All39 source-located registry records match the prior commit. Corrected real-area test setup to use a desktop map before selecting bounds; test-only change is in the documentation checkpoint. No email/account fixtures. Current raw evidence geographic-live/, geographic-regression-live/, deployment-verification.json and operational-health.json; durable summary docs/production-verification.json. Next: operated-beta rollout gates, and reviewed geographic/source data for any future city. Do not rerun migrations, source import or SMTP setup unnecessarily.

- 2026-10-19: real company logos (`api/logo.ts`, `server/logo.ts`), expandable map clusters (`MapCanvas`), louder layered interface sounds (`interactionSound.ts`). The local feedback and UI scripts already failed before this change because they expect sample data (Monzo as a standalone pin) while local development reads the live catalogue; discovery coverage passes.

## Primary-domain DNS verification, 19 October 2026

www.ezjobs.company and ezjobs.company are correctly attached to the EzJobs production deployment. Purchased through Vercel at19:31 BST; intended and current nameservers match ns1/ns2.vercel-dns.com. Authoritative DNS, Google DNS and Cloudflare1.1.1.1 return valid A records. Verified www HTTPS200 with normal TLS certificate validation using a resolved Vercel address; apex HTTPS308 redirects to www. The current network resolver still returns cached NXDOMAIN from the .company parent zone, with2689 seconds remaining when checked at19:50 BST. Safari's failure is therefore local/upstream negative DNS caching, not a missing Vercel record or deployment failure. Allow the cached negative response to expire, or use an independent network such as mobile data. Do not reconfigure working domain records to address this cache. No DNS/auth settings changed; no email sent.

## Deleted alias migration, 19 October 2026

User removed ezjobs-woad.vercel.app. Primary remains https://www.ezjobs.company; do not restore the old alias or recommend it. Supabase auth site_url and login/recovery redirect allowlist now use the primary domain, retaining existing localhost entries. Reviewed CLI diff contained only those two fields before push; no SMTP/security settings changed and no emails sent. Local config and operational-script defaults updated. Migration017 replaces the exact collector URL allowlist and updates the existing cron destination to the primary domain while preserving its Vault token. Service schedule RPC accepted new URL and returned job1/15-minute cadence. Authenticated primary collector HTTP200 with12 bounded source claims was verified with TLS validation and a resolved Vercel address while local DNS is cached. No customer account work changed. Google/Cloudflare/authoritative DNS resolve the primary; network resolver's earlier negative cache is expected to expire around20:35 BST. Use mobile data/hotspot to access sooner; no working DNS records changed. Old immutable migrations/historical reports retain the removed URL by design.

Primary-domain migration verification complete:120 unit tests, local SQL integration and TypeScript checks pass. Auth readback shows no config differences. Hosted017 applied and new exact scheduled URL accepted by service RPC. No email delivery tests or customer account writes.


## Paid access, admin portal and map tour, 20 October 2026

Stripe live account acct_1UShHC4uZzRApjvY; test work used the "EzJobs sandbox" (acct_1UShHm9fQY5zO5ew). `scripts/stripe-setup.mjs` is idempotent and has been run in both: live product prod_VTf1a79MTbHKop with three GBP subscription prices (lookup keys ezjobs_weekly/monthly/quarterly), default billing portal bpc_1UShhk4uZzRApjvYtvZCU4Mi (cancel at period end, plan switching, invoices), webhook we_1UShhk4uZzRApjvYafa2nVpQ to https://www.ezjobs.company/api/stripe-webhook. Vercel Production has STRIPE_SECRET_KEY (live restricted key), STRIPE_WEBHOOK_SECRET, VITE_STRIPE_PUBLISHABLE_KEY and SITE_URL. `.env.local` holds test-mode keys plus a `stripe listen` secret for local work; vite serves /api/billing, /api/admin and /api/stripe-webhook locally.

Migration 019 (applied to the hosted project) adds ezjobs.admins, billing_customers, subscriptions, payments and explored, with RLS, service-only billing writes, `ezjobs_entitlement`, `ezjobs_admin_overview`, `ezjobs_is_admin`, `ezjobs_explored` and `ezjobs_set_explored`. Local SQL suite covers billing sync idempotency, replayed invoices, cancellation, admin refusal/acceptance, explored privacy (RLS table count 19).

Verified end to end on localhost with a disposable example.invalid account: pricing tile, signup page with plan carried, sign-in straight to hosted Checkout, Stripe test card, return with instant unlock and success dialog, webhook deliveries all 200, entitlement monthly until 20 Nov, payment row £11.99 test, admin overview and coupon creation (test coupon WELCOME20 left in the sandbox), cancellation synced. Proxy gating checked against the real catalogue: free 10 of 100 links and cacheable, paid 100 of 100 and private, locked detail 402, forged token falls back to free. Test account, its rows and the temporary admin grant were removed. No live payment was made.

Known gaps: Supabase catalogue RPCs remain callable anonymously, so a technical user could bypass the proxy redaction; move redaction into SQL for hard enforcement. Admin overview lists up to 500 members per page. Stripe Tax is not enabled (prices are tax-inclusive). The keys were pasted in chat on 20 October; roll them in the Stripe Dashboard when convenient and update Vercel.

Upgrade flow fix, 20 October 2026 (later): choosing a plan as a guest now closes the plans sheet before opening sign-in (it previously stayed on top, blocking the page). The chosen plan is kept in `ezjobs.pending-plan` (24 hours) instead of the email-confirmation URL, because Supabase only allows the exact `/login` redirect; once a session exists the access provider resumes checkout from any page. Any route change closes the sheet and a back-forward restore from Stripe clears a stuck spinner. Verified locally with a disposable account: guest to sign-in to weekly Checkout, signed-in quarterly Checkout from the map, return without a loop. Live key checked directly: Checkout session, billing portal and customer delete all succeed (temporary customer deleted, session expired).
