# EzJobs operated-beta runbook

## Cloudflare site releases

Use Node 24, Wrangler access and the production public Supabase and PostHog build settings in `.env.local`. Leave `VERCEL_ENV` unset during the Vite build. Run the [release checks](#tests-and-release) from a reviewed checkout. A Git push alone does not publish the site. Verify Cloudflare and the live build on www. If needed, use Wrangler rollback with the same config and a known good version. Keep the dashboard routes when rolling back.

Cloudflare owns the HTTPS www catch-all for ezjobs-site. The more specific /job/*, /role/*, /jobs* and /mcp* remain on ezjobs-index. The proxied root has a 308 redirect rule to www. Keep the free limits and fail-closed routing. Do not enable Workers Cache on the static site. Keep fetch_redirect_error enabled so source requests can reject redirects. The 05:00 UTC reserve and 07:20 UTC email schedule belong only to ezjobs-site. The Supabase schedule remains primary. Check actual completed sources as well as HTTP status using the protected health check and the scheduled responses. Do not trigger the email task for a smoke test.

Set server credentials only through Worker secrets. Never bulk upload .env.local, which contains Stripe test keys. VERCEL_ENV on the server is the existing production guard for signed reports and workflow identity. Keep preview URLs disabled. Preserve the existing OAuth wrapping key in GSC_OAUTH, the GSC_SERVICE_ACCOUNT fallback and the read-only POSTHOG_PERSONAL_API_KEY for admin reports.

### Fabric Stripe billing

Production uses one restricted live API key from FABRIC AI SYSTEMS. Keep STRIPE_MERCHANT set to fabric in the Worker config. Store STRIPE_FABRIC_SECRET_KEY, the EzJobs billing destination's signing secret in STRIPE_DIRECT_WEBHOOK_SECRET and the EzJobs portal ID in STRIPE_EZJOBS_PORTAL_CONFIGURATION as production-only encrypted bindings. The latter two verify events and select a portal. Neither authorizes Stripe API calls. Leave STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET for local sandbox tests only.

Use the existing destination at https://www.ezjobs.company/api/stripe-webhook. Check all four EzJobs price lookups, the three recurring prices in the EzJobs portal and cancellation at period end. Confirm an unsigned POST returns 400 and Stripe reports a new signed delivery with HTTP 200 and received true. For recovery, compare any missed invoices against the recorded invoice IDs before retrying. The same invoice ID cannot create a second payment. Admin payment checks use only Fabric. Earlier merchant receipts stay in the ledger and can show as unavailable.

## Verify search access after a release

The job sitemap index and all numbered files expire together at the next UTC hour, including cached responses for missing partitions. Successful XML can still be reused during an outage. HTML has its own cache policy.

`npm run build:site` checks `X-EzJobs-Version` on the index and every numbered file. It also requests a fresh copy of the index. If the two index versions differ, it checks the routes in both sets separately. A mixed read gets one fresh attempt from the index. If a publication landed between reads, repeat the comparison after the hour. Count only a complete set from one snapshot at a time.

For wider free previews, use the `searchPreviews` counts in the Job index publish log. A manual publication checks every selected page against its compressed record and sitemap before switching versions. Run `node scripts/seo/verify-directory.mjs` on www to check a live sample, including the original noindex address. Track the cohort by the `/job/…-x` suffix with twelve hexadecimal digits. Its last child sitemap number can change as earlier groups grow or shrink.

Keep the `SITE` service binding from `ezjobs-index` to `ezjobs-site`. A direct fetch to www from a Worker in this zone can reach the paused origin. The binding handles both /api/discovery lookups for jobs missing from the index and /sitemap.xml reads for Bing. Test the real job route as well as the API. Run `node scripts/seo/verify-directory.mjs` and verify that /job/unpublished-test-id returns 404 with noindex. A temporary lookup failure should return 503 with Retry-After. Deploy the index separately with `npx wrangler deploy --keep-vars --config cloudflare/jobIndex/wrangler.jsonc` after tests and sitemap coverage pass. Keep submissions to search providers on their existing external endpoints.

Run `npm run verify:schemas` on the final build. After deployment run `SEO_ORIGIN=https://www.ezjobs.company npm run verify:seo -- --compare-build` to compare every guide’s JSON-LD with that same build. Avoid sending identical markup to Schema.org twice. If the validator pauses requests, wait before retrying. Run `node scripts/seo/verify-search.mjs --all-guides` for the eight marked routing checks. These cover the clean canonical, preview permissions, challenge responses, article markup and tagged ChatGPT links. A test that names a crawler cannot establish access from its network.

With the local Cloudflare analytics credential, `node --env-file=.env.local scripts/seo/verify-search.mjs --edge --all-guides` also reports sampled HTML counts. Compare OAI-SearchBot, ChatGPT-User and GPTBot separately in the ChatGPT section of Admin. Inspect response codes across content types before inferring a block. A denial can be plain text. Check the [published crawler addresses and purpose](https://developers.openai.com/api/docs/bots) before changing a CDN rule. Keep account routes and private data protected.

## Job pages answer 429 or 503

- 429 with "error code: 1027" comes from Cloudflare: the free requests of the day are used up. They return at 00:00 UTC. Nothing can be done for free before that. The Job List and the map go on with the live catalogue.
- 503 with a long Retry-After can mean a crawler or class of pages has spent its allowance. Read `budgets`, `crawlers` and `built` at /status of the ezjobs-index Worker.
- 503 with Retry-After 60 and `index_failure` in the Worker's log is a fault. An index that stops the store three times gives way to the one before it.
- Reads and publishes that fail during an outage need no repair. The next scheduled run catches up. To hurry it, run `gh workflow run job-index.yml -f task=publish` after midnight UTC.

## Automatic public lists

For a manual refresh the runner audits the graph from `/jobs`, even when that version is already live. Read `firstPageJobs` in the Collection audit for each job sitemap group. It counts distinct links on reachable collection first pages and the subset within four clicks. Deeper results, salary pages and other job pages can also link to a vacancy. The scheduled check skips rendering when the current lists are already available.

The Job index workflow runs refresh after a successful publish. A separate check at 02:41, 06:41, 10:41, 14:41, 18:41 and 22:41 UTC retries missed versions. A current version skips publication. Both paths check remote, Tokyo and compliance pages on www. Dispatch a repair with `gh workflow run job-index.yml --ref main -f task=refresh`. This does not read employer feeds, submit URLs, publish the underlying index or deploy a Worker. The existing GitHub identity expires automatically. No agent, laptop, deployment token or persistent session is required.

The catalogue row snapshot normally runs seven minutes past each UTC hour. Check `ezjobs.directory_version.built` and compare it with the new jobs' first sightings before a manual publication. A refresh alone cannot add new jobs. When a publication is needed, check for an existing run, [Worker request usage](https://developers.cloudflare.com/workers/platform/pricing/) and [Durable Object usage](https://developers.cloudflare.com/durable-objects/platform/pricing/), including SQLite rows written. Use `gh workflow run job-index.yml --ref main -f task=publish` to build from the available snapshot without starting another employer sweep. Verify both publication and refresh.

The publisher validates every list against the public renderer, including its canonical URL, job links and structured data. It sends 384 files of independently compressed pages to the separate lists object. A single release may use up to 340 MiB. The previous release remains active during upload. Only a complete matching byte, part and page count can activate a new version. A fall in coverage above 25 percent requires investigation. Check the index timestamp before retrying a failure. Refreshing an old version cannot renew its 12-hour lifetime. If the source is stale, fix the index publisher first.

The Worker caches each file and the selected HTML for up to four hours each, bounded by the source expiry. Read X-EzJobs-Delivery, X-EzJobs-Version and X-EzJobs-Snapshot on www. A previous fresh response may remain until its own expiry. The normal Worker deploy preserves the lists object. To roll back the reader, redeploy the last known good Worker code and leave the published index alone. An old manual snapshot binding can be removed on the next ordinary deploy.

Admin’s Page availability table shows seven UTC dates of HTTP 402, 429 and server errors for the Directory, individual vacancies, verified Bingbot and verified Googlebot. The crawler columns cover all GET requests on www, including non-HTML responses. Missing or truncated results show as unavailable. The counts can overlap and may be sampled. Compare complete days with each search engine's dated report. When HTTP 402 appears on a public page, check the site binding and both live and closed listings. Anonymous requests for restricted details on the catalogue API can legitimately receive 402.

Check `crawlers` and `budgets` before treating aggregate 503 counts as a site outage. When the shared allowance for bulk crawlers runs out, those agents can receive a 503 with a retry time. [Cloudflare counts cached Worker requests](https://developers.cloudflare.com/workers/platform/pricing/) even when the script does not run. Check both Worker requests and Durable Object requests, including the publishing overhead. Direct static serving bypasses the existing redirect and expiry checks.

## Optional manual pilot fallback

A snapshot lasts for at most 12 hours from the time of the index. It applies only to public HTML on www. Job details, queries and authenticated reads stay dynamic. The script checks age before opening a file. The live renderer handles missed or expired files. Worker requests still count. Check the two allowances separately. A Worker limit can still produce a 429.

Run the following from a clean, current main checkout. Use a fresh directory for each run. Confirm the successful snapshot run belongs to this repository at the local commit. Only the standard Job index workflow on main may read the packed index. The one-day artifact contains public HTML and a headers file.

```sh
gh workflow run job-index.yml --ref main -f task=snapshot
gh run list --workflow job-index.yml --limit 3 --json databaseId,headSha,conclusion
gh run download "$RUN_ID" --name public-lists --dir "test-results/lists-$RUN_ID"
node scripts/index/listSnapshot.ts prepare "test-results/lists-$RUN_ID"
npx wrangler deploy --dry-run --config "test-results/lists-$RUN_ID.wrangler.json"
npx wrangler deploy --keep-vars --config "test-results/lists-$RUN_ID.wrangler.json"
```

Check X-EzJobs-Snapshot, X-EzJobs-Version, HTML and canonical links on anonymous requests to /jobs/role/compliance and /jobs/role/embedded-engineer. Existing cached responses can predate the release. Check a job, robots.txt, both sitemaps and a private route as well. If the index changed before preparation, discard the files and rebuild. A normal deploy with `npx wrangler deploy --keep-vars --config cloudflare/jobIndex/wrangler.jsonc` removes the optional binding. Previously cached copies may remain until their TTL runs out. Do not attach permanent deployment credentials to the publisher.

## Who reads the site, and what search engines are told

- Admin Overview and the channel pages read /api/admin?view=growth. server/siteReaders.ts uses the site-scoped CLOUDFLARE_ANALYTICS_TOKEN on ezjobs-site and in .env.local. Check the read-only token in the Cloudflare profile if access fails.
- The index Worker counts job page requests by referrer or tag from 24 December 2026. Its /report answers administrators alone. Keep only daily totals per service for a month. Repeats, failed loads and some automation can count, and cached requests can be missed. Use [PostHog EU](./analytics.md) for consented visitors.
- The Bing command and Admin use the previous dated index count and independently dated totals for impressions and clicks. A missing reading has no value. Check the dates before drawing conclusions about a change in indexing.
- Reads begin on 23 December 2026, when ezjobs.company moved behind Cloudflare.
- BING_WEBMASTER is a Worker secret. Bing's reported daily and monthly quotas and our own 100 URL daily ceiling all apply. Each round reserves up to eight places for new or revised answers. Only a confirmed Bing response updates the saved revision date. The admin report uses the same key to fetch dated figures at most once an hour. The Worker's public /status lists aggregate submission counts, failures and retry times.
- After the answer slots, Bing receives the revised first pages from `resultPages` in `shared/searchPilot.ts` if they still appear in the published index. Only selected employer pages qualify. `bing.revisedListsAccepted` counts acknowledgements across days for the current `resultRevision`. The sitemap uses the later of the editorial date and the newest posting. Do not advance the editorial date for routine vacancy turnover.
- Bing also takes published statistics and weekly reports in rotation with job lists. Use the same eligibility functions as the sitemap. Exclude downloads and previously accepted addresses. Lists linked from guides and the search pilot go first within each topic. All of these share the daily allowance.
- For revised list HTML, publish the index from main through the existing Job index workflow with `task=publish`. Confirm the refresh job saved the new list files before deploying the index Worker. Files containing revised pages have a revision in their cache keys. For another render on the same date, change the file suffix in `listPacks.ts` and keep the submission date. Other files retain their normal keys.
- [Cloudflare can defer a Durable Object update](https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/) for up to five minutes by default. Check a fresh response from the live renderer before warming the public sitemaps. Compare the ordinary URLs, their version headers and the sitemap dates. A 100% Worker deployment alone cannot confirm that an active object has adopted the new code.
- When Bing fetches `jobs-sitemap.xml`, its entry count can initially represent child sitemaps. Count the distinct page URLs in those files separately. Use Bing’s dated crawl statistics for indexed pages.
- Copy verified final Google totals with `node --env-file=.env.local scripts/seo/index-coverage.mjs DATE INDEXED EXCLUDED START END CLICKS IMPRESSIONS POSITION`. Use the performance export for the same www property and weight position by impressions. Leave hourly provisional totals out. Admin uses the newer saved period if Google cannot be reached and preserves an empty successful live response.
- IndexNow normally posts two changes together every 432 seconds, up to 400 URLs per UTC day. A final single URL takes 216 seconds. Only a 200 or 202 advances the queue. A 429 pauses all participants for six hours or the requested delay if longer. After throttling, retry one URL and allow eight minutes between single receipts for a day. Check announced.slowUntil and announced.dailyLimit at /status. Leave pending URLs in the queue. The daily comparison checks the largest lists for changes in the job count, employer count or newest listing. The direct Bing API has a separate quota. Check `announced.retryAt` before investigating an idle queue or sending a manual notice.
- Run `node --env-file=.env.local scripts/seo/bing.mjs --trial` for exact Bing page rows and crawl dates on the 16 revised collections, the London sponsorship guide and its linked list. Allow about two minutes for spaced lookups. Missing traffic rows are unknown. A crawl on the revision day cannot establish whether Bing saw the edit. The linked London list has no editorial revision in this comparison.
- For the 24 international pairs, run `node --env-file=.env.local scripts/seo/bing.mjs --international` separately. Allow about six minutes for 48 read-only lookups. Match `trialPages` by pair and group. Only revised pages have an editorial date. A crawl date does not establish indexing. Preserve null traffic when Bing omits the page.
- Use `node --env-file=.env.local scripts/seo/bing.mjs --edge` for public error examples. The optional Cloudflare read uses the analytics token. It excludes test agents. Search engines may exclude a URL before making any request.
- ExaSearchBot and Epochal-Search can each use 6,500 page builds a day and PerplexityBot can use 36,000. GoogleOther and RiverBot can use 3,000 and 1,500 respectively. Perplexity-User remains separate. At 76,000 total builds bulk crawlers pause on ordinary pages. The next 10,000 builds are available for other traffic including Bing and visitors. Browser document navigation, named search agents and user-requested assistants can continue through 86,192. Guide destinations and monitored lists can continue through 86,384. The final 128 builds through 86,512 serve sitemaps. Store counts do not measure the whole account. Check both Worker and Durable Object requests against their separate free limits, including refused requests. Keep Retry-After and check again after the UTC reset.
- Each production build runs scripts/keep-assets.mjs, which brings the app files of the last 14 days (30 MB at most) along from the live site, listed in /assets/kept.json. The build log says how many. If Googlebot meets many 404s under /assets in Cloudflare, look there first.

Runtime `90368f6` adds account data controls and protected health to the London release. The dedicated Supabase project is `jwazxgxywjnlldufrowx`; migrations001–017 are applied. NextMove is unchanged. Current verification remains a beta milestone, with sustained capacity and external alerting still to be established.

## Domain and Cloudflare

ezjobs.company is registered through Vercel and uses Cloudflare's name servers. Keep both the apex and www proxied. Disabling the proxy bypasses the Worker, including the Stripe webhook. Restore a known good Cloudflare deployment if a release fails. The Vercel project is paused.

- Keep the two www A records on Vercel’s old name servers while those servers can still be used by clients.
- Those two records point the old name servers at Cloudflare as well. Without them, a network that still remembered the old name servers mixed Vercel's address with Cloudflare's connection record, and Chrome could not open www at all (ERR_QUIC_PROTOCOL_ERROR or ERR_CONNECTION_CLOSED) while curl could. After any DNS change, test with a real browser on the network's own DNS, not only with curl.
- Cloudflare serves the public certificate and renews it automatically. Preserve the existing redirect and cache exceptions for `/.well-known/acme-challenge/`.
- For releases, use the Cloudflare deployment version, the live asset comparison and the Worker response checks above. The registrar and legacy DNS records are separate from site hosting.

## Health and collection

The scheduled Worldwide job index sweep keeps its provider rates, read windows and retry delays. Workable checks due employers from `scripts/index/approved.txt` and the cached catalogue registry before other due boards. If the saved registry cannot be read, the usual order applies. The Teamtailor sweep also reads reviewed tenant IDs missing from the pinned directories. Only provider subdomains qualify for that addition. Confirm each employer and actual adverts before approving a board.

Check the sweep totals for completed reads, rate limits and the number still waiting. Check the subsequent Job index publication for stale confirmations and the actual 21-day totals. An approval alone cannot put a vacancy on the site.

Each sweep saves its role data in Cloudflare before writing the private review file in Supabase. A failure on the final `POST /api/world?sweep=…` can leave the review date behind the job data. The runner checks the file against the same size and board rules as the site, then retries only that upload after three and six seconds on network failures or HTTP 5xx. Each attempt uses the same bytes and a fresh workflow identity. Check the file date and the next publication's provider totals before considering another feed run. A manual sweep would contact all eight providers.

```sh
node --env-file=.env.local scripts/backend/health.mjs
```

This calls the protected `/api/health` endpoint with the existing operator secret. Keep the key in ignored mode0600 `.env.local`; never paste it into URLs, logs or command arguments. Anonymous requests receive401 and every health response is `no-store`. The response contains aggregate public-catalogue counts, database bytes, due/retrying source counts and recent scheduler outcomes. It contains no account notes, credentials or user identifiers.

Health returns 503 when no fresh catalogue exists, successful source evidence is older than 24 hours, sources are overdue by 24 hours, scheduler runs are missing, failed or stale, or the latest scheduled HTTP failed. A healthy collector can claim zero boards.

The operator response also reports `intake`. At 440,000,000 database bytes and above it reports `paused`. Missing or invalid measurements report `unknown`. Both states return 503. Existing roles can still refresh and close while intake is paused. An `open` reading indicates available space only. Check actual admissions with `max(first_seen_at)` on real jobs and compare consecutive routine polls. Posted dates can change on existing records.

Keep `shared/catalogueIntake.ts` aligned with `ezjobs_reconcile_source` and the expansion guard in migration 202612211751. The 500 MB plan size is separate. Before rebuilding a bloated index, inspect its definition, expected size, room for a second copy, pending leases, bulk work, long transactions, lock waits and maintenance. Rebuild one justified index at a time with `REINDEX INDEX CONCURRENTLY`. Recheck bytes, definition, validity and collector health after each operation. The old vector retirement procedure in `scripts/backend/search-space.sql` predates the removal of `search_document` and is unsuitable for this schema.

Supabase Cron dispatches feed collection 20 times per hour and runs bounded maintenance every five minutes. The token comes from Vault. An unsuccessful Edge dispatch selects the protected www collector on the next run. Inspect the latest HTTP status and completed source count before changing infrastructure.

Public catalogue reads on www advertise 60 seconds of shared caching, 120 seconds of stale-while-revalidate and 15 seconds of browser caching. The first anonymous browse pages have a separate Cloudflare Worker, `ezjobs-public`. Its `X-EzJobs-Cache` header identifies a hit, a new read or a saved fallback. Private data and account responses stay out of that cache.

On the London map, the default 45-day role list uses the same public first page as Job List. Only the exact anonymous tech and all-industry requests qualify. Map pins, paid reads, filters, later pages and versioned refreshes stay separate. Run `scripts/seo/verify-fallback.mjs` to check the list when only the public cache answers. Keep robots restrictions on the separate index host and the site API.

Look for `catalogue_upstream_failure` or `catalogue_connection_failure` on `ezjobs-site` when investigating a catalogue error. Use only the sanitised category and upstream status or code. Keep search strings, headers, credentials and notes out of logs.

## Account data

Signed-in users open `/login`, then **Your account data**. Export downloads a local JSON file containing account identity, preferences, application plans and complete stored activity. Role title, company and source link provide readable context. The owner is derived from the session; callers cannot choose another account. Each page has at most100 rows and activity has its own cursor/index, so export is not limited to the50 events shown in a workspace snapshot. A50MiB browser limit fails explicitly before downloading, rather than silently truncating.

Deletion requires the current password and an exact `DELETE` confirmation. The server validates the session remotely, rechecks the password and uses only that verified identity for deletion. Requests cannot supply a different user ID. Enrolled verified factors require an AAL2 session. Account deletion cascades through private preferences, applications, activity and retry receipts; shared employer roles remain. The current browser is signed out and shown a clear deleted state. Separate guest data remains local to the browser.

Current login is email/password. Google remains hidden until configured, and OAuth-specific reauthentication must be added before enabling it. Do not advertise a complete MFA sign-in flow until its step-up UI and private-data assurance policies are implemented. Existing verified factors are not bypassed for deletion.

## Storage and recovery

Retry receipts store fingerprints, not copies of notes, and expire after7days. Rapid plan history coalesces over5minutes; explicit stage changes remain. Operational source runs expire after30days. Unreferenced closed roles expire after30days; referenced application work remains. Cleanup processes bounded batches instead of running during customer requests. Monitor database size and cleanup throughput as traffic grows.

Backup/restore rehearsal, operational alert ownership, source/map-provider capacity, account retention policy and sustained cloud load/soak tests remain rollout gates. Current Free resources do not establish100,000-user capacity. Do not upgrade or commit spending without authorization.

## Tests and release

For site changes, run the tests and build from the same checkout that will be deployed. The site build checks the bundle budgets before retaining older assets. It checks both live sitemaps and the static routes.

```sh
CLOUDFLARE_ANALYTICS_TOKEN='' npm test
npm run build:site
```

Use `npm run test:db` for database changes. For a reviewed site release, run `npm run deploy:site` and record the Cloudflare version. It rebuilds before deploying `cloudflare/site/wrangler.jsonc`. Verify the published build after propagation.

```sh
node scripts/backend/verify-deployment.mjs
node --env-file=.env.local scripts/backend/health.mjs
SEO_ORIGIN=https://www.ezjobs.company npm run verify:seo -- --compare-build
SEO_ORIGIN=https://www.ezjobs.company node scripts/seo/verify-fallback.mjs
```

The deployment check is read-only by default. It compares the live app to `dist`, exercises the public browse cache and checks that a restricted preview is visible while its protected detail API denies anonymous access. Only an explicit `--collect` with operator credentials requests an extra feed collection. The site and job index have separate deployments. Check [search access](#verify-search-access-after-a-release) for changes to either Worker.

`verify-cloud.mjs` creates disposable admin-confirmed `ezjobs-test-…@example.invalid` accounts without emails. Run existing account journeys before deletion checks. Account-control API checks refresh fixture sessions because the sign-out journey deliberately revokes old sessions. `verify-account-controls.mjs --delete-second-fixture` deletes only its second fixture, and the browser account-control check exports/deletes the first. `cleanup-test-accounts.mjs` removes only the dedicated test prefix in this project, then deletes its credential fixture. Never use real customer accounts for these tests.

The owner declined delivery emails. SMTP TLS/authentication and templates are configured for `EzJobs <ezjobs@ezpost.tech>`; inbox delivery is untested. Do not send delivery checks.

## Cloud measurement limits

The small smoke measurement uses20 cached reads,12 cold viewport reads at concurrency3,12 private reads at concurrency3 and5 sequential private writes. Its medians were13/244/105/61ms. The initial attempt observed one503; subsequent direct/proxy reads and the recorded follow-up batch succeeded. Preserve the initial failure and do not convert this into a clean capacity claim. Its cause is unconfirmed; structured error codes now improve diagnosis.

A literal native viewport query measured72.9ms in one cloud plan, while a scalar-coordinate alternative measured939.8ms. The slower change was rejected. Plans, cache state and shared compute need representative sustained testing before changing query strategy or provisioning for the target traffic.

## Discovery and appearance verification

`node scripts/verify-discovery-coverage.mjs` checks real London totals, complete employer browsing, independent company-role/job paging, dense-location search and map request reuse. It simulates an oversized city to verify viewport fallback and explicit-area persistence without creating data. It also audits six workspace palettes at1440/360px, route/reload continuity and cross-tab changes. PREVIEW_URL selects a deployment. Preferences are browser-local; no private account record or email is needed. The client build targets ES2022-capable browsers.

## Primary domain and removed alias

Use https://www.ezjobs.company. The user removed ezjobs-woad.vercel.app; never recommend it as a fallback. Operational scripts now default to the primary. Auth site/login/recovery redirects and the hosted collector schedule use the primary, with existing security, SMTP and Vault credentials preserved. Migration017 enforces the new exact collector URL and updates the existing cron job. Current-network negative DNS cache was expected to expire around20:35 BST on19 October2026; authoritative/public DNS and verified HTTPS already work. Mobile data/hotspot bypasses that resolver while waiting. Do not change correct DNS records to address a cached NXDOMAIN response.

## Weekly job emails

The ezjobs-site Worker runs the alert task once a day at 07:20 UTC. It takes up to 40 due searches, oldest first, with one index request for each and a single Resend batch. Excess searches stay due. A week without new jobs sends nothing. Check the live schedule and the aggregate with `select count(*), max(sent_at) from ezjobs.job_alerts`. Preserve the free limit, including sign-in emails. Do not trigger a live batch as a release check.

## Refund a lifetime pass

The £39 pass is one payment, so Stripe sends no subscription event when it is refunded. After refunding it in Stripe, close the access by hand with `supabase db query --linked`: `update ezjobs.subscriptions set status='refunded', updated_at=now() where id='<checkout id, cs_live_...>'`. This also puts the pass back on sale until the offer ends. The offer closes by itself after 100 sales or at the end of 31 January 2027, whichever comes first. LIFETIME in src/lib/accessRules.ts holds the price, the number and the date.
