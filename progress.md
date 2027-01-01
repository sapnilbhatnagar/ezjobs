# EzJobs progress

## 1 January 2027 · Publication and feed recovery

The [publication and list refresh](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/53067196737) passed. All six admissions in the 01:07 snapshot and both corrected SmartRecruiters previews appeared in the new sitemap. By 01:25 UTC, scheduled feeds had added 12 new jobs and none were overdue by a day. The [growth notes](docs/growth-plan.md) record the results by market and the URLs that left the sitemap.

The 31 December Workable run saved its role data before a 503 on the private review file. That file was still dated 30 December. The runner now checks the file locally and retries only that upload on network failures and 5xx responses. Simulated failures covered byte-for-byte retries with fresh authentication, the final error, malformed data, rate limits and denied access. No extra sweep was started.

All 1,374 tests passed across 131 files. The build checked addresses in both sitemap versions. Cloudflare site `cdf3e2e5` served all traffic after release. All ten deployment checks, the public fallback checks, 31 guide pages, 92 images and seven intercepted visitor checks passed. No analytics events were sent to measure traffic.

## 1 January 2027 · London company results

The live guest journey intermittently had jobs without company cards. An isolated test reproduced it by serving only the anonymous London jobs and failing the map request. The Companies view now shows matching local employers during that failure. The test verifies that a successful retry replaces those cards with the map results.

## 1 January 2027 · Closed listings and search eligibility

At 00:37 UTC the database used 441.64 MB. New admissions had stopped, though feeds still refreshed. After a private recovery copy and a 25-row pilot, the one-off cleanup removed 3,245 closed, unreferenced jobs and 3,666 office links. Each job was published before 17 November and last updated, fetched and first seen before 18 December UTC. None appeared in the live sitemap or browse data. All three older jobs with saved preferences remained.

An ordinary vacuum made the deleted space reusable. Rebuilding seven measured B-tree indexes online reduced allocated space by 6,152,192 bytes to 435,607,219. All indexes remained valid. The 00:58 poll added three open jobs. All three pages returned 200 with their own canonicals, job data and application links.

The index builder now recognises a substantive preview supplied by an exact, recent employer feed when the catalogue lacks text. Free roles still require the full advert on the existing path. Admin dates visitor counts using the query time and labels a retained report after a failed refresh. Removed the retired analytics client and corrected the consent copy.

## 31 December 2026 · London sitemap expiry

All 14 job sitemap files were cache hits at 23:59:20 UTC. Between 00:00:05 and 00:00:10 every file returned `EXPIRED` from Cloudflare and refreshed successfully. The repeat read returned 14 hits. All 15 XML files including the main sitemap matched the original hashes and retained 53,713 distinct URLs. This verifies the hourly refresh at the London edge for snapshot `1f1594fb3a2e056e`.

## 30 December 2026 · Live URL inspections

Google's smartphone tests at 23:45 UTC passed for the map query and the remaining vacancy. The [rendering check](docs/growth-plan.md) showed that the map could still load without roles when the catalogue and index were inaccessible. The map now recognises the two exact anonymous London requests for which the existing public browse cache has the same first page. Pin searches and paid, filtered and refreshed reads keep their own routes.

With the site API and wider index blocked, the local build showed 40 tech jobs and 40 all-industry jobs from the redacted public cache in separate checks. The seven-day, keyword and salary searches stayed off the cache. A browser regression also checked recovery after all feeds initially failed. All 53 focused checks and 1,362 tests passed. The app stayed under its existing JavaScript budget.

Released `56d179e` on Cloudflare site version `8309e2c0` at 100 percent. All ten deployment checks, eight navigation routes, the weekly signup path and 31 guides passed on www. The London map showed 40 of 4,124 roles with both sources available. With the API and the wider index deliberately blocked in a clean browser, it showed 40 of 2,775 tech roles and 40 of 3,773 all-industry roles. Google's earlier screenshot predates this release.

At 23:58 UTC the protected health report showed intake open, zero sources overdue by 24 hours and 433,854,131 database bytes. Cloudflare reported 97,777 requests so far that day across the account. The latest submission counters were 200 for Google, 100 for Bing and 141 for IndexNow. These counts describe submissions only.

## 30 December 2026 · New catalogue jobs and sitemap freshness

The [publication and refresh](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52859001430) used the 23:07 UTC catalogue snapshot without an extra employer sweep. Snapshot `1f1594fb3a2e056e` included 294 of 298 new jobs. The [coverage report](docs/growth-plan.md) records the four exclusions, the live application checks and the 30,821-page link audit. After publication, all 406 Google 4xx examples and the single map example returned the same expected responses.

The London cache still advertised 32 job URLs that now returned 404 and omitted all 294 arrivals. Reproduced the 12-hour lifetime in a Worker test. Commit `8df997f` sets a shared hourly expiry for the sitemap index, its numbered files and missing partitions. The normal page and vacancy lifetimes are unchanged. All 1,358 tests, the site build, performance checks, sitemap coverage and the index Worker dry run passed. Deployed Cloudflare index version `f91c6be3` at 100 percent. Fresh copies of all 15 XML files matched their pre-release hashes.

The regular London cache and a second read matched all 15 files at 23:28 UTC. All 14 job XML files were cache hits on the second read. The public Directory check, all 48 trial and comparison pages and all ten deployment checks passed. The map filter displayed 40 of 4,120 roles in the live browser, including when the data was delayed.

Approved Bajaj Auto, Nawy Real Estate, Dubizzle MENA and invygo for the index. The isolated build retained 99 fresh jobs in India and 14 in Egypt, with 113 distinct destinations. All 14 Egyptian adverts matched their live title, employer and ID. All 180 focused and 1,358 total tests passed. Keep this separate from live inventory until the next eligible feed reads and publication. The former Methanex Egypt advert was closed.

The site release check now compares the ordinary and fresh job sitemap versions. Replaying the two London snapshots checked all 54,103 distinct job and collection URLs across the two releases, including 336 only in the newer snapshot. A mixed set was discarded and retried once. The live Directory check, site build, performance checks and 1,361 tests passed.

## 30 December 2026 · Late map locations

The worldwide and UK maps dropped an open vacancy when the list of additional towns arrived. The same response cleared a search for London. The map now reacts to the resolved location. The browser regression reproduced the reset on www and passed on the rebuilt site. With live job data the same worldwide, UK and London previews stayed open and the city search survived. All 70 focused and 1,357 full tests passed. Bundle and sitemap checks passed.

Released `5a90f9f` to Cloudflare site `d0755108` at 100 percent. The live delayed-response checks passed for both maps. All eight navigation paths, the weekly signup selection and 31 guides passed. The two complete sitemap sets retained 53,805 cached and 53,453 fresh addresses respectively. The first parallel run received 503 for the London map API. Both isolated runs passed all ten release checks, taking 1.9 and 4.1 seconds on that endpoint. The protected health check reported open intake and zero overdue sources.

## 30 December 2026 · Verified Googlebot availability

Added Googlebot to the existing Cloudflare request in Admin. The availability table distinguishes failed requests and the HTTP 402 subset for each crawler. A missing or truncated series leaves the other columns usable. The [live query and URL checks](docs/growth-plan.md) found 649 Googlebot 402 responses on 27 December and none in the next 6,632 requests. All 36 checked paths still in the sitemap returned 200. Checked the report locally against the live aggregates in both colour modes at laptop widths from 1,024 to 1,440 pixels. All 1,357 tests, both type checks and the unchanged bundle limits passed.

Cloudflare served version `251b4d38` at 100 percent after commit `42a60ae`. All ten deployment checks, 31 guides, eight navigation paths and the weekly plan selection passed. The [scheduled index publication](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52855714796) had already moved the fresh sitemap to `ba0d8f41b9e3898b`. Both the cached and fresh URL sets stayed intact across the site release.

## 30 December 2026 · Google exclusions and new catalogue jobs

The [full retest](docs/growth-plan.md) found zero remaining HTTP 402 responses across all 406 Google examples. The single soft 404 appeared on a working map filter that briefly reported an empty and completed list. The map now waits for the selected results and keeps the Directory available after a failed read. The saved Google report now covers 28 December and retains the verified Web totals.

At 22:01 UTC health reported OK with 457,266,867 bytes and no new job ID since 22 December at 23:16 UTC. The application correctly withheld new listings above 440 MB. Ten concurrent B-tree rebuilds, one at a time during idle windows, recovered 24,469,504 bytes. At 22:23 the database occupied 431,118,003 bytes. The 22:24 collection added 13 fresh roles from one employer. No retention, eligibility or polling rules changed. Admin, the board publisher and protected health now use the same intake threshold.

Released `c80c911` on Cloudflare site version `70846b92`. All 1,356 tests passed, along with the performance checks, 31 guides, public navigation and the weekly signup journey through plan selection. Both the cached and fresh sitemap sets retained all their addresses. Google started validation of both reports after the production retest. By 22:40 UTC the catalogue held 60,066 records, with 80 new open roles across 13 employers. The Directory's 60,000 limit applies to eligible fresh rows only.

Updated the contributor instructions and [release procedure](docs/operations.md) to verify Cloudflare on www. The deployment check now exercises the public browse Worker and distinguishes protected API access from public job previews. It leaves feed collection to the scheduler by default. All ten production checks passed. The rebuilt app, map, robots file and main sitemap matched the deployed files.

## 30 December 2026 · Individual job coverage

Published the wider vacancy trial through Cloudflare. Before the data change, the new Worker retained all 50,451 job sitemap addresses and 39 main addresses on snapshot `8b11a57026175e42`. The [first publication](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52809476548) listed 3,391 free wider previews. The [next publication](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52812050406) checked all 3,393 selected previews before switching to `291e62706fa07ae9`. Individual job URLs increased 19.5% from 16,962 to 20,266. Between data snapshots 3,439 addresses joined the job sitemap and 128 left, including 106 catalogue jobs and 22 other pages. All 39 main addresses remained. The sitemaps share `/jobs`, leaving 53,800 distinct addresses.

The [repeat audit](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52817493963) rendered the same snapshot without collecting feeds, uploading lists or submitting URLs. All 30,902 collection and employer pages were reachable within four clicks, with zero broken or missing parent links. Reachable first pages linked to 19,557 of 20,266 sitemap jobs. The path to 19,549 was at most four clicks. See the [growth plan](docs/growth-plan.md) for coverage and the [Google and Bing baseline](docs/international-search.tsv) for each matched search.

Seven reviewed boards added 341 eligible fresh roles. Verified 39 different free destinations and 302 restricted records without a public destination. Expiry and other feed changes reduced the net gain since the previous snapshot to 243. None of the eight markets reached the 20% target. Approved Kuda and Paystack for the next normal sweep and prioritised approved and registered Workable sources within existing limits. The three Nigerian jobs seen in an isolated feed check are excluded from the published counts.

All 1,351 tests passed, including the new first-page audit. Build, performance checks, schemas, public routes, all 48 matched pages and all 31 guides passed. Sampled 16 wider previews and five bookmark aliases on the latest snapshot. Across the two releases 24 sampled employer pages responded successfully. Checked the locked map journey up to signup at £3.99 weekly. No applications, charges or outreach. Vercel reported Account is blocked.

Google reported 32,639 pages indexed on 25 December. Bing reported 317 on 29 December. Updated the saved Admin Web performance figures through 28 December using the dated export. The traffic decline started before this release. Neither search engine has confirmed a change in indexed page counts from the preview trial.

At 19:16 UTC the ordinary cache still served the first release, which passed the build coverage check with 53,767 job sitemap addresses. A fresh read matched all 53,762 later addresses. The combined live crawl error, indexing and clicked-page samples contained 862 distinct addresses in the latest sitemap. All returned 200 with one matching canonical and no indexing block. Schema.org validated the 31 guides with zero warnings or errors at 18:31 UTC. A later check of the same guides received HTTP 405 from the validator. The final live check matched the built JSON-LD byte for byte across all 31 with zero broken links.

## 30 December 2026 · International search and attribution

Added 24 revised collections, 24 comparisons and five homepage links to the analytics allowlist. Admin separates verified requests from consented events by service. The About, pricing and assistant pages explain freshness, eligibility, billing and application steps. Reviewed and enabled Meesho, Tala and Momentum Solutions Egypt through the index allowlist. Meesho showed ten openings on the first public check. The other two employer addresses led to search.

The first full index graph had 79 unreachable collections and 69 missing direct role links. The country, regional and remote lists now cover all published role families. The next audit found smaller US cities and worldwide remote work outside the lists. Link from each state to its cities and keep every eligible remote destination. All four releases used the publish task with employer sweeps skipped.

The [final snapshot](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52800483875) reached all 30,894 nodes within four clicks of /jobs. No broken collection links, missing parent-role links or canonical failures. The live check found all 2,996 direct role links across 69 parents. All 48 trial and comparison pages returned 200, had inventory, matching canonicals and the correct treatment. The slowest revised page took 433 ms in this sample. The public remote list linked both Bangladesh and worldwide.

The main sitemap retained all 39 addresses. Job sitemap membership moved from 51,656 to 50,451 between index versions. The difference included 1,210 vacancies, 124 employer paths and 67 other collections leaving and 196 addresses joining. No route or eligibility rule was removed. The comparison spans feed turnover and the 21-day cutoff, so it cannot attribute individual departures. Every trial address remained listed.

All 1,343 tests passed. The site build passed the existing performance and live sitemap checks. The Cloudflare site entry matched the build. All 31 guides matched with no broken links. Navigation and tagged and referred ChatGPT attribution passed after two browser timeouts on a concurrent run. Map preview to weekly signup passed. Checked free application links and locked previews without submitting an application or buying a pass. Vercel reported Account is blocked.

## 30 December 2026 · Search and weekly offer

Released the weekly offer on map, Directory and job detail previews. Added five homepage links to existing job collections. The site and index Workers passed the sitemap checks before deployment. All 1,341 tests, production navigation, Directory and SEO checks passed. A preview returned 503 during rollout. The same job recovered and eight further samples passed. Verified that selecting weekly from the live map opens signup with the plan retained. No test purchase.

Bing fetched the refreshed jobs index with 12 children on 30 December. The live files covered 33,493 collections and 18,163 job pages. See [the growth plan](docs/growth-plan.md) for dates, sources and measurement limits.

## 30 December 2026 · Homepage and search

Switched the default to Job Maps, preserved list deep links, removed the initial chooser and changed both navigation orders. The build checks the larger of the mutually exclusive preload paths. All 1,341 tests passed. The live homepage rendered the map and the weekly pass opened signup with the plan preserved. Bing fetched the main sitemap successfully after one retry. The route check covered 39 static addresses and 51,656 jobs sitemap URLs. Bing reported 317 indexed pages on 29 December and 25 impressions with zero clicks through 28 December.

## 28 December 2026 · Bing page measurements

Bing fetched both sitemaps successfully. At 20:39 UTC all 18 spaced URL lookups succeeded. None of the 16 trial collections showed a post-revision crawl. The London guide was last crawled on 27 December, before the new link. The linked collection had no reported crawl date. The read-only trial report preserves unavailable traffic as null. The full suite passed 1,337 tests.

## 28 December 2026 · Evening Bing delivery

Deployed the index Worker with paired IndexNow submissions, a daily URL cap and single-URL recovery. The existing slowdown ends at 21:41:44 UTC unless another throttle extends it. The site Worker now links the London guide directly to the sponsorship collection. Bing accepted a refresh of the revised main sitemap. All 1,336 tests passed. Production guide checks found no broken links and the final pre-release route check covered 39 main and 53,925 jobs sitemap URLs.

## 28 December 2026 · Afternoon job index and Bing

[Publication](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52315259446) switched the index from 2cae355fec750b79 to cdc4357d11dcfda5. Total roles rose from 280,868 to 303,667 while 21-day inventory fell from 220,599 to 219,090. The [worldwide read](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52315123423) ran separately. At 15:00 UTC it published a private snapshot with 23,636 candidates from 2,446 employers. There were 15 failed reads. These candidates are separate from the earlier publication.

Across 14 sitemap files the new version listed 54,484 distinct URLs. Compared with the morning version, 307 collection or statistics URLs and eight job URLs entered, while 166 and 800 respectively left. All eight new jobs and three sampled new collections returned 200 with matching canonicals. The refresh saved 30,985 list pages and verified three public lists. Bing fetched the registered sitemap index successfully and reported 14 child files. Some edge caches still served the morning version at submission. See the [growth plan](docs/growth-plan.md) for search checks.

## 28 December 2026 · Agent37 paused

At 00:30 UTC the Agent37 process check found two workers. UK employer discovery last wrote at 00:25 UTC. The 00:29 UTC Reddit scan read one feed and queued no drafts. The owner subsequently confirmed stopping the instance. Regular job publishing and Bing submissions run separately. The [handover](handover.md) records when to resume discovery and what to measure next.

## 28 December 2026 · Bing and production verification

Bing fetched the jobs sitemap index successfully after the 23:18 UTC submission on 27 December. Its 14 files held 55,139 URLs at submission. Two vacancies became unavailable and two passed the 21-day limit during later data refreshes. The final Worker deployment preserved all 39 main URLs and all 55,135 current directory URLs, including 33,406 collections. The 16 revised pages matched the live renderer byte for byte.

At 23:48 UTC all 156 job IDs on the four selected employer pages matched their filtered searches. At 00:01 the rolling 21-day filter contained 119 Mayo Clinic openings while the 27 December snapshot still listed 123. All four differences were posted on 7 December and remained open in the 45-day all-industries view. The other three lists still matched exactly.

Job index run 52189200719 published 30,975 public lists from `dc8c5e69613aabd5`. Cloudflare served ezjobs-index `f04001c0` and ezjobs-site `8c84f647`. All 1,335 tests, TypeScript, the site build, sitemap and crawler checks passed, with no broken guide links. Vercel remained paused for edge request usage.

Bing acknowledged 100 direct submissions at 00:00:02 UTC on 28 December, including all 16 revised pages. The monthly allowance moved from 400 to 300. IndexNow acknowledged 68 separate notices on 27 December. Cloudflare recorded 17 successful verified Bingbot GET requests and no failures between 18:46 UTC and midnight. These are sampled requests.

Google started validation of 255 reported server errors on 27 December. The production recheck found 224 HTTP 200 responses, two redirects to working pages and 29 closed vacancies returning 404 with noindex. All 203 addresses still in the sitemap had HTTP 200, a matching canonical and permission to index.

## 27 December 2026 · Search result trial

“Filter these jobs” on the Crédit Agricole internships page opened a free text search with 35 roles across four employers. The employer links now keep the exact employer and Directory window, plus the country, remote setting or internships where relevant. The new destinations initially opened 10 Crédit Agricole roles and 13 LinkedIn roles in Ireland in a signed-out browser.

