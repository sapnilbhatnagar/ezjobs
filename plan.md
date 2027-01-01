# EzJobs implementation plan

## 1 January 2027 · Catalogue space and visitor reporting

The 01:12 UTC publication included all six new jobs from the 01:07 snapshot. Keep the 440 MB intake limit and the regular 30-day cleanup. The one-off removal of old closed listings is complete. Check the available space before expanding feeds.

After the next ordinary Workable sweep, check that its private review file has advanced and compare the number of confirmations older than 36 hours against 56. Check Kuda again after an employer read. Keep the provider rates and read windows unchanged.

Keep the London company fallback test alongside the jobs view when changing map or public catalogue reads.

At each growth review, use the UTC report time when comparing consented visitors. Follow exact employer matches from the index build to their public previews and check that restricted applications stay private. Continue tracking both Google validations separately.

## 30 December 2026 · Indexing alert and catalogue intake

Track Google's validation of the 406 other 4xx examples and the single soft 404 separately from search performance. Keep unavailable jobs out of the index, preserve old filters and let the map finish its search before announcing results. Verify that the London list remains usable when only the anonymous browse cache answers. Use the [Cloudflare release checks](docs/operations.md) to verify the public preview and protected API on www.

Compare verified Googlebot and Bingbot failures in Admin with the dated indexing reports. Investigate HTTP 402 on public pages and recurring 503 responses separately from bulk crawler limits.

Keep the 440 MB threshold for new catalogue jobs. Normal polls resumed adding roles. Of the first 298 in the 23:07 UTC snapshot, 294 reached the next sitemap. Monitor the remaining space and 21-day inventory alongside the wider vacancy trial. Check ordinary and fresh sitemap versions again after the next UTC hour when a publication changes inventory.

## 30 December 2026 · Wider vacancy search coverage

The trial sitemap holds up to 5,000 free, recently confirmed employer previews. Compare the new `/job/` addresses ending in `-x` and twelve hexadecimal digits with catalogue vacancies at the January growth reviews. Check useful visits, coverage, crawl errors and Cloudflare capacity before expanding. Count search-engine indexing separately from published URLs.

Review the next scheduled Workable and Teamtailor results against the [feed baseline](docs/growth-plan.md). Verify the reviewed employers in Egypt, India, Kenya and Nigeria after publication. Count fresh listings by market after deduplication and expiry. Keep the existing provider rates, time limits and retry rules.

## 30 December 2026 · International search

Review the 24 [matched searches](docs/growth-plan.md) after 7, 14 and 30 full UTC days. Keep the earlier 16-page trial separate. Keep the weekly offer stable until enough visitors reach paid previews.

## 30 December 2026 · Weekly offer and search referrals

Compare consented locked previews, pass selections and completed checkouts by entry source after the 16:06 UTC release. Compare full weeks and report raw counts. Recheck the five newly linked collections in Bing alongside the original 16-page trial. Monitor old sitemap requests after the refreshed index was fetched.

## 30 December 2026 · Map entry and conversion

Compare the first full days after the map launch with earlier landing traffic. Measure how often a visitor opens a preview, sees a pass, chooses one and reaches checkout. Keep confirmed signups and billing separate from consented browser events.

## 28 December 2026 · Growth priorities

Prioritise search rankings, organic traffic and paid conversions. Keep Agent37 stopped until the team is ready to use its discoveries. Start with the [next session checklist](handover.md#28-december-2026--resume-here) and preserve the 16-page search trial while collecting a conversion baseline.

## 27 December 2026 · Search result trial

The 16 revised collections are live. The public pages, 21-day lists and structured data matched. Bing acknowledged all 16 on 28 December. Keep the existing daily monitoring sample unchanged.

Review the first complete week ending 3 January, then the fortnight ending 10 January. Compare by address, separately for Google and Bing, as set out in docs/growth-plan.md. Check that visits still lead to previews and employer links. Hold wider changes until the trial has enough impressions to assess.

## 27 December 2026 · Search and visitor reporting

Compare Bing’s latest index count with its previous dated count. Show clicks and impressions only for the days on which Bing supplied those figures. Track Cloudflare delivery failures separately from search performance and consented visits. Check a current listing, a closed listing and both sitemaps after a hosting change.

Use the EzJobs EU project for audience comparisons. Verify the UTC day boundaries, the Admin exclusion and the direct report link whenever the analytics integration changes. Test collection pages with either form of preview link and check indexing permission on the collection itself.

When checking the Admin overview, verify catalogue health separately from the analytics providers. Compare job IDs, employer counts and all fourteen dates in a single snapshot before changing how the health report finds eligible jobs. Exercise the maintained Job List data and the fallback used during a rebuild.

## 27 December 2026 · Production recovery

Check the job index and site together after a routing change. Verify a current vacancy, a closed job and the publication dates used by Bing. Compare the live sitemap addresses before and after deployment and recheck job links that returned a hosting error.

Cloudflare serves www and the apex redirect. Keep GitHub Actions publishing and Supabase collecting. Monitor both free Cloudflare request allowances over a full day and compare actual successful feed reads with HTTP receipts. Fabric handles all new billing with one restricted key. Compare the next genuine purchase or renewal against its signed event and the admin ledger. Restore the remaining reporting credentials and verify the first scheduled alert run.

## 26 December 2026 · Search access and eligibility

Keep the same public URLs and interface. Answer common eligibility questions on country and role lists, back the language guidance with a dated comparison and let readers check the employer’s words. Require worldwide evidence for a request to work from anywhere. Keep Directory totals on one 21-day window. Track search access, requests on behalf of people and visits separately. Compare two complete 14-day windows after release.

IndexNow accepted its first two notices eight minutes apart after the pause. Continue checking Bing’s independent allowance and the list refresh for the revised language guidance.

## 26 December 2026 · Search, alerts and application guides

Keep the existing screens. Carry a job seeker’s location, role, work pattern and exclusions into the search. Give weekly email readers the same rolling seven days. Use real job searches and an explicitly illustrative CV rewrite to connect public lists to the next step. Track index coverage and visits that open a job separately. The next check is the first Bing submission after its daily allowance resets.

## 26 December 2026 · Remote job checklist

Review the five pending university proposals individually. Check the weekly report for direct references to the guide, then compare Search Console clicks and job previews after a full reporting week. Bing has read all 36 static addresses. Check the guide’s individual index status after the next direct submission round.

## 26 December 2026 · Auto Apply and Bing delivery

Check the next Bing round for the 26 December Auto Apply revision. Compare verified Bingbot failures over full UTC days and monitor indexed pages separately. Keep application submission explicit and check both role-first and CV-first flows on release.

## 26 December 2026 · Bing and sitemap checks

Compare the next full UTC day of verified Bingbot failures with 25 December. Check the next direct submission round for successful static date reads and the daily workflow for mixed sitemap versions. Leave quotas unchanged.

## 25 December 2026 · Serving job pages throughout the day

1. Record live sitemap coverage, traffic by path, Worker requests, store reads and failed requests. Recheck at the end of a full UTC day after release. Count bulk reads separately from browser requests and verified search crawls.
2. Protect public navigation and search within the existing 86,512 page ceiling. Keep the guide and sitemap reserves, preserve expiry responses and check staggered upgrades. Deploy after an isolated Worker run and comparison against every live sitemap URL.
3. Pre-render public lists with the existing index renderer. Test asset-first routing with a real publish, including clean addresses, headers, unlisted routes, closed jobs and freshness. Expand only if replayed coverage warrants it and a failed refresh can safely fall back to live rendering.
4. Keep GitHub Actions for publishing. Keep both Cloudflare request budgets, Supabase and Vercel within free limits.

The 4,708-list pilot now covers all 30,825 current public lists. Keep the request guard because direct serving bypassed the Ahrefs redirect. Refresh after index publication and retry every four hours, including a public check on unchanged versions. Compare directory, vacancy and verified Bingbot failures in Admin across complete UTC dates. Target zero unexpected 429 and 503 responses on monitored pages and no expired copies. Track Worker requests separately from live page builds.

## 25 December 2026 · Bing crawl recovery

After the next crawl, compare the six-day sample of verified Bingbot failures with the prior sample. Examine the Tokyo list and the Oscar Health vacancy while each remains in the sitemap. Track the time of the last successful notification, errors and indexed pages separately. Keep the 100,000 free Worker requests and store operations under review.

## 25 December 2026 · Editorial references

Review the [six verified opportunities](docs/seo/earned-links.md) in order of usefulness to the reader. Check the source before any outreach. Verify published mentions on the day and compare the Monday report with consented referrals, job openings and search impressions.

## 25 December 2026 · Search coverage after the guide review

Measure the 27 published guides as a group and by landing page. Compare crawler access, indexed pages, impressions, clicks and consented visits that lead to a job. Check the Bing sitemap fetch date and its count separately from URL submission receipts. Recheck on 28 December and compare Google traffic on 5 January.

## 25 December 2026 · Follow-up after the code audit

The [source review](docs/audit-2026-12-25.md) covers the original 445 TypeScript and MJS files. Monitor Auto Apply as its own landing page. Compare search clicks, indexed pages and confirmed referrals against the [growth baseline](docs/growth-plan.md) after the reporting delay. Keep applicant details and form answers outside analytics.

## 25 December 2026 · Application coverage and search

Track impressions for the four new title comparisons alongside the associated job lists in Search Console and Bing. Keep the 28 December Bing and 5 January Google checks. Crawler access, notices and indexed pages are separate measures.

Before widening auto-apply, verify receipt on a consenting employer’s test board, including delivery of the attached CV and screening answers. Keep other forms on the employer’s site. A public Chrome Web Store listing would let people install the optional form filler without loading the unpacked folder.

## 23 December 2026 · Tech first

Compare the first two weeks of the tech view with the two before: searches, saves, passes and how often people choose All industries. If hardly anyone does, consider leaving other work out of what is sent to search engines, not out of the index.

Watch in Search Console and Bing whether pages ending in /tech earn impressions before adding more kinds of page. "Startup jobs" pages need a reliable sign that an employer is a startup, and there is none yet.

Older open jobs double the total. If they bring searches and saves, show the six-month total in the homepage text. If the index reaches its ceiling of 700,000 jobs, the oldest go first.

The free Vercel limit decides how much crawlers may read. Moving job pages to Cloudflare removes that limit and is the next step once the founder agrees.

## 23 December 2026 · Search visits and links

Links are the main gap: 26 sites link to EzJobs against 148 for RemJobs. Earn them through the launch listings, the weekly hiring report and the assistant connector. Never buy them. Next come three answer pages and a salary checker, because both answer questions people already type. The order of work is at the top of handover.md.

## 22 December 2026 · Launch dates

Next dates are in Admin, Launches. Check each listing on its date, record its link and compare referrals after seven days. Keep the Featured on row to six links and skip sites that give a free listing no counting link.

## 22 December 2026 · Remote lists by country

The lists cover 68 countries since 24 December 2026, with every member of the European Union. A country gets one only when at least three remote jobs name it. Grow them by finding employers who hire across regions, never by loosening what counts as open to a country.

## 22 December 2026 · Google Search Console OAuth

Use the Google OAuth client for Search Console performance. Keep the site-wide indexing snapshot separate. Confirm the last successful sync and any access warnings in Admin before comparing visitor and search totals.

## 22 December 2026 · Admin visitor and search reports

Use Admin Overview to compare consented visits with Google web search. Verify the restricted service account in Search Console when Google recognises its email. Continue recording site-wide indexing totals from Indexing, Pages.

## 22 December 2026 · Search pages after the correction

Watch Search Console and ChatGPT referrals before adding more page types. Keep addresses, robots rules and answer pages stable while they are measured. The order of work is at the top of handover.md.

## 22 December 2026 · After the job index

Finish real icons for the live list, watch CPU and request limits for a full day, then build one data page worth linking to. Keep new boards behind the reviewed list in scripts/index/approved.txt. The order of work and open decisions are at the top of handover.md.

## 21 December 2026 · Public assets

Keep prototype exports outside public. Run the public media duplicate check with npm run check:performance after building. Check existing URLs before retiring assets.

## 21 December 2026 · Job Maps and search

Keep the original world grid, progressive zoom and individual employer labels alongside job search and previews. Preserve the camera across comparisons. Use the same access checks, catalogue filters and public previews as Job List and the Directory. Keep pin counts distinct from country-wide roles. Compare changes in search impressions, landing pages and consented referrals against the December baseline after recrawling.

## 21 December 2026 · Protect the catalogue during expansion

Use the compact browse tables for plain searches, maps and freshness counts. Keep age, feed confirmation, enabled places and visibility live. Check cold responses separately from edge hits and saved copies. The acceptance targets remain one second on the four main lists, two during a collector pass and a full day without a failed list. A short sample cannot establish sustained performance.

Continue UK descriptions and reviewed Germany and Amsterdam boards only between healthy collector runs. Pause at the first slowdown or if space is tight. The current work does not depend on a paid upgrade. Keep an eye on Directory duration, free CPU usage and database size before considering more markets.

## Reddit invitations · 21 December 2026

Admin Marketing links to /admin#reddit for private thread replies, rules review, editable copy and comment permalinks. The Agent37 scan and duplicate local invitation schedule are paused. When scanning resumes, monitor invitation quality and overdue scans. The separate daily editorial task handles longer articles and outreach. Queue one suggestion per invitation via scripts/seo/editorial.ts with id thread-POSTID. Open the thread before approving and check community rules. Commercial API access is pending, with zero budget. No automated Reddit reads or publishing.

## 21 December 2026 · List failures and a small database server

Finish the SmartRecruiters descriptions, then measure the database again. The remaining collected employers are mostly outside technology in mainland Europe. Read their names before adding any, and keep the database below 450 MB.

Watch for X-EzJobs-Cache SAVED and catalogue_connection_failure over the next days.

Founder decision. The free database server is now the limit on both speed and catalogue size. A larger one, or a separate store, is needed before a further large increase. This replaces the earlier note to add SmartRecruiters and open the next cities, both done.

## 21 December 2026 · Daily marketing approvals

Check the 06:12 UTC search run and the local editorial task after its first morning. Review the time from suggestion to decision, actual publications, independently verified referring domains and consented visits by channel. Keep Reddit discovery in the native site unless commercial access is approved.

## 21 December 2026 · Marketing and search visibility

Review campaign results after 24 hours and seven days. Check the new UK study and Directory coverage in Google Search Console and Bing Webmaster Tools at 14 and 28 days. Compare referring domains, search clicks and consented conversions separately.

## 21 December 2026 · Repeatable job aggregator

Next, in order. Publish the daily plan from the scheduled sweep. New employers are linked to the cities already open. Roles elsewhere count for their country only, so attach offices for the next cities, then open those that pass the 30 role and 10 employer gate. None passes yet. Belfast had 43 roles and Birmingham 31 on 21 December, each from 3 employers. Add SmartRecruiters, which supports a country filter, then BambooHR and Pinpoint.

Founder decisions. Remove collector and cron logs older than seven days, which frees about 40 MB. Choose a larger store for growth beyond roughly 25,000 current roles. Decide whether clean technology boards may publish without a manual read.

## 21 December 2026 · Canary Wharf skyline

Completed the queued skyline work for the Map sidebar, Directory and Admin.

## 21 December 2026 · UK discovery shortlist

Review the next scheduled private discovery shortlist for GB titles and admissions. Preserve exact employer review, including commercial roles posted without technical keywords. Retry eight failed reads only on a later scan and hold repeated or unavailable destinations. Continue measuring added distinct URLs and net catalogue change separately.

## 21 December 2026 · Live regional Greenhouse collection

Monitor the Anduril regional pilot for changed detail volume, missing IDs, failures and stable repeat reads. Keep the directory and UK register screening independent of competitor feeds. Expand large tenants only after full versus regional comparison and capacity checks. The queued skyline follow-up remains below.

## 21 December 2026 · Incremental regional review

The bounded regional refresh prototype now exists. Keep the public registration guard until a production worker can guarantee complete reconciliation, revalidate applications and handle failures without closing valid roles. Check multiple complete snapshots before withdrawal. Measure weekly eligible coverage by employer.

Queued design follow-up after aggregation work. Replace the castle behind the Job Maps left pane, Directory and Admin with the same faint, level Canary Wharf skyline as Job List and Tracker. Leave map content and controls clear.

## 21 December 2026 · Large employer discovery

For oversized employers, use the official metadata feed to track the complete set of live posting IDs and original publication dates. Hydrate changed eligible descriptions in bounded batches off the request path. Group location variants by employer requisition, retain genuine separate openings and reconcile closures only from complete reads. Verify refresh and withdrawal before enabling public ingestion. Keep UK priority and measure weekly yield.

## 21 December 2026 · UK employer review and first visit

Track the 70 newly verified UK feeds through their next refresh. Keep the 44 held boards out of publication until the blocking evidence changes. Prioritise mixed-role locations and repeated ads for finer filtering. Retry the rate-limited provider after cooldown. Review new boards against the live registry before counting additions.

## 21 December 2026 · Autonomous UK discovery and regional collection

Track automatic UK admissions separately from earlier manual reviews. Watch provider failures, capacity and the ratio of verified technical roles to candidate boards. New employer identities require review. Discovery must run without competitor lists. Investigate new official provider support from measured misses and avoid widening ambiguous geography.

## 21 December 2026 · Technical roles in team filters

Use the corrected Engineering filter when comparing UK technical coverage. Preserve source dates, separate team corrections from new jobs and inspect scheduled collection retries before expanding Workable again.

## 21 December 2026 · UK employer coverage and technology discovery

Recheck the deferred Workable leads including Appvia after backoff. Review upcoming UK employers by current UK technical vacancies and geographic gaps. Check corporate aliases and recycled titles before approving more hiring systems. Audit Workday and SmartRecruiters description coverage separately.

## 20 December 2026 · Reviewed UK regional feeds

Review the next UK discovery results against the live registry. Measure database latency around the half hour and confirm repeat reads on the US instance. Continue separating discovered board counts from published roles. Avoid widening location labels to resolve low regional volumes.

## 20 December 2026 · UK employer discovery

Prioritise UK employers across all four nations. Review the highest-yield unregistered boards before considering European expansion. Compare published URL gains with discovery counts and recheck the remaining prepaid balance before exhaustion.

## 20 December 2026 · Agent37 trial and London coverage

Continue reviewing the remaining 34 boards against official careers pages. Measure unique eligible roles and incremental storage before enabling more feeds. Compare sustained conditional reads and failures with Edge before moving any scheduled work to Agent37.

## 20 December 2026 · Extended search

Measure previews, application link visits, dead links and checkout starts by age and market before widening beyond 45 days. Compare 21-day inventory separately. Keep paid hosting and any Agent37 trial pending explicit approval.

## 20 December 2026 · Check discovery and referral outcomes

Review Google page indexing and job results after retrieval, Bing site and AI coverage and consented Claude and ChatGPT referrals. Use docs/search-and-scale.md to compare recent inventory and source yield on the same dates. Keep existing 21-day policy and payment access. The next engineering step before 60k is bounded collection and sitemap reads from one versioned publication. Do not enable unsupervised imports or new paid services.


## 20 December 2026 · Compare editorial and Directory outcomes

The Search pages report is in place. Use a full attribution window and page-level webmaster data before consolidating guides. Recheck Google Search Console when Safari can reach it. Compare the guide queries, referral evidence and preview activity, then retain, improve or redirect each page according to its purpose. No external submission has been sent.


## 20 December 2026 · Review the new About and guide entry paths

Check the production static article, canonical URL and video range delivery after deployment. Measure consented guide entries that lead to real previews and checkouts alongside Search Console and Bing impressions and clicks. Keep useful evergreen pages. Consolidate overlapping pages only where there is a matching live destination and evidence supports it. Prioritise inventory-backed collections for new search pages. Continue monitoring real network latency and team CPU before another collection increase.


## 20 December 2026 · Network resilience and public discovery

Check real regional timing samples when available. Preserve the city list, world outline and role links under external outages. Track fallback frequency and Vercel consumption before changing timings again. Keep the 16 static guide URLs and hub while organic contribution is unproven. Compare guide-level queries and job discovery before pruning. Prioritise the About walkthroughs before further scaling. Phone UI stays deferred.


## 20 December 2026 · Verify the protected report in the browser

After the database comparison and migration 113, recheck Cities through the confirmed administrator session. Keep the report read-only during checks. Check keyboard selection and live deployment parity on the production alias. The next bundle work should recover headroom in the combined JavaScript budget. Avoid periodic full-report reads and keep the existing collection cadence.


## 20 December 2026 · Desktop quality ahead of the next expansion

Verify the connected deployment, public data parity, admin navigation and production Directory latency. Track real user performance separately from local Safari timings. The application bundle is close to the existing combined budget. Prioritise removal of unused code before adding more dependencies. Keep mobile and further supply expansion deferred for this quality pass. The prior infrastructure, coverage and employer review gates remain in effect when scaling resumes.


## 20 December 2026 · Desktop rollout and next scale gate

Recheck coverage after the next discovery refresh. Benchmark versioned Directory page reads against the current 9.19 MB cold 50k fixture, including counts, expiry and canonical links. Keep full descriptions and permission checks separate from lightweight discovery records. Validate a small reviewed employer cohort against storage and CPU before increasing cadence. Local radius filters currently run on loaded job pages. Test a bounded server-side radius query before promising full distance coverage.


## 20 December 2026 · Preserve the 10,000 floor

Check expiry, new arrivals, failed boards, storage and daily rolling CPU before growing beyond 661 enabled feeds. Use the reviewed employer intake without offices where appropriate. Verify coverage at two cycles and 48 hours. The 10:20 index compared with the 14:27 catalogue had 3,490 unmatched URLs. Recompute after the next index run. Prioritise fresh, unique and professional matches with explicit country evidence. Keep new polling sources on hold while CPU remains close to the free limit.


## 20 December 2026 · Next scaling constraint

The 50,000-role Directory fixture returned all 50,000 IDs once. It transferred 9,188,205 uncompressed bytes locally across five parts. Only 10,071 bytes were the first 60 raw tuples. Test bounded page reads with versioned collection counts and navigation metadata before scaling production towards 50,000. Maintain expiry, cross-links and sitemap consistency. The full local fixture including 1,000,000 applications already occupied 486 MB. Production capacity remains unproven.


## 20 December 2026 · Inventory after quality review

Keep measuring the 21-day floor and closure lag. With 10,152 listings, the next supply decision depends on rolling CPU, successful collection cycles, storage and the cost of rebuilding and serving multiple Directory parts. Recheck the 37 employer leads before any approval.


## 20 December 2026 · After the first inventory milestone

Maintain 10,000 through daily expiry and check board and label quality. Measure cold Directory responses after the versioned cache lands. Validate sustained CPU and database growth before new feed intake. The next capacity test is 50,000 using compact indexes and separate protected details. Confirm independent payments separately. A non-admin subscription alone does not establish customer independence.


## 20 December 2026 · Roll out reviewed regions

Verify direct official board snapshots, label precision and application pages. Publish bounded cohorts only on existing enabled boards. Recheck live URL uniqueness, public counts, response times and free storage before growing further.


## 20 December 2026 · Billing follow-up

Verify the next genuine paid invoice and renewal in Stripe and Admin. Keep the original merchant configuration until legacy renewals are confirmed migrated. Any future EzPost relaunch needs an independent endpoint.

## 20 December 2026 · Resume after the founder's checkpoint

Dallas, Houston, Miami and Phoenix are complete. Next work in priority order.

1. Recheck Supabase storage and egress, Vercel rolling CPU and signed Edge receipts. Keep Vercel feed growth paused while CPU remains near the limit.
2. Exclude explicit future openings, recruitment pipelines and manual field installation titles in both the shared and SQL rules. Test that data pipeline engineering and IT support stay eligible. Audit the 37 new employer candidates before any activation.
3. Quantify the current location gap using a fresh approved-board snapshot. Design country and worldwide results that can retain exact employer labels without assigning another city's office. Verify city and area exclusions, Map, Directory, job details, Tracker and paid access before publication.
4. Measure cold Directory time during ingestion. Reduce the cost of reading the full snapshot and confirm sitemap coverage before growing past a 12,000-row page. Continue towards 10,000 real fresh roles, then 50,000.

## 20 December 2026 · Next supply checks

Monitor duplicate groups, current public counts and collector timing after the operator changes. Continue Dallas and Houston with previously reviewed employer links. Check current application URLs and avoid counting a multi-location listing more than once.

## 20 December 2026 · Feed detail and deduplication

Keep original job IDs available from existing links and saved records. Consolidate true repeats in discovery only. Recheck Edinburgh after the full description repair. Further optimise cold Directory misses under ingestion and evaluate verified employer leads against current capacity.

## 20 December 2026 · After direct public reads

Verify the new Directory execution plan during scheduled ingestion and check cache misses against the original signed-in flow. Continue expanding vetted city matches in the US and UK, review high-yield employer leads and monitor free plan usage. The rolling Vercel CPU reading remains near 95%.

## 20 December 2026 · Measured expansion

Check Directory under ingestion. Prioritise reviewed locations on boards already in rotation and keep unsupported or thin markets private. Monitor 21-day turnover, duplicates, Edge consumption and DB storage between batches. Use the live catalogue for public counts.

## 20 December 2026 · After storage recovery

Keep the recent job vector index and the historical company search fallback. Preserve the 21-day window. Track size after regular polling and only admit reviewed supply within the CPU and database reserve. Monitor the scheduled collector in Admin Operations, including the next changed-board run. Recheck Directory tail latency during collection.

## 20 December 2026 · Collection follow-up

Watch the five-minute Edge route, missing responses, fallback counts, successful changed boards and late polls. Keep 24 boards per Edge run, with a 48-board rollback every ten minutes. Recheck CPU, database and egress before opening intake. Inspect search storage without dropping job details or changing search matches.

## 19 December 2026 · Directory batch and ingestion headroom

Verify p95 and failures of cold directory pages and detail pages across multiple ingestion windows. Keep the 12,000-row cursor test, 60,000 snapshot bound, pressure checks and public role scope.

## 19 December 2026 · Seven-provider discovery rotation

Check recent discovery outcomes and source freshness, then investigate the most promising supported boards. Keep the seven-provider limit and review requirement. Resolve capacity before public expansion.

## 19 December 2026 · Cloudflare public reads and feed CPU

Watch the Cloudflare Worker and origin fallback, measure actual team CPU over a comparable window and restore storage headroom. Review the 119 shortlisted boards before any registration. Filtered and paid calls must stay off the shared cache.

## 19 December 2026 · Five-provider employer discovery

Monitor the four daily discovery runs, review shortlisted boards in private storage and measure per-provider outcomes before increasing concurrency. Keep discovery, verified boards and public roles distinct.

## 19 December 2026 · Standalone Tracker and admin filters

Keep List and Board independent of any map request. Check desktop navigation and the Job Sources dropdown on production.

## 19 December 2026 · Admin report loading and catalogue checks

Check foreground Safari after rollout. Validate cold Directory latency over multiple scheduled batches. Continue the quality and capacity checks below before increasing public volume.

## 19 December 2026 · Frontline title variants

The current public count is 8,527, leaving 1,473 to 10,000. Review the revised set of 3,959 unmatched candidate URLs with country evidence, including title and location checks. These are not necessarily unique jobs.

## 19 December 2026 · Verified professional index and CPU reserve

Review the 94 shortlisted boards and audit the 3,995 country-matched candidate URLs absent from public records. Check role scope, duplicates, location precision, current opening status and employer identity. Measure actual CPU and poll delays after 091 before increasing public load. The 8,528 public jobs leave a gap of 1,472 to the first milestone.

## 19 December 2026 · Professional roles across all industries

The default is professional roles in any industry. Retain non-engineering teams. Exclude known manual and frontline work by title without disabling an employer to filter one role. Review ambiguous titles and geographic evidence before expansion. Monitor the two offset workflows separately, verify partial runs and continue towards 10,000 genuinely eligible jobs.

## 19 December 2026 · Rotating technical employer discovery

Prioritise role fit over raw board size. Review the new discovery shortlist for employer identity, posting quality and location evidence before onboarding. Measure 7-day roles separately from all open listings. Resolve the remaining country gaps conservatively and do not label private candidates as live.

## 19 December 2026 · Worldwide index and quality correction

Pause indiscriminate feed onboarding. Use the worldwide index to measure true gaps after source-date, role relevance and identity checks. Keep the existing 21-day public eligibility, application entitlements and excluded markets intact while reviewing coverage. Address ambiguous locations and syndication before publishing new regions. No payment method or infrastructure upgrade.

## 19 December 2026 · Reviewed board expansion and sitemap verification

Bulk collector and shared navigation are live. Continue towards 10,000 eligible roles and 10 independent paying customers. Re-measure database headroom, free CPU and scheduler lag before another wave. Prioritise verified employer inventory and previously missed regions. Keep 30 fresh roles from at least 10 employers for new market publication. Preserve the review gate and 21-day limits. Continue checking all sitemap shards and cold Directory latency through scheduled ingestion.

## 19 December 2026 · Directory follows Job Tracker

Keep the Directory link fourth. Retain the crawlable market and role hierarchy, canonical paths, public previews and sitemaps. Monitor search visibility separately from link checks.

## 19 December 2026 · Free storage recovery and six verified boards

Measure actual database growth after 24 and 48 hours. Monitor the six 084 feeds and indexed coverage, check cold exact phrases and Directory reads under scheduled ingestion. Keep a reserve for refreshes and index maintenance. Re-evaluate at 450 MB. Plan a new partial-index floor before it becomes expensive to build both indexes together. Do not replace the current access or billing database to save on a single index.

## 19 December 2026 · City and employer map, dotted identity and regional feed screening

Monitor map and Directory latency through scheduled ingestion. Revisit the storage threshold before enabling more sources. Prioritise Checkout.com, Saronic and Apex after company, role and city review. Use the desktop materials run while mobile development is deferred. The full check reports homepage overflow at 390px. Keep the 21-day rule and saved history intact.

## 19 December 2026 · Search release performance and capacity

Assess equivalent full-text search on an isolated database with an expression index in place of duplicate stored vectors. Measure query plans, latency, write cost, migration space and recovery before deciding. Preserve historical jobs, applications and saves.

## 19 December 2026 · Worldwide map and job search

Review screened board locations against public employer postings after storage headroom recovers. Require city and country evidence and deduplicate cross-postings before linking sources. Measure worldwide city selection and employer filtering. Check reliable annual pay coverage before offering a minimum salary filter.

## 19 December 2026 · Remote teams and hybrid cities

Review 7 pilot pages for impressions, clicks, previews and checkout outcomes after indexing. Keep the public city threshold at 30 qualifying jobs, 10 employers and a 20-role location review. Capacity work must preserve history and account data.

## 19 December 2026 · Admin reporting and visual refresh

Verify the release in Safari. Keep inflows distinct from net revenue and independent customer count. Capacity at the pre-release reading was 482,981,555 bytes. Check storage before adding sources and focus on discovery for existing eligible jobs.

## 19 December 2026 · Cold reads and source review

Hold new imports at current database usage. Profile the cost of the timestamped Directory batch under CPU contention. Compare cold results with the same snapshot and check all eligibility, ordering and pagination invariants before changing the query. SpaceXSI requires program-specific ingestion and employer identity review. Never import the entire SpaceX feed as xAI.

## 19 December 2026 · Directory diagnostics and verified receipts

Collect more cold Directory observations with the new delivery labels. Guard against counting edge hits or shared function snapshots as cold. Two ingestion windows passed on mixed requests with a 1.20 s maximum. Two invoices matched live Stripe, next check the scheduled migration and future renewal separately. Monitor the three remaining feed failures without accepting incomplete responses.

## 19 December 2026 · Report reliability and invoice checks

Track partial report failures separately from zero traffic. Compare the latest recorded payments with Stripe on demand. Continue monitoring Directory reads during ingestion. The 15:20 sample passed but the 15:10 London Design 503 prevents claiming sustained latency. Google coverage remains processing. Recheck search console results at the 14 and 28 day checkpoints.

## 19 December 2026 · Admin workspace

Use live overview and per-channel views for acquisition monitoring. Keep manual history in these documents. Recheck board retries and database headroom before expansion. Collect cold Directory observations across ingestion, confirm console coverage, and reconcile live invoice data against Stripe. The Reddit drafts remain pending approval.

## 18 December 2026 · Growth monitor

The Growth monitor now checks the five search pages and reads consented Reddit and ChatGPT traffic. Continue source repairs, capacity checks, search indexing reviews and paid reconciliation. Update the campaign record after any approved external publication.

## 18 December 2026 · Directory and catalogue query plans

Keep collecting cold samples across ingestion cycles before declaring p95 under two seconds. Continue the source observation period and verify remaining public board options.

## 18 December 2026 · Directory payload and board confirmations

Check cold Directory p95 with the smaller response. Continue checking the three unavailable providers without changing freshness or bypassing access controls.

## 18 December 2026 · City reads and feed recovery

Follow the next scheduled confirmations for Zable, Speechmatics and GetYourGuide. Five boards remain under review. Measure the remaining cold Directory cost in the timestamped job batch.

## 18 December 2026 · Ingestion and Directory reliability

Measure scheduled write reduction after migration 068 and check cold Directory latency during ingestion. Track fallback frequency separately from successful fresh reads.

## 18 December 2026 · Recovery checkpoint

Production search, Auth, Directory and sitemaps returned 200. Run the next scheduled confirmations and record the 48-hour observation. Repair the eight failing feeds only after matching their public careers pages to a complete provider response. Cold Directory and catalogue latency should stay below two seconds under ordinary ingestion. The five existing search pages pass the current sitemap and crawl checks. Review them at 14 and 28 days.

## 17 December 2026 · Source repairs and checkout return

Recheck cold reads under the ordinary cron schedule, investigate remaining 404 providers and review fresh employer candidates as capacity permits. Verify the conversion cohort over genuine billing cycles.

## 17 December 2026 · Search pilot and maintenance

Compare the five canonical search collections at 14 and 28 days. Follow up the paid-through baseline using Stripe directly when live read access is available. Keep source growth on hold during recovery.

## 17 December 2026 · Recovery and laptop navigation

Monitor overdue sources and updates that avoid index writes after 064. Hold the next board wave pending storage headroom, backlog recovery and the observation window.

## 17 December 2026 · Database outage

Verify recovery across public reads, Auth and scheduled imports. Profile heavy reads and writes before adding sources.

## 17 December 2026 · Search and page loading

Finish laptop usability and performance before any mobile redesign. Run the bounded ChatGPT search pilot in [the growth plan](docs/growth-plan.md) before scaling collection pages.

## 17 December 2026 · Growth execution

Verify multi-country role coverage during the normal refresh cycle. Continue tracking one worldwide job per source identity.

[Accelerated plan](docs/growth-plan.md). The 15–29 hour estimate covers active engineering. Run the checkout audit and saved-search preview while the first 15 new boards complete their observation period. Hold further imports until freshness and capacity checks pass.

## 17 December 2026 · Growth planning

The [growth plan](docs/growth-plan.md) sequences the first six weeks, with later expansion gated on freshness, demand and capacity. Planning only.

## 17 December 2026 · Search verification

Verify the www URL prefix in both search consoles and check both sitemaps.

## 17 December 2026 · Persistent navigation

Keep the same toolbar mounted between Jobs, Directory, collection and job detail views, including Back. Preserve server HTML for external links and search crawlers.

## 17 December 2026 · Directory navigation and favicon

Use the Jobs header on Directory, collection and role pages. Keep the public HTML readable before JavaScript loads. Check desktop, phone and keyboard navigation plus SVG, PNG and ICO delivery.

Handle temporary directory failures without leaving visitors on a plain error page.

## 16 December 2026 · Cyan identity, navigation and latency

Recheck real user page and search latency at the 75th and 95th percentiles as volume grows. Track first and repeat visits separately. The next capacity decision remains the 10,000 fresh job milestone.

## 16 December 2026 · Growth and freshness

Keep the 21-day catalogue. The next milestone is 10,000 fresh roles. Before further employer batches measure database space, egress, collection latency and Vercel CPU. Before 12,000 roles, partition directory reads and sitemaps, page the search index, move ingestion to a dedicated worker queue and load test. Track seven-day volume, stale links, search impressions and application clicks separately. Preserve the 100,000-user capacity target as a test goal.

## 16 December 2026 · Search discovery

Public job and collection pages use one server renderer. Keep the rollout measurable. Compare Search Console and Bing Webmaster Tools coverage, visits and weekly pass starts weekly against the first 28 days. Split consented PostHog page views by source and by directory, detail or app. Keep crawler requests, referrals and payments separate. Check Supabase egress and Vercel CPU before expanding the 12,000-job directory limit. Shard the feed before raising it.

## 16 December 2026 · Global discovery

The second wave brings the catalogue to 24 cities in 13 countries. Search now returns posted and workplace counts. Next, extend counts to title families, verify international annual salary extraction before comparing pay across currencies, and add indexable location pages. Keep the 21-day limit, licence wording, free access rules and 30-role, 10-employer city gate. Check the team CPU allowance and database headroom before another expansion.

## 7 December 2026: straight to roles, shipped (C1)

Done: `/` is the Job List, `/about` the landing, `/map` and `/tracker` unchanged, 19 public cities. Next, in order: C2 facets with counts (`ezjobs_facets`, one invocation with the first page); C3 role detail facts and Hide; pay extraction in Postgres (B) before any pay filter or salaries page (P4 parked); Croatia and the near-miss cities (Belfast, Edinburgh, Birmingham, Madrid, Phoenix, Raleigh) when they reach 30 roles from 10 companies; rewrite `verify-journey.mjs` for the new routes. Check Vercel CPU after each wave of cities.

## 26 November 2026 · Vercel Web Analytics and phone sign-in

Collect consented page views on the app and static guides through Vercel Web Analytics. Use the same route allowlist and analytics choice as PostHog. Keep a visible Log in / Sign up action beside Explore jobs in the landing navigation for guests. Verify the account flow at phone widths and page-view delivery on the production domain.

## 8 November 2026: visitor analytics

Add consent-gated PostHog on the free EU project, with exact product event names, a strict privacy allowlist, account ID linkage, verified Stripe conversion/cancellation events and `/privacy`. Preserve the current white, black and cyan design, prices and map behaviour. Include static guide visitors. Migration 038 and production environment configuration are applied; unit/database/SEO checks pass. All nine browser acceptance checks pass locally, and real EU ingestion and anonymous/account profile merging are confirmed in PostHog. Released to https://www.ezjobs.company and verified with all ten live browser checks, real EU ingestion, account linkage and consent rejection. The 16 production guide pages and links also pass. See [analytics operation](docs/analytics.md).

Current phase, 18 October 2026: the user approved the real product build. Dedicated Supabase migrations, live London aggregation, accounts and private sync are implemented; release verification is in progress. Historical prototype gates below are superseded. See docs/production-build-status.md and handover.md for current operation.

## Historical prototype plan

1. Inspect NextDoor.Company's public experience and NextMove's geo module. Record observed patterns and reuse boundaries.
2. Build a standalone frontend using React, TypeScript and Material UI. Reuse NextMove's pure geographic projection, tile configuration and screen-space clustering. Keep backend modules and credentials out of this project.
3. Create a map-first workspace: company pins, linked results, location and role search, filters, job details and local saved jobs. Start with a curated, explicitly fictional hiring dataset.
4. Apply Apple's clarity and hierarchy principles and Material's controls, focus states, dialogs and spacing. Verify desktop and small-screen behavior in a browser.
5. Run type, build and geographic checks; exercise the complete discovery flow. Push the prototype to the requested GitHub repository and verify its Vercel deployment.
6. Present the working prototype for UI review. Wait for the user's go-ahead before backend development.

## Review boundary

The deliverable at this stage is an interactive UI prototype. Live job ingestion, accounts, server persistence and application submission require approval after this review.

## Execution status

The initial prototype completed steps 1–5. The UI rework below supersedes its visual direction. Step 6 remains the review gate: the interactive prototype is available at https://ezjobs-woad.vercel.app. Backend development awaits the user's approval.

## UI rework requested by the user

The user rejected the first visual direction as generic and asked for a premium glass treatment grounded in Apple, Material UI and NextDoor.Company.

1. Replace the page-style shell with a full-screen map and floating navigation, search and filter controls.
2. Replace the opaque sage sidebar and serif hero with a compact glass results panel, clear system typography and stronger company identities.
3. Define actual translucent materials: backdrop blur, saturation, layered highlights, subtle borders and distinct elevation. Apply these consistently to panels, MUI menus, dialogs and map controls.
4. Preserve all working discovery and saved-job flows. Make company details a coherent glass inspector with clear job actions.
5. Inspect the redesigned screens at desktop, laptop and phone widths, verify interactions and accessibility, then push and deploy for another UI review.

Backend development remains out of scope until the revised prototype is approved.

## Discovery UX refinement

1. Enforce the user's explicit symbol rules across copy, controls, map affordances and library defaults.
2. Add a direct jobs view alongside companies. Make the saved collection show individual roles and help users find saves in another city.
3. Make active filters and map-area scope visible and removable. Keep search context in the URL across refreshes.
4. Add undo for save/remove actions and improve inspector focus, Escape dismissal and selection-to-list synchronization.
5. Verify the new workflows, symbol rules, accessibility and rendered desktop/phone screens. Deploy the refined prototype for review.

All five refinement steps are complete and verified locally and in production. The UI review gate remains open; backend development has not started.

## NomadTable inspiration and companion experience

1. Review NomadTable's public website, interactive activity popout and official store screenshots. Record observed colour, map, card and motion patterns with sources and limits.
2. Introduce a coral and blush accent family within the existing glass hierarchy. Add restrained spring entrances for map pins, inspectors and role previews, plus tactile save feedback. Preserve reduced-motion and reduced-transparency support.
3. Add persisted role priorities to the shortlist, with clear labels and filtering. Prioritising an unsaved role also saves it.
4. Refine the phone prototype around map search, jobs, filters and shortlist prioritisation. Provide a real shortlist snapshot link that can be imported on the web; keep cross-device account sync and native binaries for the later backend/app phase.
5. Verify priority persistence, safe shortlist imports, keyboard access, animation preferences, responsive layouts and existing discovery flows. Push the revision and verify its Vercel deployment.

All five steps are complete. The revised frontend is deployed and verified in production, with screenshots and reference evidence retained. Native apps and backend development remain pending the next phase and UI approval.

## Favicon follow-up

Use the product's coral map-pin mark for the browser icon. Version the SVG URL to refresh cached icons, add PNG/ICO compatibility and an Apple touch icon, then build and verify the published assets.

Implemented with distinct coral icon filenames plus root ICO compatibility. Build and export checks pass; published assets are checked against their source bytes.

## Full journey prototype: London launch

1. Review NomadTable and NextDoor landing-page structure, and read NextMove's approval, tracker and application workspace implementation without changing its repository or accessing credentials.
2. Build a public landing page at `/`, a login design at `/login`, discovery at `/map` and a prioritised tracker at `/tracker`. Use the coral, warm glass, system typography and explicit symbol rules throughout. Keep existing map links and shortlist imports working.
3. Share shortlist, priorities and application state across routes. A Top pick / Prioritise for application action creates one tracker record per role. Changing a rank never deletes an application. Importing priorities follows the same rule.
4. Create a reusable JD view with job-level source URLs. Add a small public London posting snapshot with actual posting links and authored summaries. Keep fictional fixtures labelled; do not invent an application endpoint or silently mark outbound visits as applied.
5. Adapt NextMove's list-first tracker and board/stage model into EzJobs. Include explicit stage changes, next steps, dates, notes, activity history, filters and empty-state recovery, persisted locally for this prototype. Add an optional, clearly labelled example tracker for UI review.
6. Make London the launch geography. Present other cities as expansion previews. Preserve the phone companion's discovery/prioritisation focus and provide a clear route to the web tracker.
7. Document a production architecture for a million-user goal: separate public catalogue from private per-user workflow, indexed geography, bounded queries and clustering, async ingestion, stable ATS identity and deduplication, tenant isolation, authentication, observability and staged load tests. Do not claim the static prototype has been load tested or implements these services.
8. Verify the complete landing/login/map/JD/prioritise/tracker/application journey, persistence, source links, keyboard access, symbol rules, accessibility and desktop/phone layouts. Push all code and docs, verify Vercel and retain review screenshots.

Backend production work and native binaries remain outside this prototype phase. Browser-local state is a review implementation, not the production storage plan.

## Brighter editorial and motion rework after user feedback

The user found the first full-journey design too plain and too heavily influenced by NomadTable. Rework before publication:

1. Use a white/ink/blue Apple and Google-inspired foundation, with coral brand identity and distinct lime, violet and amber accents. Keep real glass materials and legible contrast.
2. Bring the product into the first viewport with a split editorial hero and an interactive animated opportunity scene: drifting company identities, changing role popouts, spatial map geometry and a visible pause control. Support reduced motion and offscreen pausing.
3. Make role/company motion carry discovery meaning. Provide real role deep links and manual category selection. Add scroll reveals, tactile controls and stage movement feedback without interfering with tasks.
4. Enrich login with the same scene and stronger form materials; improve interior colour separation, readable typography, map/tracker navigation and phone shortlist space.
5. Verify motion/pause/reduced-motion behaviour, navigation, complete application flow, contrast, responsive layouts and the existing map regression suite. Publish only after these pass.

The full-journey and brighter editorial/motion frontend implementation is complete locally. Build, 50 unit tests and both browser suites pass across 31 audited UI states. The release still requires live deployment verification. Backend, authentication, account sync and native binaries remain subsequent phases behind UI approval.

Live deployment verification is complete. Both browser suites pass against the public production URL, all four routes serve the current build, and review screenshots and audit results are retained. The requested frontend expansion and motion rework are delivered. The next backend/native phase remains subject to UI approval.

## Immersive landing redesign after the 17 October review

The user rejected the split hero, generic blue and the three pastel feature cards. This supersedes the prior landing colour direction.

1. Rebuild the landing around a large, open London map scene, oversized system typography, ivory, charcoal, vivid coral and clear layered glass. Remove the repeated pastel feature cards and duplicate map previews.
2. Add floating company identities, spring role reveals, pointer-responsive map depth, animated selection indicators and purposeful scroll entrances. Provide a visible pause control, offscreen/document-hidden suspension and reduced-motion/transparency alternatives.
3. Replace feature descriptions with an interactive three-step role journey. Let visitors preview discovery, prioritisation and the tracker without altering their real saved work. Link clearly to actual map roles and the existing tracker.
4. Explain London-first availability and the future mobile companion in a more concise, visual page. Preserve all existing application and login behaviour.
5. Inspect desktop and phone screenshots, verify interactive previews, keyboard access, contrast, motion preferences, links and regressions. Publish the completed revision and verify the live build.

Implementation and local verification are complete. The new landing passes the 16-state journey suite alongside all 17 existing map states, 50 unit tests and production build checks. Additional 360/768/1280/1920px checks confirm readable solid materials, disabled motion and accessible, unobstructed role actions. Publishing and live verification follow.

Live verification is complete. Deployment `dpl_HLMDNaE5inyg2TK9cFa6DoPuG7L5` is Ready, all public routes match the current build, and both live browser suites pass all 33 audited states. Updated screenshots and verification evidence are retained. All five landing redesign steps are complete.

## Product-led landing and global coral correction

The recording rejected the repetitive lower landing page. A full Safari review of NextDoor found large alternating demonstrations of map discovery, filters, company details and an application board. Its real testimonials and adoption claims are not appropriate for this prototype. NomadTable contributes pink coral (#fa526f), warm white and compact spring popouts, not blue controls. This direction supersedes the earlier blue interior palette on every route.

Implementation plan: replace slogan-heavy sections with working filter, role-inspection and application-stage demonstrations; reduce footer and mobile marketing repetition; restore coral MUI defaults and selected states across map, menus, login and tracker; preserve accessibility and motion controls; test the complete journey, publish and verify.

Implementation and local verification are complete: 50 unit tests, production build, TypeScript unused-symbol checks and all 35 browser audit states pass. Additional 360/768/1280/1920px checks pass for layout, reduced motion and reduced transparency. Publishing and production verification follow.

Production verification complete: implementation `4c2d130` is live in Ready deployment `dpl_14imvJ3Jqh2jGc697FAv1LxDiHZA`. All four public routes match the build; all 35 live audit states pass with no accessibility or runtime errors and no blue product controls. Updated landing feature, map, login and tracker screenshots and verification evidence are retained.

## Liquid glass workspace, 18 October

1. Keep the established no-blue, no-arrow/tick/em-dash system. Extend it with three accessible warm palettes, clear navigation glass and denser reading material.
2. Make company selection open a roles-first right-hand panel. Keep company background in a second tab, readable role cards, direct JD access and Top pick actions.
3. Add finite spring entrances and staggered role reveals, with quiet gesture-triggered pop sounds, a visible persistent mute control and reduced-motion/transparency support.
4. Increase existing fixed product typography by 1px, including responsive rules; increase Material UI's base type scale correspondingly. Verify navigation, filters and text wrapping.
5. Test map selection, focus recovery, sound and palette preferences, role/JD/priority flow and existing browser regressions; publish and verify the live build.

Implementation and local verification are complete. Production build, unused-symbol TypeScript checks and 50 unit tests pass. Browser coverage includes 17 map states, 18 journey states and 18 new workspace states, with no accessibility violations, blue controls or runtime errors. The new checks cover sounds and mute persistence, all palettes and tracker continuity, direct map selection, full-card JD opening, priority-filter focus recovery, phone layouts and reduced effects. Publishing and live verification follow.

Final production verification is complete. Implementation `5b7738d` is live in Ready deployment `dpl_BmQLcYYumR2xtbs1rJw1KWHusjxF`. All four routes match the corrected build. All 53 live browser audit states and 50 unit tests pass with no accessibility violations or runtime errors. Final screenshots include the roles-first panel, phone layouts, About tab, palette menu, Papaya/Mulberry variants and matching tracker colour. The requested workspace design, interaction and sound refinements are complete.

## Approved product build and neutral expressive prototype, 18 October

The user explicitly approved product development on 18 October. The next concrete deliverable is the revised prototype for review, followed by the production implementation roadmap. This supersedes the earlier blanket backend approval gate; do not ask again for approval already given.

1. Review the supplied Apple Design/HIG material, button and motion guidance plus Material 3 button groups, motion physics, toolbars, shapes, Google Sans Flex and the linked implementation talk/blog. Record findings and implementation decisions in design.md.
2. Build a shared neutral material system: white/warm-white canvas, neutral card edges and shadows, clear hierarchy, accent colour concentrated in controls. Remove red/pink washes and tile outlines across map, tracker, login, landing and portals.
3. Add reusable glossy controls with immediate compression, interruptible spring release, keyboard parity, group response and selection feedback. Enhance toolbar, navigation and panel choreography. Motion is encouraged; preserve optional/reduced-motion and transparency alternatives.
4. Keep per-interaction work bounded: shared event delegation, compositor-friendly properties, no per-card animation loops, no animation dependency, route splitting and deterministic motion tokens. Add measurable bundle and interaction budgets; retain the production architecture and capacity validation plan.
5. Verify pointer/keyboard/touch press/release/cancel, repeated interactions, neutral canvases/tile edges, accessibility, the complete map/JD/priority/tracker journey and live deployment. Update progress.md and handover.md at each checkpoint, then publish the reviewable prototype.
6. Maintain the approved production backlog: durable authenticated workspace APIs, indexed geographic catalogue, ingestion, tenant isolation, caching, rate limits, observability and staged load tests. A frontend prototype is not evidence of capacity for one million users.

Implementation is complete locally. Shared neutral tokens/materials, self-hosted display type, interruptible glossy press/release controls, connected-choice shape feedback, panel/role motion, bounded delegated animation and spatially indexed clustering are in place. Build, type checks, 55 unit tests, enforced bundle budgets and the 53-state existing browser suite pass. Added dedicated material/input checks, including real touch events. Publishing and live verification are the remaining release steps.

Complete and published: implementation `baac0e5`, Ready deployment `dpl_34g4KzYx5ekYyi69kDHJxHSyzBPG`. Final verification passes 55 unit tests, 53 live browser/accessibility states and 21 dedicated material/input checks. Short laptop spacing, desktop/phone layouts, touch feedback, reduced effects and neutral selected edges are verified. All public routes match the final production build. Current handover, research/design contract, release screenshots and production capacity gates are recorded.

## Latest colour correction, 18 October

User rejected red buttons and all red text. Replace product coral actions/typography across landing, login, map, tracker and portals with graphite primary buttons, pearl glass secondaries and charcoal text. Retain tactile motion, white canvas and neutral edges. Replace warm alternative palettes with Forest/Espresso and migrate saved preferences so returning users cannot restore red controls. Extend the rendered palette assertion to all visible product text and action gradients. Verify, publish and update release evidence and handover.

The supplied 65-second Material recording supersedes the intermediate graphite-only colour choice. Apply Iris deep-violet actions, lilac selected controls and charcoal text, keeping white canvas/readable cards, neutral tile outlines and glossy springs. Update the EzJobs mark/favicon to Iris. Keep Graphite/Forest alternatives and migrate all older warm palette preferences to Iris. Verify all routes and menus for red text/buttons.

Latest colour correction complete and published: Iris deep-violet actions, lilac functional selections, charcoal text and matching Iris brand/favicon follow the supplied recording. No red product text/buttons, including palette variants and returning-user preferences. Final code `c30821e`, Ready deployment `dpl_a6BMgA7SNRNCxDrY73n63CyGxLLi`. 58 unit tests, 53 live browser states and 23 material/input/icon checks pass. Release evidence and handover are current.

## Approved production implementation, 18 October

The user is happy with the Iris theme and explicitly requests the real product build, richer click/action sounds and visible hover feedback. The latest planning target is 100,000 users by the end of next year, superseding the earlier million-user estimate. London is the first geography; countries/cities must be configuration-driven.

1. Remove the tracker marketing introduction and move stage/workspace capabilities to the top; preserve an accessible page heading and discovery navigation.
2. Centralise gesture-triggered sound across routes: click, selection, company opening, saves/priorities and stage updates, with one audio engine and persistent visible mute. Keep existing user sound preferences. Strengthen fine-pointer hover feedback while preserving accessibility preferences.
3. Build the production database/auth boundary, migrations, tenant RLS, idempotent priority/application mutations, conflict-aware notes/stages and browser-to-account import. Keep guests honest and retain their data.
4. Add indexed geography/catalogue structures, bounded viewport/search responses, pagination, source provenance/freshness and configurable London-first rollout. Separate public catalogue caching from private work.
5. Connect the frontend to real auth and durable workspace storage, implement recovery/loading/error states and retain exact employer apply semantics. Verify with real database integration, cross-user isolation and end-to-end flows.
6. Provision an isolated EzJobs backend, deploy configured environments, add operational health/security/rate limits, test realistic load assumptions for 100,000 registered users, and keep progress/handover current.

Infrastructure discovery: EzJobs has no Vercel backend environment variables. Existing management access reaches only NextMove. Asked the user asynchronously for an isolated EzJobs Supabase destination versus authorising an isolated schema on NextMove; continue independent implementation meanwhile. Never copy existing production user data or silently alter NextMove's auth behaviour.

Steps 1–2 are complete and published in `0ceddde`; all 11 dedicated feedback checks pass live. Step 3 has a locally tested PostgreSQL foundation. Cloud provisioning and remaining integration are pending the backend destination choice; retain this production scope in the handover.

Backend destination resolved: the user created dedicated Supabase project `jwazxgxywjnlldufrowx` under organisation `tnudjegffatifajfqvar`. Verified Healthy on Free in Frankfurt through signed-in Safari. Continue with this project; do not reuse NextMove. Programmatic management access and schema/API/app setup remain to be configured.

## Live London product milestone

1. Complete the read-only NextMove source/database review and adapt its shared eight-provider aggregation to an isolated EzJobs registry. Done: 385 reviewed sources, 4,216 roles across 352 employers at 353 map locations at the first collection checkpoint.
2. Deploy bounded public search/map/JD APIs, per-user RLS, idempotent priorities/applications, conflict-aware plans, safe guest import and account recovery. Implemented and tested against the dedicated cloud project.
3. Keep catalogue descriptions shared and loaded on demand; use indexed/keyset reads, bounded leases, finite operational retention and incremental source updates. Implemented with local database integration and synthetic query measurements.
4. Configure the approved Resend sender. Done: dedicated domain-scoped sending key, SMTP and branded templates, TLS/auth verification. User declined delivery emails; inbox delivery is untested.
5. Finish final real-data visual/accessibility checks, build budgets and deployment verification; then activate the protected source schedule and bounded maintenance. Complete: live checks pass, both schedules active and observed healthy at 22:45 UTC.
6. Continue operated-beta work: monitoring/alerts, account lifecycle, backup/restore rehearsal, map-provider capacity, cloud load/soak tests and staged country/native rollout. These remain required before a broad launch.

## Operated-beta data and health controls

1. Add service-only health metrics for catalogue freshness, overdue/failed sources, storage and scheduler outcomes, exposed only through an authenticated operator endpoint.
2. Add owner-scoped, paginated export of preferences, applications and complete activity. Keep exports local to the user's download and avoid silent truncation.
3. Add explicit account deletion with current-password verification and identity derived from the session. Delete only the caller's private account records; shared catalogue remains intact.
4. Verify export isolation, rejected deletion attempts, reauthentication and cascade cleanup with disposable no-email accounts. Measure a small bounded cloud workload without claiming production capacity. Deploy and refresh handover evidence.

## Current follow-on: coverage and personal workspace colours

1. Compare the supplied NextMove recording/live geo filters and source aggregation against EzJobs actual API and map presentation.
2. Show full matching catalogue totals prominently. Browse the complete bounded employer summary separately from the first role page; retain demand-loaded full job descriptions and company roles.
3. Make overlapping hiring locations searchable and paginated without fabricating verified office positions. Reuse complete city map summaries across pan/zoom, falling back to viewport queries above500 locations.
4. Add a shared six-colour workspace preview panel to map and tracker. Persist the browser preference, retain white reading surfaces, neutral edges, expressive feedback and accessibility.
5. Verify real catalogue, paging, map network scope, desktop/phone theme selection, reload/navigation continuity, contrast, budgets and deployment. Update durable handover and source review.

Coverage/colour follow-up complete and published as runtime2bf8f0c. All eight focused checks,15 new accessibility states,12 regression states,8 deployment checks and health pass live. Next build work follows operated-beta gates in docs/production-plan.md and docs/operations.md; no need to reopen completed auth/source/SMTP setup.

## Geographic plotting follow-up

1. Adapt NextMove's stable city-level geographic spreading while preserving source-located offices, labels and precision.
2. Apply shared stored positions so map, selected-company camera, saved roles, server viewport queries and future native clients agree. Keep strict area search separate from city-wide display evidence.
3. Make the overview legible with compact pins and progressive labels; retain small local clusters and individual pins as users zoom.
4. Verify distinct real plotted positions, known-office preservation, immutable placement across filters, SQL proximity exclusion, desktop/phone selection, accessibility and budgets. Publish and verify live. Initial unit/SQL/browser checks pass; final release verification pending.

Geographic plotting follow-up is complete and live as runtime1a9cadd. Shared London layout, preserved source positions, progressive clustering and strict located-office area scope are verified.10 live focused checks,29 total UI accessibility states,111 unit tests, SQL through016,8 deployment checks and health pass. Remaining build phases are the operated-beta gates already recorded, with future city layouts requiring their own source review.

Primary-domain migration: user removed the legacy Vercel alias. www.ezjobs.company is the sole primary/fallback guidance target. Auth callbacks and scheduled collection updated; original credentials/security and mail settings preserved. Current-network DNS negative cache is external to application configuration; mobile data/hotspot is the immediate workaround.


Paid access (20 October 2026): Free (1 in 10 roles), Weekly £3.99, Monthly £11.99, Quarterly £27.99 on Stripe. Next: move catalogue redaction into SQL so direct RPCs are gated too; add Stripe Tax once registered; email receipts are Stripe's; consider an in-app trial pass via coupon codes from the admin portal.

## Fresh roles and live feed, 21 October 2026

Done: 14 day discovery window, Posted within filter, adaptive collection with fingerprint skips, feed pulse and new-roles offer, Newest first ordering, repaired boards, company sheet redesign. Next: watch Vercel and Supabase usage for a week at the new cadence; consider per-board conditional requests where providers support them; find Postman's new board.


## Multi-city job sources and admin, 22 October 2026

Goal: operate the job pull for many countries and cities from /admin, scaling to thousands of companies and boards and millions of roles.

1. Data: cities for Manchester, Leeds, Milton Keynes (GB), Dublin, Cork, Galway (IE), and the IE and US countries, all `enabled=false` (not public). `companies.careers_url` (the human job portal link). `sources.fresh_count` written at every read so status filters never scan roles. Trigram index on company names for search.
2. Collector: claims include offices in non-public cities so data is ready before launch. City matching per location segment with a country guard (Dublin, Ohio and Manchester, NH stay out). Country-wide roles (UK, Ireland, US) go to the company's office in that country, London first for GB. Non-London cities get their own stable spread positions around the city centre; the London layout is never reused.
3. Admin API: one paged, company-level query (country, city, status, search, sort; 20 per page) with facets for the filters; add employer by careers URL (provider and board detected from the URL or from links on the careers page), to a new or existing company, in a chosen city; portals with no readable board are saved and flagged.
4. Admin UI: section shortcuts; Members and Coupons above Job sources; Job sources as a filter bar, scoped stats, paged company list with expandable boards, and an Add employer dialog.

Status: delivered 22 October 2026 (migration 032, `api/sources.ts`, `server/boardDetect.ts`, `AdminSources.tsx`). Next: connectors for SuccessFactors, Eightfold, Amazon, Google and Meta; enable a second city once its boards are curated.

## Apply, more providers, visa sponsors and suggestions, 22 October 2026

Requested after comparing with sponsormap.uk (NHS Jobs excluded by the user). 1. Apply on every role row, straight to the employer posting. 2. Teamtailor and BambooHR readers and detection. 3. Home Office sponsor register: weekly load, name matching per city with admin review, badge and filter. 4. Employer suggestions from London sponsors via a slow background board finder with admin review. Status: delivered 22 October 2026 (migrations 033 to 037). Next: review the 59 brand matches, add the strongest suggestions, consider Companies House names for better matching.

## 24 October 2026: interface reimagination review

The user explicitly requests research and a visual prototype before implementation. This is a new UI approval gate, not a reversal of the approved backend roadmap. Production stays unchanged. Both supplied phone recordings and all six linked resources were reviewed. Isolated review: `design-prototypes/2026-10-24/`, served locally on port 4188. Full evidence, scope and implementation sequence: `research.md` in that directory.

Proposed changes for review: Nomadtable-inspired pink, charcoal and white; a mascot-free e-loop mark; Explore/Saved/You mobile navigation; one resizable company/role sheet; light street-map default; advanced tools inside Map options; desktop discovery and application workspace. These supersede older branding/layout directions only if approved. Next: user visual feedback, revise prototype, then implement and verify production.

## 24 October 2026: prototype revision 2, web scope correction

User feedback supersedes the proposed desktop simplification. Keep the existing web interface and every feature; web work is theme/material enrichment and role-card polish only. Mobile still receives the focused companion design. The user's uploaded Nomadtable and Google Maps recordings remain the primary evidence. Revision 2 puts Save, Star (renamed from Top pick) and Apply on the right, metadata underneath, with compact glossy cards expanding in place. Web review now embeds the existing compiled product, with a separate theme layer and public read-only catalogue. Run both preview servers on 4188 and 4189. Review/approval is still the next step; no production implementation or deployment.

## 24 October 2026: mobile handoff revision 3

Latest user direction: mobile Save keeps a role; Apply on web prioritises it and creates one tracker application. Right swipe performs the same action; left swipe sets Later, keeps the save and preserves all application work. Replace the redundant mobile Star button with this handoff control. Provide visible instructions, a finite replayable swipe demonstration and button alternatives.

Prototype revision 3 uses compact content-sized sheets, a sticky company header and in-place role expansion, with white reading content and glass controls. Actual company colour logos are bundled from the existing logo service. Mobile review state persists locally. The 4189 preview bridge accepts only allowlisted illustrative role IDs from the 4188 parent and merges them into the existing guest tracker. Fixture responses have no employer submission link. This proves the flow locally; production account sync and backend remain unchanged until the new UI is approved. No desktop capability removal.

## 24 October 2026: public SEO guides

Added seven separate static guide pages and `/guides` from the supplied article pack, preserving the complete text, exact metadata, FAQ, captions and alt text. The build generates HTML, XML sitemap and plain-text robots, with clean URLs outside the app-shell rewrite. Added homepage SEO tags and native Guides links in its navigation/footer. The guides use the requested pink/white/charcoal palette without changing the product's map, tracker, accounts, pricing or billing implementation. Source/route/validation details and editorial issues are in `docs/seo/README.md`; repeatable checks are `npm run verify:seo` and `npm run verify:schemas`. This SEO release is authorised for main/production; it is separate from the pending mobile redesign.

## Startup guides expansion, 24 October 2026

Publish the nine full articles from Downloads/jobs as separate static guide routes. Preserve supplied prose, 40 photos, metadata, templates and FAQs; expand the guides index and sitemap to 16 guides. Keep the existing app, billing and homepage configuration intact. Missing full Soho, startup London Bridge and White City articles are reported rather than fabricated. Local build, source, schema, mobile and existing test/performance checks pass; push main and verify the connected Vercel release.

Production verification, 25 October 2026: all 16 live guides, all 94 images, canonicals/metadata/internal links, XML sitemap and plain-text robots pass. Every guide and the index fit at 320px in production. The deployed schema exactly matches all 16 externally validated zero-error graphs; Schema.org blocked its repeat URL-fetch check with an anti-abuse redirect. Signed-in map/tracker, login and hosted sandbox Checkout passed and the disposable QA records were removed without charge or email. Live production map, guest tracker, login and weekly checkout entry also pass. Full routes, checks, missing articles and Search Console steps are in docs/seo/startup-release-2026-10-25.md.

## 26 October 2026: prototype revision 4

Status: delivered for review, prototype only. `design-prototypes/2026-10-24` now holds a high-fidelity mobile companion (map, clusters, detent sheet, in-place role reading, Save / Apply on web, swipes with coach and guide, Saved/You, filters, search, map options, walk) and a calmer web theme layer over the existing app, with the mobile-to-web handoff into the real tracker. Revision 3 is archived alongside. Next: user review of revision 4; then implement the approved mobile design in source (shared tokens and mark, one sheet state machine, role card component, swipe and coach, account-backed handoff) and apply the web theme to production components, keeping every capability. Build gates unchanged: physical phones, screen readers, 200% text, authenticated cross-device sync, access/billing regression and measured performance.

## 26 October 2026: revision 4 approved and built

Status: shipped to main for production. Lagoon default palette and the new e mark across product, landing and icons; the phone companion (sheets, swipeable role cards, Apply on web contract, coach and guide, Explore/Saved/You) in source on the existing workspace and account sync. Web workspace unchanged apart from colour and mark. Next: physical iPhone and Android passes (gesture feel, safe areas, haptics on Android), VoiceOver and TalkBack, 200% text, a signed-in cross-device check of Apply on web reaching the tracker, re-record the landing reels in Lagoon, then retire or refresh the historic `verify-ui`/`verify-journey` scripts that still assume the sample catalogue and the old landing.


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


## 2 November 2026: night city landing, login and map focus (released for review)

The user asked for a dramatic, 3D, animated landing and login with less text and new colour, and a premium company selection that zooms in until roles are clearly visible. Delivered: the night city hero and 3D city component on live public data, the new landing and login, the map fly-in with tilt, spotlight and role cards. The workspace keeps the Cyan default; the film and reels are unchanged. Remaining: user review, physical devices and Safari, 3D frame-rate on low-end phones.


## 3 November 2026: Daylight (prototype for review)

Light landing and login in the product's language; light default map that lands on the roles; satellite globe with stars at login and in the workspace opening; liquid glass chrome and mask-and-sheet motion. Prototype in `design-prototypes/2026-11-03`; implement in the product after approval, in the order recorded in handover.md.

## 4 November 2026: Daylight shipped

Approved and built into the product with the improvements the user asked for (globe journey, landing, pricing). Next: confirm the Mapbox light map on production, Safari and phone checks, and light-UI reels when wanted.


## 4 November 2026: workspace redesign applied

The approved workspace design is now the product's interface above 600px; phones keep the companion. Next: Safari and phone checks, light-UI reels when wanted.


## 4 November 2026: workspace revision 2

User review applied (filters in the capsule, prototype left panel, quieter company sheet, click-to-zoom, glow instead of underlines). Next: Safari and phone checks.

## 4 November 2026: new mark shipped

Next: re-record the film and reels with the new mark and light UI when wanted.

## 10 November 2026: many cities and admin monitoring

Status: delivered (see progress). Next, in order: 1. the landing and login rework (the user will switch models first): a calmer scroll story with clear steps, value proposition up front, and cities chosen from the live list rather than London only; 2. lift the consent banner above the phone sheet handle; 3. review the 6 failing boards; 4. read Dublin's 26 listed boards and add Irish employers before making Dublin public.

## Phone companion second pass (16 November 2026)

Status: shipped to main for production. Compact company and role cards, clearer swipes with Later and Apply on web as buttons, roles visible at half height in the company sheet, the cluster card docked above the tab bar, one first-visit hint. Next: real-device checks on iOS Safari and Android Chrome, and a decision on how locked roles should appear in the Free Roles list.


## 6 December 2026: straight to roles (prototype awaiting review)

Status: prototype ready for the founder (`design-prototypes/2026-12-06/`, run `node design-prototypes/2026-12-06/server.mjs`). The founder approved D1 from the RemJobs review: `/` opens the product on roles, and the landing page moves to `/about`. The full plan has three tracks:
- A: the prototype, now done.
- B: role enrichment in Postgres. Family, level, pay as stated, workplace, years and skills, filled by pg_cron rather than the Vercel collector, plus `pay_stats` and coverage toward 4,000 fresh London roles.
- C: the rebuild in five phases.
  - C1: straight to roles.
  - C2: facets with counts and multi-select, from one SQL function.
  - C3: role detail and Hide.
  - C4: alerts, salaries and the weekly report.
  - C5: prerendered role and company pages, markup, sitemaps, and gating in SQL.

Next: the founder reviews the prototype and decides P1 to P4:
- P1: List with a docked map, or Map, as the default.
- P2: email alerts through Resend, or "New since your last visit" first.
- P3: hide the empty Company stage filter.
- P4: salaries only once 30% of a city's roles state pay.

No product code changes until then.

Second revision (same day, founder review): one-line count, resizable panels, the globe opening, glass and themes, the first revision's checkbox filters (kept by the founder's choice) with glass filter pills on the map, product addresses (`/`, `/map`, `/company`, `/job/<id>`), and 26 US, Indian and European cities from public boards. For C1, add: resizable panes with persisted widths, the session globe opening on `/` (today the workspace already has one on `/map`), and an Appearance panel extending the palette picker with a Night look and glass strength. World cities need board coverage in `server/countries.ts` and the cities table before they can go public; the prototype's `collect.mjs` is a measurement of what public boards hold, not a collector.

Third revision (same day): the layout follows remjobs.works at the founder's request: a top bar with Job List and Job Map, a Filters card with sections opened by a plus, a header card, Latest roles in two columns, and a Job Map page with a city sidebar, a floating filter bar and a company panel on the right. For C1 this replaces the docked map and resizable three-pane list: `/` is Job List, `/map` is Job Map, and the existing map workspace gains the city sidebar. Keep the EzJobs mark, palette variables, checkbox filters, logo pins, stacks and count circles.

## Global expansion (7 December 2026)

EzJobs is a global job search. The first wave covers the founder's nine countries: the UK, Ireland, Germany, the Netherlands, Spain, Portugal, Croatia, the US and India. Full plan: `docs/global-expansion-plan.md`.

Stages:
1. Apply migration 043 (83 hidden cities, with aliases).
2. Read each city's boards in Admin > Cities. A city goes public at 30 or more fresh roles from 10 or more companies, after a spot check.
3. Board discovery per country; the finder is UK-register only today.
4. A Vercel CPU gate before each wave.
5. Positioning and the Everywhere scope in the product, with C1. Visa stays UK only, and pay is shown in the city's currency.
6. `/jobs/{country}/{city}` pages, with C5.

Founder decisions (7 December 2026):
- P2: "New since your last visit" in the product; no email alerts for now.
- P3: hide Company stage until there is data.
- P4: salaries are parked (not now).
- P1 is still open.

Track C4 is now "New since your last visit" and Follow only. `/salaries` and the pay checker leave the roadmap until the founder asks again.

P1 decided (7 December 2026): `/` opens on Job List; Job Map stays at `/map`.