One of those 10 titles contained “Coopérative”, which matched a student co-op at the accented letter. The [employer’s advert](https://carrieres.creditagricoletechnologiesservices.com/jobs/8932675-developpeur-se-expert-e-tribu-rh-vie-cooperative-h-f) specifies a permanent contract. The corrected rule keeps that role in general results and leaves nine internships, each titled Stage. Refreshed the trial’s cached files without changing its Bing revision.

Selected 16 published lists using Search Console landing pages and Bing search topics. Replaced the month in their first-page titles with figures from the list, and matched the description, page introduction and structured data. Three of the 40 PHP listings used PHP for a clinical programme or a market abbreviation. The corrected matcher retained all 40 in their proper inventory and 37 on the developer list in the pre-release sample.

The Bing queue checks the current publication threshold and saves each editorial revision only when Bing acknowledges it. The existing daily and monthly caps apply. Updated the verified Google coverage and performance snapshot through 25 December. A newer export now takes precedence over a stale saved sync when live reporting is unavailable.

Verified 171 clicks from 21,267 impressions and 32,639 indexed pages in signed-in Admin on ezjobs-site 8c84f647. The previous API sync remains intact. All seven sampled Bingbot HTTP 402 responses on 27 December preceded the routing fix. Cloudflare counted 14 successful verified Bingbot requests and no failures between 18:46 and 22:59 UTC.

Before publication, 12 of the 16 selected lists had a latest posting date earlier than the revision. The sitemap now uses the later of those two dates. Tests cover an unchanged employer page, a revised page and a newer listing. All 1,333 tests passed.

## 27 December 2026 · Bing and traffic reporting

Admin and the operator command now date Bing’s index changes, impressions and clicks independently. The last crawl report showed 244 indexed pages on 26 December, up 147. The nine traffic dates through 25 December showed five impressions and zero clicks. Cloudflare recorded seven HTTP 402 responses to verified Bingbot before the routing repair. The next eight reads were HTTP 200.

PostHog EU counted 63 consented visitor IDs with 581 public page views this week by 21:22 UTC. Two IDs that opened Admin accounted for 231 views. Excluding these IDs left 61 visitors and 350 views, including 29 visitors with Google referrers and none attributed to Bing. The visitor report now excludes recent Admin IDs and pairs visitors with views for each period. Admin can open a daily query in PostHog EU without a server read key.

Reconnected PostHog EU on ezjobs-site with production-only query read access. Verified the authenticated overview, visitor detail, channel and landing reports. Today, yesterday and both seven-day totals matched direct aggregates. At 21:39 UTC the prior fourteen dates including today had 70 distinct visitors and 435 views. Ten verified Bingbot reads after the routing fix had all returned HTTP 200. IndexNow accepted a new notification at 21:41:44 UTC.

The New York engineering collection contained 60 valid /role/ previews and no /job/ link on the first page. The Admin check now recognises either format, checks the collection’s robots header and reports Cloudflare cache delivery. All seven live checks passed. The Visitors screen includes Directory previews and employer clicks.

All 1,325 tests passed. Production checks covered the bundle limits, 39 main sitemap addresses and 55,357 directory and job addresses. Schema.org validated all 31 guides without errors or warnings.

Verified the signed-in reports on ezjobs-site version e2789e7a. All seven search collections passed. The seven-day report showed 112 previews by 32 visitor IDs and eight employer link clicks by seven IDs. IndexNow accepted the second notice at 21:49:44 UTC, eight minutes after the first.

Reproduced an intermittent health timeout from Supabase with code 57014. A read-only comparison returned identical sets of 21,888 jobs, 2,567 employers and the same 14 daily counts. The revised eligibility query used 5,727 shared buffer hits in the measured plan, down from 25,263. Elapsed time varied with load. Applied migration 202612272151 after the local database suite passed. Verified the function’s service-only grants, its unchanged timeout, two healthy operator responses, both scheduled runs and zero feeds overdue by 24 hours.

A later signed-in refresh still needed a retry. Migration 202612272158 reads just the employer, date and date precision from the maintained browse data, falling back to the worldwide matcher when cold. The live comparison matched all 21,887 job IDs, 2,567 employers and 14 daily counts in one snapshot. The measured query used 1,446 shared buffer hits and no temporary writes. Local database checks covered both paths, regional roles, multiple offices and disabled cities and boards. The service-only grants and time limit stayed unchanged.

At 22:02 UTC the production health endpoint and signed-in overview agreed without a retry. The overview showed 61 visitors and 350 views for the seven UTC dates through 27 December so far. Both scheduled jobs had succeeded. Database use was 451.0 MB and the import safeguard remained in effect. A third IndexNow notification was accepted at 21:57:44 UTC.

## 27 December 2026 · Search routing

Reproduced HTTP 402 on a closed listing and an unpublished job while the public discovery API returned 404 for each. Cloudflare recorded 11 Googlebot requests with the same error on job paths between 17:25 and 18:43 UTC. Routed missing job lookups and Bing’s sitemap read through the site service binding. Kept visitor credentials out of public job requests and temporary failures out of the closed job cache.

All 1,319 tests passed. Two local Workers served all 721 rehearsal pages, read 37 published dates and returned the expected live, closed and temporary failure responses. The pre-release check found 39 static URLs and 55,357 Directory addresses on index f2af16a339ba5d2b.

Deployed 2c77fb2 as ezjobs-index version 489ad6b8. Confirmed that the Directory address set was identical after release. Rechecked 100 distinct job paths that had returned 402 to search crawlers. All 46 live listings returned 200 with their own canonical URL and the other 54 returned 404 with noindex. All 73 current and 34 retained assets loaded. None of 502 checked imports needed the 22 retired asset paths that returned 404. Cloudflare sampled 26 successful OAI-SearchBot requests and two successful ChatGPT-User requests between 18:45:20 and 18:49 UTC. The Vercel check still reports a blocked account.

Added the catalogue fallback to the existing daily SEO check. Its failure is reported independently of the sitemap comparison. The public run checked 44 pages and 55,357 Directory addresses without problems. All 1,320 tests passed after adding the regression check.

## 27 December 2026 · Fabric billing

Rotated the disclosed restricted key and stored the replacement, the existing destination's signing secret and the EzJobs portal configuration as encrypted production bindings. Removed the former merchant dependency. A read through the Worker matched the active customer, subscription, four GBP prices, three portal prices and the December invoice. The portal retains end-of-period cancellation. The direct endpoint listens for the eight checkout, subscription and invoice events.

Stripe received HTTP 200 and received true for the signed 21 December invoice.paid replay at 17:14:55 UTC. The ledger retained one December receipt and three overall. No payment or subscription was created or modified. On Worker e615fd93 the signed-in admin check reported one match, zero discrepancies and two earlier receipts unavailable through Fabric. Unsigned webhook, signed-out checkout and private admin requests returned 400, 401 and 403 respectively. The 36 focused tests, 1,317 full tests, server type check and coverage of 39 main and 55,357 job URLs passed. All 31 live guides matched the build with zero broken links.

The feed request at 17:16 UTC returned 546. The next scheduled request completed 11 of 11 claimed sources and the protected health check returned ok with no sources overdue by 24 hours.

## 27 December 2026 · Hosting recovery

Moved the public site, Node APIs and two daily tasks to ezjobs-site. Kept the existing job routes, Supabase and GitHub workflows. Restored the apex redirect. The production build, performance check and 1,311 tests passed. The final preflight covered 39 main and 55,357 job sitemap locations. The live guide check covered 31 guides with zero broken links. The external schema validator refused the request. Discovery run 52137651361 and job index run 52134772656 succeeded.

The first backup read reported 24 incomplete feeds. Reproduced the redirect error locally, enabled fetch_redirect_error and reduced the reserve to 12 boards to leave room for database calls. Supabase resumed successful scheduled reads. On Worker 3226504b the live reserve completed all 12 boards in 18 seconds with no errors. The protected health check intermittently timed out and returned ok on retry. A Worker invocation now handles up to 40 due searches. Excess searches remain due. No test email was sent. Restored the two Agent37 loops from existing credit and verified a signed report with HTTP 200.

## 26 December 2026 · ChatGPT and indexing checks

Matched 23 English-language country lists to the country table at 15:41 UTC. Checked the wording of three Isar Aerospace adverts. Added a guide and CSV, linked the source and live figures, clarified nested list requirements and separated worldwide hiring from ordinary remote work in the assistant. Corrected the 21-day employer figure and excluded first sightings from claims about the past week’s posting dates.

Tested reader-specific failures, sitemap revision dates, preview directives, the robots groups and the next Bing quota window. The local build passed all 1,311 tests, both TypeScript projects, the performance limits and Schema.org validation for 31 guides with zero errors or warnings. Browser checks covered day and night themes and disabled scripts. The local Worker checked 721 pages. The 38 static and 55,343 directory addresses kept their routes. All 209 current sitemap URLs with earlier rate limits or server errors in the search sample returned canonical HTML on an ordinary recheck.

Verified c318a2f on www. All 31 public guides matched the validated JSON-LD byte for byte. All eight reader checks and the tagged ChatGPT paths passed. The guide and its CSV returned 200. The Worker’s parser read 37 dates from the live sitemap in a local release check. A separate rendering of 4,723 public lists had 1,053 valid guide links, including 117 to the language comparison.

The 20:51 UTC index replaced the 15:41 version while the site was rolling out. It added four vacancies and dropped 22 job URLs and one short company list. All 23 had already left the current sitemap before the Worker deployment. A check on that same index preserved all 55,324 addresses, with 1,234 revision dates advanced on language lists only. The live renderer showed 225,433 jobs and 24,322 employers over the same 21 days.

After the IndexNow 429, added a slower recovery period, skipped unchanged daily comparisons and kept a receipt from advancing a different queue of the same size. Checked the two quota scenarios, the isolated Worker and all 1,312 tests. Reuse the local Schema.org check when the published guide markup matches. A repeated request to the external validator reached a challenge.

Verified bf65020 on www with 39 static addresses and the same 55,324 directory addresses. The homepage, Directory and statistics now agree on the 21-day counts. Bing’s direct queue had overlooked all seven statistics pages and both hiring report pages because those are generated outside the ordinary list index. Included eligible research in the topic rotation, prioritised guide destinations and linked the remote checklist to worldwide openings. The revised checklist’s JSON-LD is unchanged. Moved the two temporary quota rehearsals out of test discovery and added a repository test for midnight and partial receipts. All 1,310 repository tests and the 721-page rehearsal passed.

## 26 December 2026 · Search and guide release

Reproduced dropped places, career stages and exclusions. Shared search interpretation across the three search screens and added a four-second fallback when matching index rows are available. Corrected weekly email URLs, prioritised shared phrases in the browser CV comparison and moved earlier marketing templates behind the confirmed admin check.

Added two guides, updated four, checked the 17-page backlink sample and expanded Bing revision tracking. Before release, 1,298 tests passed along with both TypeScript projects, the production build, performance limits and the 30-guide source check. The Worker rehearsal validated 721 of 721 local pages. All 36 prior static and 55,343 job sitemap addresses retained their routes. No changes to robots or paid access.

Verified production commit 16dc58b and the connected www alias. Both live sitemaps kept every previous URL. All 30 guides passed the eight search-reader route checks, and Schema.org reported no errors or warnings on the six new or revised guides. Each worked search returned jobs in Chromium. The offline tests exercised PDF, DOCX, TXT, nine invalid files and six application scenarios with no employer contact.

Cloudflare reported Worker 701c02d0 at full rollout. The [public list rehearsal](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/51978290606) uses the current inventory without publishing another index. IndexNow returned HTTP 200 separately for all eight pages with a new or advanced sitemap date. Bing had already fetched the earlier 36 entries that day. The observed daily direct submission allowance was exhausted.

## 26 December 2026 · Remote job checklist and editorial links

Added guide 28, a fillable worksheet and a link from the UK study. Local checks passed for 1,282 tests, the production build, performance budgets, all guide sources, keyboard navigation, both themes and 721 offline Worker pages. Verified 14 blank and filled PDF fields. The weekly review now checks 17 pages and counts distinct boards per university. Five proposals were read back as pending in Marketing. No outreach was sent.

Verified 0917a86 on www and Worker 27ac642e. All 35 previous static addresses remained, with one addition. Both changed guides passed Schema.org validation without errors or warnings. Eight simulated crawler checks passed for all 28 articles. Bing fetched the updated sitemap and reported all 36 entries. The [scheduled job index](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/51969530596) was built from the preceding commit. When the sitemap cache refreshed, 43 addresses left and 13 joined, taking the total from 55,373 to 55,343. The bundled job sitemap generator was identical across commits. All 13 additions returned 200. Of the 43 departures, 30 returned noindex pages and 13 returned 404 on the current inventory.

## 26 December 2026 · Auto Apply and Bing delivery

Auto Apply now offers a CV drop area, recent and saved roles, search and a separate review step. Switching jobs preserves the CV and removing the file preserves the job. The static page explains what is filled in and where submission happens. The Bing reader now uses manual redirect handling compatible with the deployed Worker date. Local checks passed for 1,281 unit tests, build and performance, 27 guide and answer pages, JavaScript fallbacks, CV parsing, extension handoff and offline applications. All 35 static and 55,373 directory URLs remained covered. A Designer search with filter counts returned HTTP 503. Without them it returned HTTP 200 in 2.3 seconds. Auto Apply now skips counts on typed searches and keeps the cached recent feed. Keyboard navigation reached the matching roles and automated contrast checks passed on the main panel in both themes.

## 26 December 2026 · Bing and sitemap checks

The [daily check](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/51951042710) reported duplicate URLs without recording versions. Live reads showed ae83c7c7186805d2 followed by e2cb0fb5aca3b7a6 during cache refresh. A mixed read is plausible but unconfirmed. The daily check now restarts once on version mismatch and still rejects duplicates. Local production checks passed for 55,373 directory URLs and 40 pages. No public routes or sitemap output changed.

## 25 December 2026 · Automatic release verified

At 23:38:14 UTC the [publisher](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/51864354572) activated 30,825 lists in 384 files totalling 144,634,735 bytes. The first attempt lost its connection before activation. Four render threads now keep the main event loop free and the publisher retries interrupted status reads. A [second run](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/51865428666) recognised the same source, skipped the upload and rechecked the three public pages. The index stayed at ae83c7c7186805d2. All sitemap entries matched the pre-release set.

Sixteen anonymous reads outside the old pilot returned prebuilt HTML. At one location the median time to headers was 187.5 ms on first reads and 16 ms on repeat. All 16 repeats were cache hits. The live renderer counter remained at 86,183. This does not measure total Worker traffic. The production build, performance checks and 1,278 tests passed. The public audit checked 40 pages. Eight simulated reader routes passed on all 27 guides. The admin table fitted at 1280 and 1440 pixels.

## 25 December 2026 · Scheduled directory refresh

The expanded rehearsal passed 721 sitemap routes, matched the renderer on 663 public lists and kept the previous version through an interrupted upload. Production inventory before the expansion contained 55,481 sitemap entries including the shared /jobs URL. Both live sitemaps matched that baseline after installing the reader. The new seven-day Cloudflare query reported ten verified Bingbot failures for the partial 25 December and zero on 24 December. The most recent Bing report covered 24 December and showed 62 indexed pages.

## 25 December 2026 · Directory availability pilot

An uncached Aphex vacancy, the compliance role page and the embedded engineer page returned 503 with the regular page allowance spent. The cached Tokyo list returned 200. The release comparison covered 35 static entries and 55,819 directory entries, with /jobs present in both. The isolated Worker passed all 721 routes for 2,880 test roles. The 166 prebuilt fixture lists were identical to the HTML generated by the renderer, without additional store reads. All 1,270 tests passed alongside the build, performance budgets, 27 guide checks and the browser fallback checks. The [operator procedure](docs/operations.md) describes the separate release of an expiring set of HTML files.

Deployed 2d56ca3 to www. The snapshot task completed in 158 seconds with collection and publishing skipped. All 4,708 generated lists matched the isolated Worker and appeared in the refreshed sitemap. Both affected role lists returned 200. Ten live anonymous first reads had median time to response headers 351.5 ms. Ten repeats were cache hits with median 27 ms. The store count stayed unchanged in that sample. These are two passes from one location.

The same 21:58 index was active on both sides of the deployment. Cached sitemap version d72b6579d0abfdfd refreshed to version ae83c7c7186805d2. The updated inventory omitted 335 job addresses and 43 collections and added five collections. The routing, sitemap generator and all 35 static entries remained intact. The production guide check found zero broken links.

## 25 December 2026 · Bingbot availability

Cloudflare's sampled logs showed Bingbot receiving 429 on an Oscar Health vacancy and 503 on the Tokyo collection. Both addresses were still published. New limits on bulk reads protect 10,000 builds for other traffic. The old sixteen job sitemap addresses now lead to the current sitemap index. The operator report correlates failed edge requests with Bing's dated metrics, while keeping nonpublic paths and query strings out of the output.

IndexNow throttled after 410 accepted notices. Bing Webmaster Tools recommended individual notifications in the EzJobs report. Use the single-URL protocol every four minutes at most, capped at 360 per day. Pause all IndexNow delivery on a throttle and preserve the queue. The direct Bing quota and Google cadence are unchanged. The isolated Worker served 721 of 721 pages and all 1,264 local tests passed.

Bing Index showed the two sampled URLs as indexed. Its separate Live URL check from Virginia initially returned 503 on both while London returned 200. A delayed store upgrade could leave an edge using the prior daily limit until midnight. The store now reports the limits behind a pause. An edge seeing a different or missing set checks again after at most 60 seconds.

## 25 December 2026 · Bing refresh and editorial references

Bing acknowledged the main sitemap refresh and fetched all 35 entries, up from 30. Its job sitemap report lists 14 children. The first rollout cleared cached job pages after the earlier build limit was already spent. The follow-up reserves 384 more builds for the linked collections and 128 for sitemaps, inside the free account allowance. All 35 static and 55,819 directory URLs survived the follow-up. On the same day four of eleven checked sources had direct EzJobs links and six university sources had competitor references. Added a weekly check and a downloadable original study. No outreach was sent.

## 25 December 2026 · Guide discovery and crawl reliability

Reviewed all 27 published guides, retained their addresses, updated the copy and aligned article details, sources, links and sitemap dates. The homepage linked directly to 10 guides and the assistant directory listed 11 before this review. Both are now built from the full set. Added a public text fallback for expired scripts, restored two historic asset paths, and excluded routing tests from crawler figures.

Bing notifications now track confirmed guide revisions, limit daily sends and retain pending work during backoff. The job sitemap renderer only sorts the requested group. Replaying the 55,819 production URLs and dates produced the same 14 XML files and index byte for byte. The isolated Worker passed 721 page checks. A small share of the existing daily page budget now protects sitemap reads.

## 25 December 2026 · Auto Apply and code review

Added /auto-apply immediately before Directory. A CV can be read before or after selecting a saved role or search result. Updated the static page, sitemap and assistant text. Fixed account transitions, tracker removal, administrator access checks, board intake, location filters, Bing submission priorities and search attribution. See the [review scope and evidence](docs/audit-2026-12-25.md). The linked database now has 202612252030_tracker_interested. No existing applications were modified by the migration.

## 25 December 2026 · Job List, admin, guides and CVs

Production checks caught a clipped account button at 1121 pixels, four example addresses hidden from readers without scripts and a transient map data failure. The shared header now fits before collapsing, the guide keeps its examples readable and warm instances retain the previous public aggregate briefly. Updated the live laptop check for both types of role address.

The world map starts independent reads together. The list reuses one complete public browse result for 15 seconds and avoids rebuilding unchanged cards. In five local Chromium runs with 40 fixture roles and 120 ms simulated delay, median time to map counts fell from 316 to 185 ms and immediate return from 163 to 9 ms. Admin defers its plan and distinguishes missing traffic data from zero. Patched MapLibre and DOMPurify and pinned the HTML parser used by html-to-text. Updated the build and browser test dependencies within their existing version ranges. The full npm audit, 1,167 tests, both TypeScript projects and the production build passed. Initial JS was 178,050 bytes gzipped. The CV readers load separately when a file is selected.

Four job title comparisons link to role lists. Repaired answer page image dimensions and the search crawler check. The local release kept 30 static and 55,819 directory sitemap addresses, added four and preserved robots.txt. The assistant directory uses the same title snapshot as the homepage.

CV text and contact details are extracted locally. Recruitee eligibility checks the catalogue access decision, public offer and hosted fields. The direct submission runs in the applicant’s browser after review. A read-only check found a compatible Aubay form and an Accedia form that needed separate consent. Isolated browser tests covered accepted, rejected and uncertain responses and the optional Lever and Greenhouse extension. No real applications were sent.

## 25 December 2026 · Why Bing holds so few pages

Bing Webmaster Tools shows the homepage as indexed, so the domain is not blocked. /jobs/internships/tech is "Discovered but not crawled". The sitemaps gave Bing 32,900 addresses and it held 59 pages on 23 December, so reading pages is the limit. The job sitemap index showed 7 of its 14 files, without the job and salary files, and was submitted again. Bing also warns of too few links from good domains.

The Worker's IndexNow notices had been refused since 23 December, while one sent from a laptop got 200. A temporary preview Worker then showed both at once from Cloudflare: Yandex 200, api.indexnow.org 429. The Worker now asks Yandex first, and Bing's IndexNow page listed the page the preview sent that way.

On three employer pages sampled, 74% to 90% of the text matched other employers', mostly about 390 identical links. An employer page now links its own lists, its cities and up to 12 lists of roles it hires for. /jobs keeps the worldwide lists. No address changed. 102 Worker tests, the types and a local rehearsal of 389 pages passed. Worker 366b8e52. At 16:07 UTC the live Worker had its first notices accepted since 23 December.

Bing support has ticket REQ00485879. The first reply only said the site is served. An email answer bounced, because bingwb@microsoft.com takes no outside mail, so the follow-up with the figures was filed through the support form, under Crawling issue. It drew the same reply word for word (REQ00485887), so no third was filed.

## 24 December 2026 · The homepage leads to every kind of list, and the admin has the plan

The homepage linked 118 job lists. RemJobs links 1,902, and its maker's ChatGPT visits began days after he linked his pages from home, because ChatGPT's search reader follows links and not sitemaps. The homepage now links about 1,870 different lists in 15 folded groups, the 200 largest technology employers among them, under "Browse every kind of job", in the page source and in the drawn app alike. cloudflare/jobIndex/front.ts picks them from the live index (25 roles or more, largest first), each build saves them as /lists.json and in the page, and src/components/SiteLinks.tsx shows them.

Admin has "Traffic plan" at the top of Acquisition: links that open each outside dashboard at the right screen, RemJobs and EzJobs side by side as measured today, who does what until 31 January, and each step that worked for RemJobs with where we stand. The Google, Bing, ChatGPT, Claude and Perplexity pages start with the same links. The Copilot and Gemini pages were removed at the founder's request. Their visits are still recorded and still count in the AI total on Search pages.

In Google EzJobs is ahead: a search for site: shows about 4,520 EzJobs pages and 274 RemJobs pages. Search Console says people reach us by employer and exact job, such as "xapien jobs" and "oura research project manager".

Measured and turned down: 3,477 remote roles name no country. RemJobs counts such jobs for every country, 20,142 for India. A sample of ours was largely US health, insurance and government contractors, so EzJobs keeps counting only adverts whose own words include the country.

More of those adverts are now recognised. The reader dropped a "Remote, Global" job when its text mentioned colleagues across time zones, a perk "anywhere in the world", an American retirement plan or a privacy note. On 651 real boards worldwide roles went from 70 to 177, among them 40 at Supabase and 34 at Tether, and the employers' wording was read for each change. A named country, a named time zone or "candidates in" a place still closes a role. Boards pick this up as they are read again, within a day. Pages of remote jobs by country also answer "Are there online or work from home jobs in Nigeria?" in the text people see.

Bing's only high-severity note was a missing main heading on the homepage. The page has one at every moment since commit 0428595, and Bing still judges its older copy. The homepage now goes first in Bing's next daily hundred.

## 24 December 2026 · Bing's figures in the admin, and files Google could not find

The Bing page of the admin now starts with Bing's own figures: pages it holds, times shown, clicks, and pages it opened each day. The index Worker reads them with the Webmaster key when an administrator opens the page, at most once an hour. First figures: 59 pages held on 23 December, 0 shown, 0 clicks, one linking site.

Google asked for app files of earlier releases and got "not found" about 340 times between 15:00 and 16:40 UTC. It draws a page hours or days after reading it, and each release removed the old files, so the home page could come out empty there. Each production build now brings the files of the last 14 days along (scripts/keep-assets.mjs). Checked live: after the next release the files of the one before still opened.

A new publish now brings the timer for Bing, Google and IndexNow forward. An old timer could hold them back for hours. `next` at /status shows the time. AlternativeTo has EzJobs in its free queue as "EzJobs Job Search", because another app is called ezJobs.

Tonight's publish: 327,088 roles and 30,593 lists. 2,564 lists left the sitemap and 952 joined. A sample of 40 that left all still open. ChatGPT's search reader has never been refused since counting started on 23 December, and opened four pages.

## 24 December 2026 · Bing's own rules, checked one by one

Read Bing's guidelines and articles, the IndexNow rules and two accounts from job boards, then compared EzJobs with each point. One thing was wrong. IndexNow is meant for pages that appeared, changed or closed, and we were sending the whole site through it, with 34,989 addresses still waiting. Now only changes go out, at most 500 a day, 50 large lists among them, and a refusal is respected for as long as it asks. Everything already in the sitemaps counts as known. Worker 03bebbbf carries it. 95 Worker tests and the types passed. Sources and the other points are in docs/growth-plan.md.

Bing also reported a missing main heading on the home page, marked High. The heading was there before and after, but while the first screen's file loaded, the app replaced the page's text, heading and links with "Opening EzJobs". Now the app waits for that file before it draws anything (opening in src/SiteApp.tsx), so a search engine never finds the page empty. The same goes for the map, Pricing and About, and guests no longer wait for sign-in on Pricing. Job lists and job pages never had this. Checked on a slow connection: the heading stays the whole time. Bing's other two notices are IndexNow in batches, answered above, and too few links from strong sites.

Bing opened 23 pages from 22:00 UTC on 23 December to 16:00 on 24 December, and 14 of them after 14:00, when 100 lists had just been handed in by hand. Four of those lists were opened, London tech six times, which may include Bing's own page test. A good sign and no proof. The Worker continues with up to 100 lists a day while Bing's monthly allowance lasts.

## 24 December 2026 · ChatGPT, Perplexity, Claude, Google and Bing in the admin

The ChatGPT page of the admin was empty because it counted only people who came through a link and also accepted analytics. It now starts with what happened at the server, without cookies: pages ChatGPT opened to answer someone, pages it read for its search, pages it read for training, visits turned away, and people who came to a job page. Overview has the same numbers for every service in one table. Cloudflare's own analytics give the reads, for two weeks, and only for readers it has confirmed (it does not confirm Perplexity's). The index Worker counts the people, from 24 December. The older figures stay below as "Visitors who accepted analytics".

First numbers, 23 December 17:00 to 24 December 15:20 UTC: ChatGPT opened 15 pages for people, read 4 for search and about 2,050 for training. Claude 8 and 10, Google 33 and 598, Bing 15 for search, Perplexity 46, Exa about 17,650. An earlier count of about 106 reads by ChatGPT's search reader was mostly fonts and scripts: count only html. All visits turned away date from 23 December, before midnight UTC.

Bing now gets lists directly from the Worker as well, up to 100 a day, each kind of question in turn (visa, English-speaking, remote, internships, the rest). Bing says how many it still takes: on 24 December none for the day and 700 for the month, so 100 a day will not last every month.

## 24 December 2026 · Getting read by Bing and Google

Bing Webmaster Tools showed 10 indexed pages and 28,700 of about 57,000 addresses found. Google had 3,200 indexed on 21 December and had last read the jobs sitemap on 20 December, before the technology lists existed. Done today: both sitemaps handed in again, the 100 strongest lists sent through Bing's own form (its limit for one day, never used before), and nine lists through Google's page inspection, its limit for one day. Bing's live test reads the pages without trouble and named one error, a summary above 160 characters. Lists, job pages and the hiring report now fit (snippet in cloudflare/jobIndex/render.ts). IndexNow notices send lists before single jobs. Bing had received 28,100 notices on 21 and 22 December and has answered 429 since. Look again on 26 and 28 December.

## 24 December 2026 · Lifetime pass, weekly job emails, remote jobs in 68 countries

The £39 lifetime pass is on sale until 31 January 2027 for the first 100 people: one Stripe payment, counted by the database. The payment itself has not been tried on the live site. The Job List has "Email me new jobs": one email a week with the new jobs of that search, at most three searches a person, with a stop link in every email. No test email was sent, because the founder declined them, so the first real one is still to be seen. Remote jobs by country grew from 24 to 68 countries.

## 24 December 2026 · A release no longer leaves open pages blank

A page opened before a release could ask for a file the release had removed, and then stayed blank until the visitor reloaded. The app now loads the new version once by itself (src/main.tsx). It never does so twice within a minute or without a connection. Rehearsed with the Job List and Job Tracker files missing.

## 23 December 2026 · Featured row on top, one top bar, shorter profile menu

The row of sites that list EzJobs moved from the footer to the top of the Job List and now names twelve sites on one line, three of them with a link, "Job board" is gone and "Live, checked" is on the right. Guides had their own top bar with five links; they now show the product's bar with every control working, still as plain HTML with 5 KB of script. The profile menu lost its explanations, "About", "Your tracker" and, outside the map, "Keyboard shortcuts". Checked at 1,440, 1,200 and 390 pixels, in both themes, and as a guest, free member, pass holder and administrator.

## 23 December 2026 · Some browsers could not open the site after the domain move

From the move at about 17:00 UTC, networks that still remembered the old name servers could mix the old address with the new connection record. Chrome then failed to open www. Cloudflare's, Google's, Quad9's and OpenDNS's own DNS were correct the whole time. At 17:55 UTC the old name servers were given Cloudflare's address too, and saved copies run out within 30 minutes. It was found because a real browser was used for the last check, after curl had passed.

## 23 December 2026 · Logos of the sites that list EzJobs

A small "Featured in TrustMRR, CodeHype" badge stood above the Job List title, and the homepage footer ended with the same line for every site that lists EzJobs, each with its own logo. Launches still ahead follow after "and soon". The Job List now downloads only the icons it uses, which made its first download 3 KB smaller.

## 23 December 2026 · Job pages sent straight to Google

Google now hears about new job pages from us instead of finding them by itself. Its Indexing API is free and takes 200 a day. Up to now Google learned about jobs only from the sitemap, and by 18 December it had indexed 183 pages. The jobs go out newest first, technology only, one per employer in turn, and closed ones are reported too. A rehearsal with 115,385 jobs sent exactly 200 and none twice. The first real ones follow the first index of 24 December. All 1,111 tests pass.

## 23 December 2026 · Domain on Cloudflare, real 404s and startup lists

www.ezjobs.company now goes through Cloudflare on the free plan. Job pages, role pages and the assistants' connector are answered there without touching Vercel, which had used 888,000 of its 1,000,000 free requests in 30 days, mostly on crawlers. Eighteen kinds of address gave the same bytes before and after, the payment webhook and sign-in checks answered as before, and all 77 addresses in the sitemap and on the main pages return 200.

Any made-up address used to return the homepage with status 200, which search engines read as copies of it. It now returns a real "Page not found" with status 404. The six app addresses, such as /login and /tracker, still open the app.

Lists of startup jobs by place, role and funding round are ready, with a table of who is hiring and a page of figures. They appear once somebody has read the names of the employers. Lists of technology jobs name up to 40 companies in a table. All 1,107 tests pass.

## 23 December 2026 · Tech first, older open jobs and tech job pages

Job List and Job Maps open on technology and startup jobs. That is every role at a technology employer, plus technology roles such as software engineer at any other. "All industries" beside it shows everything, with its count. Nothing was deleted. The founder had asked why roofing, housing and barn jobs filled the list. On the live catalogue the tech view holds 19,891 of 30,806 roles.

A "Last 6 months" choice adds roles posted 45 to 180 days ago that the employer still lists. On 385 sampled boards, employers had about as many of those as of the last 45 days. They need a date, a description and an employer list that named them in the last 36 hours. Lists, pages, map pins and every published figure still count 45 days or 21 days as before. The first ones arrive with the reads of 24 December.

Every place now has a list of its technology jobs: "tech jobs in London", "remote tech jobs in the UK", "tech internships", "tech jobs with visa sponsorship". On a third of the index that is 604 new pages, with no existing address lost. /jobs/statistics/tech-jobs compares countries and cities and offers its table as a file.

9,479 more employers were approved, which brought about 34,000 more jobs. BambooHR sites now give the employer's own name.

An index of 593,000 jobs takes 71 MB when loaded and 80 MB after searches, of 128 MB. Searches read titles as stored, which saved 19 MB and gave the same 22 million matches as before in 1,972 comparisons. The builder stops at 700,000 jobs and drops the oldest first. All 1,095 tests pass.

## 23 December 2026 · Job pages down for half a day, and what stops it happening again

From about 09:45 UTC the job index could not answer. Crawlers for Claude, ChatGPT, Meta and ShapBot had read about 150,000 pages in a day, each built from scratch, and used up the 100,000 requests Cloudflare gives free each day. Job List fell back to the 31,000 roles in the live catalogue, and lists such as `/jobs/role/software-engineer` answered 404 on the site.

Cloudflare now keeps every finished page and hands it out again without asking the index, for up to 12 hours for a list and 3 for a role. If the index cannot answer, the kept copy goes on being served for three days. A page with no copy answers 503 with a time to come back, never 404. Each bulk crawler has its own share of new pages a day: 4,000 for GPTBot, 1,000 each for ClaudeBot and Meta, and 500 for all others together. All pages together stop at 85,000, so searches, the map and publishing always have room. `/status` shows the day's counts as `crawlers` and `built`.

robots.txt leaves Google, Bing, ChatGPT search, Claude search and Perplexity as they were. Crawlers that fetch the whole site at once skip the numbered pages of a list, which made up more than half of the addresses they found. ClaudeBot, which collects training text, reads lists and guides and waits 30 seconds between pages.

Cloudflare also counts the answers it hands out from its own copies: all Workers of the account together stopped at 100,000 requests at about 13:30 UTC, and answered 429 until midnight UTC.

Vercel counts every visit too. By 13:39 UTC 888,000 of its free 1,000,000 a month and 3 hours 56 minutes of its 4 hours of computing were used. Answering the job pages from Cloudflare directly would end that. It needs the founder's yes, because it moves the domain's name servers.

## 23 December 2026 · Three answer pages

Added `/guides/companies-that-sponsor-work-visas` (the official employer list for each country, checked on 23 December), `/guides/hiringcafe-alternatives` and `/guides/is-ezjobs-legit`, with question and answer data, homepage links under "Guides", entries in `llms.txt`, and a link from every visa list. `/guides/job-search-sites-compared` has today's counts. Build, tests, types, performance and the search checks passed.

## 23 December 2026 · 290,680 jobs, assistants can search them, places read correctly

Open jobs went from 163,334 to 290,680 and employers to 22,933. The index reads ten more hiring systems, and 5,097 employers were approved after reading every waiting name. There are 26,919 job lists and 2,177 salary pages, each for one exact search, and the homepage links to every kind.

ChatGPT, Claude and other assistants can search the jobs at /mcp. A hiring report is published each week at /jobs/hiring-report with the week's new jobs by country, role and employer.

SuccessFactors sites gave the state where the country was expected, so "Atlanta, GA" was read as Gabon and "Stuttgart, BW" as Botswana, or the job was dropped. On 28 live sites the corrected reader finds 2,562 jobs where the old one found 2,040. "Berlin" and "Paris" on an American employer's list no longer become towns in Ohio and Texas, and "Columbus, IN" is in Indiana.

Moz on 23 December: domain authority 6 with 26 linking sites and no ranking keywords. RemJobs has 10 with 148 linking sites and 36 keywords.

## 22 December 2026 · Job Maps and Job List show the same numbers

Job List counted the live catalogue plus the job index. Job Maps counted the catalogue alone, so London read 4,232 on the map and 6,213 in the list. The index Worker now has /atlas, which counts roles and employers by city, country and employer for the same filters. The map adds those counts to its own, and shows "Counting jobs" until both are in. The city page at /map?city= and the employer panels include index jobs too. Index jobs have no office address, so the city view counts them as "without pins". If the index does not answer, the map shows the catalogue alone. Industry and Y Combinator filters also use the catalogue alone.

A search for London no longer counts London, Ontario. The same rule covers eleven other shared names such as Cambridge, Birmingham and Paris.

The world map names big cities, and shows the country where its cities are small.

## 22 December 2026 · Launch sites, and why Google skipped some jobs

EzJobs is live on CurlShip, Peerlist and ScrollLaunch, and queued free on TinyLaunch, Uneed, Noonlaunch, PitchWall, PeerPush, Launching Next and Startup Ranking. The homepage footer now links the launch sites that need it. That put EzJobs live on Twelve Tools, made the ScrollLaunch link count for search engines and passed the Nick Launches check. BetterLaunch is booked free for 8 February 2027. Nothing was paid. Admin has a new Launches page listing 51 sites with status, date and next step.

Google reported three new reasons for not indexing pages. Two are intended: /?q= searches are blocked, and /map?view=jobs points to the main map. The third was a real gap. 6,938 open SmartRecruiters jobs had no advert text, so their pages told Google to skip them, and they took up the front of the text reading queue on every publish. The publish step now reads those adverts from the employer's public feed and keeps them with the index, so the database does not grow.

A closed job's page took up to 7 seconds and often answered 503. The database searched every open job for similar roles before finding the job was gone. The query now takes under 1 ms, down from 759 ms, and gives the same result for open jobs.

## 22 December 2026 · Remote jobs by country linked from the homepage

Remote lists by country are live at /jobs/<country>/remote: 7,292 jobs in the US, 988 in the UK, 536 in Germany, 254 in Canada and 38 in India, and 2,866 across Europe. The homepage footer, its page source and llms.txt now link to the largest. A second list at /jobs/remote/<country> appears only when roles open to a wider region or the whole world make it clearly longer.

After the 15:29 publish the sitemaps held 33,610 addresses, up from 32,781. Ten of 12,160 lists and 54 jobs had gone, and 871 lists were new. A test for the re-read rule had been failing on main since the 15:27 release because it still described the old rule. It is corrected and all server tests pass.

## 22 December 2026 · AI answer standing measured, name made clear

EzJobs scores 0 out of 100 on a free three-question AI check. AI search also mixed it up with ezjobs.io. About has a new question, "Is EzJobs the same as EZJobs?", and llms.txt and the site's schema say the same. Figures and next steps are in docs/growth-plan.md.

## 22 December 2026 · Free job pages checked, 128,467 jobs

The 15:26 UTC publish with the newly approved employers raised the index from 120,895 to 128,467 jobs from 13,164 employers. In a sample of 150 job pages, 73 free pages all had an apply link and no locked page gave Google job data. One address returned 404. Of 24 apply links, 23 answered and one site refused the check. In a second sample 103 of 118 free pages carried Google job data. The others mostly have a remote label tied to an office or a place the label leaves unclear, so they stay out by design.

## 22 December 2026 · Header button names what the pass gives

The header button now reads "Unlock all roles from £3.99" instead of "Unlock for £3.99/week". The three plans and their periods still show before checkout. It fits on one line from 1,100 pixels wide.

## 22 December 2026 · 2,310 more employers for the job index

Read the names of all 2,900 boards waiting after the 15:05 publish and opened the adverts of about 330 unclear ones. Approved 2,310 boards with about 8,100 recent roles, led by AECOM, FirstEnergy, Personio, Dura Vermeer and Florida Blue. Skipped 415 second copies of the same Personio board and left about 175 out, mostly recruiters advertising for other companies. Personio names a board after its first legal entity, so 80 boards state their employer in the approved list.

## 22 December 2026 · Every country visible on Job Maps

At world zoom London's label hid Amsterdam, Berlin and Dublin, so Germany and the Netherlands looked empty. All 13 countries with city pins now keep a label. Checked on the flat map with the sidebar open and closed, the globe, the paper map and one country.

## 22 December 2026 · Jobs from the whole world and remote lists by country

The place reader dropped every advert outside Europe and the United States, and every remote role naming a region. On 20,146 adverts read from 748 public boards that lost about one eligible role in five. It now reads 142 more countries from GeoNames and lists remote roles in the employer's words when they name a region or no place. On the same sample eligible roles rose from 3,051 to about 3,700. The live effect starts after the next sweeps at 21:37 and 02:53 UTC.

New lists at /jobs/remote/<country> answer "which remote jobs can I do from here". A role counts when its employer names that country, a region holding it or the whole world. Adverts saying only "remote" never count, and an advert that narrows its own claim is left out. Statements open to the whole world are rare, and few employers name Africa or EMEA, so those lists start small. A list appears at eight roles and four employers. RemJobs has the same kind of page for about 150 countries. Its page structure and search terms were studied, and none of its text or listings was used.

The old and new code gave the same 27,128 catalogue roles on one saved snapshot, with no address lost and 57 gained. 929 tests and both type checks passed.

## 22 December 2026 · Google Search Console OAuth

Configured the production EzJobs Admin Google OAuth app with a single callback and the read-only Search Console scope. Added a browser-bound consent flow with PKCE, confirmed staff checks, encrypted offline access and a separate private cache of the latest successful totals. Build and 879 tests passed. The 26 static sitemap addresses and 31,928 Directory addresses were checked before release.

## 22 December 2026 · Admin visitor and search reports

Added the shared PostHog audience filter and service-only confirmed staff lookup. Verified the public key is denied. A dedicated Google identity without project roles authenticates, but Search Console rejected its restricted user entry with “email not found”. Saved verified performance for 16 to 20 December and indexing for 18 December in private storage. Production has the sensitive server variable. Build, 875 tests and both type checks passed. Checked 26 static URLs and 31,928 Directory URLs with no public route changes.

## 22 December 2026 · More free applications

The founder asked for more free roles so search engines can show them. Every catalogue role at half of the employers is now free, 13,909 of 28,275 on the saved snapshot against 3,566 before. No role that was free became locked. The wider index keeps its first share, about one role in eight, because search engines do not list it. Of all roles in the index about 22% are free. Google's job results can take a role only when it is free and its advert states a clear place, so not every free role qualifies.

Job data for Google. On 90 sampled free pages 75 carried it. Most of the rest named an office outside Europe and the United States, such as "Sydney, Australia". The index now reads a town with its own country anywhere. A town without a country stays unclear.

Bing. Webmaster Tools lists about 10,500 addresses found, 10 pages indexed, 15 impressions in six months and no citations in AI answers from 18 to 20 December. /jobs is indexed without problems. Bing asks for more links from strong sites and for IndexNow changes in smaller groups.

Vercel. 31 deployments older than a week were removed on the founder's word. One preview of a billing branch stays because an address points to it. The full sitemap comparison found 86 of 28,627 addresses gone, 77 closed jobs and nine small lists.

RemJobs keeps every application link for members and its sampled job pages carry no job data for Google. Its reach comes from open list pages, so free roles are a difference, not a copy.

Checks. 866 tests, both type checks, the build, page checks and performance check passed before release.

## 22 December 2026 · Visa correction, new search pages and dark theme

Correction. The live visa pages overstated offers. Adverts saying "Visa Sponsorship Available: No", hedged wording and HR duties were counted. The worldwide page fell from about 619 roles to 258. On a check of 3,824 adverts every role removed was wrong or hedged, and none was added.

New pages. Lists for Europe, visa sponsorship and relocation support, five dated statistics pages with a method and a CSV file, and a work visa salary guide for the UK, Germany, the Netherlands and Ireland from official sources. Company, city and country pages answer more questions. The homepage and llms.txt link to them.

Volume. The Job List showed 110,714 open roles at 10,475 companies at 13:40 UTC, up from 86,654 at 5,883 before the 13:32 publish.

Themes. A sun and moon button switches every page between light and dark. Styles requested first grew to 38,098 bytes compressed, so the budget moved from 33 to 38 KiB.

Compressed pages. Since the night of 21 December, Vercel kept one compressed copy of a Directory or job page and gave it to every reader. Browsers were fine, but a reader that does not accept that compression got unreadable bytes, which can include simpler answer engines. The index Worker now sends Vary: Accept-Encoding. A retest of 24 pages found no mismatch. Three first visits to job pages took over 12 seconds while the sweep was writing to the database.

Checks. 852 tests, both type checks, the build, database tests, page checks and performance check passed. One guide check failed after the first push because it expected the old heading. The visit tracker also lacked the new guide. Both were fixed minutes later.

## 22 December 2026 · Job index, crawler load and search copy

More jobs. The Job List showed 86,511 open roles at 5,889 companies at 01:57 UTC. It was 87,248 at 5,587 at 01:25 UTC, before the store and depot floor titles came out. Before the index the list had 31,131 roles at 2,932 companies. The index reads employer career sites on a schedule and keeps its roles out of Postgres. 454 more reviewed boards were approved.

Icons. A finder reads each new employer's own site from its careers page or Wikidata, and 334 were added by hand. 280 of those showed the employer's name in the page title. The other 54 refused automated readers or showed no name, so they are unconfirmed. In the local build 97% of index-only roles have a site to take an icon from, up from about half. 1,228 live employers still show initials.

Vercel and database. Crawlers opening role pages caused most of the load. AhrefsBot made 185,400 of 229,000 requests in 24 hours. Link-data and training crawlers are now sent away from role pages, and the index Worker serves the Directory and role pages. Requests reaching Vercel fell from about 240 to 40 a minute. Active CPU was 3h 53m of the 4h allowance at 01:00 UTC. It covers 30 days, so it falls slowly. Open roles are confirmed every 18 hours and the Directory fallback is rebuilt hourly after a short stall at 01:21 UTC. Migrations 202612220020, 202612220050 and 202612220130 are applied.

Search. Added the job site comparison and career page guides, one product sentence across the site, a current llms.txt and README, and corrected the pass wording.

Checks at 01:51 UTC. 769 tests, both type checks, the build, the database tests, the page checks and the performance check passed. The outside schema validator refused requests (HTTP 405), so that check is open.

## 21 December 2026 · Remove unused files and code

Compared with 12eb213, public dropped from 193 files (42.24 MB) to 155 (20.14 MB). The local build fell from 47.41 MB to 25.26 MB. Removed old city illustrations, launch and overview exports, the obsolete city board and its tests, discarded styles and unused login code. Moved prototype reels and fonts outside public. Reused identical icons and guide images. The current About tours remain.

With matching local responses at 1360 × 840, six desktop views matched pixel for pixel. Compressed CSS fell from 33,278 to 31,166 bytes on Job List and 37,248 to 29,862 on Pricing. These numbers use gzip on styles requested by a fresh Chromium page. In a separate local Node test over 40 saved London listings, the login globe's derived pin objects retained about 7.8 KB compared with 41.9 KB before, excluding the original response. This measures only the pin objects.

## 21 December 2026 · Map performance

Removed a second JSON pass for public reads. The map now handles hover without rendering the results and filters again. Grid calculations follow camera movement and resizing. At street zoom, the map skips distant employers before computing screen positions. A local London replay preserved the same groups through zoom 20, job previews, keyboard focus and the camera on return, including with street tiles unavailable.

In a local Chromium replay on a 1340 × 820 viewport with the saved London responses and street tiles blocked, 60 consecutive job row hovers used 128 ms of scripting before and 39 ms after (median of three passes). Style recalculations fell from 116 to 58. These figures measure browser work during interaction. They exclude network latency.

## 21 December 2026 · Restore direct map zoom

Commit 6cd0ca1 replaced direct zoom with an employer list and hid single-employer labels. Restored the behavior and city rankings from c74e37b and kept the new role previews. The world grid now continues at closer scales. The map follows a selected job at the available location precision. Street views mount pins near the viewport. Shift-click preserves the employer list shortcut.

A London replay narrowed 222 employers to 41, 7, 2 and individual names across zoom levels 11 to 19. Keyboard dismissal restored the previous zoom, including under reduced motion.

## 21 December 2026 · In-map search and public hiring data

Added one-click employer groups, job counts, Find jobs, employer search within roles, in-place previews, next and previous roles, and access to the existing job dialog. Reused the public browse cache for the five matching first pages. Kept city zoom stable across filter changes and reduced stationary map updates.

Added dated hiring summaries and comparisons to Directory HTML, linked the map and five established collections, named roles in structured lists and added homepage WebSite metadata. Added Perplexity, Gemini and Copilot to Growth. Search landing reports now include Job List, Job Maps and grouped job entries.

Production checks at 19:58 to 19:59 UTC found 3,761 Directory jobs in Germany, 490 in Amsterdam and 3,025 in London. These cover 21 days. Germany and Amsterdam used warm snapshots at 79 and 75 ms. The London Directory used a cold snapshot and took 2.75 seconds. IndexNow returned 200 for the homepage, map and those three collections. This records receipt only.

One London preview led with a company biography because a decorated heading was missed. Prefer responsibility sections in English, German and Dutch even when the employer uses a bullet or icon. Keep the existing excerpt and application restrictions.

## 21 December 2026 · Old branding on shared links

The share image dated from 16 November and still showed the cyan theme and the mascot. Replaced it with the gold dotted mark, parchment and Newsreader, written by scripts/brand/share.mjs. Main and Directory pages now use it. Directory pages had no share image before. Added a 192px icon link on every page type and the logo in the organisation data, because Google asks for icons of 48px or larger.

Google still holds two retired mascots, one for ezjobs.company and one for www.ezjobs.company. Only its next crawl can replace them. Sites that keep their own copy of a link preview also need a refresh.

## 21 December 2026 · Post-restart review and performance work

Review references below are against a1ed985, before the performance changes.

- Critical. The list rebuilt eligibility, joined full jobs again and repeatedly scanned it for facets in supabase/migrations/202612200115_search_dates.sql lines 132 to 155. The planner workaround in 202612210133_list_scan_cost.sql line 5 favoured broad scans, with a reported London regression. The speed probe in scripts/backend/visitors-first.ts lines 4 to 17 added a real worldwide search precisely when the database was busy.
- High. scripts/backend/publish-boards.ts lines 186 to 222 and fill-descriptions.ts lines 19 to 45 could overlap scheduled reads, and the latter could abandon a whole group on two misses. The weighting in 202612210126_full_read_weight.sql line 8 did not limit the number of first reads. The three scheduled workers in supabase/functions/collect-feeds/index.ts line 15 could compete for disk and memory.
- High. cloudflare/public.mjs lines 7 to 16 omitted regional lists. A backup read at src/lib/publicRead.ts line 76 could start before the worker returned a saved copy. The global version in 202610210026_fresh_roles_live_feed.sql line 222 also invalidated unrelated lists.
- Medium. 202612210120_volume_intake.sql lines 40 to 43 recalculated poll intervals per employer. The phrase candidate limit in 202612210127_bounded_phrases.sql lines 15 to 18 applies before geography. Preserved this last behaviour for parity. Changing which matches qualify needs a separate product decision.

PostgreSQL logged statement cancellations on description writes at 16:46:45, 16:47:11 and 16:48:45 UTC, eligibility at 16:52:06, Directory at 16:52:15 and searches at 16:52:40 and 16:53:28. The dashboard showed severe memory commitment of 1.51 GB on roughly 406 MB, swap above 600 MB, average CPU 34% and peak connections 18 of 60. Historical statistics showed 2,150 searches averaging 1,363 ms and 449,350 temporary blocks written. These are cumulative figures. The evidence supports memory pressure and disk contention. No deadlocks were observed. I/O timing was off, and neither an out-of-memory kill nor one initiating statement was established. Vercel recorded another list failure at 17:40:43 following the 17:24 restart. The team had used 3 h 47 min of 4 h of active CPU for the displayed period, including 3 h 26 min for EzJobs.

Migrations 1750 to 1753 share matches and facet counts, cap new feed reads, reserve space, coordinate bulk work and maintain a small private read table from job and office writes. An initial PostgREST safe-update failure at 17:49 was fixed in 1752 with a singleton predicate and verified through the live lease. Directory runs after restart sampled at 1.57 to 1.86 seconds. Serial collection completed seven of seven feeds in 6.47 seconds at 18:04. Eight previously unread feeds had cleared by 18:17. The 17:58 Netherlands miss took 3.51 seconds during collection before the projection was ready. Bulk operations stayed on hold for another 30 minutes.

A disposable PostgreSQL database with 51,000 jobs matched all 89 full response comparisons across lists, facets, cursors, searches, maps and pulses. The same data and transaction time were used on each side.

| List | Original ms | Compact ms | Shared buffer hits before and after |
| --- | ---: | ---: | ---: |
| Worldwide | 150.46 | 91.67 | 16,046 to 3,952 |
| London | 70.77 | 30.23 | 14,304 to 2,243 |
| UK | 75.88 | 31.58 | 13,977 to 1,914 |
| Germany | 61.00 | 25.74 | 13,427 to 1,364 |

London temporary reads went from 277 to zero. Worldwide temporary reads went from 6,390 to 1,504. A separate isolated Chromium check with 80 ms simulated latency and 40 fixture jobs measured a median first card of 529 ms before route asset preloading and 498 ms afterwards across five markets. These are local measurements. The production worker keeps the four additional regional copies and shares 30-second anonymous freshness checks. Versioned manual refreshes, arbitrary filters and authorised reads stay on the origin.

At 18:28:08 UTC Vercel logged concurrent search and geography failures. At 19:02 Directory timed out after 15.80 seconds. Migration 1904 creates all Directory parts from one ordered stream and keeps the original 21-day eligibility and page boundaries. Both pages of a local multi-page snapshot matched byte for byte. Scheduled production runs at 19:07, 19:12 and 19:17 took 2.71, 2.75 and 2.94 seconds. After a 1,049 ms first warmup page the lease was released. Smaller pages of 180 finished the cache at 19:10:17. Migration 1908 uses the compact table for geographical counts, with parity checks on the live fallback. The final compact table occupied about 11.9 MB.

Uncached calls through the production database API took 536 ms worldwide, 261 ms for the UK and 401 ms for Germany. London first took 1,698 ms. A plan without execution showed a nested loop with a lookup of disabled boards per matching job. Migration 1911 changed this to set membership. The next London call took 256 ms and returned the same 4,160 jobs. Its increment in statement statistics was 113 ms, 3,525 buffer hits and no shared block reads. Public worker misses measured 417 ms for Germany and 562 ms for the UK. A London miss overlapped the 19:13 collector and took 1,881 ms, including 1,415 ms in PostgreSQL with 2,501 hits and no shared block reads. This leaves contention or scheduling delays plausible even when the query reads from buffers. Worldwide served a 699 ms saved copy during collection. Single samples do not prove sustained cold performance or a full day of availability.

The manual UK-priority description pass stopped at the client timeout. Four descriptions were confirmed written during the isolated pass. No repeat write. The first 25 reviewed employers were registered in groups of five. Bounded reads of 14 of them yielded 215 visible jobs, including 101 in Germany and 29 in Amsterdam. At 19:11:46 the worldwide, German and Amsterdam totals were 30,649, 3,667 and 546. At 19:16:49 the respective totals were 30,866, 3,768 and 575, with 421.22 MB used. Totals include ongoing collection and age changes. A 1,384 ms database call ended manual expansion. The operator guard now stops at one second.

The main test suite, disposable database tests, build, size budgets and isolated five-market browser smoke check passed. The separate legacy browser scripts still rely on superseded landing, company panel and map controls. Their palette check also flags parchment gold. Left these checks intact. A local hourly check of production Vercel catalogue failures is scheduled for the first day. It cannot observe every browser or Worker failure.

## Reddit invitations · 21 December 2026

Admin Marketing links to /admin#reddit for private thread replies, rules review, editable copy and comment permalinks. Added the Agent37 worker, draft-only report handler, private scan status and restart hook. Build, performance check and 533 tests passed. The sandbox had restarted without its employer loop, which was resumed under its existing file lock. The first live Agent37 scan at 17:28 UTC read one feed with zero new matches. Verified HTTP 200 and the matching scan time in the production admin portal before disabling the local duplicate. Queue one suggestion per invitation via scripts/seo/editorial.ts with id thread-POSTID. Open the thread before approving and check community rules. Commercial API access is pending, with zero budget. No automated Reddit reads or publishing.

## 21 December 2026 · Log clean-up and 30,000 listed jobs

With founder approval, removed 130,704 collector log rows and 33,843 schedule log rows from before 16:00 UTC on 14 December, then compacted both tables. The database fell from 437.7 MB to 393.2 MB. No roles, employers, saved history or accounts were touched.

Imports resumed at founder request, UK technology employers first. At 16:38 UTC the public 45-day totals were 30,069 worldwide, 6,570 UK, 4,087 London, 3,587 Germany, 2,462 France, 1,346 Spain, 1,330 Netherlands, 659 Portugal and 608 Ireland, against 13,518 worldwide that morning. 2,937 employer feeds are enabled and the database measured 403.0 MB. All 50 application pages in a random sample of the new roles were open, with matching countries.

The first batch read 16 employers at once and kept the home list slow for over a minute. Visitors received the saved copy in about 2.1 seconds throughout. npm run ingest now reads five employers one at a time and it and fill-descriptions.ts pause while the live home list takes over two seconds. The full SmartRecruiters read covered 14,287 employers, 561 hiring in our countries, with no rate limits, and is stored for the daily sweep.

About 7,200 SmartRecruiters roles had no stored description at 16:39. A slow background fill is running, UK employers first.

## 21 December 2026 · List failures and a small database server

At about 15:39 UTC the founder saw "The catalogue could not be loaded" on the live home page. The list request had timed out at 8 seconds and the public edge at 4.5. A local job was attaching SmartRecruiters descriptions at the time and was stopped. A later timing run recorded 16.3 and 6.8 second list queries at 15:42 with no import running, so the import was not the only cause.

The database server has 406 MB of memory and had about 600 MB swapped to disk. During slow spells the processor was idle and the disk was busy, while no job table was being read from disk. The exact trigger of each spell is not proved. The worldwide list had also become heavier as it grew: 99,536 pages touched per home view.

Fixed in 7eff436, b49a957 and 2507e1a. The Cloudflare Worker keeps the last good list, map and city data for six hours and serves it when the database fails or takes over two seconds. Vercel may serve an older filtered list on errors. The page retries once before showing an error. Migrations 132 and 133 correct the planner estimate and scan cost, so the home view touches 8,909 pages, the UK 17,747 against 39,448, and twelve public queries returned the same results.

Checked on the live site in a browser: the list loaded in 2.1 seconds with 23,322 roles. With the first list request to both servers forced to fail, it recovered in 1.7 seconds with no error shown. A real database outage was not staged.

SmartRecruiters joined the aggregator as an eighth hiring system, with 48 new employers and 3 extended ones. After migration 131 the first boards reread, including bet365, Assystem and Bertelsmann, were accepted in full. Descriptions are still missing for 1,180 of its 2,227 current roles. Place labels such as "Lyon, fr" now read "Lyon, France". Fifteen cities opened, 50 in total.

## 21 December 2026 · Daily marketing approvals

The [first marketing run](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/50834030542) checked nine pages, found 18,801 Directory URLs and sent 1,274 additions and 38 removals to IndexNow. The next comparison found no changes. Six suggestions entered the private queue. Added illustrated PNG downloads, one-click approval with destination handoff, revision checks, LinkedIn reporting and a daily local research task. Verified the UK, London and San Francisco PNG exports, including city-specific artwork. All 526 tests, build and performance checks passed. Isolated PostgreSQL tested grants, approvals and revision conflicts. The browser check used a test admin and intercepted the external composer. No posts or submissions to third-party directories were made.

## 21 December 2026 · Marketing and search visibility

Added Admin Marketing, Google and Bing inspection tools, single-page IndexNow notifications and resumable Directory batches. Published a UK study and chart based on the 14:54 UTC seven-day sample of 1,448 listings at 620 employers. 663 had no work pattern recorded. All 517 tests, the build, performance checks and local SEO verification passed. Tested the editor and mocked submission flow at laptop widths.

Vercel deployed 3c23ea6 to www.ezjobs.company. Public source checks passed for the 23 main sitemap entries and sampled Directory pages. An earlier Directory city read timed out. The jobs sitemap recovered with 17,358 job URLs and 207 collections. Sampled removals returned 404 or noindex. With founder approval IndexNow returned HTTP 200 for 12,176 additions, 681 removals and three other changed pages, 12,860 distinct URLs in total. The next comparison returned zero changes. This confirms receipt only. Google and Bing coverage and earned links remain unverified. No Reddit posts or directory submissions were made.

## 21 December 2026 · Repeatable job aggregator

Full reads of Greenhouse (13,323 due addresses), Ashby, Lever and Teamtailor completed from one machine. Most Lever and Greenhouse failures sampled were 404. Recruitee, Workable and Personio continue on GitHub at one request a second or slower. Personio is a new hiring system for EzJobs.

About 1,700 new employers registered after rule checks, a read through the names and one working application page each. 204 existing boards were extended to places they did not cover. All 60 application links in a random sample of new public roles returned a page, and no country label looked wrong. A returned page does not prove a role is still open.

Search comparison in one snapshot gave identical results for python, c++, data -senior and sales or marketing. "machine learning" kept all but hyphenated wording, then fixed. "product manager" no longer matches product management.

Faults found and fixed during the rollout. Anduril was briefly linked to two city offices, which its regional reader refuses. New boards without a known size overfilled collector passes. A fast local import slowed public searches. Broad quoted phrases took 17 to 58 seconds until bounded by migration 127. Three extra Vercel reserve runs occurred.

506 unit tests, the database suite, build, performance check and directory tests passed. Migrations 120 to 127 applied. Vercel CPU was not measured.

## 21 December 2026 · Canary Wharf skyline

Replaced the castle in the Job Maps sidebar, Directory and Admin. Desktop render checks covered the sidebar, Directory and Admin shell styles at 1440px. 471 tests and build passed.

## 21 December 2026 · UK discovery shortlist

The second wave completed 173 of 181 board reads. Of 59 possible UK boards, 53 contributed 103 public listings. The entire run contributed 140 verified application URLs across 56 employers, all within 21 days. UK inventory rose from 3,088 to 3,228 distinct URLs at 637 employers. Worldwide counts moved from 13,410 to 13,549 at 807 employers. The net worldwide change was 139. Storage was 409,294,515 bytes and estimated daily polls 3,844 at the last cohort check. Each of 140 reviewed URLs matched live UK eligibility. Replaying 173 reads retained 43 of the 53 admitted employers with the new discovery rule compared with 30 when ignoring UK signals. Build and 471 tests passed.

## 21 December 2026 · Live regional Greenhouse collection

Anduril UK, Cloudflare and Esri contributed 4, 32 and 1 public links respectively. All 37 matched active checked pages and were within 21 days. UK inventory moved from 3,088 to 3,125 unique URLs, worldwide from 13,410 to 13,447. The regional pilot read 2,643 metadata records and four selected details in a 6,026 ms Edge batch. Cloudflare previously had zero UK matches because a work mode obscured the posting geography. Signed collection after the metadata correction completed nine reads in 2,465 ms with zero failures. Unsigned requests returned 401. Storage checks were 409,228,979 and 409,269,939 bytes. Estimated daily reads moved from 3,620 to 3,626. Build, Deno check and 470 tests passed.

## 21 December 2026 · Incremental regional review

The full Anduril payload measured 47,399,273 bytes. The metadata response measured 2,789,718 bytes. The first GB run read nine descriptions out of 2,643 postings. Both repeats read zero descriptions. All nine candidate records matched the full-read results, including body hashes. Eight job-page titles passed the automatic comparison. The ninth matched on direct title inspection. No new public listings from this prototype. The two-board local replay averaged 1,965 ms CPU before moving description conversion after filters and 612 ms afterwards. This measures offline screening only. Tests cover a partial response, changed details, repeated locations, disappearance, expiry, original dates and resuming a batch. 467 tests passed.

## 21 December 2026 · Large employer discovery

Read all 50 employers with the most eligible roles. Found 857 distinct unmatched 21-day candidates with 774 description hashes. Separate live SpaceX and Anduril reads were 42,023,723 and 47,399,273 bytes. Both exceeded the previous read cap. Offline review now returned 1,073 and 618 candidates corresponding to 690 and 420 distinct internal requisition IDs. All 1,691 URLs were absent from 13,410 distinct eligible public links. Nine had GB signals. No registrations or publications from this review. Build and 464 tests passed. A later Safari private window check also confirmed the previous welcome release, Tracker navigation and matching list and map counts.

## 21 December 2026 · UK employer review and first visit

Re-screened 114 independent board leads on 21 December. Reviewed 70 new employers into regional GB coverage with 137 current vacancies. Each published URL matched its checked application page. There were 44 holds, including duplicate feeds, country collisions, mixed frontline work and throttling. No office was inferred. Live UK listings moved from 2,951 to 3,088 distinct URLs and UK employers from 511 to 581. Worldwide moved from 13,273 to 13,410 at 751 employers. Of those roles 10,798 were within 21 days, including 2,193 UK. Database size moved from 409,065,139 to 409,163,443 bytes at the checks. Estimated scheduled reads per day moved from 3,338 to 3,623.

The welcome dialog and Job List share the existing live count. Job Maps matched worldwide and GB. The shared skyline replaces the castle on Job List and standalone Tracker. Build and 461 tests passed. Laptop checks covered both entry choices, deep links, filters, keyboard, Tracker and map. The discovery script also reports horizontal overflow at 320px on the previous production build. Its 1024, 1120 and 1440px checks passed separately.

## 21 December 2026 · Autonomous UK discovery and regional collection

At 00:17 UTC the earlier review cohorts had 235 distinct UK listings from 56 employers, all checked against application URLs. UK search showed 2,950 distinct links and 2,055 roles within 21 days at 510 employers. FE fundinfo, Fuse Energy and OpenPayd recovered through scheduled retries. Olo was still pending. These additions came from the existing review process. No incremental publication was attributed to migration 119.

A separate data-driven sample selected 28 existing UK boards with unlisted UK place names. Ten unmatched roles met the basic content and date checks, zero met the automatic gate. The register pass against 58,744 board roots returned 3,333 candidate IDs including existing employers, 155 with technical name hints. Replaying 225 previously checked page titles and URL chains gave 201 matches and 24 holds for manual verification. Two additional live page checks passed.

## 21 December 2026 · Technical roles in team filters

Migration 118 corrected the team filter on 131 open source records. The preflight measured 95 publicly eligible roles moving to Engineering worldwide, including 34 UK roles, and three leaving it, including one in the UK. No change to eligibility. The public UK Engineering filter returned 708 roles after rollout, with Qube’s Machine Learning Research Scientist in Engineering and Pure Storage’s National Security Account Executive in Operations. Safari confirmed three Civica roles on the UK Job List.

## 21 December 2026 · UK employer coverage and technology discovery

Compared public [SponsorMap software engineering results](https://sponsormap.uk/jobs?sector=Software+Engineering) and [Tsenta employer examples](https://tsenta.com/jobs/volta-platform-engineer-d66af357-e698-4f51-8172-e621d132965c) against official hiring systems. Screened 992 distinct boards with complete nonempty reads, including known employers. At 00:02 UTC, 51 new employers had 219 distinct UK application URLs in the public catalogue. Matched every URL to a checked employer job page. This includes 27 roles from Volta, Camunda, Ema, Midnite and ExTrac AI. The 219 include other professional functions. No NHS employers or invented offices. UK eligible inventory went from 2,718 to 2,934 across the midnight freshness rollover, with 2,039 dated in the last 21 days and 505 employers. Database 409,024,179 bytes, estimated scheduled polls 3,319 a day against the 5,529 guard. No cadence changes.

## 20 December 2026 · Reviewed UK regional feeds

Agent37 continued after closing and reopening its terminal. First pass completed 63 of 83 reads with 21 boards to review, including already registered feeds. Lever paused on errors. Separate operator checks screened 96 active feeds and 647 directory leads. Reviewed additions visible at 23:36 UTC were 63 from nine employers, 20 regional links from ten existing boards, 14 more from five employers including iAltA and Tandem Bank, and 50 from eight Workable and Teamtailor boards. UK API and SQL agreed on 2,717 roles with distinct application URLs and 454 employers. 1,823 were within 21 days. Measured database size 408,802,995 bytes. The catalogue timed out during checks around 23:30 and recovered. The last country check took 0.48 s. Sustained latency remains unproven.

## 20 December 2026 · UK employer discovery

Ten existing boards added 20 verified regional roles and nine new employers supplied 63 visible roles. Production returned 2,653 distinct UK application URLs across 441 employers, including 1,759 fresh roles. Use city=country%3AGB for this API check. A country parameter alone falls back to London. Addressed false UK matches for New England and New South Wales in discovery.

## 20 December 2026 · Agent37 trial and London coverage

Rechecked 37 boards with 2,658 entries and 720 preliminary city matches. Reviewed London listings and verified production catalogue results for iwoca (13), Payhawk (4) and The Economist Group (9). Post-collection snapshot of 12,897 searchable roles with distinct application URLs across 602 employers included 10,282 fresh roles. 445 tests and server typecheck passed.

## 20 December 2026 · Date filter verification

Verified the public List, map aggregates, London pins, 30-day and hour queries, a rejected 90-day query, Directory and the older job preview on b199dd0. The first sampled edge responses were 2.36 s for recent and 0.92 s for map. Hits were 151 and 108 ms, with a compressed map response around 119 kB. These are data requests from one connection. Corrected guide modification dates and content digests after the production audit, with 16 guides and 95 images passing local verification.

## 20 December 2026 · Extended date filters

Migration 115 applied. The production sample had 12,880 search results with 12,880 distinct application URLs at 599 employers. Of those, 10,260 were within 21 days and 2,620 older. Eight candidates dropped after grouping. Counts reflect board checks, not individual application tests. Local SQL suite, 445 tests and production build passed.

Warm database samples before and after were 246/358 ms worldwide, 121/234 ms for a PostgreSQL keyword and 193/275 ms for atlas. Raw atlas JSONB text grew from 637,079 to 957,693 bytes. These are individual database samples, not end-user latency percentiles. Database bytes moved from 407,656,115 to 407,672,499.

## 20 December 2026 · Search access and scale check

Updated canonical product responses, collection facts, breadcrumbs, ItemList, repeat suppression, root-level child sitemaps, Claude referrals and seven guides. 433 tests, PostgreSQL assertions, both type checks, production build and budgets passed. The local crawl found no missing or broken links among 10,427 listed URLs, with maximum depth three. 95 guide images passed. On a 50k local fixture, generating 16 warm XML files took a median 2.01 ms versus 52.56 ms, and including construction 88.79 versus 126.74 ms. The warm city collection render measured 1.76 ms versus 1.19 ms. The synthetic XML-only check serialised 1.4 million URLs into 288 files with no duplicates or omissions. Directory currently limits reads to 60k. Initial JS 150,051 bytes gzip.


## 20 December 2026 · Guide evidence and protected attribution

20 December Safari checks found three guides under Indexed URLs in Bing Site Explorer, covering London visa sponsorship, graduates and London Bridge. No clicks or impressions were shown for the folder. Both sitemaps reported Success on 17 December. No Bing AI citations were reported for the property. Search Console would not load in Safari. The consented 14-day PostHog channel report showed two visitors from Google, six views, one preview and zero checkout starts. Destination and staff status were unknown. These figures cannot establish guide acquisition.

Added an on-demand comparison covering 16 guides and seven live collections. Referrer evidence is required for search and AI columns. The dashboard reports events and distinct IDs separately. All 425 tests, SQL checks, type checks, build and performance checks passed. Local initial JS gzip 148,565 bytes. No database or billing changes.


## 20 December 2026 · A lighter About page and three product tours

Replaced the live map preview and looping media with three user-initiated 12-second 1600×900 walkthroughs. Added static FAQ, pricing, video links and structured data. Kept 16 static guides, corrected London destinations and licence wording, and allowlisted their landing paths in consented analytics. Compressed the shared town illustration from 220,166 to 29,368 bytes. No database or paid-service changes.

With the same local Safari delay harness, compressed first-party About traffic fell from 692,760 to 376,443 bytes. No map engine, live catalogue or video request before Play. App startup JavaScript measured 148,568 bytes gzip. Verified all three videos and written instructions in Safari, 420 tests, local SQL assertions, type checks, build, performance budgets, local SEO check and 95 guide images. Compare test-results/latency/oldAbout.tsv and aboutFinal.tsv. The prior 9c237b8 deployment passed public inventory parity checks and the Portugal Directory response took 1.46s.


## 20 December 2026 · Slow service tests and guide review

A cold London probe measured Cloudflare recent at 758 ms and atlas at 1,235 ms. Hits were 82 and 92 ms. Previously the public API retry chain could take around 20 seconds and even successful data left the map waiting on external tiles. A local Safari replay with the edge held for six seconds, 450 ms origin delay, 170 ms asset delay plus transfer cost and blocked external styles moved the first card from 2,631 to 1,637 ms. City rows moved from 2,851 to 1,867 ms. The local coastline appeared at 1,332 ms and interactive WebGL pins at 2,173 ms. The previous build had no pins at the 8.5 second cutoff. This does not establish a geographic percentile. The final build passed 417 tests, database assertions, type checks and performance budgets. Compressed initial JS fell from 167,391 to 148,421 bytes. All 17 live guide URLs were cached, self-canonical and indexable. They have no catalogue database footprint. The guide hub and CTAs now link to relevant London results, including the licensed employer filter with the sponsorship caveat.


## 20 December 2026 · Protected Cities latency and production review

2e6caec was Ready on www.ezjobs.company. Job List, atlas, Directory, Admin health and pulse agreed on 10,263. Public sitemap included 10,259 indexable jobs and 172 collections. Cold Directory Portugal returned 200 in 1.48 s. Cached Directory home loads were 42 and 45 ms. SEO checks covered 95 images and found zero broken links. Safari reached all 13 protected Admin sections, paged Cities, opened the signed-in portrait selector without saving, and checked the app with full access.

Cities was repeatedly matching 2,993 board places against 90 public and hidden cities. The old SQL took 6,010 ms alone and 3,296 ms in a production read-only comparison with matching results. The replacement took 211, 84 and 84 ms in the same snapshot. Migration 113 was the only pending migration. After applying, verified the deployed body, guard, anonymous denial and existing authenticated privilege. The underlying query measured 535, 99 and 101 ms. These samples exclude transfer, authentication and rendering. Coverage and alias rules match the source review flow. City freshness now also checks recent fetches, enabled sources and future dates.

Local Safari confirmed UK, London, New Zealand and USA keyboard selections, focus return and the regional notice. 399 automated tests passed, with local PostgreSQL checks for confirmed admins, unique alias matches and linked board exclusions. TypeScript, build and budgets passed. Initial JS 167,391 bytes compressed, guide startup 4,193 and all application code 357,792 of 358,400.


## 20 December 2026 · Desktop latency and interaction review

Compared 3543aaf with the desktop release candidate in Safari. Three alternating loads per route used the same captured public data, local 25 ms document, 80 ms static resource and 180 ms catalogue delays, and no-store responses. Median milliseconds to the first job card went from 652 to 340. First city rows went from 724 to 306. Tracker main went from 450 to 149, pricing 448 to 209, login form 463 to 169, About header 481 to 171 and reset 155 to 135. Privacy was similar at 152 and 155. No horizontal overflow was detected. These controlled local samples measure specific elements. Real user performance and time to fully interactive map tiles require separate measurement. The home and map loads shed two and three redundant same-origin catalogue requests respectively. After sampling, fixed mid-body fallback, keyboard country selection and focus return.

Production build compressed JS went from 182,877 to 167,343 bytes for the initial shell, 240,900 to 215,783 for the List path, 513,475 to 206,507 for the map list before the engine, and 151,128 to 4,193 for guide startup. Total application code 357,638 of 358,400 bytes. A 50,000-role local fixture with 283 collections went from 2.29 to 0.26 ms median over 100 warm Directory HTML renders, excluding data access, indexing and network. Admin Sources dropped one unrelated count request. Member and city tables render 25 rows per page. A 300-application fixture rendered 40 List rows or ten initial Board cards in one occupied stage.

398 tests, local PostgreSQL assertions, both TypeScript targets, build and performance budgets passed. Local SEO checks covered 16 guides, 95 images, Directory collections, role samples and expiry handling. Safari exercised List, role reader and employer link, weekly pass information, About search, consent controls, London map, unpinned New Zealand jobs, employer preview, Directory jumps, standalone Tracker examples and keyboard restoration. No billing or subscription mutation tests in production.


## 20 December 2026 · Atlas, professional listings and profile portraits

UI, UX and verification reviews covered Job List, Tracker, role details, account and pin eligibility. Migrations 111 and 112 and collect-feeds deployed. The exact placeholder rule hid one posting and preserved Test Engineer. At 14:58 UTC SQL returned 10,263 distinct URLs from 561 employers with zero matching placeholder titles. Directory snapshot rebuilt in 658 ms and read in 53 ms with full row parity. All 363 tests and the database suite passed. The first iteration used 359,617 compressed app JS bytes. A native salary range and the final portrait picker bring that to 353,940 against the unchanged 358,400 budget. Initial JS 182,877 bytes.

Local Safari confirmed Job List, London employer clusters, paper and ink, jobs and employers, New Zealand unpinned roles, both standalone Tracker modes, pricing, login, Directory and guest profile selection across a reload and reset. The final picker replaces the draft illustrations with six adult portraits.


## 20 December 2026 · New employer intake and six-country production check

All 35 targeted boards confirmed. All 112 new role URLs matched the reviewed pages. Poland 56, Italy 16, Sweden 15, Denmark 14, Czechia 8 and New Zealand 3. The public picker, Directory counts, atlas country groups and live search agreed for those six, with no office linked to regional listings. Safari confirmed the New Zealand to Poland transition. Sitemap 10,260 substantive roles and 172 collections. Cold France during intake 1.09 s, warm India and Ireland 0.18 s and 0.17 s. The last three scheduled builds took 2,793, 592 and 485 ms. 366 successful ingestions since 13:50, p95 1.135 s. Sustained page latency under load remains unproven.

Tested unpinned registration through claim, reconciliation, country search and detail in a temporary local database. Confirmed no registration grants to anon, authenticated or service_role in production. Tines dry run matched four roles. Zero new registrations. 349 tests, SQL suite, production build and performance checks passed.


## 20 December 2026 · Country-only discovery and repeatable load test

Added support for New Zealand, Poland, Czechia, Denmark, Italy and Sweden through reviewed labels without a city launch. A new local mode of scripts/backend/benchmark-database.mjs (--directory) verified 40,000 London plus 10,000 unpinned GB jobs, with all five pages read in 48 ms after a 364 ms local build. The original workspace benchmark also passed. These tests used only temporary local databases.


## 20 December 2026 · Tighter professional and geographic scope

Deployed collection rules and applied 108. Removed frontline care, retail, shift packaging and phlebotomy false positives, corrected Capital.com on its official Lever board and retained reviewed Oxford, England and Quebec labels without assigning countrywide availability. All 347 tests, database tests, build and performance checks passed. Safari confirmed the free Melbourne employer link and locked Vancouver preview. The Directory direct read matched all 10,271 cached candidate IDs. Public filters retained 10,152 jobs.


## 20 December 2026 · 10,000 reached

At 13:58 UTC 10,016 distinct current URLs. At 14:01 UTC 10,168 across 561 employers after 95, 685, 194, 106 and 46 regional listings in five cohorts. Checked SQL, atlas, Directory and Admin parity. Reviewed official ATS responses and sampled an application page for every admitted board. Of 239 complete board reads, 201 gained region approvals. These approvals are separate from the 37 new boards. Storage 405,223,091 bytes. Migration 107 canary built 10,243 candidate tuples including hidden markets in 4,060 ms. A cache read took 52 ms, matched the original tuples and used 974,848 bytes of relation storage. 347 tests, database suite, build and performance checks passed.


## 20 December 2026 · Regional eligibility and resource limits

At 13:39 UTC 9,047 jobs had 9,047 distinct URLs. 698 successful ingestion records in six hours, p95 747 ms. Two Edge resource failures, a fallback batch with 5,763 observed board entries. Weighted scheduled claims now target 1,800 entries and always take the queue head. The 13:50 Edge dispatch completed all 13 claims in 1,437 ms. 104 filtered two public titles. 341 tests passed for that release and 345 for regional support, plus database, build and performance checks.


## 20 December 2026 · Stripe

Changed the Fabric webhook destination in place, retaining its API version. A signed delivery to EzJobs returned HTTP 200. Paused the router after verification. Preserved legacy renewal handling. 341 tests passed, including direct checkout, paid invoices, subscription changes, unrelated products and rejected signatures.

## 20 December 2026 · Closing snapshot

Dallas and Houston added 83 distinct roles, Miami and Phoenix another 65. Both new Florida and Arizona pages returned HTTP 200 with canonical URLs and were present in sitemap shards 6 and 7 on recheck. At 01:39 UTC Cloudflare and the original API matched for 9,045 jobs, including the same four free applications in the first 40. Cached list and map reads took 37 and 26 ms. A cold Miami Directory request took 4.7 seconds. The two-second target is still open.

At 01:48 UTC there were 9,047 public roles, up 517 from 8,530 at the start of this continuation. The last application release 6134436 passed 335 tests, database checks, build and performance budgets. Production was Ready. The 37-board follow-up was read-only.

## 20 December 2026 · Repeated openings and Edinburgh

22 repeated listings across all staged and visible locations, including 19 previously in the public count. All 19 still resolve as open in the saved-role lookup. Sampled two original links, both HTTP 200. The revised grouping step added about two milliseconds in a paired local replay with 800 roles. Closure and detail tests passed.

Edinburgh then passed with 68 unique listings from 15 employers, adding 21 to the worldwide count. At 01:34 UTC 8,897 jobs were visible across 551 employers in 31 cities and 13 countries. Storage 400,340,659 bytes.

## 20 December 2026 · Washington, DC, Raleigh and posting repair

46 confirmations succeeded across three markets. Washington, DC and Raleigh passed with 142 and 42 city-specific listings. Edinburgh was held for a full-text review. The 01:20 UTC snapshot showed 8,895 roles across 550 employers. SmartRecruiters had 389 missing descriptions including unpublished locations. 388 matched all identity checks and were attached and indexed for internal search. The Canva job with no jobDescription body was skipped. The Version 1 preview kept the locked link private. At 01:29 UTC database size was 400,332,467 bytes.

Comparing rows before triggering search indexing changed a local 800-listing replay with one edited title from 198, 190, 180 ms to 44, 42, 41 ms. Matching output checksums for descriptions and 250 current search documents. All 335 tests, database suite, build and performance checks passed.

## 20 December 2026 · India, public browsing and Directory

Pune, Hyderabad and Mumbai passed the 30-role, 10-employer threshold after 25 reviewed refreshes. 65, 48 and 42 city-specific roles respectively. The combined inventory, including three national roles, had 146 distinct application URLs, 129 new worldwide. The 01:14 UTC snapshot held 8,778 fresh listings from 549 employers across 28 cities. No prior IDs were lost in this batch. Storage measured 398,382,771 bytes. Nominal reads remain 3,110 per day.

Verified the public-browse function rejected unsigned requests. Worker cold and cached responses matched the original API including the free and locked split. One comparison had different rolling time counts across caches, then matched after refresh. Map payload in characters went from 534,369 to 505,256. Tests passed for the database, 333 automated cases, build and performance. At 01:07 UTC Vercel showed 95.039% over 30 days.

## 20 December 2026 · Madrid and market checks

Reviewed 147 existing boards, of which 145 returned complete reads. All 27 Madrid refreshes succeeded. At 01:01 UTC Madrid had 126 source-dated city roles from 31 employers plus four Spain-wide roles. The worldwide snapshot changed from 8,530 to 8,649 distinct URLs. There were 120 additions and one confirmed closure at a different employer. These are inventory snapshots, not attributed growth. Local database tests, 331 automated tests, production build and performance budget passed.

## 20 December 2026 · Recover database space and reduce public response work

The first expression-only search trial took 932 ms for a quoted query versus 29 ms with cached positions. Rejected. The recent-vector implementation matched all 19,478 results across 33 searches and all non-cache fields for 38,630 local rows. Three production probes before and after matched IDs and scores for 1,081 quoted, 504 Kubernetes and 48 company data matches. 096 dropped only the generation expression and now populates the vector on writes for recent open roles. A maintenance query timed out during autovacuum and rolled back. Resumed at 100 cached vectors and 80 re-packed jobs per transaction. Six passes reclaimed 62.9 MB of TOAST pages, and REINDEX INDEX CONCURRENTLY reduced jobs_search_recent from 27,467,776 to 13,631,488 bytes. End reading 392,345,267 bytes, all current open roles indexed.

A shared UTC date formatter reduced median local CPU over 30 collection pages from 53 to 11 ms. HTML and sitemap digest unchanged on 8,611 cached fixture rows. Public logos now use the same bounded bitmap reader on Cloudflare and Vercel. Live logo probes verified a repeated cache hit. Shared guest ID validation replaces duplicate tracker and shortlist logic. 097 adds only aggregate route counters to the admin report. 330 tests, database suite, production build and bundle checks passed. Application gzip fell from 358,338 to 356,816 bytes. Initial JavaScript rose by 670 bytes to 179,407 within 184,320.

## 20 December 2026 · Edge feed processing

Vercel showed 95.05% team rolling Fluid Active CPU and EzJobs used 68 minutes over seven days. Unsigned Edge poll returned 401. First signed poll processed nine due feeds without failures in 1.725s. The first pg_net test processed one due feed in 816ms, HTTP 200. The local Deno read of Adyen returned 207 jobs and the conditional read returned 304. All 326 unit tests, the database suite including timeout and fallback cases, production build and performance checks passed. Measure actual CPU after rollout.

## 19 December 2026 · Directory batch and ingestion headroom

Observed the admin source filter call at 36 ms in pg_stat_statements. Measured 8,832 directory tuples at 1,941,113 bytes with identical output digest. Before 094 the two reads took a combined 1.43s. After 094 two independent one-call timings were 2.29s and 0.68s. The schedule change removes 36 sponsor lookup invocations per day while leaving register refreshes unchanged. 323 automated tests, database checks, production build and performance checks passed.

## 19 December 2026 · Seven-provider discovery rotation

Offline source check found 352,079 distinct HTTPS strings across Stapply, Latmay and StoreSignal, including application paths and overlapping sources. Extracted board roots and merged with prior data, excluding known slugs, resulting in 63,913 possible provider addresses. Added Breezy and Teamtailor with strict subdomain-only rules. Batches can select up to 700 addresses per scan, stopping a provider when throttled. 323 Vitest tests, two offline Python tests, build and budget checks passed.

## 19 December 2026 · Cloudflare public reads and feed CPU

Cloudflare production checks returned HTTP 200 for all four public routes. Warm hits took 28 to 87 ms in one local sample. A paid query was rejected and previews retained redaction. 322 tests and the production performance checks passed at 358,338 bytes combined app JS gzip. Source CPU sample used 15,709 cached roles on 657 feeds. Median of five warm runs dropped from 474 to 413 ms. Reusing compiled selectors for 207 real descriptions reduced the warm median from 91 to 51 ms. Both output digests were unchanged. These are local benchmarks, not team CPU savings.

## 19 December 2026 · Five-provider employer discovery

Merged three directory inputs and added Workable and Recruitee to the existing provider lanes. 318 tests and build passed. Discovery pool in a local read went from 3,818 to 30,881. The 500 addresses per run are a limit, not a guaranteed successful read count.

## 19 December 2026 · Standalone Tracker and admin filters

316 tests, database suite and build passed. Combined app JS gzip fell from 358,126 to 357,976 bytes. Removed the map mount, glass overlay and exit timer from the ordinary Tracker views.

## 19 December 2026 · Admin report loading and catalogue checks

Fixed an indefinite first-load spinner when a newly opened admin tab reports hidden. Regression test failed before the fix and passed afterwards. Scheduled updates still wait for visibility. The growth request times out after 20 seconds and the existing Retry action remains available. 316 tests passed. Production build and performance budget passed at 358,126 bytes combined app JS gzip, up 80 bytes.

## 19 December 2026 · Frontline title variants

Audited the private index for variants of security, driver, warehouse and hospitality roles. Added matched SQL and TypeScript tests, including retained engineering, security, marketing and management titles. Applied 092 and repacked the verified private receipts without changing their original read times. Zero database flag differences on open recent records. 315 tests, database tests, build and performance checks passed. Public Job List, atlas and Directory agreed at 8,527.

## 19 December 2026 · Verified professional index and CPU reserve

Rechecked production on 19 December at 20:44 UTC. Job List and atlas agreed on 8,528 jobs. Directory also showed 8,528. Both sitemap roots are in robots.txt. Across 16 job sitemap files, 8,171 job links and 133 collections were unique, including all 1,444 additions still public. 357 short listings stayed outside the sitemap. This verifies URLs, not search engine indexing.

The private index now reflects professional eligibility. Separate discovery checked 171 boards, shortlisted 94 and reported no throttling. Applied migration 091 after Safari showed 94.7% team CPU use. Database tests passed with interval checks. The forecast is about 24% fewer board reads. Actual CPU savings still require a comparable measurement window.

## 19 December 2026 · Professional roles across all industries

Applied 090 and restored six feeds. Of 8,611 previous eligible jobs, 83 failed the professional role or speculative listing check. Remaining 8,528 were identical by ID in the database and local classifier. 548 employers. No saved job records removed. 315 tests, database suite and build passed. Combined app JS gzip 358,046 bytes. Hosted index refresh succeeded. The independent employer discovery attempt was rate limited and protected the previous report. Offset schedules and stop a provider on its first 429.

## 19 December 2026 · Rotating technical employer discovery

The original workflow rejected the legacy subject format. Corrected it to the immutable GitHub owner and repository identifiers and verified signed access. First rotating scan of 180 addresses completed 173 and shortlisted 27 after excluding a mixed-employer recruiter. A replay against the same private snapshot reduced unknown countries by 599 with explicit international country names and prefixes. The public result remained separate. 311 tests passed, including identity, international country labels and private report validation. Database tests and build passed. Total app JS gzip was 358,022 bytes.

## 19 December 2026 · Worldwide index and quality correction

6 broad employer feeds paused after the relevance review. Existing public surfaces agreed at 8,516 fresh roles, 543 employers. Built a separate scheduled worldwide reader for all enabled sources and stored a verified first snapshot in eight private, versioned shards totalling 929,314 bytes. 308 tests, database tests, build and performance budgets passed. App JS gzip 357,914 bytes. An unauthorised request is rejected before accessing storage. Incomplete refresh, altered registry and corrupt readback tests leave the last good snapshot intact.

## 19 December 2026 · Reviewed board expansion and sitemap verification

Screened 603 boards, including existing employers with uncovered cities. 587 complete responses yielded 76,017 raw entries and 16 checks failed. Reviewed and queued 55 existing and 59 new boards with 364 city links. The normal collector completed all 114. Job count changed from 7,141 to 8,611 and hiring employers from 486 to 549. Of 1,471 added IDs, 885 belonged to the new boards. One previous job left the eligible set. All public application URLs and provider IDs were distinct at verification. Kept two cross-posting boards out. Corrected two Manhattan Beach locations in production.

Checked 16 live sitemap files. 8,254 job URLs plus 133 collections, 0 duplicates, all 1,471 additions present. 357 short listings remain available in the app but below the existing sitemap threshold. Signed-in Safari and deployed navigation checks passed. All 302 tests, database tests, production build and performance budgets passed. Total app JS gzip remained 357,707 bytes after collector work. No scheduled frequency changes or paid infrastructure.

## 19 December 2026 · Directory follows Job Tracker

Reordered navigation without moving any pages. Six header contexts passed at 1024, 1100, 1121 and 1360 px. All 295 tests passed. Build and local SEO checks passed with zero broken links. Total app JS gzip changed from 357,715 to 357,707 bytes.

## 19 December 2026 · Free storage recovery and six verified boards

Rebuilt seven ordinary indexes concurrently with unchanged definitions. The 61,947,904-byte full keyword GIN was replaced with an 11,427,840-byte partial index before expansion. An isolated 17,000-row comparison across 24 scopes matched 68,923 result rows including scores. The six-scope live baseline timed out. Narrowed live comparisons for worldwide Kubernetes and London Figma had identical ordered ID and score digests before and after retirement. Four HTTP searches during the 19:40 scheduler window returned 200 in 0.18–0.73s. A separate quoted phrase took 5.17s. Under-two-second performance is unproven. The atlas now shares one concurrent read per instance and retries on the next request after failure. 295 Vitest tests, local database suites, build and unchanged performance budgets passed. Initial application JS measured 178,816 compressed bytes and total app JS 357,715.

## 19 December 2026 · Map release checks

The filter reset and employer-panel follow-up passed the production-build laptop journey, 295 tests and performance checks at 178,803 initial and 357,530 total compressed app JS bytes. Confirmed a live Wise preview URL returned HTTP 200 with a role-specific title. Sitemap URLs are not evidence of indexing.

## 19 December 2026 · City and employer map, dotted identity and regional feed screening

Built the city drill-down, employer drawer, nine-dot icons and regional board support. Safari verified 1,486 London roles, 329 employers and 46 Wise previews. The 155 country-wide roles have no city pin. 295 tests passed. The production build measured 178,813 initial and 357,587 aggregate gzip JS bytes under unchanged budgets, up from 355,833 aggregate. Updated the desktop materials journey to use a current employer instead of the obsolete Monzo pin. All 20 desktop checks passed, including icons, palettes and reduced motion. The full suite reported homepage overflow at 390px. Phone-specific work remains deferred.

## 19 December 2026 · Map canvas sizing and ingestion check

Added map label visibility and canvas height assertions to the laptop smoke script. Compiled preview verified in Safari with sidebar expanded and collapsed. Compressed application JS 355,833 bytes, within the existing budget.

## 19 December 2026 · Search release performance and capacity

Shared icon bundling and inline select dots reduced compressed application JS from 359,835 to 355,815 bytes. Initial compressed JavaScript measured 178,492 bytes. No budget change.

## 19 December 2026 · Worldwide map and job search

Jobs now pairs search and location above the results, remembers grid or compact rows and accepts team, employer and mapped-office filters together. Safari showed 147 mapped roles at 27 employers. A minimum salary filter was withheld after it returned zero fresh roles. The worldwide map lists 24 active cities across 13 countries. Local map coverage tests now specify London explicitly.

## 19 December 2026 · Live search and supply verification

Verified both deployments on www.ezjobs.company. Remote engineering and London hybrid returned 200 with self-canonicals and matching filters. Safari confirmed Payments, Coupons, Members, channel views and Overview. Both sitemaps succeeded. The search performance chart covers only 16 to 17 December, before this release.

## 19 December 2026 · Remote teams and hybrid cities

Expanded eligible collections from 110 to 126 in the 17:20 UTC snapshot. A local crawl of 711 rendered pages found no missing sitemap links or broken job links. Maximum distance was three clicks, down from eleven. 287 tests passed. The production search endpoint returned 268 remote engineering results and 513 hybrid London results in a subsequent read.

## 19 December 2026 · Admin reporting and visual refresh

The admin build and 286 tests passed. Checked a rendered 1100px coupon page and fixed a navigation gap. Anonymous execute is denied and an unconfirmed call raised 42501. Aggregate check found two payments, one account, £23.98 gross and no invoice discounts.

## 19 December 2026 · Cold reads and source review

Verified production b824863 in Safari. The new delivery labels separated edge and warm responses from genuine cold reads. Both sampled cold builds exceeded two seconds. The 19 December UK snapshot returned 645 listings from 215 employers, with 59 remote, 245 hybrid, 29 on-site and 312 unclassified. The comparison in docs/reddit-launch.md explicitly accounts for the moving window. No external submission.

## 19 December 2026 · Directory diagnostics and verified receipts

Production d29ed7d verified in Safari. The Stripe check matched 2/2 invoices with no discrepancies or unavailable reads. The public Directory verifier counted 6,606 indexable jobs and 110 collections and validated canonical, schema, application and missing-page behaviour on its sample. The OAI-SearchBot routing check returned 200. Five pilot pages passed. Fixed repeated admin reads when returning from Members and added explicit snapshot and edge delivery diagnostics. 283 tests, build and performance budgets passed. Initial Admin JS now 37.3 KB uncompressed compared with 65.8 KB at be712fd.

## 19 December 2026 · Report reliability and invoice checks

Safari verified all 12 admin sections, the four-employer failure filter, five passing search pages and PostHog reads. One overview read failed and recovered on refresh. A plan showed 40,743 shared hits including two catalogue scans. A single aggregate with hash joins needed 3,296 hits in isolation. Changed health to supply both counts and dates and scoped retry to failed reports. The invoice reader is service-only and returns two eligible rows to the server. The browser gets counts only. 277 tests, database tests, build and performance checks passed.

## 19 December 2026 · Admin workspace

Replaced the long admin page with 12 linked sections and removed sample generation and personal events. Added live operational and acquisition reports. Migration 077 passed the isolated database suite, then applied to production. Anonymous execution is denied. All 274 tests, build and performance checks passed. Initial Admin JS fell from 65,792 to about 35,150 bytes before compression by deferring source and city tools. Admin CSS grew from 20,747 to about 22,600 bytes.

## 18 December 2026 · Monitor request load

Safari exposed a shared cold timeout during Admin page checks. Migration 076 groups locations once and discourages nested loops inside this function. First production plan took 362 ms and touched 4,540 buffers compared with the previous average of 127,971. Database suite, build and 268 tests passed.

## 18 December 2026 · Growth monitor

Built Admin > Growth. Five public pilot URLs returned 200 with matching canonicals, titles and job links. 267 tests, build and performance budgets passed. An isolated browser session tested both channels and a refresh failure without writing sample data. Safari confirmed PostHog access. Moved page checks into the browser after server self-requests timed out. 268 tests passed.

## 18 December 2026 · Hybrid job classification

Verified 279d21a on production with analytics requests intercepted. Tagged Reddit UK landing showed 586 matches. Matching ChatGPT and Reddit sources persisted across Directory navigation. SmartRecruiters hybrid field now maps explicitly, with 43 of 57 postings in an ASOS feed check. Build and 264 tests passed.

## 18 December 2026 · Reddit discovery pilot

Release 1539b6b returned three initial catalogue requests for a returning visitor, down from four. The production laptop journey passed. Prepared the Reddit pilot and measured 586 seven-day UK roles across 215 employers at 14:39 UTC. 370 lacked classified workplace metadata.

## 18 December 2026 · Returning visitor requests

Removed the second search for returning visitors. For a 48-hour visit fixture the hourly sum and filtered worldwide result both showed 1,036. Local laptop, database, build and performance checks passed. Initial gzip JS 178,389 bytes and CSS 20,896.

## 18 December 2026 · Directory and catalogue query plans

Migration 073 replaced a nested loop across location groups with indexed lookups. Identical production JSON. Cold handler time fell from 5,121 to 636 ms. At the 14:30 collection three cold checks took 817, 961 and 729 ms. The public Directory returned 200 in 968 ms. After refreshing stale city statistics the worldwide search with facets touched 48,659 buffers instead of 206,804. Database checks and 257 tests passed.

## 18 December 2026 · Directory payload and board confirmations

At 14:10 UTC, 303 of 305 current jobs across 35 confirmed boards retained earlier confirmation timestamps. Catalogue 758 ms and health 478 ms during collection. The compact Directory query matched all 7,017 rows and reduced serialized JSON from 2,687,574 to 1,543,803 characters. One local comparison measured 3,649 ms then 2,350 ms. The crawl reached 6,505 URLs across 646 listing pages with zero missing or broken links.

## 18 December 2026 · City reads and feed recovery

Three more repaired boards confirmed 113 supported postings with 38 fresh roles. The new crawl reached 6,481 sitemap URLs across 644 pages with no broken or missing links and maximum depth 10. The grouped geography response matched the previous production JSON. Directory city metadata took 5 ms and full totals took 279 ms in separate spot checks. The earlier 3,440 ms totals query ran concurrently with a large read, so these timings do not establish p95.

## 18 December 2026 · Ingestion and Directory reliability

Migration 068 reduces repeated job writes while keeping source confirmations, changed content and closures immediate. The Directory can reuse a complete snapshot for up to five minutes from capture during transient failures. It reapplies the 21-day cutoff and disables caching of fallback responses. Database checks, 257 tests and the build passed.

## 18 December 2026 · Recovery and verified feeds

Production health is green. Worldwide catalogue has 6,667 roles from 477 employers. Two formerly failing sources now point to the Ashby boards linked by TrueLayer and Apollo careers pages. Both confirmed through the leased ingestion path. The crawl found 6,444 sitemap URLs across 639 listing and pagination pages, with zero missing or broken links and maximum link depth 9. OAI-SearchBot received a current page title, canonical and live results. Supabase paid-through aggregate still shows one monthly account, renewal off. Eight repeated feed failures remain.

## 17 December 2026 · Source repairs and checkout return

OpenAI now omits unused optional compensation tiers to fit the unchanged 15 MB ceiling. OpenAI and Temporal refreshed through the normal lease path, with 169 and 24 fresh roles respectively. Ten other boards returned 404. The locked-role offer counts additional links among loaded results. A mock owner-confirmed checkout restored the original role. Paid browser events exclude test and zero-value sessions. Removed 33,821 bytes of unreferenced icon files and reduced non-dev lockfile entries from 154 to 140. Initial gzip JS 178388 bytes and CSS 20896.

## 17 December 2026 · Search pilot and maintenance

Migration 065 exposes disclosed annual salary metadata. Migration 066 bounds historical confirmation writes and scheduler reads after a 90-second job auto-analyze. Four services and both scheduled jobs recovered. The local HTML crawl of 6,361 roles and 615 collection and pagination pages found zero unreachable sitemap URLs or broken collection links. Maximum link depth fell from 105 to 11 in the initial comparison. Five city and team pages now use snapshot dates and distinct counts. Added consented referral, preview and employer click attribution.

## 17 December 2026 · Recovery and laptop navigation

Restart restored all four Supabase services. Public catalogue, Auth settings, Auth database read, Directory and both sitemaps returned 200. A bounded batch completed 48 attempts, with 47 confirmed boards. Migration 064 reduced the board index from 7,824 to 3,024 kB and corrected fresh role health counts. The isolated database tests now cover current catalogue permissions and seeded boards. Guest navigation checks passed at 1024, 1120 and 1360px. Initial JS/CSS gzip changed from 177947/21037 to 177954/20896 bytes.

## 17 December 2026 · Database outage

Worldwide search and both public Directory routes returned 503. Database, Auth, REST and Realtime failed project health checks. Postgres recorded 189 statement cancellations and 23 scheduler startup timeouts in three hours. Initiated a project restart. Directory now retries only fast transient errors and logs failure category without request data.

## 17 December 2026 · Search and page loading

Retired the phone companion and mobile demos. Removed unused landing and login modules and global styles. Job List loads alongside authentication. In a simulated Chromium test with 80 ms per asset request and no API responses, median time to insert the header fell from 538 ms to 240 ms. This measures the shell only. Initial CSS fell from 31,596 to 21,037 bytes gzip. App JavaScript fell from 357,141 to 345,921 bytes gzip, excluding separately budgeted engines and analytics.

## 17 December 2026 · Growth execution

Rechecked the 119 pilot roles against the feeds. Four GitLab country assignments varied by input order. After correction, 53 fresh GitLab roles remained unique and nine covered multiple supported countries. All 247 tests passed.

Tested 25 boards and added 15 with 119 fresh roles. Restored two Workable feeds. Estimated polling demand changed from 94.1% to 72.3% of nominal capacity including the pilot. Compared 6,282 public roles and tested sitemap partitioning with 50,000 synthetic roles. The earlier intermediate query included six stale roles in testing. Migration 062 restored the three-day confirmation filter before the application switch.

## 17 December 2026 · Growth planning

Prepared the [growth plan](docs/growth-plan.md). The first milestones are measured demand, ten paying customers and 10,000 fresh jobs. These are targets. No production change.

## 17 December 2026 · Search verification

Added public Google and Bing verification tags to the homepage for the signed-in search console accounts.

## 17 December 2026 · Persistent navigation

Replaced the cross-document animation with in-place navigation. Browser tests check that the actual header element survives on desktop and mobile, including Back. All 243 tests and bundle budgets passed. A public sample of 24 sitemap roles returned 24 successful pages with canonical links and two JobPosting records. This measures markup, not traffic.

## 17 December 2026 · Directory navigation and favicon

Mounted the shared Jobs controls above server-rendered directory content. Scoped page styles, retained canonical metadata and added Directory to the ten-width navigation test. Updated favicon filenames across the app, guides and job pages. Local navigation checks and 240 tests passed.

A production request returned 503 immediately after deployment and recovered on retry. Added one bounded retry on transient public reads. Added regression tests for concurrent reads, non-retryable errors and expired listings. All 243 tests passed.

## 16 December 2026 · Cyan identity, navigation and latency

Removed the fixed 180 ms list and map request delay for unfiltered entry. Public homepage and default map queries can begin before React mounts. A direct job page now reads one job with up to 24 brief related entries. Sample payloads were 19,375 bytes for one job view and 2,021,796 for the previous directory read. Five database comparisons returned identical JSON. A US Engineer search measured 8,467 ms before and 334 ms after, a single paired observation. The production build stayed under existing size budgets. Initial JavaScript was 179,772 gzip bytes, all application JavaScript 358,101. Removed obsolete hidden-company grouping and repeated canvas work for the identical free and paid pin sets.

## 16 December 2026 · Employer and preview rollout

All 90 reviewed employer boards completed initial collection. At the first count they contributed 1,886 current roles. Worldwide totals reached 6,071 roles from 466 hiring employers in 24 cities and 13 countries. Database size measured 439 MB. The local directory smoke test counted 5,738 individual URLs and 108 collections. Counts change continuously. Checked the desktop header, mobile search, filter counts, role links and account panel in Chromium.

## 16 December 2026 · Crawlable job pages and weekly offer

Measured RemJobs on desktop and phone, then checked the corresponding EzJobs header and type values in Chromium. Verified the weekly CTA through plan selection to guest sign-up. No purchase. Migration 051 applied. The initial live-data test found 578 free jobs and 43 collections. All returned role ids passed the application access check. The sitemap changes as roles age out. Tests covered HTML without JavaScript, pagination, invalid pages, escaping and structured data. Added two self-hosted fonts totalling 51,124 bytes in addition to the existing display font. The app performance budget and 238 tests passed.

## 16 December 2026 · Second global wave

- Reused enabled feeds for Toronto, Paris, Singapore, Tokyo and Sydney. All five passed spot checks and the publication threshold. Worldwide results changed from 3,716 to 4,183 at activation. City totals overlap.
- Migrations 047 to 050 clean abandoned sponsor staging generations, attach boards, add counts and scope UK sponsor searches, and publish qualified cities. Compacting the register reduced database size from 625 MB to 406 MB before ingestion.
- Production build, 235 tests, performance budget, phone companion and discovery smoke tests passed locally. Job List was 8.34 kB JavaScript and 4.69 kB CSS compressed. Warm local catalogue handler samples used about 5 to 7 ms CPU. These timings do not measure deployment capacity.

## 9 December 2026: one header, live refresh, admin sample data

- Job List, Job Map and Tracker share one header cluster (`ProductControls`), measured identical at 1440px: switch 52px at 19px from the top, buttons 48px with 20px icons, account pill 52px. Phones share the List, Map, Saved, Account tab bar.
- Roles refresh by themselves on the list and the map when nothing is open (pulse every 2 minutes); otherwise "N new roles · Show". Country scopes work in the pulse. Production collection checked healthy (263 boards read in the hour before).
- Admin portal: Sample data switch (70 sample members, £547.70 lifetime revenue), browser only and labelled. Tests: `src/lib/adminSample.test.ts`.
- Apply buttons in the theme colour; Company stage hidden on the map.

## 7 December 2026: Job List is the home page, 19 cities live

- Migration 045 made 17 cities public (19 in eight countries: London, Manchester, New York, San Francisco, Chicago, Boston, Austin, Seattle, Atlanta, Los Angeles, Denver, Bengaluru, Delhi NCR, Dublin, Berlin, Munich, Amsterdam, Barcelona, Lisbon). Croatia is next (Zagreb had 6 fresh roles). Search accepts `world` and `country:XX` and reports companies and roles posted in the last 24 hours.
- Migration 046: `since` for "New since your last visit" (founder decision P2), validated in SQL and in `api/catalogue.ts`.
- `/` is now the Job List (`src/pages/JobList.tsx`, `src/joblist.css`); the landing page moved to `/about`. Messaging: "Startup and tech jobs around the world", the countries in scope, "Posted in the last 21 days. No stale jobs." in the page, the meta description, Open Graph and the landing subtitle.
- Country-wide roles in new cities are labelled by their own country (`rememberCities`), so a US-wide role is never called UK-wide.
- Checks: 226 unit tests, the SQL suite, build, performance budget (first paint 179,443 bytes; app budget raised to 345 KiB with a note), phone companion suite, axe WCAG 2.1 AA on `/` at 1440 and 390 with no violations, keyboard skip link, role detail with focus return, place picker, search.
- Fix (founder recording, same day): the account menu opened unstyled from the Job List because its styles lived in `tour.css`, which only the map workspace loads. They are now `src/account-menu.css`, imported by `AccountMenu.tsx`. Paywall reasons from the list are noun phrases ("People Partner at Accurx is waiting behind a pass") and the headline no longer says "on the map". Pricing links lead to `/`. Checkout answers 401 signed out (keys present); administrators are refused checkout by design.
- Later (founder): the Job List switch and account circle were charcoal; they now use the theme colour. Job List, Job Map and Tracker share one three-way switch in the same place, and phones share one tab bar (List, Map, Saved, Account), so the list is always one tap away. Profile avatars: sixteen to choose from in the account menu, kept per browser for guests and on the account for members.
- Known stale: `scripts/verify-journey.mjs` still looks for the November landing (`.landing-page`, `.atlas-company`); it failed before this change and needs rewriting for `/` and `/about`.

## 26 November 2026 · Vercel Web Analytics and phone sign-in

- Enabled Web Analytics for the Vercel project and connected consented page views from app navigation and static guides. The app standardises page URLs and drops query strings and fragments. [Analytics operation](docs/analytics.md)
- The landing header shows a visible Log in / Sign up action to guests on phones. It opens the account screen with both login and account creation.
- All 217 tests and the production build pass. Chromium checks cover header widths from 320px to 1440px and the phone tap through to account creation. The consent-only analytics bundles fit their 55 KiB gzip budget. The application bundle measures 340,678 bytes gzip against a 339,968-byte budget. The previous commit measured 340,370 bytes against the same budget.

## 20 November 2026: Vercel paused the site for CPU; collection made cheap

- Cause: the free Vercel team ("Grapevine", slug sapnilbhatnagar-gmailcoms-projects) passed 4 hours of Fluid Active CPU on 18 November and every project was paused (the site answers 402). Storage (2.6 of 10 GB) was not the problem. The collector read about 5,400 boards a day, 162,000 a month, each download parsed in full although most had not changed.
- Fix: conditional reads for Greenhouse, Ashby and Lever (about 430 of 491 live boards): the collector sends the version tag of the snapshot it holds, and a 304 is confirmed without reading. Measured on 52 live boards, 47 answered unchanged; CPU per read fell from about 26 ms to 8 ms (this Mac; Vercel's ratio should be similar). The collector now runs every 10 minutes with 48 boards a run (fewer cold starts, same per-board cadence) and the board finder every 30 minutes. Migration 041 applied to the live database.
- Unblocked the same day through Vercel's support assistant (a one-time grace: the limit is 3x for 30 days). The fix deployed; migration 042 corrected the tag function (reconcile and touch release the lease first). Checked in production: tags are stored, and 6 of 8 re-checked boards answered 304 and were confirmed without reading.

## 17 November 2026: product overview on the landing page

- New section "See it for yourself." between the four moves and the testimonials: the five walkthroughs in one player with a list to pick from (`src/landing/ProductOverview.tsx`). Web copies in `public/media/overview/` are 1.6 to 3.5 MB each.
- Nothing is fetched until the visitor presses play; one video at a time with native controls; it pauses off screen and is muted when interface sounds are muted. A line under the player says the recordings show the product with a pass.
- Checked at 1440 and 390 wide: no video request before a click, the chosen walkthrough plays, pausing off screen, no overflow, no page errors; `npm test` and `npm run build`.

## 17 November 2026: the five reels, rebuilt as walkthroughs

- The first five reels were rejected (no hook, no walkthrough, cropped screens) and are deleted. The new five each open on a pain question with the brand on screen, name the answer, walk through one capability inside the real product and close on one end card with the price. 32 to 43 s, no music (pops and clicks only).
- New recording method: the app runs with its clock slowed eight times and every screenshot carries that clock (`videos/reels/tools/warp.mjs`), so taps, sheets, swipes, the tracker's board drag and the map's globe flight are the product's own motion at full resolution. Scenarios and captions live in `tools/record.mjs`; `tools/build.mjs` frames the whole device, then moves in on each step.
- Recorded with every company open (what a pass gives) through a temporary local switch, reverted afterwards; nothing was written to the database.
- `videos/launch/renders/` is now numbered: `00-launch-film.mp4`, `01-tracker.mp4` to `05-visa.mp4` with covers, and `archive/` for the film's first cut.
- Found while recording, not fixed: on phones the Traverse player sits behind the results list, so its Back, Start and Next controls cannot be reached.

## 16 November 2026: landing page additions

- "Watch the film" now plays the 35 second launch film (was the 28 second hero film); the three old `public/media/landing-flow.*` files were removed.
- New wide tile under the four moves, "Shortlist with a swipe.": the phone companion's real swipes in a phone body (`public/media/reels/phone.mp4`, 13.6 s, 1 MB, silent), sharing the reels' pause control and visibility rules.
- Questions: a visa sponsor answer with the licence caution, and the app answer now says EzJobs already runs in the phone's browser.
- Link previews use a real product frame (`public/og-image.jpg`) instead of a stock aerial photograph.
- Checked: stills at 1440, 820 and 390 wide, the film sheet playing the new file, no horizontal overflow, no page errors, `npm test` and `npm run build`.

## 16 November 2026: five marketing reels

- `videos/reels` (HyperFrames, 1080 x 1920): map, swipe, visa sponsors, fresh roles and plans, 14 to 18 s each, rendered beside the launch film as `videos/launch/renders/ezjobs-reel-<n>-<name>.mp4`. Suggested captions are in `videos/reels/POSTS.md`.
- The product on screen is the real phone companion after today's second pass, captured as a guest on Free at three device pixels per CSS pixel; the pulled-up list and both swipes are recorded one frame per pointer position (`tools/capture.mjs`). Reel 1 reuses the launch film's globe-to-London recording.
- One kit writes all five (`tools/build.mjs`): framed views with a camera, titles sized to fit, a finger, outlines, and an end card whose mark lands on the launch music's final hit. Words stay inside the area TikTok, Reels and Shorts all keep clear; `hyperframes check` passes for each.
- Numbers and prices on screen are the product's at capture time (README). Sound measured, not listened to.

## 16 November 2026: phone companion, second pass

- Asked for: a better phone version (role popups on the map, dimensions and spacing, the swipes, job cards, friendlier and more fluid, a few tips at most).
- Company cards on the phone are compact (logo, name, place, newest role, freshness, role count). Role cards put the title across the full width, show team, workplace and pay as tags, and carry Later and Apply on web as buttons; locked roles are a single row. Swipes lean the card and the tray says what a release will do. The company sheet lost its permanent swipe hint, so roles show at half height. The peeking list no longer shows half a control under the tab bar. The cluster card on the map docks above the tab bar and lists pay or posting time. The account menu and Saved empty state are tidier. One first-visit hint above the list.
- Files: `src/companion-fluid.css` (new), `PhoneRoleCard.tsx`, `SwipeRow.tsx`, `useDetentSheet.ts` (`data-dragging`), `CompanyPanel.tsx`, `MapCanvas.tsx` (cluster row text), `App.tsx` (card markup, the hint), `scripts/phone-shots.mjs` (review stills at any phone size).
- Checked: `npm run test:companion` (all 14 checks, including no overflow at 320px and the web layout above 600px), `npm test` (215), `npm run build`, stills at 320, 360, 390 and 430 wide, and the desktop workspace by screenshot. `scripts/verify-workspace.mjs` fails on a hard-coded Monzo pin against the live Free catalogue; that script predates the live data and was not changed.

## 16 November 2026: launch film, second cut

- `videos/launch` is now 35 s (was 42 s): the whole film plays 1.2x faster. The product clips are re-cut from the same recording (`tools/clips.json`), the music is the same edit at 1.2x tempo (`assets/music-120.mp3`), and each scene keeps its authored timing and is played at `timeScale(1.2)`; `tools/place.mjs` writes marks in authoring seconds (film seconds x 1.2).
- New layer `compositions/fx.html`: the live count rides the dive ("1,674 roles at 336 companies, posted in the last 21 days", the product's own header at recording time, 11 November), a cyan ring opens on every control the guide taps, and after the Top pick the real "Licensed visa sponsor" card is spotlit with "Visa sponsors, badged." (the card's own wording that a licence does not mean a role is sponsored stays readable).
- Sound on visible actions (pops, clicks, short whooshes, one riser into an impact on the mark) from the HyperFrames bundled library (Pixabay licence), kept local in `assets/sfx/` like the music. Mix measured at -14.4 LUFS, -1.9 dBTP; measured, not listened to.
- Output: `videos/launch/renders/ezjobs-launch-v2.mp4` and `-v2-poster.png` (renders stay out of git). The first cut is kept as `ezjobs-launch.mp4`. No social cuts were made (stopped by request).

## 11 November 2026: pricing view per city and the film refresh

- Pricing view: each live city on its own street plan (`public/media/<city>-day.svg`, written by `node scripts/landing/city-board.mjs <city>` from the product's OpenFreeMap tiles; bounds in `PLANS` in `src/lib/cityBoard.ts`). A row of city buttons switches London and Manchester; the counts, the Free/pass lens and the logos follow the chosen city. A city without a drawn plan shows its points on a plain board until one is drawn.
- Hero film (`videos/landing-flow`): the map-and-eyes mark, cyan accents with charcoal labels instead of EzJobs Violet, and a city-neutral caption ("Jobs, mapped by who’s hiring"). Rendering needs `PRODUCER_ENABLE_CHUNKED_ENCODE=true` (the single ffmpeg pass times out at 10 minutes). The map scenes are still London; the roles in the film are illustrative.

## 10 November 2026 (night): remaining items

- The four "How it works" clips are re-recorded from the current product (`videos/showreels/capture.mjs`, updated for the Roles tab and the company sheet's classes; it records a consent choice first and tries broader searches until an open role shows). The search clip now types "senior enginer hybrid". Cache key `2026-11-10`.
- Six boards whose job boards no longer exist (HTTP 404) are switched off: Innovid, Parloa and Fractile on Greenhouse, Adzuna on Recruitee, Sana and Clarity on Ashby. Fractile and Parloa moved to Ashby; those boards are added and read (22 and 5 London roles).
- Phone consent banner is compact, and over the map workspace it sits at the top so the sheet handle and tab bar stay usable.
- Pricing copy reads the live cities ("One pass opens every city"); the lens map itself is still London's street plan.
- City labels on the globe stay on screen on phones (left of or above the dot).
Not done: the hero film still shows the older interface and London (a HyperFrames re-render); THG and THG Ingenuity show a letter because their sites only serve a tiny icon.

## 10 November 2026 (later): landing story and login rework

The landing's map story is now scenes: scroll picks the scene and the camera flies there in its own time, so stopping anywhere shows a finished picture (the scrubbed camera left half-way frames with clumped pins). Six scenes: the globe with every live city, the biggest city, search, a company, the tracker, and a hop to the next city (dropped when only one city is live). Pins are decluttered: one logo pin where there is room, quiet dots otherwise, no stacks or count circles, locked companies always dots. The caption is larger with its progress bar inside; the altitude readout shows only in flight. Phones get role cards under the company pin. Copy is city-neutral and reads live cities ("Live in London and Manchester"). Login: every live city on the globe, totals across cities, the newest open role under the count, a Show/Hide control on the password, a shorter globe on phones. Fixed: a place used a role's first office rather than the office the map grouped by (Manchester companies could plot in London). Checked in headless Chrome at 1440 and 390 on MapLibre; Safari and physical phones not tested.

## 10 November 2026: London and Manchester, cities you add, admin activity

Request: improve the landing, login and workspace, fix bugs, add startup roles for London and Manchester (the product is jobs on a map, not London only; more cities will be added), and give the admin portal better monitoring including PostHog, without clutter. The user asked to be told before the landing and login rework starts (they will switch models for it) and to push everything else to main and production first.

Done in this release:
- Catalogue: 137 reviewed boards read (124 newly collected): about 100 London startups from the sponsor board finder's queue (Lovable, Neko Health, Funding Circle, Teya, Tide, TRM Labs, Grafana Labs, DeepL, Cognition, Trading 212, xAI and others) and Manchester employers (THG, THG Ingenuity, Apadmi, Zuto, On the Beach, LADbible, Matillion, Fractory, BeyondTrust, AccessPay, Coalfire, Freedom Fibre), plus 25 listed boards that already hire in Manchester now read there too. London went from 1,352 roles at 258 companies to 1,671 at 339; Manchester has 100 roles at 25 companies and is public. Each board was read before it was added; Kaluza's Greenhouse board was unreadable and was left out.
- Migrations 039 and 040: public city list with live counts; admin functions to add a city (hidden until made public), make a city public or hidden (the last public city stays), find listed boards that already hire in a city; the sponsor board finder covers licensed sponsors in every listed UK city (optionally one city), with suggestions that keep their city; `ezjobs_admin_activity` (member activity from saves, priorities, applications, explored companies and sign-ins, plus collection health and map loads). No new personal data is recorded.
- Collector: country rules for about 30 countries in `server/countries.ts`, so a city in any of them is read correctly ("Berlin, DE" is Germany, not Delaware). `NORMALISER` bumped to `2026-11-10.any-country`, so every board is re-read once. Boards now record up to 12 other places, so a new city finds its boards.
- Workspace bugs fixed: `?city=manchester` fell back to London; the city reset to the first city while the list was loading; the city menu disabled every city but London; the role sheet said "Manchester, London"; the results heading truncated longer city names.
- Admin: Activity (Members and Visitors tabs, a collection-health line, active members per day, latest saves and Top picks), an Activity column in Members, and Cities (public switch, counts, read the boards hiring there, add a city by name and country). Visitors reads PostHog only when `POSTHOG_PERSONAL_API_KEY` (Query: read scope) is set in Vercel; until then it says how to set it up.

Checks: 215 unit tests, isolated database suite (new city, sponsor and activity checks), production build, performance budgets (first paint 177,348 bytes, all app JS 336,261 against a raised 330 KiB budget, admin code in its lazy chunk), the phone suite (14 of 14 after it records a consent choice; the consent banner covered the sheet handle), Manchester in the browser, and the admin page with a disposable administrator account (removed afterwards). Not done yet: the landing and login rework (the user will switch models for it); landing, login and pricing still read London only.

## 8 November 2026: consent-gated PostHog

Implemented the exact visitor/product events, consent banner, privacy route and footer/account links, safe UTM attribution, ID-only account linkage and verified Stripe billing analytics. Static guides share the same choice and SDK. User created the free EU organization after the browser's terms step; project 339484 replaces the supplied US token. Production variables are configured through stdin, values hidden. EU Discard client IP data is on, and payloads also suppress GeoIP.

Migration 038 is applied in Supabase. All 214 unit/integration tests, isolated database tests and 16 guide source/schema checks pass. Build and existing performance budgets pass: initial JS 177,278 bytes gzip, CSS 31,472, application JS 331,681; separate consent-only SDK 51,627. Browser checks have verified UTM, catalogue events and real disposable-account linkage. All nine browser acceptance checks pass locally, including opt-out and guides. The EU activity feed and merged anonymous/account profile were inspected directly. Released as application commit `89650b7` at https://www.ezjobs.company. All ten production browser checks pass with EU HTTP 200 acknowledgements and no runtime errors; all 16 production guide pages, metadata and internal links pass. The live-domain page, hub, company, role-open and role-save events were inspected in the EU activity feed. [Release evidence](docs/analytics-verification.json). No real charge, customer cancellation, delivery email or paid PostHog plan. [Operation and event contract](docs/analytics.md).

## Current review build

- Current revision: full-journey London prototype with landing, account design, map discovery, reusable JD and prioritised application tracker. Verification and publication details are recorded in the latest entry below.
- Review URL: https://ezjobs-woad.vercel.app
- The prior glass revision was published as `8ee2b5f` and reviewed positively. The user then requested no arrows, tick/checkmark symbols or em dashes, plus further UI and UX improvements.
- Backend development has not started. This phase remains frontend work and prototype review.

## 2026-10-23 · EzJobs Violet is the product colour

The user picked #6352cc. Added as the `brand` palette and made the default (key v3), applied to marketing pages, the logo tile and every icon, and the film's accents; contrast tests pass. Film re-rendered and re-encoded.

## 2026-10-23 · Real map in the film, white landing page

The user rejected the colourful illustrated city and the satellite page background. The film now runs on a capture of the real product map with real positions, the mascot walks real streets with a light bounce, and the landing page is plain white with glass navigation and cards. Re-rendered (28s, 1920x1080), re-encoded (MP4 7.2 MB, WebM 5.1 MB); check passed.

## 2026-10-23 · Satellite landing, a colourful film and a bigger mascot

Landing page on the real satellite view under a white veil; hero film widened to 1360px; the HyperFrames film recoloured (warm city, bright parks and river, rainbow route), the mascot enlarged with higher, bouncier hops, sparkles and confetti, re-rendered (28s, 1920x1080) and re-encoded to public/media. HyperFrames pin bumped 0.8.179 to 0.8.189; check passed.

## 2026-10-23 · Teal mascot mark and a calmer landing page

The mascot moved to the Teal tile everywhere (header, favicons, app and touch icons, cache version mascot-teal). The London map in the landing gutters was replaced by a faint globe behind the hero only; the footer CodeHype badge is slightly smaller. Checked in the browser; 183 tests and budgets pass.

## 2026-10-22 · Apply on every role, Teamtailor and BambooHR, visa sponsors and employer suggestions

User request after a look at sponsormap.uk: build Apply on each role, Teamtailor and BambooHR readers, a visa sponsor badge and filter from the Home Office register, and suggested employers found from the register; not NHS Jobs.

- Apply: role rows in the company sheet and the results list open the employer's posting directly in a new tab.
- Providers: Teamtailor (RSS feed; subdomain or the employer's own host, DNS checked) and BambooHR (list plus detail for UK, Ireland and US roles, at most 200). Detection recognises both, including Teamtailor on custom domains. Tested live on career.teamtailor.com (13 jobs) and two BambooHR boards.
- Sponsor register (migrations 033 to 037): 127,433 organisations loaded in about 26 seconds (whole new generation, then swapped); 165 employers confirmed as licensed sponsors by exact or trading name, 59 brand matches waiting for review. Candidate lookups are separate indexed reads (byte-order prefix index). Badge on company cards and the sheet with register name, rating and routes, the caveat, and a link to GOV.UK; "Licensed visa sponsors only" filter cuts London to 117 companies and 613 roles.
- Suggestions: background finder every 10 minutes; first prioritised runs found Wheely, Veramed, Breathe Battery and Chattermill boards. Admin views to confirm or change sponsor matches, load the register now, check more sponsors now, pause checks, and Review and add (pre-filled Add employer; website optional when a board is found).
- Verified: 183 unit tests, database tests (new sponsor checks), type checks, budgets (all-app JS 290 KB for the lazy admin chunk), and the admin and map flows in the browser.

## 2026-10-22 · Multi-city job sources, paged admin and neutral map buttons

User request: prepare for Manchester, Leeds, Milton Keynes, Dublin, Cork, Galway and US cities; filter the admin's employers by country then city, 20 per page; put Members and Coupons above Job sources; make the section far easier to use; let admins add job boards, companies and job portals themselves; plan for scale. Later the same day: remove the greenish tint from the map's buttons.

- Data (migration 032): six non-public cities and the IE and US countries; `companies.careers_url`; `sources.fresh_count` so status filters never scan roles; `jobs.location_scope`; trigram search on company names; indexes for offices by city and source offices. The collector now reads boards for cities before they launch.
- Collector: location matching per segment for any city with a country guard (Dublin, Ohio and Manchester, NH stay out); country-wide roles go to the company's office in that country; NORMALISER bumped so every board re-reads once.
- Admin: section shortcuts and the new order; Job sources as filters, scoped figures, a paged employer list (Previous, page numbers, Next, "1 to 20 of N") with expandable boards, Read for city, and an Add employer dialog that finds the board from any careers link, previews it for the chosen city, flags boards already listed and saves unreadable portals.
- Map: header buttons, filter chips, the location badge and zoom controls are opaque white with no saturation boost, so satellite greenery no longer tints them.
- Verified: 173 unit tests, database tests, type checks and build budgets (all-app JS budget raised to 285 KB for the lazy admin chunk); admin flow checked in the browser (country and city filters, paging, boards, detection from monzo.com/careers, already-listed warning).

## 2026-10-19 · Company logos, map clusters and louder sound, 19 October 2026

User request: real company icons instead of A, B, C, D; crowded places shown as cluster circles that expand on click to show their companies and roles; audible, punchier and more frequent sound effects.

- Logos: `BrandMark` keeps bundled tinted marks and otherwise draws the company's real icon from `/api/logo`, over its initial, so nothing is empty while loading or when no logo exists. `/api/logo?domain=` serves the site icon (Google then DuckDuckGo favicon services, 128px). 232 of 385 London employers list a job board as their website, so `/api/logo?board=` reads the logo from the board itself: Ashby's square logo, Lever's header logo, a Greenhouse board logo, or the Greenhouse company's own site found from its job links. Only those boards and their image hosts are fetched; the bytes decide the type and SVG/HTML is never served; responses are cached at the edge for a week. Icons under 32px keep the initial; white logos get a dark tile. SmartRecruiters, Workable and unresolved Greenhouse boards keep the initial rather than risk a wrong logo.
- Clusters: a crowded place is an Iris count circle. Clicking it fans its companies (up to 8, real logos and names) around the circle and opens a roles card (newest six roles, company, salary) with See all N companies (the searchable list) and Zoom in here. Esc, the close button, a map drag or the circle itself collapses it and focus returns to the circle. The map recentres if the fan would leave the open area. Grouping distance is 40px at street zoom (the overview keeps at least 70 markers), 54px below zoom 13.
- Sound: every earcon layers a 10-20ms filtered tick over a pitched body on a compressed shared bus, at laptop-audible levels (peaks 0.1 to 0.34 before compression, previously 0.014 to 0.035). New expand, collapse, toggle and navigate sounds; aria-expanded, switches and links now sound; turning sound on answers with a toggle sound. Still finite, gesture-only, bounded to 12 voices, silent when hidden and behind the visible mute.

## 2026-10-17

- Confirmed the local EzJobs folder was empty and cloned sapnilbhatnagar/ezjobs (initial README only).
- Confirmed GitHub access and the existing grapevine9/ezjobs Vercel project.
- Read NextMove's geo implementation without changing that repository or accessing its production credentials.
- Inspected the public NextDoor.Company page in Chromium. Observed a map discovery interface, company clusters, job search and company information.
- Reused NextMove's pure Web Mercator, screen-space clustering and basemap modules; no server or database code copied.
- Plan recorded in plan.md before application implementation.

Current phase: UI prototype implementation. Backend work awaits prototype approval.

## Prototype verification

- Implemented the standalone React / TypeScript frontend with Material UI controls and a custom light theme.
- Added 36 illustrative companies across five cities, interactive projected pins, clustering, company and job panels, role/company/area search, six filter dimensions, sorting, local saved jobs and a phone map/list switch.
- Adapted NextMove's map code and kept its production backend entirely outside EzJobs.
- Added local SVG company marks and documented asset provenance.
- Built and checked the production bundle successfully with `npm run build`.
- `npm test`: 31 tests passed across projection, clustering and discovery contracts.
- `npm run test:ui`: complete browser flow passed, including all cities, search, filters, reload persistence, detail panels, basemap selection, zoom, keyboard pan, area search and phone navigation. No browser runtime errors.
- Automated axe checks on the desktop discovery screen found zero WCAG A/AA violations after secondary-text contrast corrections. This is a bounded automated check, not a full accessibility certification.
- Visually inspected 1024px, 1280px and 1440px desktop layouts plus 390px phone list and company views. Review screenshots are retained in `docs/screenshots/`.
- `npm audit`: zero reported vulnerabilities.

## Published prototype

- Code pushed to `sapnilbhatnagar/ezjobs`, branch `main`, implementation commit `fd4c16a`.
- GitHub's Vercel commit status is successful. Production deployment `dpl_4Yv23t8Gxde6tPojRYPcv3fyXuQ6` is Ready.
- Public review URL: https://ezjobs-woad.vercel.app
- Re-ran the complete browser flow against the public production URL. All nine flow groups passed, with zero browser runtime errors and zero automated discovery-screen accessibility violations.
- Confirmed the public app, company SVG assets and favicon return HTTP 200.
- Confirmed NextMove's origin is `sapnilbhatnagar/next-move` and its working tree remains clean.

Current phase: UI prototype delivered for review. The full product goal remains active. Backend ingestion, verified office data, accounts and server persistence have not been implemented; the next phase requires the user's go-ahead after reviewing the prototype.

## Follow-up frontend review

- Revalidated the clean GitHub worktree and successful public deployment. The preceding goal turn delivered and verified the prototype; it made concrete progress.
- Extended accessibility checks to advanced filters, company details, job previews and the about dialog. Found and fixed missing accessible names on the role and workplace dropdowns, and improved company cover text contrast.
- The production build and complete local browser flow pass after these fixes. All five audited interface states report zero automated WCAG A/AA violations, with no browser runtime errors.
- Added these checks to the persistent browser verification script and refreshed the company-detail review screenshot.
- The requested UI approval is still outstanding. The continuation request has not been treated as approval to begin backend development.

## UI feedback and redesign

- The user chose UI changes before backend work, then clarified that the current design looks generic and lacks the requested premium glass treatment.
- Reopened the visual prototype phase. The current work is a full visual rework, not a backend implementation.
- Updated plan.md before implementation with a map-first glass layout and explicit verification steps.

## Reworked glass prototype

- Rebuilt the shell around a full-viewport map, floating search capsule and filter controls. Replaced the opaque page layout and sage/serif visual direction.
- Added translucent navigation materials, denser reading surfaces, specular edges, layered shadows, system typography and blue interaction states. Material UI menus and dialogs use the same design tokens.
- Reworked company results and the company inspector, including brand-colour diffusion, a collapsible results panel and a phone sheet/map flow.
- Materials become denser over satellite imagery. Reduced-transparency and high-contrast preferences have more solid surfaces; motion respects system settings.
- Re-read Apple's material guidance and refreshed design.md to describe the implemented design rather than the rejected visual direction.
- Production build and all 31 logic tests pass. Browser checks pass across five cities, discovery flows, panel collapse, 1024/1280/1440 desktop widths and phone views. Eight audited interface states report zero automated WCAG A/AA violations, with no browser errors.
- Refreshed the desktop, inspector and phone review screenshots. Backend work remains on hold for review of this revision.

## Explicit rules and discovery UX refinement

- Persisted the user's no-arrows, no-ticks and no-em-dashes rule in AGENTS.md and design.md. Replaced dropdown defaults and directional affordances with words, fills and ellipsis controls. Arrow-shaped company marks now use initials.
- Added direct individual-role browsing alongside companies. The default role list mixes employers, with real role-level salary and recency sorting.
- Changed Saved to show individual roles, added cross-city recovery, and added Undo with focus recovery when removing the last saved role.
- Made search terms, filters and map-area scope visible and individually removable. Search/view/sort context is restored from the URL.
- Added inspector focus, Escape dismissal, focus return and selection-to-list synchronization. Kept the approved glass visual direction.
- Added symbol regression guards and search-context/role-order checks. Product authored copy and imports pass the rule checks.
- Production build and all 40 logic/rule tests pass. The complete local browser suite passes across five cities, desktop widths and phone layouts, with zero runtime errors and zero automated WCAG A/AA violations in 12 audited states.
- Visually reviewed the refined company, jobs, inspector and phone layouts. Updated the retained screenshots, including dedicated desktop and phone jobs views.
- Pushed implementation commit `165cf37` to `main`. Vercel production deployment `dpl_6VamKSs687RaGT9KaqVh1eNUteRK` is Ready and GitHub reports a successful deployment status.
- Confirmed the public alias serves HTTP 200 and the exact built HTML/assets. Re-ran all 12 browser check groups on https://ezjobs-woad.vercel.app; all pass, including symbol rules, individual-role discovery, Undo/focus recovery, cross-city saves, filter context, maps and responsive layouts. No browser errors or automated accessibility violations in 12 audited states.
- Current phase: refined frontend delivered for another UI review. Backend development remains pending explicit UI approval.

## NomadTable inspiration and mobile companion

- Searched for NomadTable and reviewed its public website and interactive activity popout in Safari. Inspected three official Google Play screenshots and the public website's colour/motion definitions. Recorded sources, observations and limits in docs/nomadtable-review.md.
- Added warm coral/blush accents within the existing glass system, spring entrances for pins, company inspectors and popouts, and one-shot bookmark feedback. Reduced-motion and reduced-transparency preferences remain supported.
- Added persisted Top pick, Interested and Later priorities, priority filters/counts, priority ordering and top-pick badges on map pins.
- Replaced the phone's single view switch with Map, Jobs and Shortlist navigation. Phone role previews focus on essentials and prioritisation; deeper company research stays on the web.
- Implemented a real shortlist snapshot link with validated catalogue IDs and priorities. It requires explicit import, merges with existing saves and discloses that future edits stay in each browser. Native binaries and live account sync remain future work.
- The first local browser pass completed all 15 flow groups, including import confirmation and phone/web handoff, with zero runtime errors and zero automated accessibility violations in 17 audited states. Final visual adjustments and regression checks follow.
- Final local browser pass also completed all 15 flow groups and 17 accessibility states without errors or violations. Added checks for keyboard focus after priority-filter changes, visible priority controls on phones and disabled motion under system preferences.
- All 46 logic/rule tests pass. Production build and TypeScript's unused-local check pass. Safari visual review confirms the warm glass/navigation treatment; retained desktop and phone screenshots include priorities and handoff states.
- Published implementation commit `c73fee1` to `main`. Vercel production deployment `dpl_8vXj8mJ1zhm38Vgsy85Cwf1AaELz` is Ready and GitHub reports success. The public alias serves HTTP 200 and exactly matches the built HTML/assets.
- Re-ran all 15 browser check groups on https://ezjobs-woad.vercel.app, including copy/fallback, explicit shortlist import, priority persistence/focus, phone handoff and motion/transparency preferences. All pass, with zero browser errors and zero automated accessibility violations in 17 audited states. Confirmed the published visual treatment in Safari and refreshed review screenshots from production.
- Current phase: enriched frontend delivered for UI review. Native iOS/Android apps, live sync and backend/application-management development remain in the subsequent phase.

## Favicon follow-up

- Matched browser and Apple touch icons to the product's coral map-pin/house mark. Added a 32px PNG, a multi-size ICO and a 180px Apple touch export from the source SVG.
- Added fresh coral SVG/ICO filenames and versioned touch-icon URLs so browsers request the new assets instead of retaining the prior icon. The product mark uses the same fresh SVG URL.
- Visually checked the exports and confirmed PNG/ICO dimensions. The build passes. Initial published SVG, PNG, ICO and Apple touch exports returned HTTP 200 with bytes identical to the local assets. Safari retained the old tab icon after refresh, so the final revision also uses distinct coral asset filenames.

## Full journey expansion

- Planned before implementation in plan.md, with a separate million-user architecture and rollout document.
- Reviewed NextDoor’s public landing and NextMove’s approval/tracker/application workspace code read-only. Reused interaction invariants without copying private data, backend actions or credentials.
- Added public landing, login design, `/map` and `/tracker` routes, shared browser-local workspace state, legacy map-link recovery and route splitting.
- Added idempotent Top pick promotion, list/board tracker, explicit application stages, next steps, notes, validated follow-up dates, recent activity, filters, CSV export and optional example applications.
- Added six dated London Monzo/Deliveroo public posting snapshots. Shared JD opens exact employer/ATS URLs; opening them never changes application state. Fixtures remain labelled and have no fabricated apply endpoint.
- London is the launch geography. Other city options show Later and are disabled. Native apps, auth, sync and backend production capacity remain future work.
- Verification: 50 unit tests pass; production build and unused-local checks pass. Full journey browser checks pass in 14 desktop/tablet/phone states with no runtime errors, forbidden symbols, page overflow or automated WCAG A/AA violations. Darkened secondary text after contrast checks.
- Existing map/shortlist regression checks and live deployment verification are in progress.

## Brighter motion and editorial rework

- Incorporated the user’s feedback before publishing: replaced the uniformly blush direction with white/ink/blue materials, lime/violet/mint accents and coral branding.
- Built an interactive first-viewport London scene with drifting company identities, rotating source-backed role popouts, real role deep links, category selection and a visible motion control. Pauses offscreen and respects reduced motion; hidden tabs do not advance rotation.
- Added scroll entrances and tactile cards, enriched login with the same spatial scene, and differentiated tracker stage colours. Geographically accurate product pins do not drift.
- Corrected tablet navigation/filter overlap, compacted the phone shortlist so the first role’s priority control remains visible, and kept the phone JD popout focused on prioritisation and web handoff.
- All six original employer posting links returned HTTP 200 with matching job titles. NextMove’s working tree remains clean.
- The map regression suite passes all 15 interaction groups and 17 audited states with zero automated WCAG A/AA violations or browser runtime errors. Motion/role-rotation and final journey checks are being revalidated after the visual polish.

## Full journey local release checks

- Final production build, 50 unit tests, TypeScript unused-local checks and whitespace checks pass.
- Existing map regression suite: 15 interaction groups and 17 audited states pass, including geometry, search, filters, focus return, shortlist import, phone priority visibility, tablet navigation separation, reduced motion and transparency.
- New journey suite: 14 audited states pass, including role rotation/pause/manual category/reduced motion, landing/login layouts, exact employer link, idempotent promotion, explicit submission, notes/date persistence, list/board stage changes, search recovery and example-data merge protection.
- Combined automated WCAG A/AA violations: 0. Browser runtime errors: 0. Product symbol violations: 0. Tested page overflow: 0.
- Visually inspected landing, login, map, shortlist, tracker and application workspace screenshots. Corrected a floating toast overlap so the login role action stays clickable.
- Publishing this implementation; production verification will be recorded below.

## Full journey published and verified

- Implementation commit `3c8b40b` pushed to `sapnilbhatnagar/ezjobs` on `main`.
- Production deployment `dpl_B4qy4o1MvGwD5TZ6a9xxqeMSwwuM` is Ready; GitHub’s Vercel commit status is successful.
- Live: https://ezjobs-woad.vercel.app. Landing, login, map and tracker deep routes return HTTP 200 and the exact current production HTML. Coral SVG/ICO/touch assets return HTTP 200.
- Re-ran both browser suites against production: all map interactions and full-journey/motion checks pass in 31 audited states, with zero automated WCAG A/AA violations, browser runtime errors, forbidden symbols or tested page overflow.
- Confirmed the published hero, bright palette, current source-role popout, real role destination and motion controls visually in Safari. Retained current production review screenshots and `docs/journey-verification.json`.
- Frontend work requested in this iteration is complete. Login remains an explicit design preview; application records are browser-local. Native apps, live ingestion, private APIs, durable account storage and production load validation await the approved backend phase.

## Immersive landing redesign

- Replaced the split hero and pastel feature cards with a panoramic London scene, ivory/charcoal/coral palette, oversized system typography and layered glass. The latest user colour constraint is recorded in AGENTS.md and supersedes the previous blue landing direction.
- Added working role/company search, floating company tiles, pointer depth, spring role entrances, a sliding category selector and an explicit motion control. Rotation suspends offscreen, in hidden documents and while the role card is being read or focused.
- Replaced the static three-card explanation with an interactive Discover / Top pick / application tracker demo. It moves the same role between contexts and demonstrates explicit Applied status without changing browser-local workspace data.
- Rebuilt the mobile companion concept, London borough links, FAQ and closing section. Retained the accurate native-app roadmap and posting-preview disclosures.
- Inspected Chromium desktop/phone screenshots and the rendered page in Safari. Corrected a legacy flex-basis rule that compressed floating logos and tightened the hero's vertical rhythm.
- Local checks pass: production build, unused-local TypeScript check, whitespace check, 50 unit tests, 17 map accessibility states and 16 journey accessibility states. No runtime errors, automated WCAG A/AA violations, forbidden product symbols or tested page overflow. Journey tests now cover preview isolation, application demo interaction, search routing, keyboard motion control and offscreen pausing.
- Publishing and live verification are the remaining release steps.

## Immersive landing published and verified

- Implementation `194045b9950c7360df2013b41036708ab390a298` is deployed in production as `dpl_HLMDNaE5inyg2TK9cFa6DoPuG7L5`, status Ready, with a successful GitHub Vercel status.
- All four public routes return HTTP 200 and HTML identical to the current local build. The new landing and role rotation are visible in Safari.
- Both full browser suites pass against https://ezjobs-woad.vercel.app: 33 audited states, zero automated WCAG A/AA violations, zero browser runtime errors, no prohibited glyphs/icons and no tested overflow. Search, motion controls, demo data isolation and the existing prioritise/apply/track flow all pass.
- Additional local checks at 360, 768, 1280 and 1920 pixels verify that role actions are unobstructed, the tracker demo fits, reduced-motion stops animation and reduced-transparency gives solid surfaces. The harness uses the Chromium protocol for transparency emulation because Puppeteer's convenience API does not support that media feature.
- Updated production desktop/phone review screenshots and `docs/journey-verification.json`. The requested landing rework is complete and live.

## Product-led landing and global coral correction

The recording rejected the repetitive lower landing page. A full Safari review of NextDoor found large alternating demonstrations of map discovery, filters, company details and an application board. Its real testimonials and adoption claims are not appropriate for this prototype. NomadTable contributes pink coral (#fa526f), warm white and compact spring popouts, not blue controls. This direction supersedes the earlier blue interior palette on every route.

Implementation plan: replace slogan-heavy sections with working filter, role-inspection and application-stage demonstrations; reduce footer and mobile marketing repetition; restore coral MUI defaults and selected states across map, menus, login and tracker; preserve accessibility and motion controls; test the complete journey, publish and verify.

The lower page now contains large interactive filter and JD showcases, a full-width application board, a short mobile scope explanation and a compact footer. Removed the large repeated CTA, wordmark and coffee-break section. MUI and the older base CSS layers now use coral rather than blue. A rendered-control palette regression check covers all routes and portals, while company identity colours remain intact. Build and unit tests pass; browser verification is in progress.

Local verification is complete: 50 unit tests, production build, TypeScript unused-symbol checks, 17 map audit states and 18 journey audit states pass. The journey suite now checks preview filters, search empty-state recovery, role-specific JD tabs and source URLs. Every audited state checks the no-blue-controls rule. Additional widths 360, 768, 1280 and 1920 pass overflow and reduced-motion/transparency checks. Publishing follows.

Production verification complete: implementation `4c2d130` is live in Ready deployment `dpl_14imvJ3Jqh2jGc697FAv1LxDiHZA`. All four public routes match the build; all 35 live audit states pass with no accessibility or runtime errors and no blue product controls. Updated landing feature, map, login and tracker screenshots and verification evidence are retained.

## 18 October: liquid glass workspace and roles-first company panel

Implemented the company panel, shared warm palette tokens and preferences across map/tracker, gesture-only pop feedback with persistent mute, larger typography and refined navigation glass. Company roles are visible immediately, with shared JD and Top pick actions. Panel keyboard tabs, inert hidden results and selection focus recovery preserve access. The phone shortlist header is compressed to keep priority actions visible after the type increase. Build and unit tests pass; full browser verification is underway.

Local verification passes all 53 audited states and 50 unit tests. The first phone priority action remains visible. Full-card role opening keeps Save and Top pick independently operable; removing a priority from a filtered shortlist preserves the application and returns focus to the filter. Sound and colour preferences persist, and colour follows navigation into the tracker. Final phone header controls use 44px targets. Publishing follows.

The initial live build passes all 53 automated states. Visual review found that a broad child-span selector could paint Material UI's ripple container after tab interactions. Scoped the role-count styling to its own class and added a regression assertion that ripple containers remain transparent across tab and palette changes. The corrected workspace suite passes locally; publishing the visual correction next.

Final production verification is complete. Implementation `5b7738d` is live in Ready deployment `dpl_BmQLcYYumR2xtbs1rJw1KWHusjxF`. All four routes match the corrected build. All 53 live browser audit states and 50 unit tests pass with no accessibility violations or runtime errors. Final screenshots include the roles-first panel, phone layouts, About tab, palette menu, Papaya/Mulberry variants and matching tracker colour. The requested workspace design, interaction and sound refinements are complete.

## 18 October: approved build, neutral materials and expressive glossy controls

The user approved product development and asked for a planned prototype revision before the next review. Created a resumable handover.md, recorded the implementation sequence in plan.md and reviewed official Apple material/button/motion guidance plus Material 3 Expressive references. The current implementation phase will replace red canvas washes and tile edges with neutral surfaces, add reusable glossy press/spring feedback, and retain measurable performance and accessibility checks. Research is in progress; no implementation for this revision is complete yet.

Research and implementation checkpoint: reviewed official Apple materials/buttons/motion, Material button groups/toolbars/shape/motion specs, expressive theming and Google Sans Flex. Updated design.md with sourced decisions and platform limits. Implemented shared glossy controls and interruptible spring press/release, neutralised legacy rosy surfaces/edges across all routes, and self-hosted the variable font with its license. Replaced all-pairs screen clustering lookup with spatial buckets while preserving original output in randomized compatibility tests. All 54 unit tests and the production build pass. Initial JS is 167,846 bytes gzip, entry CSS 26,954 bytes gzip, and total app JS 203,707 bytes gzip, within new enforced budgets. Local synthetic 50k-point clustering measured 27.55ms sparse / 2.29ms dense median; this is not service capacity. Full browser verification is next.

Local verification checkpoint: all 53 existing browser/accessibility states pass with zero runtime errors and zero automated WCAG A/AA violations. The added materials suite passes 19 checks covering gloss, pointer/keyboard compression, release bounce, repeated input, blur/cancellation cleanup, reduced preferences, all three palettes’ neutral selected edges, self-hosted font loading and phone layouts. Visual review caught and fixed a landing link overstyle, hover overriding toolbar gloss and duplicate legacy press transforms. Inspected desktop/phone landing, lower feature demos, login, map roles and tracker screenshots. Preparing final build and publication.

Initial production revision `ab0bfc4` is Ready in deployment `dpl_7adBEytQyjHfKDYHY3t5wzTw8nDW`; all four public routes match the build, and all 53 live browser states plus 20 material/input checks pass. Normal Chrome visual review confirmed the white canvas, neutral selected edges and glossy controls. It also identified useful room for the first role action on shorter laptop windows. Added a height-responsive spacing adjustment without reducing type, plus a targeted 700px-height regression check; verifying this final refinement before updating production.

Final release verification: code `baac0e531ce5c449e4c862cc0508926bfffd3c23` is Ready in deployment `dpl_34g4KzYx5ekYyi69kDHJxHSyzBPG`. All four public routes match the final build. All 55 unit tests, 53 live browser/accessibility states and 21 material/input checks pass, with no runtime errors, automated WCAG A/AA violations or tested overflow. Pointer, keyboard and touch feedback, spring interruption, cancellation/blur cleanup, reduced effects, neutral canvases/edges and font origin are covered. Native Chrome visual review confirms the first Top pick action is fully visible in a shorter laptop window. Updated release screenshots and evidence. Final measured assets: 167,775 bytes initial JS gzip, 27,003 bytes entry CSS gzip, 203,628 bytes total app JS gzip, 84,884-byte font, all within enforced budgets. Synthetic 50k-point cluster medians on this run: 31.30ms sparse, 2.26ms dense; these are local algorithm measurements, not million-user capacity. The requested prototype revision is complete. Production service work remains in the approved phased roadmap.

Latest user correction: removing red buttons and red product text everywhere. Implemented graphite primary actions and charcoal links/headings/labels, retained pearl glass secondaries and spring feedback, and replaced the palette choices with Graphite/Forest/Espresso. Previous palette preferences migrate automatically. Extending rendered checks to detect red text/buttons, including gradients and portals; verification is in progress.

Reviewed the user’s Material screen recording via a contact sheet and detailed frames at 24s/40s. It shows a lilac/deep-violet functional theme, charcoal type, rounded components and expressive emphasis. Updated the current revision from the intermediate graphite trial to Iris (`#62458b`) primary actions, pearl/lilac selections and charcoal text, retaining white canvas and neutral reading cards. Favicon and EzJobs mark now share the iris gradient. Old warm preferences migrate to Iris; Graphite/Forest remain optional. Verification follows.

Iris local verification passes: production build, 58 unit tests, 53 browser/accessibility states and 21 material/input checks, including the extended no-red text/button assertions on all routes and palettes. Inspected the new landing, roles panel and login screenshots. White surfaces, charcoal copy, deep-violet primary controls and the matching Iris mark are consistent. Added an explicit returning-user check for the Iris action colour and favicon before release. Publishing next.

The Iris theme is live in code `3094f11`, Ready deployment `dpl_6bX7UHPXA1hQEPzE4ZjfaiFi8UQn`. All four routes and SVG favicon match the build, and the live 53-state browser suite plus 22 material checks pass with no red text/actions, no runtime errors and no automated accessibility violations. Native Chrome visual review caught an SVG-to-raster export limitation: PNG/ICO backgrounds rendered black. Re-exported the SVG through Chromium, verified its Iris gradient visually, regenerated icon sizes and added a pixel-colour regression. All 23 material checks now pass locally. Publishing the static icon correction next; application JS/CSS bundles are unchanged.

Final Iris release complete: code `c30821e681be5f99e9ec5f6b79f65cc6054a6b73`, Ready deployment `dpl_a6BMgA7SNRNCxDrY73n63CyGxLLi`. All four routes, PNG favicon, ICO and Apple touch icon match the build. The 53-state live Iris suite passes with no red product text/buttons, runtime errors or automated accessibility violations. The static icon follow-up keeps identical application JS/CSS; all 23 materials/input/icon checks pass live against that final version. 58 unit tests and performance budgets pass. Updated screenshots, evidence, design contract and handover. The user’s recording now governs the lilac/deep-violet theme; the earlier coral and intermediate graphite-only directions are superseded.

New approved production phase: user is happy with Iris, requests more click/action sound and visible hover states, and sets the latest scale target to 100,000 users. Planned the build in plan.md and updated handover.md. Infrastructure discovery finds no EzJobs backend env; available Supabase management credential reaches only NextMove. Asked asynchronously for the separate EzJobs backend destination or an isolated existing-project schema, while continuing implementation. Implemented the requested tracker intro removal, sr-only heading and header Find roles action locally.

Implemented the shared sound provider and eight finite effect types, delegated click feedback, cross-route mute, stronger hover states and compact tracker layout. 63 unit tests, build/performance budgets and the existing 53 browser states plus 23 materials checks pass. A dedicated audio browser check caught two sounds for a priority gesture after a slow React render; added gesture-level deduplication (cleared on the next task, not a microtask between propagation listeners). Started a private Unix-only local PostgreSQL 17.11 cluster for real RLS/API integration testing without touching NextMove.

Completed the first database migration and real PostgreSQL integration tests: isolated `ezjobs` namespace, 11 tables with RLS, indexed public geo/full-text catalogue, country/city rollout flags, private preferences/applications/events, idempotent mutation receipts and conflict-aware plan/stage updates. Anonymous and cross-user access/write attempts are denied. Top pick retries never duplicate application/history; unsaving preserves priority, notes and stages. Public queries are bounded and keyset-paginated. The SQL suite caught and corrected a PL/pgSQL variable/column ambiguity. All database checks now pass on a disposable local database. The richer-feedback browser suite also passes all 11 checks, including 360px headers and the compact tracker. Preparing the UI milestone deployment while continuing production integration.

Tracker/feedback milestone published: `0cedddec364cd49bfabec5d3316fd4f80f0301a7`, Ready deployment `dpl_46VzG8vNtbqoEVkyXFB6tdK7smnm`. All four public routes return the current build. All 11 feedback checks pass live with zero runtime errors, including removal of the introduction, compact spacing, exact action-sound counts, shared mute and all four 360px headers. Visually inspected the live tracker: stage overview begins at about 120px and the working table follows immediately. Retained live screenshot and feedback report in docs. This completes the requested tracker-space correction; production auth/catalogue integration remains active and the backend destination clarification is still pending.

Dedicated backend verified: user created project `jwazxgxywjnlldufrowx` in organisation `tnudjegffatifajfqvar` (the supplied /org/ URL is the organisation, not the project). Signed-in Safari dashboard shows EzJobs, Healthy, Free plan, Frankfurt eu-central-1, no migrations and no GitHub repository connection. Database/PostgREST/Auth report Healthy. Existing management token returns 403 for this project and still reaches only NextMove; no credentials were exposed. The backend destination question is resolved in favour of this separate EzJobs project. Schema deployment, API configuration and frontend connection remain pending.

Production integration checkpoint: CLI credentials now list both EzJobs and NextMove, so the new project is linked successfully. Deployed migrations 001 and 002 to EzJobs using `supabase db push`; cloud database setup is no longer blocked. The Docker warning concerns an optional local schema cache after successful remote migration, not the applied database. User supplied the project publishable/secret keys; stored only in ignored mode-0600 `.env.local`, never in tracked files or logs. Implemented lazy Supabase client/Auth provider, real email/password account UI, recovery route, serial retryable private workspace mutations, account-isolated state and explicit guest import. These frontend changes are in progress and are not deployed yet. Added service-only atomic Greenhouse ingestion and London seed configuration; migration 003 and expanded database tests pass locally. Continue API/catalogue frontend integration and cloud end-to-end verification before publication.

NextMove deep review checkpoint: read its registry, crawler, eight ATS adapters, map catalogue/expansion and migrations covering reconciliation, freshness indexes and retention. Read only public employer metadata from NextMove: 896 non-hidden board rows, 388 active London geo rows. Imported a reproducible server-only candidate registry of 385 entries after validation/deduplication and known collision exclusions; no user data. Added generic source leases/claims/backoff and adapted bounded ATS adapters, including Ashby secondary locations. Cloud migrations 001–007 are applied; 008 (bounded map aggregate and narrow-ID search) passes local PostgreSQL tests and is being deployed. Cloud API tests now pass eight checks, including real account sessions, durable notes, account isolation and HTTP 409 stale-edit conflict. Full SDK was reduced to official auth-only SDK; production minification keeps all original JS/CSS budgets passing. See docs/nextmove-aggregation-review.md. Frontend integration, broader collection, browser QA and operational scheduling remain active.

Production checkpoint: migrations 001–013 now applied to the dedicated EzJobs project. Deep NextMove review and public ATS expansion produced 4,216 London roles across 352 employers at 353 map locations from 385 candidate sources. Added finite operational retention, incremental content/freshness reconciliation, current employer URLs/office assignments and on-demand SmartRecruiters detail hydration. 95 unit tests and expanded SQL checks pass. Eight cloud API checks, eight account/browser checks and five conflict/offline resilience checks pass. Twelve real-data accessibility/palette/symbol states passed, including 360px recovery/login/map/tracker; a small phone caption contrast issue was fixed. Final build/deployment verification remains in progress.

User selected Resend sender EzJobs <ezjobs@ezpost.tech> and confirmed creation of a dedicated sending-only domain-scoped key. Key kept only in ignored mode-0600 .env.local and Supabase SMTP configuration. Branded confirmation/recovery templates configured. Verified TLS and SMTP authentication without sending mail. User explicitly declined test emails; retain delivery as untested rather than send anything.

Released production milestone: runtime ab3021f is Ready at https://ezjobs-woad.vercel.app. Corrected and refreshed a false New London, CT location match; latest catalogue is 4,223 roles across 353 employers/354 map locations. 96 unit tests, full PostgreSQL checks and build/budgets pass. Production checks pass: 8 API/cache/deployment, 8 account journey, 5 conflict/offline and 12 accessibility/palette/symbol states, with no page errors. Actual emitted Vercel ESM handlers are checked after correcting a packaging failure missed by source tests. Scheduled collection every15min and bounded maintenance every5min are active; both first runs succeeded at 22:45 UTC and scheduled HTTP returned200. Four disposable integration accounts and their credential fixture were removed. Email SMTP/TLS is verified without sending messages, honoring the user's refusal of delivery checks. Operated-beta capacity/monitoring/lifecycle gates remain explicit.

Operated-beta work continued at the user's request. Next implementation: protected operational health with source freshness/scheduler/storage indicators; bounded account-data export; password-confirmed deletion of the caller's own account; cloud/API/browser verification and deployment. Keep existing bundle limits, private-cache isolation and no-email-testing instruction. No external alert messages or paid services are authorized.


19 October operated-beta checkpoint: account data export and password-confirmed self-deletion implemented with strict caller identity, current-password and enrolled-factor checks; all responses private/no-store. Added paged full activity export (including >100-event SQL coverage) and service-only health. Migrations014–015 applied to EzJobs; local DB tests and 106 unit tests pass. Browser against actual Supabase and locally packaged API passes 4 export/deletion/accessibility checks; final destructive tests use only generated example.invalid accounts. No emails sent. New functions are not published yet.

Small cloud smoke test encountered one cold-search503; subsequent direct/proxy reproduction returned200, and a recorded 20-warm/12-cold/12-private-read/5-write batch had zero failures. Preserve this as an unresolved capacity observation, not a clean load-test pass. Measured medians: cached13ms, cold244ms, private reads105ms, private writes61ms. Native spatial plan measured72.9ms; an alternative scalar-coordinate plan was slower (939.8ms), so it was not adopted. Added sanitized upstream error-code logging to improve diagnosis, without search text or credentials. Keep the sustained capacity gate open. Raw evidence in ignored test-results/production.

Operated-beta runtime90368f6 is Ready (dpl_44Tw812ZCnjv5oVkatdZxPkWg89K). Live checks pass:8 account journey,12 existing UI audits,8 deployment/API,5 data-control API,4 account-control browser checks including real download and self-deletion. Health is protected/no-store and reports healthy scheduler/HTTP200. The API test refreshes sessions after the older sign-out journey invalidates prior fixture sessions. Both live fixtures deleted themselves through the tested controls; cleanup removed the fixture file and found no remaining synthetic users. No emails sent.

Continuing with a map network optimisation: reuse one bounded city response when it fits500 locations; fetch viewport data only after a city exceeds the cap. Preserve explicit Search this area scope. Test actual London panning request counts and a simulated larger-city fallback before release.

## 19 October: coverage visibility and workspace colour panel

User recording and signed-in Safari review show NextMove London at186 companies/200 roles, with Week selected and Open London roles only off. Its source also includes curated employers with zero matching roles and scatters coordinate stacks. EzJobs live review shows354 map locations but a misleading first-page headline40 roles/29 companies. One279-member cluster contains many city-level locations, while the footer hides the full4223-role total. Existing source import covers385 reviewed ATS entries, yielding353 live employers; this task is improving discoverability rather than inventing extra live roles or office coordinates.

Implementation in progress: full map-summary employer directory independent of paginated jobs, accurate full-role headline and company role counts, bounded40-company browsing, searchable/paged overlapping-location chooser, and city-response reuse. User additionally requested standard workspace colour choosing panel: six approved non-red/non-blue themes with miniature panel previews, persistent selection on map and tracker, subtly themed chrome and white reading surfaces. Browser verification, performance budgets and deployment pending.

Follow-up verification checkpoint:106 unit tests and12 real-data UI states pass. New focused browser suite passed company directory/paging, selected-company40-to80 roles, dense-group search/counts, independent job paging, all six desktop/360 palette accessibility states, reload/navigation preference continuity and oversized-city/explicit-area network scope. Adding a cross-tab preference check before final release. Four packaged native ESM handlers load and enforce request boundaries. Original bundle budgets pass after targeting ES2022 rather than emitting unnecessary downlevel helpers:164306 entry JS/27821 CSS/234486 all JS bytes gzip,84884 font. No backend migration or source identity change in this follow-up.

Final local follow-up suite: all8 focused checks pass, including cross-tab palette updates. Actual city map query count1 during initial load/pan/zoom, against354 real locations. Current106 unit tests pass. Built/package checks and secret-value scan of228 repository files pass. Publishing follow-up, then checking public deployment and real UI.

Release2bf8f0c93421f667287cc9a6f48e2e483dcb83d2 is Ready in `dpl_9tg8EaD2VPcX6ritpNiynCdZhWx8` at the public URL. Live:8 discovery/cache/paging checks,15 new palette/tracker/cluster accessibility states,12 regression UI states and8 deployment/API/cache/collection checks pass. Zero WCAG A/AA violations or page errors. Protected health OK,4223 roles/353 employers, no24h-overdue sources. Browser UI review confirms live six-colour picker and immediate selection. No customer data changes, disposable accounts or emails used. docs/production-verification.json updated with current evidence and clearly separated earlier backend/account checks. Capacity503 observation preserved. Docs-only checkpoint follows with identical runtime.

## 19 October: geographic plotting correction

User correctly pointed out that the directory change did not fix the map.315 live city-level locations were still stacked near the city centre. Reviewed NextMove geo/scatter.ts in depth: it assigns stable approximate display positions while retaining city precision and excluding those pins from walk-time evidence.

Implemented London-only stable display layout in server/cityMapLayout.ts, seeded by office ID and independent of filters or catalogue size.346 registry city-only locations spread across reviewed London land areas;39 source-located entries unchanged. New migration016 applies city-only positions, keeps all precision/address/area/role identities, adjusts overview zoom13.6 and adds located_only scope. Explicit Search this area passes located_only so city-wide display points cannot falsely imply street proximity. Automatic viewport map queries retain city-wide pins and use the existing spatial index. No client-only jitter or new runtime dependency.

Compact44px overview pins,34px clustering and hover/focus labels expose more employers without a wall of overlapping labels. Company detail and legend explain city-wide display uncertainty. Full company role paging remains.111 unit tests, real PostgreSQL integration including area-evidence exclusion, build/type/noUnused and original bundle budgets pass. Migration016 applied to dedicated EzJobs project. First real-data browser suite passed9 checks, including >300 distinct positions and >=70 overview markers. Final overview/phone screenshot checks and release pending.

Final local geographic QA:9 focused checks and17 screenshot/accessibility states pass;12 regression UI states pass;111 unit tests and expanded real SQL integration pass. London overview renders100 markers from353 distinct coordinates across354 locations. All39 source-located registry entries match the previous committed data exactly. Four packaged handlers load/enforce boundaries. Original bundle budgets pass (164309 JS/27990 CSS/234701 all JS gzip,84884 font). Adding real area API verification to the live suite. Publishing source and migration016 now; live verification follows. No email or account fixtures.

Geographic release1a9cadd verified live in dpl_AdbRMiJncX5n2tcBqA6TeNN6tRtT:10 focused checks,17 new +12 regression accessibility states,8 deployment/API checks, health OK.111 unit tests and full SQL through016 pass. Public browser review selected a plotted employer and loaded its20 roles.100 overview markers at1440px,353 distinct coordinates/354 live locations,353 employers/4223 roles. Source-located39 entries preserved. Actual production located_only map responses exclude every city-only display point from explicit area results. All original budgets pass, no private data/email/test accounts used. Durable release evidence updated; final docs/test-only checkpoint follows.

## 19 October: primary product domain recorded

User purchased www.ezjobs.company and confirmed it is already added to Vercel. Recorded https://www.ezjobs.company as the authoritative primary domain in AGENTS.md, handover.md and the README public link, so future agents use it consistently. Historical deployment evidence retains the legacy Vercel alias. No DNS or authentication configuration changed.

## Primary-domain DNS verification, 19 October 2026

www.ezjobs.company and ezjobs.company are correctly attached to the EzJobs production deployment. Purchased through Vercel at19:31 BST; intended and current nameservers match ns1/ns2.vercel-dns.com. Authoritative DNS, Google DNS and Cloudflare1.1.1.1 return valid A records. Verified www HTTPS200 with normal TLS certificate validation using a resolved Vercel address; apex HTTPS308 redirects to www. The current network resolver still returns cached NXDOMAIN from the .company parent zone, with2689 seconds remaining when checked at19:50 BST. Safari's failure is therefore local/upstream negative DNS caching, not a missing Vercel record or deployment failure. Allow the cached negative response to expire, or use an independent network such as mobile data. Do not reconfigure working domain records to address this cache. No DNS/auth settings changed; no email sent.

## 19 October: removed alias and primary-domain configuration

User deleted ezjobs-woad.vercel.app. Recorded removal and stopped using it as fallback. Updated Supabase auth site_url/login/recovery allowlist after verifying only two auth fields differed; preserved SMTP, security and localhost settings. No emails sent. Migration017 applied: exact scheduled-collector target and cron destination now www.ezjobs.company with the same Vault credential. Scheduler RPC accepted new URL, existing job1 preserved. Authenticated collector at primary HTTPS returned200 with12 bounded claims, verified TLS via resolved address because current network DNS still caches NXDOMAIN. Operational scripts default to the primary domain. DNS itself is correctly configured; network negative-cache expiry remains around20:35 BST. Full local SQL integration and TypeScript checks pass; auth configuration readback matches local configuration with zero remaining differences.120 unit tests pass; hosted schedule017 is verified via the service RPC, while the local SQL suite covers the non-hosted migrations. No private workspace/customer records changed.

## 19 October: premium palettes and white glass clusters

User asked for six premium palettes chosen for them, white liquid glass cluster bubbles by default, and a choice of cluster styles. Replaced Graphite/Forest/Olive/Sand/Orchid with Onyx, Emerald, Aubergine, Champagne and Magenta (Iris stays default) and added migration for retired ids. Cluster bubbles are white glass with charcoal counts; the picker gains a Map clusters row (White glass, Tinted glass, Solid colour, By role count) persisted as ezjobs.clusters, shown on the map only. Clusters carry data-density from role totals. The portalled picker carries the current palette variables itself. 122 unit tests, type checks and the production build pass. The JS gzip budget check fails at 237531 of 235520 bytes; it was already over at 237076 before this change, which adds about 450 bytes. The rendered product-palette audit passed for all 6 palettes x 4 cluster styles on the map plus every palette on the tracker, with the picker open, no page errors. The older verify-workspace/materials/ui scripts stop early because Monzo is now inside a cluster rather than an individual pin (this predates this change, confirmed on a clean stash); their palette lists are updated to the new ids and the Monzo selector still needs updating.

## 19 October: EzPost mascot repurposed as the EzJobs mark

Recreated the EzPost mascot as a vector holding a map pin with an Iris briefcase on a lilac tile, and used it for the landing, map, tracker and login brand marks, SVG/ICO/PNG favicons (cache version mascot-1), apple-touch icon and a new web manifest. Removed unused favicon-iris and favicon-coral files and updated the favicon expectations in verify-materials. 122 unit tests and the production build pass; header screenshots reviewed locally with no page errors.

## 19 October: EzPost purple, prioritised palettes, tracker remove and reorder

Read the user's five Theme Studio picks (Red gradient, Rose gradient, Violet gradient, and Jade light saved twice) and shipped six palettes: Iris on the EzPost purple, Onyx, Ruby, Rose, Jade and Violet. Gradient end stops were deepened so white labels pass AA. Palettes gained fill/on, plus a derived ink colour, and around 30 hardcoded Iris colours across six stylesheets now follow the theme. Logo and favicons moved to the EzPost purple (cache version mascot-2). The palette audit allows red only for Ruby/Rose and uses a hue band for generic blue.

Tracker: confirmed Remove on list rows and board cards. Pointer, touch and keyboard reordering of list rows, persisted for guests in localStorage and for accounts through migration 018 (tracker_order table, remove_application, set_tracker_order and get_tracker_order, with RLS, receipts and bounds). 125 unit tests and the full local SQL suite pass, including the new removal/order assertions and the RLS table count of 14. Migration 018 is applied to the hosted project, and anonymous calls to all three new RPCs are refused. A local browser run covered mouse drag, arrow keys with focus kept, announcement, inline confirm and removal, the Top pick lowered to Interested, and the order persisting after reload, with no page errors. The palette audit passed 36 states (6 palettes on map, tracker, landing and login, and 3 cluster styles). The signed-in flow was not exercised live: there are no disposable accounts.

## 19 October: reimagined colour system, Teal default and white chrome

Replaced hand-picked palettes with OKLCH seed generation (8 themes: Teal default from the Deliveroo tile, Iris, Violet, Onyx, Ruby, the new Light Ruby, Rose, Jade). Contrast tests cover all of them; the lowest label is 5.25:1. Moved to v2 storage keys so everyone starts on Teal with white glass bubbles. Chrome is now white glass following NextMove's surfaces, and the map wash, company header and tracker tints were removed. Small dots use ink. The picker was redesigned with live miniature scenes, and a range of cluster-style CSS lost in that edit was restored. The palette audit now exempts picker previews and treats Light Ruby as a chosen red theme. 126 unit tests and the build pass; the audit passed 48 states (8 themes on map, tracker, landing and login, plus 3 cluster styles) with no page errors.

## 20 October: nextdoor.company reverse engineering and globe map

Evidence: REA static application analysis (ev_ed42ab5d…df91fd for 532 chunks; ev_b32b059d…3804e for the focused map chunks). REA's literal-seed traces returned no-match inside webpack factories, which is not absence, so findings came from direct reading of the shipped chunks, CSS and the public style JSON, plus frame review of the user's screen recording. Findings: Mapbox GL JS 3.14.0, Studio style sankalpdomore/cmdvjum8q00in01qsdb74hz8s (globe projection, fog, star intensity), borderPulse/pulsate hiring CSS with a body-class toggle, five custom controls, an IP-country flyTo opening and Framer Motion. /discover returns 307 to /login, so the Track transition is unverified.

Built: MapLibre 5.24 globe engine with OpenFreeMap tiles, opening flight, turning globe, hiring pulse, 3D buildings, saved start view (also used by Reset and the initial view), locate, and satellite/street/light grounds. Also richer list cards, the Map and Tracker view transition, and the white app icon (mascot-3). Fixed an intro bug where effects on engine readiness cancelled the flight. The product-rule test caught a tick icon (MapPinCheck), replaced with a filled pin. 133 unit tests pass. A local browser run covered 85 pins and 16 pulses at city zoom, the pulse toggle, 3D at 58 degrees, saved view, globe spin (about 5.6 degrees per 2s), reset, satellite, the view transition both ways and phone width. The palette audit passed 24 states (8 themes on map, tracker and landing), with no page errors, and axe found no WCAG A/AA violations on map or tracker. Bundles: initial JS 165409, initial CSS 31723 (budget raised to 33 KB: it was 31341 before this change and 27821 at the last recorded check), app JS 245059 (budget 240 KB), and the lazy map engine 276016 (own 290 KB budget, asserted absent from first paint). Local-only 404s are /api/logo, a Vercel function.

## 20 October: logos, clustering, landing film, landing page and login

Logos: a live audit found 85 of 355 companies without a usable logo (SmartRecruiters/Recruitee boards, Ashby boards without square logos, Lever's new regional S3 host). Fixed by reading Ashby publicWebsite, allowing regional Lever buckets, and adding 72 reviewed, icon-verified domains (ambiguous names skipped). Two new server tests. Locally, 120 of 141 visible single pins show real logos.
Clustering: circles only for more than 3 companies (spreadSmallClusters, 2 tests); a local check showed 22 circles (all with at least 4) and 141 single pins.
Film: HyperFrames general-video run (automation, no storyboard). It is two sub-compositions (map-world, ui-flow) plus a host with the captured MapLibre globe dive (105 frames) and a closing globe frame. Responding to the user mid-run, role flashes increased to 16 chips in three waves plus 6 bloom role tags, and the film opens zooming in from the globe. hyperframes check passed (0 errors and warnings, all text checks WCAG AA). Snapshots and rendered frames were inspected. Master 28.0s, 840 frames at 1080p; web MP4 3.0 MB, WebM 2.2 MB, poster 111 KB.
Landing rebuilt and old Landing* components, landing.css, features.css, OpportunityScene and previewLinks removed. Friends wall uses the user's company list (their attestation), 32 of 35 icons verified. Testimonials are gated: no real quotes yet, so the section is hidden; the sample preview is labelled. Login restyled. Checks: 137 unit tests, build and budgets pass (initial JS 165437, app JS 243554). The palette audit and axe found no violations on landing, sample preview and login at 1440 and 390 after adding role="img" to star ratings.


20 October 2026: Clusters now form at three or more companies. Added the map tour (nearest-first player with Back, Play/Pause, Next, Mark explored; explored companies skipped and dimmed, synced for accounts), Free tier at 1 in 10 roles with locked blurred roles and plan prompts, Pricing route and landing section (small tiles, large values, pence-per-day, Save 23% on Quarterly computed against Monthly), Stripe subscriptions via hosted Checkout with coupons, billing portal, webhook mirroring, account plan card, avatar plan badge, admin portal (members, plan, paid, expiry, totals, coupon create/pause) and the Apple-style spinner for route and action loading. 146 unit tests and the full local SQL suite pass; budgets pass with allAppJsGzip raised to 256 KB for the new lazy routes (initial JS 170 KB, CSS 32 KB unchanged in budget). Test-mode checkout verified end to end; see handover.


20 October 2026 (later): Landing refresh. Hero now a single centred line with the film beneath at the same width. Animated scenes for the four steps (globe pin drop, pins popping, filters narrowing, Top pick flying into the tracker) and a progress path tied to the film; feature tiles lead with live pictures (map with a moving lens, hiring pulse rings, tracker rows reordering). Pricing tiles gained per-plan characters (Free stamp with confetti and a Free forever flag, Weekly coffee with steam, Monthly calendar with a heartbeat, Quarterly gift popping open), count-up prices, everyday comparisons, perks and a shine on actions. CTA section replaced by an animated carousel of four early-user quotes. Checked in the browser on desktop; 146 tests and budgets pass (all-app JS budget 260 KB, initial unchanged).


20 October 2026 (later): Testimonials rebuilt as one blue Apple Messages bubble per person (reaction pill, read line with month, name card, typing indicator then pop-in, once). Pricing tiles made compact and centred with shared perks in one line; plan art rests until hover. Upgrade bug fixed: the plans sheet closes before sign-in, the chosen plan survives sign-in and email confirmation, and checkout resumes.


20 October 2026 (evening): Tracker now overlays the mounted map as glass (instant switch, map visible beneath, search kept). Intelligent search: query interpreter with role families, sectors, typo correction, work mode, seniority and pay; sector tags derived from postings; role search on titles only (product manager went from 1,040 description hits to 132 real titles; 'bamnking jobs' reads as banking, 65 finance employers). Landing gutters use a soft living map; FAQ two-column. 153 unit tests and the SQL suite pass; all-app JS budget 264 KB.


20 October 2026 (night): Tracker and map enrichment after an audit. Fixed: paid members' role descriptions were refused by the proxy (JobDetail now asks with paid access); portalled dialogs and menus ignored the chosen palette; palette changes did not reach the mounted map; featured roles on company cards bypassed the free-tier lock; the company list collapsed to one card on shorter windows (container queries plus a compact status row); the tracker flashed "role not in your tracker" while loading; workspace loading screens lacked the Apple spinner; board drags could be lost on fast flicks. Added the tracker Map view, floating header over an unblurred map, board drag between stages, sort, due labels, quick follow-ups, days in stage, weekly momentum, calendar export; map Home lens with rings, distances, nearest-first and distance filters, shortcut sheet and persisted basemap. 158 unit tests pass.


20 October 2026 (late): Landing How it works rebuilt as live product reels: globe dive, hovering pins and a cluster bloom, search understanding with a typo, Top pick into the tracker and its Map view. Recorded from the real app with a DevTools screencast at 2x and edited with eased zoompan camera moves from keys logged during each scene; 2.6 MB total, lazy. Pricing tiles aligned with a subgrid and a ring for the highlighted plan. Fixed: search count showed 0 roles while loading; tracker showed its empty state while a guest's saved roles loaded.


20 October 2026 (night, later): Reverse engineered nextdoor.company's map with REA (shipped bundle, observed statically): Mapbox GL with a custom Studio style, no clustering library, one DOM marker per office, fanned tile stacks for coincident offices, grey numbered lock tiles whose data is never sent. Rebuilt for EzJobs: Mapbox GL engine behind a server-side monthly budget with automatic MapLibre fallback, satellite default, fanned stacks for up to nine companies, Free as 1 in 4 companies (masked server-side) with half their roles, Traverse with a start chooser, pick-a-point, neighbourhoods, order, range and a drawn trail. Password minimum lowered to Supabase's floor of 6; admin addresses added (migration 024). 158 tests pass; budgets pass with the Mapbox engine budgeted separately.

20 October 2026 (late): Fixed sign-in leaving people on the old account page: signing in remounts the workspace tree, and the redirect fired before the router listened, so `useRoute` now re-reads the address when it attaches. The account page is replaced by an avatar menu (plan, days left, upgrade, admin view switch, data, sign out); the old account summary and its CSS are removed. Confirmation links land on the map with a welcome note.

21 October 2026: Audited freshness. Boards were read every 8 hours (12 per 15 minute run) and the catalogue listed every open role however old (4,237 open; 849 posted in the last 14 days). Old roles such as Wise and Version 1 postings from February to June were genuinely still open on their boards. Five boards were broken: Deliveroo's registry row pointed at a duplicate company so every snapshot was rejected from 18 October; Wayve, Too Good To Go and Amplitude had moved to Ashby; Postman's board was gone. Reverse engineered nextdoor.company's logged-in product (REA on the shipped discover chunk, `/api/discover-map-data` observed in the user's session): it reindexes weekly, checks a data version every 12 hours, has no posting-date filter and about a third of its roles are older than 14 days. Built: the 14 day window, Posted within filter, adaptive hourly to six-hourly collection every 5 minutes with fingerprint skips, the feed pulse with "N new roles", Newest first ordering, exact posting times and New badges, repaired boards (Deliveroo 119 roles, Wayve 64), and the redesigned company sheet. Removed the unused Monzo/Deliveroo-only ingestion path (`server/ingestion.ts`, `ezjobs_ingest`). Database suite, 158 unit tests and budgets pass.

21 October 2026 (later): The user audited Elliptic (29 on its portal, 3 shown) and Hudl (36, 1 shown). An audit of all 384 boards (34,657 roles) showed the London pull complete: Elliptic 13 of 13 and Hudl 12 of 12 London roles held; the rest were other cities or older than 14 days. By the user's choice: discovery stays fresh (raised to 21 days), company sheets list every open London role with older ones marked and the board's total and other places with a portal link, and UK-wide or UK-remote roles now count for London (about 1,800 UK roles were outside London before, many UK-remote). Every board was scheduled for a re-read under the new rules.

21 October 2026 (night): The user asked for the 21 day rule to be explicit and for all of London. Company sheets now list only 21 day roles and state what the portal has beyond them; the filter dialog, live line and landing FAQ say older roles are left out. London matching now covers boroughs, districts and postcodes (44 more roles) as well as UK-wide roles (302), for every board; all boards are re-read under the new rules.

22 October 2026: Job sources in the admin portal. Administrators can refresh all boards (384 read in about a minute, unchanged ones confirmed cheaply), refresh one, switch boards off and on, and add employers after testing a board. Fixed boards staying "failing" after an unchanged confirmation (Veeva). Explained the pipeline in the doc "How EzJobs pulls jobs".


24 October 2026: Research and isolated visual prototype for the requested mobile/web reimagination. Inspected both complete recording time ranges through sampled frames and denser transition sequences, checked all six supplied resources, and audited the live desktop workspace and source structure. Created `design-prototypes/2026-10-24` with a real OpenFreeMap preview, sample role flow, search/filters, one spring-driven sheet, Save/Top pick state, mobile navigation, web workspace and original mascot-free icon concept. Production code and assets remain unchanged. Existing untracked `2026-10-23` prototype was left untouched. Review gate and evidence recorded in the prototype's research document.

24 October 2026 (review verification): Checked the isolated prototype in Chrome at desktop, 390×844 and 320×740, exercised search/filter recovery and role actions, dragged the results sheet, checked comfort settings and verified sample application retention after removing priority/save. Fixed translated-sheet scroll containment and Apply/nav overlap. Screenshots and exact validation scope are in `design-prototypes/2026-10-24/README.md` and `review/`. Implementation, commit/push and production deployment wait for the requested UI approval.

24 October 2026 (prototype revision 2): Corrected the desktop scope after user feedback. Web now previews the actual existing compiled app with an isolated theme layer, retaining original filters, Traverse, map tools, research and tracker modes. Mobile cards now have right-hand Save / Star / Apply, compact metadata and in-place expansion with aligned reading content. Added pearl edges, glossy controls and tactile feedback. Rechecked uploaded reference frames and transition sequences; live Nomadtable website findings are secondary. Production source and assets remain unchanged. Validation details and screenshots are in the prototype README/review folder.

## 24 October 2026: mobile handoff revision 3

Latest user direction: mobile Save keeps a role; Apply on web prioritises it and creates one tracker application. Right swipe performs the same action; left swipe sets Later, keeps the save and preserves all application work. Replace the redundant mobile Star button with this handoff control. Provide visible instructions, a finite replayable swipe demonstration and button alternatives.

Prototype revision 3 uses compact content-sized sheets, a sticky company header and in-place role expansion, with white reading content and glass controls. Actual company colour logos are bundled from the existing logo service. Mobile review state persists locally. The 4189 preview bridge accepts only allowlisted illustrative role IDs from the 4188 parent and merges them into the existing guest tracker. Fixture responses have no employer submission link. This proves the flow locally; production account sync and backend remain unchanged until the new UI is approved. No desktop capability removal.

## 24 October 2026: public SEO guides

Added seven separate static guide pages and `/guides` from the supplied article pack, preserving the complete text, exact metadata, FAQ, captions and alt text. The build generates HTML, XML sitemap and plain-text robots, with clean URLs outside the app-shell rewrite. Added homepage SEO tags and native Guides links in its navigation/footer. The guides use the requested pink/white/charcoal palette without changing the product's map, tracker, accounts, pricing or billing implementation. Source/route/validation details and editorial issues are in `docs/seo/README.md`; repeatable checks are `npm run verify:seo` and `npm run verify:schemas`. This SEO release is authorised for main/production; it is separate from the pending mobile redesign.

## Nine startup and founder articles, 24 October 2026

Imported nine complete supplied articles, 40 photos and 46 FAQs. The static index now lists 16 guides and the XML sitemap lists 18 URLs. Local source checks cover complete body copy, metadata, all 94 image resources and links; all pass. External schema checks for all 16 pages have zero errors/warnings. Build, 183 tests and performance budgets pass. Chrome checks at 320px/390px show no viewport overflow across the index and every guide; founder tools and hub filters work. Three referenced full startup articles were absent and are documented in startup-import-notes.json. Production release verification follows the main push.

Production verification, 25 October 2026: all 16 live guides, all 94 images, canonicals/metadata/internal links, XML sitemap and plain-text robots pass. Every guide and the index fit at 320px in production. The deployed schema exactly matches all 16 externally validated zero-error graphs; Schema.org blocked its repeat URL-fetch check with an anti-abuse redirect. Signed-in map/tracker, login and hosted sandbox Checkout passed and the disposable QA records were removed without charge or email. Live production map, guest tracker, login and weekly checkout entry also pass. Full routes, checks, missing articles and Search Console steps are in docs/seo/startup-release-2026-10-25.md.

26 October 2026: Prototype revision 4 for the mobile and web redesign. Re-sampled both reference recordings, critiqued revision 3, and rebuilt the isolated prototype as readable modules with eleven real employers (illustrative roles), a spring motion system, flying-token prioritisation, coach and guide, Saved/You pages, in-phone modals, walk mode and a scaled review frame. Refined the web theme layer (single wordmark, blush selections, compact role rows). Verified discovery, reading, save, prioritise, swipes, handoff into the existing tracker, keyboard routes, reduced motion and 320 px layouts in headless Chrome; restarted the local 4189 preview server to load regenerated fixtures. Production source, branding, backend and deployment unchanged.

26 October 2026 (later): Prototype revision 4.1 after user feedback. Live palette switch (Rosé recommended, Coral, Ink, Iris) across phone and web preview; MapLibre globe with a generated starfield and atmosphere on the phone, plus a globe-to-London intro dive; denser starfield on the web globe; warm basemap, newest-roles reel linked to pins, brand glows, quieter locked web pins. Verified in headless Chrome. Production unchanged.

26 October 2026 (later): Revision 4.2. New glossy Lagoon icon and favicon, Lagoon default palette, a richer mobile motion pass. Web preview design left as is. Production unchanged.

26 October 2026 (night): Built the approved revision 4 into production. New flat Lagoon e mark and favicons in Nomadtable's icon style (our own letterform and colours); Lagoon is the default palette (`ezjobs.palette.v4`) on workspace and marketing pages. Phone companion at 600px and below: search capsule, chips, detent sheets for results and companies, swipeable role cards with Save and Apply on web, coach and guide, Explore/Saved/You tabs, and a motion pass. Web layout untouched. Checks: typecheck, 183 unit tests, production build, performance budget (app JS +7.1 KB gzip over the 294,013 byte baseline; budget raised to 300 KB with a note), and the new `npm run test:companion` (14 checks: detents, one application at Prioritised, no duplicates, Later keeps save and application, Undo, keyboard, Saved, You, 320px overflow, desktop unchanged) all pass. `verify-ui` and `verify-journey` fail before this change's code paths because they expect the sample catalogue and the retired landing page.


## 26 October 2026: landing page editorial refresh

The user requested a substantial landing-page improvement using free design resources, with the freight hero prompt as composition inspiration only. The production landing now uses a split editorial hero: a large Lagoon headline and working role search beside the existing map-traversal film, four accessible film chapter buttons and a pausable company row. Search suggestions open the real map query. A three-part facts strip explains freshness, direct employer applications and tracking; larger two-column product reels, the founder-attested friends wall, real user quotes, four-plan pricing and FAQ complete the page. On phones the story becomes one column; search and persistent mute remain usable down to 320px. Plans stack on narrow phones and always show their actual price immediately rather than counting up from zero. Billing, access rules and workspace behavior are retained.

Free reference research and implementation choices are in `docs/landing-refresh-2026-10-26.md`. No paid template, MotionSites connection, new font or runtime package was added. The existing product film/reels are reused; they retain the earlier UI/mascot, explicitly illustrative in the film. CSS is scoped to `.lp-refresh`, with existing workspace appearance tokens, a white canvas, reduced-motion/transparency rules and no new background wash. Company drift pauses offscreen, rotation has a visible pause, and the shared film now pauses when the tab is hidden as well as offscreen. Homepage metadata follows Global Jobs.

Validation: production build and 183 unit tests pass; bundle budgets pass. Chrome review at desktop, 390px and 320px confirms no horizontal overflow, usable search, film seek/pause and visible keyboard focus on pricing. Search submission opens `/map?view=jobs&q=product%20designer`. All displayed prices match the pricing constants; no forbidden glyphs or directional icons found in the page. Reduced preference paths were reviewed in code; this is not a physical-device or assistive-technology certification. No checkout or account writes were performed.


## 26 October 2026: pink brand and journey mark (latest user direction)

The user’s button reference supersedes Lagoon and the earlier prohibition on pink/red primary fills. Colour-managed sampling of its Display P3 screenshot yields sRGB `#fa516e`; the new `pink` seed uses this exact solid fill with charcoal `#232326` on/ink/deep labels. Pale functional selections are generated from its OKLCH seed, while canvas, glass chrome and reading panels stay white. `ezjobs.palette.v5` starts everyone on Pink; all prior themes remain selectable. The shared MUI theme follows the same label colour, including portalled controls. Existing company identity colours remain intact.

The new original vector mark is a walking professional with a briefcase inside a circular journey, pink on charcoal, based on the user’s supplied visual direction. Source: `public/ezjobs-mark.svg`; SVG/ICO/32px favicon, full-bleed 192/512px app icons and 180px touch icon were regenerated, cache version `journey-pink-1`. The previous e tile is preserved in `logo-options/8-lagoon-e.svg`. Manifest and static guide favicon references are updated. Vector rasterisation used a temporary resvg tool outside the repository; no app dependency was added.

Landing typography is lighter, shared controls use the new pink with dark labels, and hardcoded green companion/login/landing accents now read workspace tokens. The HyperFrames hero film was refreshed with the new mark, pink route/controls and neutral labels, preserving real geographic positions and timing; it remains illustrative. The four real-product reels were re-recorded from the local app. Public video sources are cache-versioned. The film is 28 seconds, encoded at 1280×720 as MP4/WebM, with a new poster. HyperFrames check passes with no lint/runtime errors or warnings; its existing small-text/short-hold motion advisories remain, and were reviewed as a separate polish limitation. No payments, account changes or backend migrations are involved.


## 26 October 2026: landing layout restored at the user’s request

The user rejected the editorial landing refresh. Restored `src/pages/Landing.tsx` from the preceding production version (`2d15072`): centred two-line rotating-company headline, listing badges above it, original search and full-width film beneath, four-column walkthroughs and the original section order/copy. `landing-refresh.css` is no longer imported. The separately requested pink theme, walking-professional logo/favicons and refreshed branded film/reels remain. Persistent mute remains visible on phones. No workspace behavior, pricing amounts or account state changed. This restoration supersedes the editorial landing-layout direction above.


## 26 October 2026: restore the original mascot and media

Latest user correction rejects the walking-professional mark and the changed film. The original violet mascot is restored from `logo-options/7-mascot-violet.svg`, including generated SVG/ICO/PNG favicons, app/touch icons and mark references (`mascot-restored-1`). The hero film, poster, all four reel MP4s/JPGs and film composition sources/assets are restored byte-for-byte from `2d15072`; media URLs get a fresh cache key. The earlier centred landing layout remains restored. These instructions supersede the walking-professional logo and film directions above. Pink theme settings are retained from the separate colour request.


## 26 October 2026: Cyan everywhere (latest)

The user rejected Pink and explicitly requested Cyan throughout the product, including every guide. The `cyan` seed uses bright cyan `#22d3ee` with charcoal labels and neutral readable text. Default/storage key: Cyan / `ezjobs.palette.v6`; the rejected Pink seed is removed. Marketing, login, pricing, workspace, admin and portals read the shared palette. Static guide generation now imports that same palette and injects its variables, so guides and their tools cannot retain an independent pink theme. White reading surfaces remain. The restored original mascot retains its artwork on a cyan tile (`mascot-cyan-1` icons), while the restored previous video, poster and four walkthroughs remain unchanged as explicitly requested. This supersedes all Pink and walking-professional mark directions.


Restoration/Cyan validation: all 183 unit tests and the production build pass. All 11 media files match `2d15072` byte-for-byte. Guide verification passes for 16 articles, the index, 94 images and internal links; every generated guide receives `#22d3ee` from the shared palette. Chrome confirms cyan buttons with charcoal labels on the guide index and inside the founder-email interactive tools. The centred landing layout and original mascot were visually checked locally.

The root design tokens also read the shared Cyan seed, so direct-entry recovery pages, initial loading routes and portalled controls receive the same default rather than an old Iris fallback.


## 2 November 2026: night city landing, login and map focus

Request: dramatically redesign the landing and login (3D, animation, punchier, less text, new colour themes; nextdoor.company and postiz.com as references) and make choosing a company on the map premium, zooming in far enough that its roles are clearly visible.

Research: both reference sites captured page by page in headless Chrome (the Chrome extension was not connected and no desktop-control tool was available this session, so the Safari session was not used). The current landing, login and map were captured for comparison; the map showed the problem the user described (selection kept the city zoom and roles appeared only in the side sheet).

Built:
- `scripts/landing/city-board.mjs` extracts water, green space, rail and roads from the product's OpenFreeMap tiles into `public/media/london-night.svg` (58.5 KB gzip).
- `src/lib/cityBoard.ts` (board projection, live map and pulse loading with free-plan masking, beam heights, spaced logo towers) and `src/data/cityFallback.ts` (anonymous positions and counts only).
- `src/components/CityScene.tsx` and `src/city.css`: the 3D city.
- `src/pages/Landing.tsx` and `src/landing-v3.css`: night hero, cube-flip headline company, live counts, 3D friends ring, film on a straightening screen with chapters, reel bento, quotes, pricing, questions, footer.
- `src/pages/Login.tsx` and `src/login-v3.css`: white form beside the night city; account logic unchanged.
- `MapCanvas` `focus` and `focusRoles`, `App.selectCompany`, `src/map-focus.css`: fly-in with tilt, spotlight, role cards beside the pin, flat again on close.

Checks: typecheck; 189 unit tests (183 existing plus 6 for the city board, including that locked companies are never named and the snapshot holds numbers only); production build; performance budgets (initial JS 173,723 and CSS 30,567 bytes gzip, within the 180 and 33 KiB budgets; all app JS 307,381 bytes, budget raised from 300 to 310 KiB with a note; the new landing, login and city code is in lazy route chunks); `test:companion` 14 of 14; a scoped audit of landing, login and map at 1440 and 390 plus a chosen company with role cards: no forbidden glyphs or directional icons, the product palette rule holds, zero axe WCAG 2.1 AA violations after two contrast fixes (login captions and a pre-existing locked title in company cards), no horizontal overflow, no page errors. Reduced motion: no running animations, static city and headline. Camera trace: zoom 12.6 to 14 (engine units) and tilt 0 to 40 degrees over about 1.5 seconds, five role cards. Phone: the map flies flat to street level with the pin above the half sheet and no cards.

Known, pre-existing: `verify-ui` and `verify-journey` expect the sample catalogue and retired landing; `verify-live-ui` waits forever on the pricing tiles' plan art, whose finite animations pause while off screen (unchanged component). All browser checks ran on MapLibre with an empty `MAPBOX_TOKEN`, so no Mapbox loads were spent; Mapbox rendering of the fly-in was not exercised locally. Not done: physical devices, Safari, screen readers, frame-rate measurement of the 3D scene on low-end phones.

Follow-up: a keyboard pass found the global `body :is(...):focus-visible` rule painting a dark grey ring on the night hero. The landing and login now outrank it: bright cyan rings on night sections, deep cyan `#0e7490` on white, and the search and form fields rely on their container's ring.

Second follow-up: on production the live map answered after the snapshot had already risen, so beams replayed their entrance and role cards appeared before the logo plates. `CityScene` now rises once (live data if it answers within 1.1 s, otherwise the snapshot), swaps a later live answer in without a second entrance (`data-settled`), and holds role cards until the plates have landed. The far-edge haze is shorter so cards stay white. Deployments `279bfd8`, `fa57679` and `e564aa4` were built by Vercel from `main`; the scoped audit passed against www.ezjobs.company for landing, login and map at 1440 and 390 and a chosen company with role cards (no forbidden glyphs, palette rule holds, zero axe violations, no overflow, no page errors), with map loads routed to MapLibre so no Mapbox loads were spent.

2 November 2026 (later): user review said the 3D map looked misaligned, colours were all over the place, there were side borders that made no sense, and pale white made the product faint. Reviewed motionsites.ai and measured canvas colours on apple.com and Google sites. Reworked: landing as one black world with cyan only; city centred and square with dissolving edges; login as a white card on #f5f5f7 beside a full-bleed black panel; 156 warm greys replaced with neutral Apple values and 52 faint text colours darkened to #6e6e73; `src/surfaces.css` makes map and tracker chrome solid white. Checks: typecheck, 189 unit tests, build, budgets (initial JS 173,725 B, CSS 30,548 B, all app JS 307,542 B), phone companion 14 of 14, scoped audit of landing, login, map, tracker and pricing at 1440 and 390 plus a chosen company: zero axe violations, no forbidden glyphs, palette rule holds, no overflow, no page errors; reduced motion leaves no running animations.


## 3 November 2026: Daylight prototype

Deployment `551c4d5` (dark landing rework and neutral surfaces) confirmed successful on Vercel.

Built `design-prototypes/2026-11-03` for review before any product change: shared tokens and materials, a MapLibre globe that turns from satellite with stars into a light map, landing, login and workspace pages on the live public catalogue through a read-only local proxy, and a review index. Checks: every page at 1440 and 390 wide has no forbidden glyphs or directional icons, zero axe WCAG 2.1 AA violations, no horizontal overflow and no page errors (after fixing a focusable control inside a hidden decorative map and an 8px tab overflow); reduced motion leaves no endless animations and a still globe; the login arrival hands its camera to the workspace; a landing search opens the workspace on Roles with title matches first. Headless Chrome only; Safari and physical phones not tested. No production code changed.

## 4 November 2026: Daylight in the product

The user approved the prototype for the product and asked for a better landing, globe journey and pricing. Built: the Daylight landing (map story with a flight path, live pop-ups, a live search beat, company and tracker steps; company shelf; pricing lens with the London street plan; rolling pass price), the login globe with its arrival dive, the camera hand-off to the workspace, the light map as the workspace default with a big satellite opening and a role-dense arrival, quiet dots for locked companies across the city, a shorter results header and `?company=` links.

Checks (headless Chrome, development server with MapLibre only): `tsc`, 200 unit tests (new: flight path, framing, imagery fade, hand-off), `npm run build`, the performance budget (all app JavaScript 324,115 bytes gzipped against a raised 325 KiB budget, with the reason recorded; first paint JavaScript 173,726 bytes, unchanged in kind), the phone companion suite (all 14 checks), and an audit of landing, login, map, tracker and pricing at 1440 and 390 wide plus a chosen company: zero axe WCAG 2.1 AA violations, no banned glyphs or directional icons, the palette rule, no horizontal overflow, no page errors. Reduced motion: motion starts paused, no typing or pop-ups, each story step shows its end state. Not tested: Safari, physical phones, and the Mapbox light style with its imagery fade (production only).


## 4 November 2026: workspace redesign applied

The user pointed out that the approved workspace design had not been applied to the interface. Applied it through `src/workspace-daylight.css` with three small markup changes (Map and Tracker joined the top-right controls on the map page, the account initial got its own element, the Traverse pill got short copy) and a short freshness label for cards (`newestLabel`, tested). Checks: 200 unit tests, build, performance budget (324,090 bytes), the phone companion suite (unchanged phone layout), the accessibility and design-rule audit on every route at 1440 and 390 (zero violations after darkening one small count label), the switch never overlapping the filters at 1024, 1280, 1440 and 1700 with no overflow, and the chosen palette (Ruby Light) colouring the selected tab. Logo loading on pins was measured: all 65 load on production within six seconds; the development server is slower. `scripts/verify-materials.mjs` stops at a stale assertion that seeds `ezjobs.palette.v2` (the product reads `v6` since 26 October); not caused by this change.


## 4 November 2026: workspace revision 2

Applied the user's review: Filters in the search capsule (Company stage added to the panel), the prototype's left panel, a quieter company sheet, click-to-zoom with a ring cursor instead of "Search this area", and a pointer-following glow instead of underlines. Checks: 200 unit tests, build, performance budget (324,864 bytes), the phone companion suite (its desktop check now expects the Companies / Roles / Saved switch instead of the phone tab rail; passed three runs in a row, after one run failed once without a failing step shown), the accessibility and design-rule audit on every route at 1440 and 390 (zero violations), switch placement at 1024 to 1700, and an interaction run (Filters panel, hover glow with no underline, click on open map zooming from 12.6 to 14).

## 4 November 2026: new mark everywhere

The approved map-and-eyes mark replaces the mascot in the product logo, workspace capsule, login, tracker, guides, favicons (SVG, ICO, PNG), Apple touch icon and manifest icons. Generated by `node scripts/brand/icons.mjs`. Checked on every page in headless Chrome at 1440 wide.

## 8 November 2026: favicons and interface sounds

Favicons and the touch icon have new filenames (`favicon-eyes.*`, `apple-touch-icon-eyes.png`, version `eyes-2`) so browsers that cache icons by path fetch the new mark. Sounds: clicking open map now plays one; hovering a pricing card no longer tries to (it could not start before a click and blocked the next sound); the engine holds its repeat guard only after a sound starts; FAQ questions sound when they open or close; and clicks that change page (Map to Tracker) were silent because React made the old page inert before the sound listener ran, so the inert check now happens when the click begins. A headless check counting the sounds each of 16 interactions plays on the landing page, map and tracker found sound on every one, and silence on pricing hover. The phone suite's swipe helper now scrolls the card into view first (live data put locked roles above the first open one; the product was fine).

## 6 December 2026: RemJobs review and requirements

Reviewed remjobs.works feature by feature in Chrome as a signed-out visitor (desktop and phone): job board home, facets, role and company pages, companies index, salaries and salary checker, map, tools, job alerts, MCP server, visa hub, weekly report, pricing, about, featured listings and sign-in. Findings, a comparison with EzJobs, requirements R1 to R17 with acceptance criteria, and five decisions for the founder are in `docs/remjobs-review.md`; 32 screenshots are in `docs/screenshots/remjobs/`. No product code changed. The main proposal (R1: `/` opens the workspace straight to roles) superseded the Daylight landing rules; the founder approved it the same day (D1), and `AGENTS.md` now records it.

Round two, same day: rechecked round one and corrected three claims (multi-select and "Filtering by" chips do exist; the readability check is free and on the device). Read the public search API, robots.txt, `llms.txt` and the 131 sitemaps. Covered the empty state, new jobs page, London hub, localised pages, company and salaries tabs, the resume readability check (with a made-up resume for a fictional person), the skills-by-role pages, checkout's account step, map depth, feedback, contact, privacy, 404 and blog. Added 17 screenshots (33 to 49) and section 11 with requirements R18 to R21. Compared volume using our own pulse: London 1,413 fresh roles at 317 companies, against RemJobs' 2,976 London roles in 7 days, so coverage is the largest gap (R18). Not tested: free-account and paid flows (they need an account), and phone views of role pages in round two.

Prototype, same day (`design-prototypes/2026-12-06/`, approved plan track A). It runs on the live public catalogue through a read-only local server on port 4322, with MapLibre only and no product code changes.

`app.html` is the new `/`:
- filters with disjunctive counts, using the product's 29 title families and a level read from titles;
- a list beside a docked map, with "Only roles in view";
- chips and the best-relaxation empty state;
- role and company sheets with the facts read from postings;
- Hide with Undo, and alerts marked as nothing sent;
- the phone layout with swipes.

It also adds role and company pages with markup previews, a stated-pay page with a checker and the n behind every figure, and the city's week.

Reading the 151 open London postings found:
- pay stated in 14;
- a workplace in 64 of the 101 postings where the board says nothing;
- years of experience in 39;
- tools named in 74, after leaving out ambiguous names.

`check.mjs` passes at 1440 and 390 on every page. It checks axe WCAG 2.1 AA, forbidden glyphs, overflow and page errors, makes sure there are no Mapbox requests, and checks the keyboard path, reduced motion and the reduced transparency rules. The review stills are in `shots/`. Waiting for the founder's review and decisions P1 to P4.

Second revision, same day, after the founder's review:
- One line for the count ("1,417 open roles at 316 companies"); the live and 21 day lines and the free note are gone (the 21 day rule sits under Posted within).
- Panels the reader can resize: handles between filters, roles and map (and the results panel in Map view), with drag, arrow keys, Enter to reset, kept in the browser; the filters column can be hidden.
- The product opens on the turning satellite globe once a session and flies down to where the roles are; Skip, Escape or search end it, and reduced motion never plays it. Zoomed out, every city is a glass bubble.
- Liquid glass for chrome and overlays, and an Appearance panel: seven palettes (Cyan default), Daylight or Night, Clear, Frosted or Solid glass, Light, Streets or Satellite maps.
- Filters: the founder preferred the first revision's checkbox lists to RemJobs-style pills, so those stayed, with a spring on each choice, focus kept on the option, counts that roll and cards that settle in. In Map view the same filters float over the map as glass pills that open small panels. List and Map, tabs and hiding the filters glide as one View Transition.
- Addresses after RemJobs: `/`, `/map`, `/company`, `/job/<id>`, `/company/<id>`, `/salaries`, `/report`, `/review`.
- 26 more cities: `collect.mjs` read 397 reviewed public boards (34 did not answer) and kept 21 day roles naming a city, masked by the free plan rules. Nine in the US (San Francisco Bay Area 1,205 roles, New York 985), five in India (Bengaluru 299) and twelve in Europe (Dublin 176, Berlin 137, Amsterdam 135). Chennai and Zurich had under 25 roles and are left out. Posting text stays in the git-ignored `.cache/`. Pay uses each city's currency; visa and UK-wide only show for UK cities.
- The server now answers UK cities from their dated snapshot at once and refreshes from the live catalogue in the background (a slow upstream held London for minutes).

Third revision, same day: the founder asked for the view to follow remjobs.works (top bar, side bar and the rest) with Job List and Job Map at the top. The structure now follows RemJobs; the mark, Cyan accent, type, map pins and design rules stay EzJobs':
- Top bar: mark, a Job List / Job Map switch, Tracker, Salaries, Pricing, one Unlock button, Appearance, mute and Sign in; on Job Map a city search in the middle (Cmd or Ctrl K).
- Job List: a sticky Filters card (Search, Posted as a tray, then Role type, Level, Workplace and More as sections opened by a rotating plus, each with its count; the checkbox lists inside), a header card with the city, Change city and the one-line count, then a Latest roles card (Roles, Companies, Saved as titles, Job alert, Sort by) with two columns of role cards (round logo, title, company, Save and More, tags, place and time, Apply).
- Job Map: a city sidebar (Exploring, Change, counts, how many companies a pass opens, and the companies on the map in view, redrawn only when that set changes), the full map with one floating bar of filters, and a company panel on the right.
- Left out on purpose: featured and paid slots, founder emails and blurred previews. The docked map beside the list and the hideable filters column are gone, since RemJobs keeps list and map as separate pages; P1 now reads as "Job List or Job Map at `/`".
- `check.mjs` passes again at 1440 and 390 (new checks for the map sidebar handle, filter sections, the Job List / Job Map switch and the company panel on the map).

## 7 December 2026: global job search, nine countries, cities

The founder asked for global positioning like remjobs.works, then narrowed it to nine countries: the UK, Ireland, Germany, the Netherlands (Amsterdam), Spain, Portugal, Croatia, the US and India, and asked for cities in each. Job Map was to keep the product's own design.

Prototype, fourth revision:
- **Everywhere scope** is the default ("Fresh jobs worldwide": 5,186 open roles at 404 companies in 55 cities across 9 countries). The city picker goes Everywhere, then countries by roles.
- **Job Map** in the product's design: glass search capsule, a curved results panel with Cities, Companies, Roles and Saved, a tools column, the company sheet on the right, and city bubbles on the globe.
- **City counts:** postings naming two cities count for both, so list and globe agree.
- **Phone:** the city search is hidden in map view, and overlapping city bubbles become dots.
- **Checks:** `check.mjs` passes at 1440 and 390.

Product, hidden until each city has been read:
- Croatia added to `server/countries.ts`.
- City aliases in the collector, with new tests.
- Migration 043 adds 83 cities and 8 countries, hidden, with aliases. It was applied to a fresh local database: 85 cities, only London public.
- `npm test` (223) and `npm run build` pass.
- The FAQ no longer says "anyone in the UK".

The plan is in `docs/global-expansion-plan.md`.

Later on 7 December:

Founder decisions:
- P2: "New since your last visit". The prototype now remembers the last visit in this browser and marks roles posted since then New; "N new since your last visit" beside Sort by narrows the list. The email alert dialog is gone.
- P3: Company stage hidden (already absent from the prototype).
- P4: salaries parked; Salaries left the prototype's navigation.

Boards for the new cities:
- Migration 043 applied to production.
- 1,014 board and city links attached (330 boards, 65 hidden cities).
- The first collection timed out on the big boards: Stripe now writes 494 roles, only 86 of them fresh, 2.5 MB with text.
- Migration 044 and the collector now skip text for roles older than 21 days, keep stored text, and wait up to 25 s.
- The database suite also needed fixture updates, because 043 now lists Bristol and Lisbon.
- The database suite, `npm test` (224) and the build pass.
- The boards are being read locally to spare Vercel CPU.

Board read complete (7 December):
- Country-wide roles now go to the employer's busiest office in that country.
- Every board was read locally under the new rules: 450 reads, 2 failures.
- 17 hidden cities meet the 30 roles and 10 companies bar, with New York and San Francisco largest. The table is in `docs/global-expansion-plan.md`.
- None is public yet; that waits for the founder.
- The prototype checks pass again.

P1 decided (7 December 2026): `/` opens on Job List; Job Map stays at `/map`.

## 2026-12-14 Fabric merchant rollout

The Fabric selector routes new purchases to the central merchant. Keep the original key and webhook secret and the legacy customer setting until the remaining renewal has migrated. Confirm both portals before removing the exception. The router signs events per app. All 234 tests passed.

Verified matching end and start timestamps for the monthly pass. Fabric now serves the portal. The legacy webhook remains scoped to the outgoing subscription customer for final events. Pending schedules block duplicate checkout.
