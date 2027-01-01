# EzJobs handover

## 1 January 2027 · Intake and search follow-up

The [one-off cleanup](progress.md) left about 4.4 MB before the 440 MB intake pause. By 01:25 UTC, scheduled feeds had admitted 12 jobs. Check operator health and actual admissions together. The usual retention, feed cadence and membership rules remain unchanged. The cleanup protected all server-side saved and tracked records. Guest-only saves live in individual browsers.

Cloudflare site `cdf3e2e5` and index `f91c6be3` serve www. The [01:12 publication](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/53067196737) and its link audit passed. The reviewed employer counts and both KPN previews are covered in the [1 January results](docs/growth-plan.md). After the next scheduled sweep, check the date of `sweep/workable.gz`, the number of stale Workable confirmations and Kuda’s listings. Follow the [private review file procedure](docs/operations.md) if an upload fails.

The [fallback check](scripts/seo/verify-fallback.mjs) covers both the London jobs view and the direct city link. It holds all test data in an isolated browser and checks recovery on Retry map.

Recheck the ordinary sitemap and the PA Consulting and Telefónica Tech URLs after their separate cache windows. See the [search coverage notes](docs/growth-plan.md). A dated PostHog report gives consented counts. Check the UTC time on a retained report after a failed refresh. Keep crawler requests, website requests and people separate.

## 30 December 2026 · Indexing and storage checks

Google started validation for both [the other 4xx and soft 404 reports](docs/growth-plan.md) on 30 December at 22:32 UTC. Follow each result in Search Console. Check any remaining examples individually before requesting another review. Run `SEO_ORIGIN=https://www.ezjobs.company node scripts/seo/verify-fallback.mjs` for the map query with missing scripts, delayed data and unavailable feeds. Keep the saved filters, canonical map and robots rules intact.

Check Page availability in Admin for seven days of verified Googlebot and Bingbot failures. The sitewide crawler totals include responses for assets and repeat requests. Use Search Console for unique URL examples. On 30 December most 503s on Directory and vacancy routes belonged to bulk crawlers sharing a separate allowance.

The fallback check exercises the London list with only the anonymous cache available. During the next Search Console review, compare the rendered job list with the 23:45 UTC screenshot taken before the cache change. Keep URL availability and the stored index result separate.

The check also delays the wider location list on the worldwide map. A search for London and the open jobs panel must each survive that response. Switching to a new location should still reset the search.

Use the [operator health check](docs/operations.md) to distinguish a storage pause from a polling outage. Watch database bytes and new job IDs after ordinary feed reads. At 23:58 UTC intake was open with 6.15 MB available before the pause threshold. The space recovered by index maintenance can be reused quickly.

## 30 December 2026 · Search coverage and crawl health

The active Cloudflare versions are site `8309e2c0` and index `f91c6be3`. Follow the [Cloudflare release procedure](docs/operations.md) and run `node scripts/backend/verify-deployment.mjs` against www after each site release. The [23:09 UTC snapshot](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/52859001430) is `1f1594fb3a2e056e`. The sitemap index and its children now expire together on the hour. Check every version header before comparing counts. A manual Job index refresh repeats the link audit on the current snapshot.

One parallel check on 30 December at 23:00 UTC received HTTP 503 on `/api/catalogue?city=london&map=1`. Four isolated checks returned 200 with 500 locations in 1.9 to 4.8 seconds. Review catalogue response times and upstream status if this recurs. The map API incident was separate from Google's 27 December examples.

Read the [dated search and inventory results](docs/growth-plan.md) before the January reviews. Google listed 12 sitemap children when www served 13. Check when Google reads the free preview child. Compare the latest complete Web days and Google AI feature days separately with the decline on 28 December. Check the crawl report, clicked pages and host status before attributing it. Google's server connectivity warning includes earlier failures. The last two dates in the crawl report, 28 and 29 December, showed zero and one server errors respectively. Preserve the search groups, pass terms and submission limits.

Check Paystack, Kuda, Nawy Real Estate, Dubizzle MENA and invygo after their next normal feed reads and Bajaj Auto at the next publication. Compare fresh roles by market after deduplication and expiry. Inspect the completed Workable count, provider limits and old confirmations. Check KPN's two previews for confirmed descriptions. Keep Brighton disabled until the city passes review. Leave Alaro City and Methanex Egypt pending. Keep analytics secrets out of test runs with `CLOUDFLARE_ANALYTICS_TOKEN='' npm test`. The earlier token rotation is still outstanding.

## 30 December 2026 · International search

Cloudflare site c22e54f9 and index c79908d9 serve www. Snapshot 8b11a57026175e42 passed the collection graph audit. A cached page can still use an older eligible snapshot until expiry. The live account report was not inspected. A local mocked request failure logged a Cloudflare analytics header. The temporary log was removed and the tests now isolate the token. Rotate the analytics token in the local environment and deployed configuration.

See the [growth plan](docs/growth-plan.md) for selection, baseline data, reporting limits, January checks and unsent outreach. Run `node scripts/seo/international.mjs --revised` against www. The 48 paths should all return one matching canonical and positive inventory. Check the latest manual Job index refresh log for Collection audit. This graph covers published first pages and employer A to Z pages from /jobs. It now counts direct vacancy links from these pages. It excludes links from other vacancies, salaries, reports, pagination and external sites. Match snapshot versions before diagnosing edge differences.

The January review task runs locally at 09:00 London time on 7, 14, 21, 28 and 30 January. Keep separate totals for verified bots, visitors, successful signups and confirmed payments. Recurring and lifetime payments have different terms. Keep both search experiments fixed until sufficient evidence arrives. Check the current IndexNow timer in /status before interpreting any submission gap.

## 30 December 2026 · Weekly offer live

The live map to weekly signup journey passed. Check the protected Admin referral totals and PostHog EU consented visitors separately when a signed-in session is available. The local attribution tests intercepted analytics and sent no visits. Compare the first full UTC week from 31 December with the previous week. Allow existing static collection copies to refresh with the next index publication.

Both Bing feeds reported success on 30 December. Leave the daily quota and IndexNow recovery timer intact. Check the next dated report for old jobs-sitemap-13.xml requests, and follow the five linked collections listed in [the growth plan](docs/growth-plan.md).

## 30 December 2026 · Map and traffic

Job Maps opens at / and /map. Use /?list=1 for an unfiltered list. Bing fetched the resubmitted main sitemap successfully with 39 entries on 30 December. Check the next dated Google and Bing reports. The London guide now shows a 30 December crawl. The 16 trial lists still have no reported crawl after revision. IndexNow accepted 398 changes on 29 December and is back in recovery. Keep its timer intact. Use authenticated Admin or PostHog EU for consented traffic and Supabase for signups.

## 28 December 2026 · Resume here

Check the first paired receipts after 21:41:44 UTC and the next full day for throttling. Bing confirmed the revised main sitemap fetch with all 39 URLs. Use the read-only `--trial` option in scripts/seo/bing.mjs for the next page comparison. Bing fetched the jobs sitemap index successfully on 28 December and initially counted 14 child files. Check GetFeeds for the expanded count and the next dated crawl report. The worldwide snapshot finished at 15:00 UTC after the public build. Check the next scheduled catalogue and index refresh. Direct submissions used the full daily quota. The local Treg CLI is connected to sapnil-s-team. Use the [search visibility baseline](docs/growth-plan.md) for the next comparison.

The owner confirmed that Agent37 `ezjobs-uk-discovery` is stopped. Leave it stopped until someone is ready to review UK employer leads or Reddit invitations. An ageing Reddit scan in Admin is expected. Cloudflare serves the site, sitemaps and search submissions. GitHub Actions and Supabase handle the regular job updates independently.

1. Check the latest dated Google Search Console and [Bing](https://www.ezjobs.company/admin#bing) reports, including Google's validation of 255 server errors. Bing acknowledged all 16 revised URLs. Check their actual search visibility before changing more titles.
2. Follow the [growth plan](docs/growth-plan.md) to compare rankings, organic clicks and consented visits. If the first full week is still incomplete, start with the paid conversion baseline.
3. Trace organic visitors from a job preview through the pass offer and checkout. Identify the largest measured drop and choose one improvement to test. Confirm new sales in the billing ledger.

If discovery resumes, check both processes and fresh logs after starting the instance. If the startup hook did not run, use `bash scripts/seo/agent37-restart.sh` from the EzJobs checkout on Agent37. It starts both workers.

## 28 December 2026 · Search receipts

The 27 December revision reached Bing in the 00:00 UTC batch on 28 December. The receipt count is 16 of 16 and the jobs sitemap fetch succeeded. Allow Bing to crawl the URLs. Check the dated index count, page impressions and referral visits separately. Google started validating the 255 previously reported server errors on 27 December. Check validation progress in the verified www property.

The local report and CSV in `test-results/seo/search-trial-2026-12-27.*` contain the before figures and the two groups of URLs. The report includes exact Search Console filters. The 16 comparison pages kept their title and description formats. Their traffic mix differs, so treat the comparison as directional.

When comparing Directory counts with a Job List filter, use the Directory’s dated snapshot and the time of the live query. A job can pass the 21-day cutoff between the two. Check the differing job IDs against the wider window before investigating a filter mismatch.

## 27 December 2026 · Measuring clicks

The 16 search result pages are in `shared/searchPilot.ts`. Use the baseline and comparison dates in docs/growth-plan.md. The Bing receipt count for this revision is `bing.revisedListsAccepted` on the index Worker’s /status. Its scope spans days. Check the ordinary public URLs with no query string and compare title, description, the main heading and CollectionPage data.

## 27 December 2026 · Bing and visitors

Open Admin’s Bing page for indexed pages, impressions, clicks, referred job requests and verified crawler failures. The index and traffic dates can differ. The operator check is `node --env-file=.env.local scripts/seo/bing.mjs --edge`. Do not resubmit a pending sitemap or bypass IndexNow’s retry time.

PostHog EU project 339484 is connected. Preserve the encrypted POSTHOG_PERSONAL_API_KEY on ezjobs-site production. Its sole permission is query read for this project. Admin links to the daily query if that secret is absent. The link excludes IDs seen on Admin and consent tests without embedding the staff roster. An authenticated server read also excludes confirmed staff accounts. Public job requests and Cloudflare totals can include robots and repeats. Never add them to visitor totals or combine Vercel and PostHog visitor counts.

The collection check accepts /job/ and /role/ links. A collection can be indexable while individual previews carry noindex. Keep those policies separate. IndexNow accepted notices at 21:41:44 and 21:49:44 UTC. Direct Bing submissions have their own limits.

The Admin overview reads catalogue health separately from PostHog. Migration 202612272158 uses the maintained Job List data when ready and the worldwide matcher during a rebuild. Verify both paths with the local database tests. Keep the fresh count at 21 days across all industries. If the health request times out, check the scheduled deliveries and overdue feed count before diagnosing an outage.

At 22:02 UTC, Supabase held 451.0 MB. Respect the 440 MB expansion guard and 450 MB import ceiling. Leave existing feed confirmations running. The saved Google Search report covers 16 to 25 December. Automatic Search Console updates still need a separate credential.

## 27 December 2026 · Search and job lookups

Keep the index Worker’s SITE binding pointed at ezjobs-site. A direct same-zone request reached the paused origin on jobs missing from the index. Version 489ad6b8 passed all 100 affected public job paths. The daily SEO report checks for 404 and noindex on a missing job. Check live roles and the 37 dated pages in the static sitemap separately. Vercel remains blocked and the public routes run on Cloudflare.

Bing accepted 100 URLs at 00:00:03 UTC, clearing the prior warning. Google accepted 200 by 11:06 UTC. IndexNow resumed and accepted 50 before another HTTP 429. Let the existing queue respect each retry time. Bing still shows an older static feed and a pending refresh. Check the next fetch for 39 URLs.

## 27 December 2026 · Cloudflare and Agent37

The Vercel team was paused for edge requests. Use the Cloudflare release steps in docs/operations.md. The remaining Search Console and PostHog reporting credentials were non-exportable.

EzJobs now uses the FABRIC AI SYSTEMS account for checkout, its own portal, offers, webhook processing and admin invoice comparisons. Keep the restricted key, endpoint signing secret and portal configuration on ezjobs-site in production only. The old monthly subscription is cancelled and the scheduled Fabric subscription is active. The October and November receipts stay in the ledger. Only the December invoice can be compared through Fabric. No new delivery was listed during the interruption. A signed replay of that confirmed invoice succeeded with no duplicate receipt. The next genuine purchase or renewal is the remaining end-to-end check.

On 27 December, starting Agent37 alone left both logs stale. Both workers resumed after a manual launch. No production database key belongs there. The UK worker collects leads for review and the invitation scanner reports to the signed endpoint without posting. The duplicate ChatGPT tasks remain off.

## 26 December 2026 · ChatGPT and indexing

Expect 39 static URLs, 31 guides and 37 dated pages for Bing after this release. The guide compares a fixed extract from 26 December at 15:41 UTC. Keep the CSV unchanged. Live lists can have different totals as employers change openings. Check the latest version on public list responses before comparing with the statistics table. Use the release checks in docs/operations.md. Keep training, search access, requests on behalf of a user and referral visits separate.

The direct Bing allowance renews at midnight UTC. Check the Worker’s next receipt and the registered static URL count. IndexNow reported a separate HTTP 429 after 202 notices. The earliest retry is 03:01 UTC on 27 December. Keep the new guide’s manual notice on hold until automatic delivery has recovered. The four-minute interval becomes eight minutes for a day after a throttle. Check the latest list release and allow cached lists to expire naturally.

The Bing queue now rotates statistics and hiring reports with lists. The eligibility functions are shared with the sitemap. Check the aggregate receipt at midnight and look for the published pages in later crawl reports. A missing date in GetUrlInfo cannot establish index status.

## 26 December 2026 · Job alerts and CV keywords

Expect 38 static sitemap URLs, 30 guides and 36 dated entries in the Worker’s Bing reader. The only undated entries are /mcp and /jobs. IndexNow has acknowledged the eight changed dates. Do not repeat those notifications. Bing’s latest successful fetch still saw 36 static URLs. Check the next fetch for 38 and review the earlier sitemap warning after the quota resets. Check the indexed count and errors separately. Public directory summaries change with the next published list version and cache expiry. A refresh of an already current version skips publication. [Cloudflare can defer active object updates for five minutes](https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/). Check a fresh search separately from cached directory HTML.

For search failures, compare /api/catalogue with the job index and check Cloudflare response codes and upstream times. If matching index rows survive, Job List can show a partial result after four seconds. Manual retry waits for the live catalogue. The wider index searches titles, companies and places. The live catalogue can also search posting text. Keep the weekly email’s seven-day window and the /role/ and /job/ distinction when changing links.

Use `npm run verify:seo`, `node scripts/seo/verify-fallback.mjs` and the tests for queryIntent, useCatalogue, CV, jobAlerts and the Worker before publishing related changes. The email and application checks use fixtures.

## 26 December 2026 · Remote job checklist and editorial links

Use [Marketing](https://www.ezjobs.company/admin#marketing) to review proposals individually. The [source review](docs/seo/earned-links.md) records each public page and the student exercise it could support. Keep drafts and contacts private. In the weekly Earned links report, verify any new direct guide link on its source before counting a placement.

Run `python3 scripts/seo/remote-worksheet.py` with ReportLab, fonttools and brotli to regenerate the static PDF after a content change. Check the single printed page and all 14 fields. The browser check in `scripts/seo/verify-fallback.mjs` covers the checklist with and without the enhancement. Expect 36 static sitemap URLs and 30 Bing answer dates including Auto Apply and the guides index.

The 26 December Bing refresh succeeded with 36 entries. IndexNow accepted the three changed guide URLs. The deployed Worker’s earlier “Static sitemap unavailable” status came from its 01:43 UTC direct submission round. The same runtime read all 30 dates from production after release. Check the next round after quota resets. Avoid repeating the sitemap submission.

## 26 December 2026 · Auto Apply and Bing delivery

The sitemap read failed before any network request under the Worker’s 2026-12-01 compatibility date. Use manual redirect handling and reject non-success responses. All 29 dates parsed under local workerd. The 26 December quota was already spent. Check bing.last and bing.failed after the next scheduled round. A previous failure persists across deploys until that round. Run scripts/verify-apply.mjs on port 4176 for isolated file drops, selection changes, confirmed sends, rejection, ambiguous receipts and employer fallback. No real application is needed.

## 26 December 2026 · Bing and sitemap checks

Check bing.failed after the next UTC quota reset. The Worker recorded Static sitemap unavailable on its last round despite 100 direct submissions. A local read parsed all 29 answer dates. IndexNow recorded 106 receipts by 14:33 UTC without a pending retry. If the Worker warning repeats, diagnose the Worker fetch separately from Bing’s successful sitemap report. The daily check now retries mixed sitemap versions once before saving a checkpoint.

## 25 December 2026 · Automatic refresh

Use the [automatic list runbook](docs/operations.md) for scheduled publishing, repair and verification. The older manual pilot below remains an optional fallback. Worker f110aba3 serves the automatic release. Its optional 4,708-list fallback expires independently. Commit e2604f2 published 30,825 lists on the first successful full run. The next normal Worker deployment can omit the optional binding. GitHub Actions handles refresh and recovery through the approved workflow on main. Agent37 stays stopped. Check the live source version, public response and previous complete UTC day in Admin before judging results.

## 25 December 2026 · Prebuilt lists and the page reserve

The optional snapshot task in the Job index workflow reads one complete published version with the workflow identity. It cannot trigger the feed read or publish steps. A normal Worker deploy has no list files. Follow [the snapshot procedure](docs/operations.md) for this pilot. Check the snapshot stamp separately from a cached response and check /status for the budgets object after a release. Keep search and browser access tests distinct from ordinary HTTP clients. The founder confirmed manually stopping the Agent37 sandbox. It remains off.

Worker bbcd6fb6 carries the [first snapshot](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/51860025348) from index ae83c7c7186805d2. It expires at 09:58:02 UTC on 26 December. This pilot refreshes on demand. The automatic fallback is the live renderer under its existing limits. The previous Worker was 22916fbc. [Cloudflare may defer store upgrades for five minutes](https://developers.cloudflare.com/durable-objects/deployments/durable-objects-code-updates/). Check the status response before interpreting a transitional 60-second retry.

## 25 December 2026 · Bingbot diagnostics

Run `node --env-file=.env.local scripts/seo/bing.mjs --edge` to compare the last seven dated Bing reports with a bounded Cloudflare sample of the last six UTC dates. This command cannot submit URLs. Check the dates and verify each affected public path against current inventory. Keep genuine expired jobs closed. If the issue list is empty, use [Bing Site Explorer](https://www.bing.com/webmasters/help/site-explorer-c680da37) for any remaining examples.

Worker 3764d2f8 introduced separate caps for high-volume readers. Wait for `crawlers.exa` on the Worker's status response before testing new limits, since the store can update after the route. Check the [operating thresholds](docs/operations.md) against actual account usage. A pause from a store using different limits now lasts at most a minute on the edge. A matching limit keeps its normal reset. Verify from [Bing Live URL](https://www.bing.com/webmasters/help/url-inspection-55a30305) as well as from the local region. A cached 200 and an existing Bing Index entry cannot establish Bing’s current access.

## 25 December 2026 · Link checks and study

Run `npm run check:backlinks` to read the approved public pages. The Earned links workflow runs on Monday or by manual dispatch and restores the prior report from the last successful run. Keep personal contact information and outreach drafts out of the public repo. Review unverified pages separately from removals. The CSV on the UK work patterns guide is frozen to the 21 December study. Keep the data and source in sync.

Before releasing new links from guides to job lists, check cloudflare/jobIndex/guideJobs.json so the protected routes stay current. Worker revision 3e5b3aa4 restores guide-linked lists and job sitemaps when ordinary builds hit their limit.

## 25 December 2026 · Guide release and Bing checks

Run `npm run build` and preview on port 4176 before `npm run verify:seo` and `node scripts/seo/verify-fallback.mjs`. Compare both live sitemaps before release. After the www deployment, verify the Worker, run `node scripts/seo/verify-search.mjs --all-guides` and `node scripts/seo/daily.mjs`. The former identifies itself as a routing test. The latter checks links, dates, article data and public access and reports submission failures in the scheduled workflow.

Read `node --env-file=.env.local scripts/seo/bing.mjs` for crawl counts, issues and sitemap status. The optional `--refresh-static` flag requests a refresh only for an older registered sitemap with fewer URLs than the live build. Follow the fetch date in Bing before concluding it read the new file. A 429 on IndexNow waits for the Worker's retry. Keep the Google API for qualifying job adverts only.

## 25 December 2026 · Release checks for Auto Apply and search

Use /auto-apply from Job List, Map, Tracker, Directory or Guides. Test CV-first and saved-role-first flows with the offline script below. Run npm run db:local then npm run test:db for tracker SQL. The 18-hour fixture measures elapsed time independently of the UTC hour.

The homepage reads one /browse-links.json file after the list. Keep /lists.json for older tabs and the build fallback. Publish the public site and verify /auto-apply and the guide URLs before deploying the index Worker. Bing prioritises up to eight unseen static pages per cycle after home within the existing quota. Keep IndexNow backoff in place. Inspect /status for the next accepted batches. Run node scripts/seo/daily.mjs outside GitHub Actions for read-only checks. Run the Worker rehearsal described below before any Worker update.

The admin plan now loads from /api/admin?view=plan. The report requires confirmed admin access. Operator scripts sending production credentials accept only the production origin. Test fixture sign-ins also accept loopback. For a newly created Stripe webhook, retrieve the signing secret in Stripe.

## 25 December 2026 · CVs, form checks and release verification

If both map reads return 503, check the duration of ezjobs_atlas. A warm Vercel function may serve its last successful public snapshot up to five minutes from the original read. The backup sets no-store and a failure never extends it. A cold function has no backup. The smoke tests use PREVIEW_URL=https://www.ezjobs.company with scripts/verify-laptop.mjs and scripts/verify-navigation.mjs.

Run `npm run build`, `npm run check:performance`, `node scripts/verify-cv.mjs` and `node scripts/verify-extension.mjs`. With Vite preview on 127.0.0.1 port 4176, run `node scripts/verify-apply.mjs` and `npm run verify:seo`. The application checks use local fixtures. Run `node scripts/seo/verify-search.mjs` against production to check crawler routes. Keep checking indexed pages separately.

Only the catalogue GET with application=1 reads the Recruitee form, after the standard role access check. No CV goes to the EzJobs API. On the client a second check precedes one direct multipart request. Only HTTP 201 advances the tracker. Browser locks and a local marker prevent accidental repeats in that browser. They cannot deduplicate across devices. Do not retry an uncertain response automatically. Direct uploads accept PDF or DOCX up to 5 MB, with text for preparation only. Extraction reads up to ten PDF pages and 60,000 characters. Scans need a text version.

The build packages extension/ as /ezjobs-apply.zip. Chrome users unzip it and use Load unpacked on chrome://extensions with Developer mode enabled, then reload EzJobs. The extension transfers the selected file to one matching tab and never submits. The service worker holds the handoff in memory for at most 20 seconds. The extension is not listed in the Chrome Web Store.

## 25 December 2026 · Bing: what to check

- `announced` on the index Worker's /status went through at 16:07 UTC on 25 December. Keep `failed` null. Bing Webmaster Tools, IndexNow, should list the same addresses.
- 28 December: whether the job sitemap index shows all 14 files (it showed 7), pages held, pages opened a day, and any new reply from Bing in Gmail (REQ00485879 and REQ00485887 both got the same automatic answer). Email to bingwb@microsoft.com bounces.
- 5 January: compare Google's indexed pages and list impressions. Employer pages lost about 390 links each to the worldwide lists, and Google sees that too.
- To undo the release: Worker dd22ff95-bd4c-4145-aaf4-6301375204e0 is the one before.

## 24 December 2026 · Homepage lists and the traffic plan

/front of the index Worker returns the homepage's lists (cloudflare/jobIndex/front.ts). scripts/seo/build-product.mjs saves them at build time as /lists.json and inside index.html. When the Worker does not answer, the live site's own /lists.json is used again. The lists change only with a release of the site, so release at least once a week. A Worker release reaches the store that holds the index about two to three minutes after wrangler says it is done. Until then the store answers with its old code, and a "not found" given in that time can be kept for a while at the same address. The figures in src/components/AdminPlan.tsx are typed in with their date: update them on Mondays. Addresses of the outside dashboards are in src/components/Dashboards.tsx.

The homepage links 1,870 lists since 17:20 UTC. Google accepted a manual request to read the homepage again, and that used the last manual request of the day. Next in line: /jobs/internships/tech, which Google has found and not read. The homepage goes first in Bing's next hundred. IndexNow still answers 429 and is left alone. The figures on the Traffic plan page (src/components/AdminPlan.tsx) are typed in by hand: measure them again each Monday.

## 24 December 2026 · AI and search activity in the admin

server/siteReaders.ts, the Readers part of src/components/AdminGrowth.tsx, and /report of the index Worker are new. docs/operations.md, "Who reads the site", says which keys they use. A new reader needs one line in `agents` of server/siteReaders.ts.

## 23 December 2026 · Resume here

Checkpoint at 17:20 UTC. Everything finished is on main and the ezjobs-index Worker is deployed from it. Both free Cloudflare limits ran out during the day, so job pages answer 429 until 00:00 UTC and the site shows the live catalogue alone. Right after midnight: publish by hand, check /status, release the homepage footer group "Tech jobs" with the llms.txt lines, and watch the first index with older jobs. .github/workflows/job-index.yml holds a one-off read at 00:09 UTC on 24 December. Remove that schedule and its condition afterwards.

Tech first. One parameter, tech_only=true, means the technology view in the database, the index Worker and the site. The site's own address says industry=all for the wide view. An employer is technology when scripts/index/tech.txt says so, and otherwise when its adverts and titles do (techEmployer). A role is technology when its employer is, or its title is (shared/techTitles.ts). To correct one employer, add its slug to tech.txt. The live catalogue keeps its answer in ezjobs.browse_facts.tech_title and ezjobs.tech_companies (migration 202612231300). The first request of the Job List has a fixed text, `city=world&tech_only=true&sort=recent&facets=true&limit=40`, and the saved first pages depend on it.

Older open jobs. OLDEST_POSTED in shared/postingWindows.ts is 180 days. The builder makes two passes: first exactly the usual index, then older adverts behind it. `head.roles` stays the 45-day count that every list, page, map and figure uses, and `head.older` counts the rest. Only posted_days=180 and an address of one role reach them. The live catalogue goes back 45 days, so api/catalogue.ts and the street map never ask for more. Workday says only "30+ days ago", so it brings none. MOST in scripts/index/build.ts is the ceiling, and the publish log shows what was left out as cut.

Tech job pages. A list address followed by /tech holds its technology jobs (kind "tech" in shared/jobIndex/pages.ts): after a place, a state, remote, English-speaking, visa sponsorship, relocation, licensed sponsors, internships and graduate jobs. It needs 10 jobs at 4 employers. Deploy the Worker before publishing an index with a new kind of page, because an older Worker cannot read its address.

Rehearsal. Before a Worker release, run the real worker.ts with wrangler dev --local, load an index through a test entry that replaces fetch, and read a few hundred pages. Nothing in it may reach the outside: the store sends IndexNow notices by itself.

How the job index works. .github/workflows/job-index.yml reads 16 hiring systems at 21:37 UTC: Oracle, SuccessFactors, Rippling, BambooHR, Pinpoint, Workday, Phenom, Paylocity, ADP, JazzHR, softgarden, Breezy, Eightfold, Jobvite, Gem and Homerun. world-index.yml reads eight more at 02:53 UTC. Publishing runs at 01:11, 05:11, 09:11, 13:11 and 17:11 UTC and after each read, always with the newest approved list. scripts/index/publish.ts builds the index and the ezjobs-index Worker serves it to the Job List, Directory, role pages, job lists, salary pages and sitemaps. A build with under 60% of the live roles is refused and the live index stays. Runners cost nothing while the repository is public, and the first job stops the workflow if that changes. Publish by hand with `gh workflow run job-index.yml -f task=publish`. Read one system by hand with `-f task=all -f lane=successfactors -f minutes=120`. Check https://ezjobs-index.sapnilbhatnagar07.workers.dev/status.

Reading a system again. RULES in scripts/index/sweep.ts makes one system's sites due at once, so raise its number when only that reader changed. LIGHT_READING in server/jobLight.ts does the same for every system. Raise it only when more adverts qualify everywhere.

Places. server/jobPlaces.ts asks the reviewed list for Europe and the United States first, then gazetteer-world.json. The last code in a label is the country and the codes before it are regions. A name several places share needs support from the rest of the board, and a role with no certain place is left out. Before changing a rule, compare old and new readings on stored roles and look at every change. server/remoteReach.ts decides which regions a remote role is open to.

Approving employers. New boards wait until scripts/index/approved.txt has their line. The publish log lists the names. Start a line with "-" to leave a board out for good. Write `system:address  # Name`, or `system:address = Name` when the board's own name is unclear or the employer also appears on another system under another name. Both parts of the file stay sorted. Leave out staffing and recruiting firms, talent networks, commission-only agencies, franchises, tests, private boards and names that do not say who is hiring. Held on purpose: BambooHR morristechnology, peoplescience and sentryusa, and SmartRecruiters McDonaldsOesterreich. scripts/index/sites.txt holds checked employer sites for icons and wins over the finder.

Workday. It answers with a rate limit and a robot check. Do not work around it or retry by hand. The nightly read takes it slowly, and about 4,700 employers remain.

Assistants. www.ezjobs.company/mcp lets ChatGPT, Claude and other assistants search the jobs. cloudflare/jobIndex/assistant.ts answers them and /status counts the questions. Submitting it to a registry needs the founder's yes.

Hiring report. cloudflare/jobIndex/reports.ts writes /jobs/hiring-report and one page for each week. A week is recounted for three days after it ends and never changes after that.

Free limits and crawlers. Cloudflare gives 100,000 Worker requests a day for all Workers together, copies from its cache included, and 100,000 store requests. Both reset at 00:00 UTC. Above them every Worker answers 429 with "error code: 1027". Vercel gives 1,000,000 requests and 4 hours of computing time over the last 30 days, and can pause every project above that. CRAWLERS in worker.ts gives each bulk crawler its own share of new pages a day, ALL_PAGES caps everyone, and /status shows both. A crawler over its share gets a 503 with a time to come back. Search and answer crawlers (Googlebot, bingbot, OAI-SearchBot, ChatGPT-User, Claude-SearchBot, Perplexity-User) have no share of their own. The background PerplexityBot may use up to 36,000 builds. "cache" in cloudflare/jobIndex/wrangler.jsonc keeps finished answers in front of the Worker, and keep() says for how long. The cache stands in front of the sign-in checks, so any private answer must say no-store. A new deployment starts with an empty cache.

The domain runs through Cloudflare. Since about 17:00 UTC on 23 December the name servers of ezjobs.company are Cloudflare's, on the free plan. www is proxied and ezjobs.company alone still points straight at Vercel, which redirects it to www. The ezjobs-index Worker answers /jobs*, /job/*, /role/* and /mcp* itself, so those visits no longer count on Vercel. The routes stop at the daily limit ("fail closed"): sent on to Vercel, the same crawlers could pause the whole site. vercel.json keeps its rewrites for them as the way back. Three settings matter: encryption Full (strict), a cache rule that never keeps /.well-known/ or /api/, and browser cache time "respect existing headers". A redirect rule sends GPTBot, Meta's bulk reader and Ahrefs from single job pages to robots.txt, as vercel.json did, before they cost a Worker request. Change the two together. Bot Fight Mode, managed robots.txt, Bot Preference Sync and page insights are off. Routes, rules and records are changed in the dashboard. docs/operations.md says how to go back.

Startup lists. Built and deployed, but silent: no employer is called a startup until scripts/index/startups.txt exists. The publish log lists the names under "Startups by their own adverts". Read the largest, put `-slug  # Name` in that file for the wrong ones and `slug  # Name` for missing ones, then publish. That brings /startups and its funding rounds after places, roles and remote, and /jobs/statistics/startup-jobs.

Weekly job emails and the lifetime pass. server/jobAlerts.ts and docs/operations.md explain both. Still to see once: a real checkout page at £39 and the first real email.

App files. Each production build keeps the files of the last 14 days (scripts/keep-assets.mjs), because Google and open tabs ask for them after a release.

Telling search engines. cloudflare/jobIndex/announce.ts sends changed addresses to IndexNow, one URL every four minutes and at most 360 a day (NOTICES). HTTP 429 stops delivery across participating engines for at least six hours or longer if requested. api.indexnow.org refused the Worker from 23 December, after 28,100 in two days, while it took a notice from a laptop on 25 December. On 24 December the queue of 34,989 unchanged addresses was dropped. That takes effect with the first index published after 16:05 UTC. Never send the whole site this way.

Telling Google. The same file sends job pages to Google's free Indexing API: 10 every five minutes, at most 200 per day in California, which starts at 08:00 UTC. Google takes only pages with its job data, so the queue holds free, dated technology jobs of the last two weeks whose stored advert names a place, one per employer before anyone gets a second. After every third job it reports one that closed, and only once the site itself answers 404 or 410. /status shows it as `google`. The service account's key is the Worker secret GOOGLE_INDEXING and is kept nowhere else. The account proved it owns the site through the second google-site-verification tag in index.html. Removing that tag ends its access.

Role texts. Each publish reads up to 60 batches of 100 stored adverts through api/world.ts?texts=1 and stops at the first slow or refused answer. The publish log shows the numbers as filled and left.

Free roles. LISTED_SHARE in src/lib/accessRules.ts sets the share of employers whose catalogue roles are free. It is half, and all is the only wider step. Google had indexed 183 pages by 18 December, far fewer than the pages already free, so opening more would not bring visits yet. Watch pass sales and free applications before changing it.

Themes. scripts/nightTheme.ts names every fixed colour and src/lib/nightColours.ts decides its night value. shared/theme.ts sets the choice on pages written outside the app. Admin and the world map keep their own switches.

Compression. Any new page type served through the index Worker needs Vary: Accept-Encoding. Test by asking for a page with br first and then with no compression.

Connection stalls. On 22 December about one connection in four to 216.198.79.65, one of the addresses Vercel gives www.ezjobs.company, stalled for 7 seconds or more from the founder's network. Retest from a second network before acting. Do not imitate crawlers against production, and leave the DDoS protection on.

Resume in this order.

1. Finish the release described at the top, then remove the one-off schedule. shared/siteLinks.ts and public/llms.txt hold the "Tech jobs" links, uncommitted on purpose. Commit them once an index with /tech lists is live.
2. Read the startup names in the first publish log after the reads of 24 December, write startups.txt and publish. Then watch Cloudflare's Worker requests and Vercel's for a day and raise the shares in CRAWLERS if there is room.
3. Read the new waiting names after the first reads with older jobs. Boards that hold only older jobs appear there too.
4. Fill ezjobs.browse_facts.tech_title for rows that are still null, at most 1,500 at a time, after 30 steady minutes.
5. Compare the live sitemaps with the saved list. Check that Job List and Job Maps count 45 days and the Directory 21.
6. Remove the list named misread in scripts/index/build.ts once every board has been read since 22 December.
7. Measure Vercel requests and CPU, Cloudflare requests and database size over a full day.
8. Real icons for the live list. 1,228 of 2,881 live employers showed initials. Update ezjobs.companies.website in one bounded migration.
9. On 1 January 2027 update the visa salary guide: German official notice, UK shortage list and any Irish amounts.
10. Outreach. Eight messages were sent on 22 December. Check for replies and new listings from 29 December. Send no follow-up without the founder's yes. The Careers & Enterprise form needs the founder. Reddit is parked until the founder reopens it.
11. The 48 reviewed Germany and Amsterdam employers, if database health and space allow.
12. Rerun npm run verify:schemas. The outside validator refused requests (HTTP 405).
13. Remove the ezjobs-lab Worker and the extra worktree used for testing, after the founder confirms.

Product Hunt. The launch is on Tuesday 5 January 2027. The founder signs in that day.

Waiting for the founder. The launch steps that need a sign-in. Deleting the 32 Vercel deployments older than seven days is permanent and needs a clear "delete the 32".

## 22 December 2026 · Launches

Admin, Launches shows the EzJobs page once a site is live, so set its url then. Then also add the site to listedOn in shared/listedOn.ts, as a name without a link. The founder allows links only to ScrollLaunch, Nick Launches and FoundrList, because their free listings need one in the homepage. Fazier needs a Domain Rating above 0 (Ahrefs says 0 on 24 December 2026) and three comments by the founder. Twelve Tools asked for one. ScrollLaunch has one, agreed on 24 December, because its link to EzJobs counts for search only in return. Its logo is a place in src/listed-on.webp, 48 pixels each. Keep notes under 45 characters. It reads ezjobs.launches through ezjobs_admin_launches and saves with ezjobs_admin_launch_save. Add a site with `supabase db query --linked`, never in a migration, because this repository is public. Use free plans only and never enter a card. Several sites reset to a paid plan when their form reloads, so check for $0 before confirming. The founder does votes, comments, codes and robot checks. ScrollLaunch checks the homepage every week for its link, so keep it in the built HTML. public/.well-known/scrolllaunch-verify.txt proves ownership to ScrollLaunch and must stay.

The MCP Registry lists the connector as company.ezjobs/ezjobs, version 1.0.0, since 24 December 2026. Other directories copy it. Ownership is proved by the TXT record that starts v=MCPv1 on ezjobs.company at Cloudflare. A new version needs the matching private key, which is not stored in this repository. Without it, make a new key, replace that TXT record, then sign in at /v0/auth/dns and post the entry to /v0/publish. Raise the version for every change.

Missing adverts. scripts/index/texts.ts reads SmartRecruiters adverts the database lacks for up to 10 minutes a publish, four at a time, and stops when the feed asks. The publish log shows the number as filled. After several publishes, check the 4 noindex addresses in Search Console, Pages, and press Validate fix there.

## 22 December 2026 · Google Search Console OAuth

GSC_OAUTH takes precedence over the earlier service account. Use /admin#google on www.ezjobs.company to connect the Google account with access to the verified www property. The only callback is https://www.ezjobs.company/api/admin?view=google-return. The production variable contains the web client credentials and a separate wrapping key. Changing that key requires consent again. The private bucket keeps the encrypted grant separate from the latest successful aggregate. Never log the callback query or grant. Performance refreshes when the report opens and every 15 minutes while visible. Use the dated indexing snapshot procedure below for the separate Pages report.

## 22 December 2026 · Admin visitor and search reports

Admin Overview, Google and Search pages read /api/admin?view=search with the existing admin check. The production GSC_SERVICE_ACCOUNT is for ezjobs-search-reader in gdrive-integration-with-mcp. Google authenticated it but the www property rejected the new email. This approach has been superseded by OAuth. The API reads up to 28 prior Pacific dates. Google supplies no site-wide Pages total there. Record real counts with `node --env-file=.env.local scripts/seo/index-coverage.mjs YYYY-MM-DD indexed excluded`. Append `start end clicks impressions position` to update the performance fallback. All dates are ISO dates. Use the verified www reports only.

Visitors and Acquisition count distinct PostHog IDs with page views. The service-only analytics staff RPC excludes confirmed admins by signed-in ID. Signed-out visits may still count. Results before this change include staff and use different visitor definitions.

## 21 December 2026 · Asset checks

Run node scripts/brand/icons.mjs to regenerate the six icons from scripts/brand/mark.mjs. Legacy icon names and four old guide image paths resolve via vercel.json. The November and December prototypes use design-prototypes/shared for their font and reels. The two dated prototype servers were checked locally. The About videos are in public/media/about. Verify the production build with npm run check:performance and the local guide checks. The deleted city board was separate from both interactive map views.

## 21 December 2026 · Maps and search checks

The startup script in index.html and src/lib/publicRead.ts share the parsed public response. Both must finish parsing before accepting a response so an interrupted download still falls back. Check firstRead.test.ts and publicRead.test.ts together. Map highlights stay inside MarketCanvas. The atlasPins tests compare the optimized groups with the original pixel test, including the 180 px margin.

On /map?focus=london, click a numbered pin repeatedly to reach named employers. Shift-click a group for the ranked list. Shared locations and groups at maximum zoom open that list automatically. Test the wheel directly over labels and the zoom controls up to level 20. Select a job with a mapped city and check that Escape restores the previous view. Country-wide and regional roles have no job pin. Find jobs also supports a city-wide keyword search. The industry and Y Combinator filters are employer-only, so clear those two filters before searching across employers. The locked preview reads text only from data-role-preview on the existing public job page. Keep that marker in server/discovery.ts. Full jobs use JobDetail and the existing authorization checks. Verify with scripts/verify-laptop.mjs against a configured local build.

The dated summaries and comparison tables use the Directory snapshot. No extra database reads or new schedules. See docs/growth-plan.md for the traffic baseline. Use scripts/seo/verify-search.mjs against a local server with Directory routes. Its test user agents check response markup only. Avoid repeated crawler simulations on production.

## 21 December 2026 · Catalogue recovery procedure

The following supersedes the earlier bulk instructions. The scheduled collector takes at most two new feeds per pass, reads one employer at a time and avoids Directory and maintenance minutes. Existing feeds remain eligible. A shared 90-second lease protects bounded work. A refused lease, slow response, timeout or pressure on space means stop. Do not overlap jobs, dispatch feeds by hand or retry an uncertain write. No change to retention or customer data cleanup was authorised.

After a crash, check the singleton ready flag in ezjobs.browse_progress. An absent or false flag keeps the live query in use. Only after 30 steady minutes and with space below 435 MB, run `node --env-file=.env.local scripts/backend/warm-browse.ts 32` in a quiet gap. Each call covers up to 40 pages of 180 rows and reports progress. Check health between calls and stop when ready. Jobs and office changes maintain the table from then on. No scheduled full rebuild is needed.

Use `node --env-file=.env.local scripts/backend/fill-descriptions.ts --minutes 0.5 smartrecruiters:BOARD` with reviewed UK boards first. The manual pass skips unusable responses, reads one detail at a time and writes at most four together. For expansion see docs/growth-plan.md. Compare EzJobs list totals with the 45-day rules. Keep Directory counts on 21 days. A cache HIT or SAVED response is never evidence of uncached speed.

At 19:10 UTC the projection became ready. The one-pass Directory, compact city counts and revised disabled-board lookup are live. The last manual read took 1.38 seconds at the database, so manual expansion stopped. At 19:16 UTC 11 of 25 registered employers awaited their normal first read. Allow the scheduled collector to drain. Check storage and recent pass times before resuming. The UK batch timed out at the client but all four rows were present afterwards. Do not replay an uncertain write. Use the ignored test-results/perf21/stability.mjs locally for Vercel catalogue 5xx coverage from 19:10:17 UTC, including gaps. The outgoing command contains no credentials and the reports contain no visitor data.

## 21 December 2026 · Database outage, restarted at 17:24 UTC

From about 16:52 UTC the Supabase server stopped accepting connections. Sign-in and filtered searches failed. It answered briefly at 17:09 and was failing again at 17:14. A description fill, a local import and the scheduled collector had been running close together on a server with 406 MB of memory, followed by a heavy totals query. That load is the likely cause and is not proved. All local jobs were stopped at 16:54. The home list, map and city list kept loading from the Worker's saved copy, which lasts six hours.

The founder restarted the project and the server came back at 17:24:21 UTC. London, Germany and sign-in answered at 17:26 with 50,905 open rows and 2,977 feeds intact.

Do no bulk work until searches and sign-in have been steady for at least 30 minutes. Never run ingest, fill-descriptions and heavy queries together. Registering many boards at once also makes the scheduled collector read up to 24 every three minutes.

Migration 133 lowered page reads for the worldwide and UK lists but raised the London list from 21,815 to about 45,000. Fix that next.

Waiting work: 11 new employers unread, and a Germany and Amsterdam shortlist of 223 employers in the ignored files test-results/sr/shortlist.json and test-results/cloud/shortlist.json. Their application pages have not been checked. Publish them with publish-boards.ts apply <dir> --roles N --boards <dir>/shortlist.json --apply, which takes five employers at a time in list order.

## Reddit invitations · 21 December 2026

Admin Marketing links to /admin#reddit for private thread replies, rules review, editable copy and comment permalinks. On ezjobs-uk-discovery install scripts/seo/reddit-agent.ts and run-reddit-agent.sh in ~/ez-reddit alongside the private feeds file and signer.pem (owner only). The customer hook ~/.agent37/hooks/post-restart.sh uses scripts/seo/agent37-restart.sh to start both independent locked loops. Check latest.log and previous.log in ~/ez-reddit. Keep pending.json through outages. Reissue an Ed25519 signing identity on the host and replace only the public key in server/redditAgent.ts if rotating. Never put Supabase credentials, Google account credentials or a Reddit session on the sandbox. Queue one suggestion per invitation via scripts/seo/editorial.ts with id thread-POSTID. Open the thread before approving and check community rules. Commercial API access is pending, with zero budget. No automated Reddit reads or publishing.

## 21 December 2026 · Log clean-up and 30,000 listed jobs

npm run ingest -- N reads five employers per pass. scripts/backend/visitors-first.ts holds the shared speed check. It stops the run after two minutes of a slow site, so rerun later if it prints Stopped or stopped true. New employers also enter the scheduled collector, which reads up to 24 every three minutes, so a local run may find nothing left to do.

The automatic clean-up still keeps 30 days of collector logs and does not prune cron.job_run_details. The founder approved the one removal above, not a new retention period.

node --env-file=.env.local scripts/backend/fill-descriptions.ts --minutes N smartrecruiters:Name stores about 120 descriptions a minute at most. Roles past 21 days are not filled.

## 21 December 2026 · List failures and a small database server

Migrations 120 to 133 and both marketing migrations are live. The collect-feeds function was redeployed after 131. Worker version 46f916b0 is live. Deploy it from cloudflare/ with wrangler deploy --keep-vars. X-EzJobs-Cache reads HIT, MISS or SAVED, where SAVED means the database was slow or down and an earlier copy was sent. The pulse never uses a saved copy.

The database has very little memory. Avoid heavy or repeated timing queries against production while visitors are on the site. Every write also moves the pulse version, which makes open pages ask past the caches. scripts/backend/fill-descriptions.ts and npm run ingest check the live site and pause for that reason. The scheduled collector still attaches two SmartRecruiters descriptions per pass, and a role page reads its text live until then.

After a large change in catalogue size, compare page reads for the home, UK and London lists. ezjobs._eligible is set to 25,000 rows and random_page_cost 4. If the list grows far beyond that, raise the row estimate.

## 21 December 2026 · Daily marketing approvals

Use /admin#marketing to review the shared queue. Migrations 202612211520 and 202612211521 are live. The marketing job in world-index.yml runs at 06:12 UTC. Its main-branch identity reads and updates marketing/indexnow.gz in private storage. It keeps yesterday's address list to compare with today's. The index Worker tells IndexNow about changes itself, 60 addresses every five minutes (cloudflare/jobIndex/announce.ts). Its /status shows announced: accepted today and yesterday, waiting, and the last failure. The separate local task Prepare EzJobs marketing drafts runs around 08:30 London time and needs access to this workspace. Run node --env-file=.env.local scripts/seo/editorial.ts list to inspect work. The queue command accepts a private JSON array in test-results. Replaying an ID never changes an existing draft or decision.

## 21 December 2026 · Marketing and search visibility

Open /admin#marketing for three independent drafts with follow-up fields saved per account in this browser. Sign-in and publishing happen on the destination sites. The UK study uses scripts/ops/reddit-uk-snapshot.sql and the frozen sample in shared/workPatterns.ts. Regenerate its chart with node scripts/seo/study-chart.mjs if revising the sample.

Use /admin#bing for a single changed page. The index Worker sends Directory changes itself.

## 21 December 2026 · Repeatable job aggregator

Migrations 120 to 128 are live and collect-feeds is version 13. Follow the growth plan for the four-step loop. Do not replay test-results/aggregate/plan.json. applied.json lists boards already handled.

Check the first scheduled sweep at 02:53 UTC on 22 December, Vercel Fluid Active CPU after a day (the Directory now refreshes every ten minutes instead of two), storage against 450 MB, and ezjobs.feed_route.fallback_runs, which stood at 14.

Unattended publishing is off by design. AGENTS.md requires review of discovered boards.

## 21 December 2026 · Canary Wharf skyline

The queued skyline changes are complete. The shared illustration is in src/folio.css with the Map crop in worldMap.css. The Directory header gradient is in public/directory.css. No changes to collection or access.

## 21 December 2026 · UK discovery shortlist

Do not reapply test-results/dec21/approved4 through approved6. Review the local UK-published-2026-12-21.csv audit and verify-priority.py for this run. Older reads expire. The new report field uk counts distinct titles with GB signals. It is optional on earlier archives. Check a new scheduled discovery run before drawing conclusions on ongoing yield. Production collection is separate from private shortlisting. Keep the Canary Wharf requests in plan.md queued while scaling continues.

## 21 December 2026 · Live regional Greenhouse collection

The live scheduled collector now supports a bounded Anduril regional snapshot. Edge collect-feeds version 12 deployed. No SQL migration. Anduril, Cloudflare and Esri were registered and confirmed public. Do not replay test-results/dec21/pilot or cfboth. Cloudflare uses an explicit posting location when its main label is only a work mode. Compare direct links against eligibility after cache expiry. The offline reviewer remains separate. Earlier general oversized blocks still apply to unapproved boards. The Agent37 discovery copy needs the matching adapter when next synced.

## 21 December 2026 · Incremental regional review

The offline Greenhouse reviewer uses a private state file. See docs/growth-plan.md for the command. Revalidate before registration. Preserve the oversized feed guard and keep pending batches out of public counts. There is no production import from the prototype. The user queued a matching Canary Wharf skyline for the Job Maps left pane, Directory and Admin after aggregation. See plan.md.

## 21 December 2026 · Large employer discovery

Local evidence in test-results/dec21/gaps.jsonl and large.ndjson expires. Refresh before using. The new discovery mode is opt-in for the scheduled GitHub discovery script and screen-regions.ts. It does not change the production feed worker. queue-regions.ts prevents registration for oversized snapshots. Do not bypass this guard. Production needs a bounded refresh and closure path first. Safari reconnected after the earlier check and passed private first visit, map, Tracker and return to list.

## 21 December 2026 · UK employer review and first visit

The 70 GB employer feeds are live through the existing scheduler. Do not replay registration. The local audit is test-results/dec21/UK-employer-review-2026-12-21.csv with one decision per board, and published contains the 137 matched URLs. Refresh evidence before any retry. Public List and Maps agreed on 13,410 worldwide and 3,088 UK at the check. Counts roll with time. No migration, secrets or billing changes.

Use a fresh browser context at / to check both welcome choices. The remembered key is ezjobs.view-intro.v1. Check shared URLs separately. The laptop script checks rendered map pins because production can reuse a Cloudflare response without calling the catalogue endpoint. It passed locally and on production. WebKit also passed both welcome paths on production. The Safari application window was unavailable. The older discovery script includes a pre-existing 320px overflow check outside current desktop scope.

## 21 December 2026 · Autonomous UK discovery and regional collection

Migration 119 is applied. The CLI could not refresh its optional migration cache, then the linked dry run confirmed no pending changes. The deployed collect-feeds canary rejected unsigned traffic and completed four signed reads, three unchanged, zero failures. Local database tests, server type check and 461 unit tests passed. Unchanged feeds keep their existing validators. Automatic additions arrive on subsequent changed snapshots. Do not clear every validator.

Agent37 needs matching scripts/backend/uk-discovery.ts, scripts/backend/uk-employers.ts, server/sponsorRegister.ts, server/atsAdapters.ts and server/sourceWorker.ts from this release. Preserve the previous state and original detached loop. Check test-results/uk/state.json.priorities and latest.log after the next scan. Do not put production credentials on the VM. See the growth plan for boundaries.

## 21 December 2026 · Technical roles in team filters

Agent37 runs the discovery and title rules from 55fc55e. Verified checksums, one loop, 371 boards scanned and 52 leads before new technical counts accumulate. The private register matcher runs locally. Deployed collect-feeds with updated team and exclusion rules. The unsigned request returned 401 and the signed canary returned 200 with no due boards. Migration 118 applied, subsequent linked dry run clean and no outstanding team corrections. Local database, server type check and 452 tests passed. Feed hashes preserved.

## 21 December 2026 · UK employer coverage and technology discovery

Migration 117 applied. The CLI could not refresh its optional migration cache, but the linked dry run then showed no pending migrations and the live function passed role checks. Server type check, 451 tests and local PostgreSQL suite passed. See progress for 219 verified additions. Review test-results/smap/ locally and refresh all evidence before reuse. FE fundinfo and Fuse Energy returned Workable 429s and OpenPayd timed out. All three are scheduled to retry and excluded from the snapshot. Check their outcomes before rescreening. Avoid parallel operator scans on the same provider. Agent37 only discovers leads. Recheck running code after any VM restart.

## 20 December 2026 · Reviewed UK regional feeds

Migration 116 applied and verified. The CLI's optional Docker migration cache refresh failed. Local PostgreSQL regression suite and 449 tests passed. Agent37 runs the discovery loop from afd8601 with auto-sleep off, no database credentials and no automatic publication. When updating, refresh worldIndex.ts for canonical GB labels. After a machine restart use the growth plan command. The first scan surfaced seven of the newly reviewed Workable and Teamtailor feeds. Future Publishing was independently checked. Look for newly discovered tenants, exclude all registered and held boards and recheck URLs before activation. UK city scope remains limited to enabled cities. Monitor intermittent catalogue timeouts around scheduled work before further bulk intake.

## 20 December 2026 · UK employer discovery

The founder manually stopped the Agent37 instance on 21 December at 19:07 and chose to leave it off on 22 December. The GitHub sweeps replaced its employer search, and the Reddit invitation scan is paused, so an overdue scan in Admin is expected. Do not start it or add funds without a new request. Earlier setup: the sole Agent37 US shared instance is ezjobs-uk-discovery. The blank EU VM was retired. Auto top-up is off. See growth plan for commands. Production now includes the London cohort of Mistral AI, Financial Times, Pay.UK, LHV Bank, Octopus Money, Atominvest, Flow Engineering, CodeRabbit and Rightmove. Do not replay the manifest. Separate UK lead review from the production scheduler. Preserve billing and founder holds.

## 20 December 2026 · Agent37 trial and London coverage

The temporary Agent37 instance was removed after the six-board read test. The dashboard still displayed $5.00. No secrets or production writes on that host. Supabase Edge still schedules collection. Three reviewed London feeds are already live via the existing collector. Do not replay the import. Recheck remaining leads before activation. See growth plan for the read-only benchmark.

## 20 December 2026 · Date filter verification

b199dd0 verified Ready at www.ezjobs.company. Cloudflare recent and map returned the same counts for all eight windows. A 30-day-old Adyen preview returned 200 with noindex. The guide manifest follow-up updates timestamps and text digests for the 11 revised guides. Both the 21-day Spotted limit and the 45-day default are required in public route checks.

## 20 December 2026 · Shared posting windows

Resume from Expand job search and maps to 45 days with confirmed older listings. Applied 115 after dry run and local PostgreSQL tests. CLI could not cache its optional Docker catalog, live function results verified. SQL search defaults to 45, _eligible without posted_days is still the 21-day baseline for internal metrics. Atlas group index 6 is the minimum matching days, zero for an hour. Older preview targets are noindex, outside Directory and sitemap. Older keyword matching uses employer, title, location and team instead of decompressing archived descriptions. No collection cadence, billing or hosting change. Monitor cache payload size and warm latency. See progress.md.

## 20 December 2026 · Search visibility, public answers and capacity

Resume from the commit titled Improve public search pages, sitemap coverage and AI referral reporting. Migration 114 applied to the service-only detail function after local assertions and a one-migration dry run. Saved duplicate links remain accessible with noindex. Original application access is unchanged. See docs/search-and-scale.md and ignored test-results/search20. In Safari Bing reported 6.7k URLs on the last jobs sitemap read, eight indexed URLs in Site Explorer and no AI citations. Search Console did not load. Vercel CPU 94.72% over 30 days. No external submission or new service.


## 20 December 2026 · Admin landing page comparisons

Resume from the commit titled Compare guides and job collections in protected search reports. In Admin open Acquisition, Search pages. The new landings view reads one bounded PostHog query using the existing confirmed admin check. Do not interpret a quiet window or a missing referrer as evidence that a page is unindexed. Exact guide attribution is available from release 6943a55 onward.

6943a55 verified Ready on the production alias, deployment dpl_9ie7uCVVsbJvWuG3uZGuHJ8gNDeX. Safari played every 12-second About video, switched players, displayed the written steps and expanded pricing. Media ranges returned 206. The 16:39 UTC snapshot matched 10,262 roles and unique application URLs across the product. No late or invalid rows. Cold Portugal Directory returned 200 in 1.55s. Team CPU was 94.89% at 16:33, check before increasing collection.


## 20 December 2026 · About, product films and guide attribution

Resume from the commit titled Rebuild About with on-demand product tours and static search content. The previous deployment 9c237b8 was Ready on www.ezjobs.company (dpl_FVwBonKLrp2daKisBNtKrC5C7w2g) with 10,262 fresh roles and unique URLs, 561 employers, 1,242 unpinned roles and 406,902,451 database bytes at 16:21 UTC. The Safari Vercel dashboard showed 94.89% team rolling CPU at 16:33 UTC, 3h24m for EzJobs. Check headroom and fallback traffic before adding load. No cadence or billing changes. The live India connection has yet to be measured.

Use videos/about/README.md to reproduce the three new films from public guest captures. Editable projects and Safari comparisons are under ignored test-results/latency. Keep the standalone static About response in sync with the app. Use the new guide landing attribution and webmaster data before deciding on consolidation.


## 20 December 2026 · Long-distance load recovery and guide routes

Resume from the commit titled Keep public search and the atlas usable on slow networks. Safari's local harness in test-results/latency replays public listings with a six second edge stall and unavailable map styles. This is a controlled failure case. Direct India network timings are unverified. Keep the allowlist anonymous and the application and billing paths separate. Check the Vercel fallback rate against CPU before changing the one second head start. About is next, using the current product for its video tours.


## 20 December 2026 · Admin city report and keyboard follow-up

Resume from the commit titled Speed up the protected city report and unify keyboard location search. Supabase migration 113 is applied. The only database change is a replacement for public.ezjobs_admin_geographies(), retaining the confirmed admin guard, existing privileges, empty search path and eight-second timeout. No data, collection, billing or access changes. Recheck the live alias and scope parity against origin/main. Leave design-prototypes/2026-10-23 alone. Previous deployed release 2e6caec was Ready with 10,263 live jobs and distinct URLs, 561 employers and 35 mapped cities across a product covering 19 countries. Keep the focus on desktop until the founder resumes scaling.


## 20 December 2026 · Desktop speed and workflow checkpoint

Resume from the release titled Speed up desktop routes and refine search, maps and application workflows. Parent 3543aaf. No changes to database migrations, feed cadence, sources, Stripe, paid access or infrastructure. Verify the live alias against the pushed SHA and use the latest verified inventory at restart. See progress.md for timings and their scope. Ignored test-results/quality contains paired Safari results, comparison builds and a warm Directory fixture. Keep design-prototypes/2026-10-23 untouched.

Keep the 350 KiB application budget, the 8 KiB guide startup check and deferred map and role editor checks. Members still reads up to 500 entries on the protected endpoint, now rendered in pages of 25. Guest examples never require live catalogue lookup. For repeat QA use local example mode only. Check live sessions read-only. Inventory scaling is paused at the founder’s request until desktop review is complete.


## 20 December 2026 · Gold desktop, map layers and account pictures

Resume from the release titled Bring admin typography, gold branding and six profile portraits to the desktop atlas. Database through 112 and Edge collector updated. Verify the production alias, Directory and edge count parity after cache turnover. No billing, map provider budget, polling cadence or employer changes. At 14:58 UTC the database measured 406,877,875 bytes. Recheck CPU before onboarding sources. Preserve the historical 10k supply checkpoint below. The previous cyan default is superseded by the gold brand request. Existing explicit theme choices and legacy profile IDs stay valid. Guest selection can be tested in a local Safari tab. Avoid altering member metadata during release verification.


## 20 December 2026 · 10,264 verified URLs across 19 countries

Resume from the commit titled Register reviewed employers without a mapped office. Database through 110, Edge collector unchanged after 108. The cf071d5 release and country rollout completed. Do not replay approvals109.json. At 14:24 UTC SQL, Admin, Job List, atlas, pulse and Directory agreed on 10,264 fresh listings from 561 employers. There were 10,264 distinct application URLs. Of these, 1,242 unpinned roles came from 211 boards with 599 distinct labels. Every role had a posting date, the last confirmation on each was under 24 hours old, and 153 roles were within one day of expiry. At 14:27 UTC database size was 406,853,299 bytes. Nine HTTP 200 receipts since 13:50 and no more fallbacks. Three historical failures remain. Recheck timing and the live 21-day floor after two cycles and 48 hours. Safari showed 3h45m of 4h rolling CPU. No new feeds enabled.

The unregistered Tines trial was a dry run only. Refresh the evidence for any new registration and check official identity, aliases, application pages, normalized text overlap and the budget. The 37 original boards and 30 additional screens remain leads. See docs/growth-plan.md. Leave direct Stripe webhooks and the paused projects alone. Authenticated invoice check matched two of two. One non-staff monthly account with renewal off does not prove an independent customer.


## 20 December 2026 · Countries with no city requirement

Release 1592cf9 Ready, Canada cold 1.38 s, warm requests 65–202 ms. Sitemap 10,148 jobs plus 164 collections. Migration 109 applied. Original geographies read measured 148 ms, then 742 ms cold and 128, 81, 79 ms on repeat. Directory labels 13 ms. No new feeds. The reviewed country batch in ignored test-results/scale/reads109.jsonl and approvals109.json passed the operator dry run for 112 candidates. Before resuming check reviewed_regions and live country totals. Never queue an applied batch again. The current script rejects any existing label. All 349 tests, database checks, build and performance gate passed.


## 20 December 2026 · Quality follow-up through 108

At 14:12 UTC, Job List, atlas, Directory, health and both public edge reads agreed on 10,152 jobs. SQL found 10,152 distinct URLs, 561 employers, 1,130 unpinned regional listings, 560 labels on 203 sources, no invalid rows and no late sources. All seven targeted refreshes succeeded. Three older incomplete feeds are still retrying (xai, cursor, choco). Do not assume a parent company board is interchangeable. The last three Directory builds took 839, 1,657 and 2,403 ms. Database 406,140,595 bytes. Keep new feeds on hold with Vercel at 3h45m of 4h. Authenticated production invoice check at 14:08 UTC supersedes the earlier local gap. Two of two matched, zero discrepancies. No billing changes.


## 20 December 2026 · 10,168 fresh listings

Production b65f69f Ready. Database through 107. At 14:01 UTC 10,168 distinct URLs, 561 employers, 661 enabled feeds and 1,126 regional roles from 201 existing boards. No new board approved. All five cohorts finished, zero invalid regional rows or extra office pins, zero ten-minute late sources. Do not replay test-results/scale/wave*.json. Recheck the 21-day total, Edge receipts, storage and the new directory schedule. Local credentials could not reconcile the two legacy invoices on this check. Use the authenticated production invoice check. Keep direct webhooks unchanged.


Directory cron first succeeded at 14:02 UTC in 839 ms. Run only after a successful canary on a new target. Already enabled in production.

```sql
select cron.schedule('ezjobs-directory-snapshot','2-59/5 * * * *',
 'begin isolation level repeatable read; set local statement_timeout=''15s''; select ezjobs.refresh_directory(); commit;');
```

## 20 December 2026 · Regional collection

Migrations 104 through 106 applied. f13e12a Ready. Collector redeployed with exact reviewed label support. Empty approvals preserve the original paths. Verify HTTP 200 receipts and absence of overdue feeds after the two earlier 546 responses. A rollback to an older collector would omit regional records, so keep collector and Vercel fallback in sync. Direct billing unchanged.


## 20 December 2026 · Direct Stripe delivery

The live Fabric merchant's existing destination is now EzJobs billing at https://www.ezjobs.company/api/stripe-webhook. Keep STRIPE_DIRECT_WEBHOOK_SECRET for that endpoint and STRIPE_WEBHOOK_SECRET for the original merchant alongside its existing customer and portal configuration. The separate router signing variable was removed from EzJobs. Fabric Billing Router, EzPost and Cutroom are paused on Vercel. Re-enabling EzPost requires its own verified billing destination and reconciliation of any missed events. Do not redirect the EzJobs destination back to the router.

Stripe showed HTTP 200 and received true for a manual invoice.finalized resend on the direct endpoint. This verifies signature handling without taking payment. No charge, plan or subscription changes. Check the next real paid invoice against the admin billing mirror.

## 20 December 2026 · End of session at 01:48 UTC

Stopped at the founder's request. Last application release 6134436 is on main and verified Ready on www.ezjobs.company. Database through 103. No pending application changes. Leave design-prototypes/2026-10-23/ alone. Recheck Git, current counts, budgets and cron receipts before resuming.

- Live SQL at 01:48 UTC returned 9,047 jobs with 9,047 distinct application URLs, 551 employers, 35 cities and 13 countries. Dallas, Houston, Miami and Phoenix are live. No need to repeat prior coverage changes or storage maintenance.
- 661 enabled sources, zero overdue by 10 minutes, 18 Edge dispatches and zero Vercel fallbacks. Storage 400,930,483 bytes. Last observed Vercel team CPU was 95.04% at 01:07 UTC. Treat it as a risk until remeasured. Cloudflare caches public reads and logos. Supabase Edge parses feeds. The website, protected services and fallback remain on Vercel.
- Next priority is verified worldwide coverage. See plan.md and docs/growth-plan.md. 37 new boards were screened only. No approval or queue changes from this screen. Recheck titles, employer identities, URL overlap and locations before any intake. Preserve professional scope, 21 days, free applications and saved records. No paid upgrades or outreach.
- Ignored local evidence is under test-results/dec20/. See check-new.json, recheck.jsonl, current-registry.json and absent.json. Refresh stale snapshots. Never replay the earlier writes. No new worker, DNS or billing steps are pending for this checkpoint.

## 20 December 2026 · Reviewed repeats

102 and 103 applied. Discovery ignores repeated_listing while preserving original direct links and saved history. Recompute only for a changed board with ezjobs.group_listings if needed. Edinburgh is live. At 01:34 UTC the public count was 8,897. Verify later snapshots after expiring the earlier caches. Keep free capacity checks and the 21-day gate.

## 20 December 2026 · Verified SmartRecruiters bodies

100 and 101 applied, collect-feeds redeployed. The one-off supplement already attached 388 of 389 SmartRecruiters descriptions after independent ID, employer, title and publication checks. Do not replay the temporary files. Scheduled Edge reads can add up to two verified descriptions after successfully processing eligible boards. Check real tick outcomes and storage. Washington, DC and Raleigh are published. Edinburgh held for duplicate review. At 01:20 UTC the snapshot was 8,895 fresh roles. No new polling slots or fees.

## 20 December 2026 · Public Cloudflare views and Indian coverage

099 applied. public-browse and collect-feeds deployed, with separate keys. Cloudflare now fills the anonymous first page and map directly from public-browse. See the growth plan for deployment and rotation. No DNS change or privileged Cloudflare access. Check unsigned failure, cache source and actual content after deploy. Confirm Edge poll success especially after new location invalidations. Madrid, Pune, Hyderabad and Mumbai are public. At 01:14 UTC 8,778 distinct roles were visible. Check current storage, egress, scheduler and team CPU before further onboarding.

## 20 December 2026 · Reviewed city rollout

098 applied and collect-feeds redeployed. Madrid enabled after 27 existing board confirmations. At 01:01 UTC the worldwide snapshot contained 8,649 unique listings from 548 employers. Read docs/growth-plan.md for the staged-office and publication checks. No registration wave or new billing plan. Watch the delivery status of Edge batches with changed feeds. Preserve unrelated design-prototypes.

## 20 December 2026 · Database recovery and Cloudflare logos

096 and 097 applied. At 00:43 UTC database usage fell to 392,345,267 bytes from 466,622,131. No roles or saved history removed. The operator-only compaction in docs/growth-plan.md has finished. Do not replay it as routine maintenance. Check the latest storage and CPU before another intake. Admin Operations now reads dispatch totals via the existing confirmed-admin monitor. Cloudflare serves employer icons for BrandMark with a same-origin fallback. Use wrangler deploy --config cloudflare/wrangler.jsonc --keep-vars after changes to the Worker or server/logo.ts. The large-input guard is shared. Production checks should include the default guest list, Tracker, Job Maps, directory and a signed-in operations view.

## 20 December 2026 · Feed processing moved to Supabase Edge

095 applied. The existing ezjobs-sources job runs ezjobs.dispatch_feeds() every five minutes. Check ezjobs.feed_route and the pending ID in net._http_response for live delivery. Never print the request headers. Edge Function collect-feeds takes 24 due boards, three concurrent. The next batch falls back to Vercel once on missing, timed-out or non-200 delivery. Operator rollback is select ezjobs.route_feeds(null) for Vercel every ten minutes. The daily Vercel cron and specialist tasks are still present. See docs/growth-plan.md before redeploying or rotating credentials. Database above 450 MB, intake on hold.

## 19 December 2026 · Directory batch and ingestion headroom

094 applied. Registered feed claims continue every ten minutes, up to 48 at four concurrent reads. The supplemental sponsor lookup now runs at 07 minutes past even hours UTC, 12 runs per day. The private seven-provider discovery schedule is independent. Current pressure is summarized below. Watch CPU usage, scheduled runs and overdue boards before considering a higher cadence.

Directory RPC page size is 12,000. Restore the client page size before reverting SQL. The first production comparison returned the same 8,832 raw directory tuples in one request instead of two. This count includes roles without an enabled city. Use the atlas and public Job List for public counts. 503s occurred on a collection at 23:20 UTC and one job detail at 23:31 UTC before 094. A cold 2.29s sample means sustained sub-two-second response is still unproven. Do not weaken eligibility to serve stale jobs.

## 19 December 2026 · Seven-provider discovery rotation

The expanded queue merged 63,913 candidate addresses locally across seven ATS providers. These are possible boards, not distinct employers or public jobs. The scheduled workflow uses pinned offline directory inputs, then only the existing public ATS adapters. No arbitrary host discovery. Inspect the latest world-index.yml run and Admin Growth for the current observed results. Only the discovery task uses the larger queue. The Cloudflare release dadda02 is live. A standard non-truncating vacuum cleared 6,562 dead job rows and 14,289 dead TOAST rows for internal space reuse. DB size still measured 459.04 MB, no records removed. Keep registrations paused above 450 MB and check CPU, saved history and live role counts before further expansion.

## 19 December 2026 · Cloudflare public reads and feed CPU

Production Worker ezjobs-public is deployed on the free Workers subdomain. Config and tests are under cloudflare/. Deploy with Wrangler using --keep-vars. Only SUPABASE_URL and SUPABASE_PUBLISHABLE_KEY are set on the Worker. Never send a service key or browser credentials. The map and guest first page retain origin redaction and use edge caching. City list and worldwide pulse use the existing anonymous RPCs directly. Remove the client publicRead calls to revert. DNS, Stripe, auth, private APIs, SEO and ingestion have not moved. The site is still on Vercel Hobby, which has commercial-use restrictions. Budget remains tight. At 23:25 UTC the team was at 94.97% rolling CPU, EzJobs 3h24m. At 23:26 DB size was 459.04 MB, over the 450 MB expansion pause point. Do not activate more boards until storage and CPU headroom recover.

The first five-provider run 50553066390 checked 441 of 500 selected from 30,881, with 119 shortlisted and no reported rate limit. Safari signed-in overview worked. Public count was 8,529. No 100x gain has been demonstrated.

## 19 December 2026 · Five-provider employer discovery

Safari verified the new List and Board and the source picker returned 20 of 666 employers with no timeout. The new offline queue had 30,881 candidate provider addresses, excluding current board slugs. This is not a verified employer count. The private workflow rotates up to 100 per provider four times per day and keeps 84 six-hour review slots. A rate-limited provider stops immediately. Failed boards advance only if attempted. Recheck hosted discovery in Actions and the private report after release. No automatic promotion.

## 19 December 2026 · Standalone Tracker and admin filters

093 applied. Job Sources stays lazy and paginated. Its new admin-only geography query avoids scanning jobs and matching board locations to populate a dropdown. Tracker List and Board no longer load Discovery. Map is an explicit Tracker action only, never a remembered default.

## 19 December 2026 · Admin report loading and catalogue checks

The signed-in Safari overview had previously loaded but a subsequent reload stalled at Checking data. A regression test reproduced zero initial reads when visibility was hidden. Admin reports now request one initial read on open, retain the 15-minute visible-tab schedule and bound the growth HTTP request to 20 seconds. Automated checks pass. Check a foreground Safari session after deployment. The Mac window service timed out during checks. No authentication or billing changes.

On release d3be50a, 8,611 title flags matched the application classifier with zero differences. Four cached Directory reads around 20:50 UTC ingestion were 47 to 220 ms and a cold read after deployment returned 200 in 1.30 s. One cold sample is insufficient to establish sustained performance. Verified 16 sitemaps with 8,170 jobs and 133 collection URLs, no duplicates. Latest counts and capacity follow below.

## 19 December 2026 · Frontline title variants

Latest verified counts after applying 092 and rechecking all eight private index files are 8,527 public jobs at 548 employers and 13,015 private candidates. The latter overlap the public set. Of 5,216 candidate URLs absent from public jobs, 3,959 have a country match. 3,207 candidates have no resolved country. This supersedes the preceding 091 snapshot. The new variants removed 41 private candidates and one additional public listing (Breakfast Chef). Public exclusions total 84 of the 8,611 otherwise eligible records. Net change since 7,141 is +1,386. Next check the offset runs, review those URLs and the shortlisted boards within the CPU reserve described below. Use the current manifest for later counts.

## 19 December 2026 · Verified professional index and CPU reserve

Safari access recovered. Signed-in Admin Growth showed 8,528 public jobs, 13,056 private candidates and 3,211 without resolved countries. After the professional rule, the private index had successful reads for 658 of 661 sources, including six restored receipts. Of 61,201 records, 15,711 were dated within 21 days. The index omitted 796 possible repeats. Of 5,256 candidate URLs missing from the public set, 3,995 had a country match. These are review counts, never extra public jobs. The [hosted discovery retry](https://github.com/sapnilbhatnagar/ezjobs/actions/runs/50537068815) finished at 20:42 UTC with 171 boards checked, 94 shortlisted and no rate-limited provider reported. Review employers before enabling any.

Safari showed 94.7% rolling team Fluid Active CPU usage. Migration 091 is applied. Large boards now poll at 6h, others at 2h, 4h, 6h or 12h based on recent professional posts, plus existing jitter. Leases and pending polls remain unchanged. The same-minute forecast dropped from about 4,580 to 3,471 reads per day. Check actual usage, delays, storage and the next scheduled runs before any more enables. Database size was 434.86 MB, close to the project pause point of 450 MB. Revisit 060 intervals only after capacity recovers.

## 19 December 2026 · Professional roles across all industries

This supersedes the employer-level pause. The founder wants professional work across industries, including tech, sales, marketing, finance and other teams. Skip frontline and manual roles such as guards, drivers and cleaners by default. All six paused boards are enabled again. Migration 090 is applied. Scope is independent of employer sector. shared/jobScope.ts and PostgreSQL filter known titles. New patterns require a matching migration and a backfill. Keep uncertain titles available. Saved and tracked records are unchanged.

The public list, atlas and Directory showed 8,528 jobs and 548 hiring employers at 20:37 UTC. Net gain from 7,141 was 1,387. There were 73 restored roles from the six feeds. Compared the stored eligibility of 8,611 titles with the classifier, zero differences. The hosted worldwide job finished successfully (Actions run 50535771713). Its 13,300 private candidates predate the new rule. Use the current manifest to confirm newer runs. The initial separate hosted discovery attempt hit Greenhouse HTTP 429. Discovery and enabled-source schedules are now six hours apart. Rate limited providers stop immediately and deferred boards stay in rotation. Existing history and checkout rules are unchanged. Safari verified signed-in nav before losing window access. Later access attempts returned cgWindowNotFound. CLI CPU metrics were unavailable without a paid add-on.

## 19 December 2026 · Rotating technical employer discovery

World index access uses the immutable repository identity confirmed through GitHub's OIDC settings. 91d3171 corrected the first workflow's authentication failure. The workflow reads the enabled registry, plus a separate rotating group of up to 180 unapproved board addresses. No discovered feed can activate itself. Use the discovery input for a standalone employer scan. Authenticated Admin Growth reads the most recent private report. The initial independent local scan completed 173 of 180 and retained 27 after screening. Check the current GH run and manifest before inferring recency. Public catalogue recheck at 20:28 UTC showed 8,516 roles on 543 employers, net +1,375 from 7,141. All 1,376 surviving additions appeared in the sitemap. No further public wave in this release.

## 19 December 2026 · Worldwide index and quality correction

Migration 089 applied. After the founder raised relevance concerns, paused six newly added sources (marksman, cortland, barnes, lusternational, sothebys and ivcevidensia). No signed-in saves or applications were linked to those 95 jobs. Data retained. Public result after the change was 8,516 jobs across 543 employers. Do not count the worldwide index as a public increase.

The private index covers enabled boards without the office constraint. First private version read 651 of 655 feeds, 59,883 raw postings, 15,262 source dated in 21 days, 13,298 candidates, 750 possible repeats held out, 3,813 countries unresolved, 5,494 URLs outside the comparison catalogue. See docs/growth-plan.md. Admin Growth reports the current manifest via confirmed admin check. Private record counts overlap public jobs. Never reveal private shard contents, raw links or runner credentials. Continue with location precision, employer fit and deduplicated country coverage. Vercel CPU metrics via CLI required a paid add-on. A single cold atlas request took 5.43s. Do not claim sustained sub-two-second performance.

## 19 December 2026 · Reviewed board expansion and sitemap verification

Production has migrations 085–088. The 20:07 UTC snapshot had 8,611 eligible jobs, 549 hiring employers and 661 enabled feeds. This expansion started at 7,141 across 486 employers. There were 1,471 additions and one departure. The IDs and application URLs were distinct and the 21-day cut-off passed. Roles, employers and storage vary over time. Recheck before further activation.

Read the 19 December bulk collection instructions in docs/growth-plan.md. Five reviewed batches used the normal lease worker. Local evidence lives under ignored test-results/coverage, with bulk.jsonl and approved-*.json from this workstation. Never replay the approvals blindly. No scheduled discovery or automated onboarding was enabled. Fresh jobs on approved boards refresh automatically. Resume screening from the checkpoint or a fresh directory export. Verify the employer, application target and city for each new source. At the last capacity check, 433.1 MB was in use against the 450 MB expansion stop. The scheduler estimate was 4,655 reads/day, 0 over ten minutes late, with Cursor, xAI and Choco still in retry. Vercel CLI cost and CPU queries returned 404 and Observability Plus required respectively. Keep free infrastructure and recheck usage before adding more feeds.

Directory navigation shipped in c3b3084 and passed signed-in Safari checks. The live jobs sitemap is now an index. Follow all 16 children, verify the union and check 357 short descriptions before interpreting any gap. Production matches can change between requests. Do not infer search engine indexing or sustained cold latency from these checks.

## 19 December 2026 · Directory follows Job Tracker

The founder confirmed Directory should remain public after Job Tracker. Header labels now read Job List, Job Maps, Job Tracker, Directory. `scripts/verify-navigation.mjs` checks the order. No routes, robots or canonical rules changed.

## 19 December 2026 · Free storage recovery and six verified boards

Applied 082–084 on linked production. Stay on Supabase Free. Online index maintenance and a narrower keyword index cut measured usage from 483,137,203 to 411,293,363 bytes before new supply. No job records removed. The six boards added 185 distinct fresh roles. After the run 416,552,627 bytes, 37,368 stored jobs, 7,141 fresh, 486 hiring employers, 602 enabled boards. Only 33.4 MB to the 450 MB import pause. Watch re-growth, especially jobs_search_recent and ingestion_latest. Do not assume the fixed index floor moves automatically. Recheck the backlog, free-tier usage and confirmation results before another wave. See docs/growth-plan.md for the safe sequence. The dashboard warns at the threshold. This is advisory, the collector continues checking existing sources.

## 19 December 2026 · Map release checks

Vercel confirmed f1740aa. Safari verified 6,958 worldwide, 1,013 remote, 93 remote within the reviewed YC subset and 46 London roles at Wise. The atlas cache miss was 3.89 seconds and the hit 0.17 seconds. The sitemap served 6,727 locations including collection pages. These are snapshots. The follow-up keeps the city on filter reset and bounds stored-ID screening. Run npm run test:materials -- --desktop-only against PREVIEW_URL. The phone test still reports overflow at 390px. No phone-specific work, new paid services or imports.

## 19 December 2026 · City and employer map, dotted identity and regional feed screening

Migration 081 applied. The read-only service RPC ezjobs_atlas supplies public groups via /api/catalogue?atlas=1. Check the group count against public search after ingestion. The worldwide map stays mounted for /map?focus=london and the local workspace remains at /map?city=london. The first local load timed out once under database contention before retry and caching were added. Sustained cold timing is unproven. No new sources enabled at 483.1 MB. Keep design-prototypes/2026-10-23 untouched.

## 19 December 2026 · Map canvas sizing and ingestion check

Production 7be4fa1 loaded the city list but MapLibre CSS could collapse the map host. Explicit host dimensions restored interactive labels in Safari against the built preview. Verify the city pins after deployment. The 17:50 UTC collection covered 31 boards. Five samples from 17:49:46 to 17:50:11 were 200 in 0.04 to 1.86 seconds. A later worldwide catalogue request hit the eight-second upstream timeout and recovered to 6,958 roles at 480 employers. Do not claim sustained latency.

## 19 December 2026 · Search release performance and capacity

ae215a0 deployed. The first post-release size check exceeded the existing app JS budget by 1,435 bytes. Group Lucide icons on demand and keep the three-dot MUI indicator inline. An isolated PostgreSQL 17 test on 5,000 synthetic rows compared stored vectors plus GIN with the equivalent expression GIN. Total table sizes were 26,943,488 and 10,977,280 bytes. All vectors matched and a selective query used both indexes. Test representative data and plan migration headroom before any production change. This is not a production savings estimate.

## 19 December 2026 · Worldwide map and job search

The default /map shows city counts via the existing geographies request and OpenFreeMap. Use /map?city=london for the local map. Saved roles, city links and Tracker still use the office workspace. Safari exercised city search, London pin, Back, grid/list switching and a 268-role Remote Engineering search narrowed to 5 Motive jobs. Storage remains above the import threshold. Review the new coverage report before considering office changes.

## 19 December 2026 · Live search and supply verification

Production ff7b18d verified after 835185f. Safari loaded the authorised admin workspace, all seven monitored pages were Ready and both recent non-staff invoices matched Stripe. No evidence yet of independent customer count. Search Console still processing page indexing. Recheck after recrawl. See growth plan for city screening. Keep imports paused until measured storage recovers below 90% with room for scheduled ingestion.

## 19 December 2026 · Remote teams and hybrid cities

Admin 835185f deployed through migration 080. The custom-domain stylesheet and logo returned correctly and an unsigned invoice request returned 403. Search pilot now includes remote engineering and London hybrid. Verify indexing in Search Console after recrawl. Additional boards remain paused for storage. No hidden city met the 30 job and 10 employer gates.

## 19 December 2026 · Admin reporting and visual refresh

Migration 080 adds a confirmed-admin-only aggregate for positive GBP receipts. Admin > Payments filters by month, links to coupons and retains the explicit Stripe comparison. The prototype’s portraits and hero are excluded. No public brand change. Keep production data separate from private review files.

## 19 December 2026 · Cold reads and source review

The deployed admin release is b824863, with migrations through 079. Safari showed all five pages ready, one edge hit and four warm snapshots. Cold requests after deployment took 5.60 s on /jobs and 3.01 s on /jobs/page/4. For page 4, snapshot wait was 2,791 ms and pg_stat_statements showed one new ezjobs_directory_rows call taking 2,037 ms, 4,644 shared hits and zero disk block reads. Continue profiling at a safe rate. Do not claim the two-second goal. The database was 482,875,059 bytes, above the 90% planning threshold for the free allowance. See docs/growth-plan.md before preparing a scoped SpaceXSI repair. Updated the founder draft with a second UK observation and sent nothing.

## 19 December 2026 · Directory diagnostics and verified receipts

Production through migration 079. Safari confirmed both stored non-staff invoices match Stripe (two gross monthly payments, £23.98 total, one account). No refund, future payment or independent identity conclusions. Zoox confirmed at 15:30 UTC. Cursor, xAI and Choco remain. The ten /jobs and collection samples at 15:20 and 15:30 were all 200 in 47–1,200 ms, a mix of hits and misses. One earlier 15:10 London Design 503. Admin > Search pages now distinguishes cold, warm, shared, edge cache, stale edge, fallback and unknown. Use X-EzJobs-Snapshot only with X-Vercel-Cache MISS or BYPASS. Server-Timing snapshot includes the wait for the snapshot. Edge headers may replay earlier timings. Check the cold distribution over more collection cycles. No Reddit publication. Keep design-prototypes untouched.

## 19 December 2026 · Report reliability and invoice checks

Migrations 078 and 079 applied. The monitor reuses a single health scan for the chart and counts. Members has an explicit read-only Stripe check for the five latest non-staff, positive live invoices. The server uses the original merchant for the legacy customer. A scheduled pass on the new merchant is separate from renewal on the existing subscription. Verify the result in Safari. The local Vercel executable needs node /opt/homebrew/bin/vercel here. Check the 15:10 UTC London Design timeout before accepting the cold p95. Zoox returned 272 jobs on an isolated provider read. Wait for a normal confirmation. Cursor, xAI and Choco returned 404. See docs/growth-plan.md for fresh console data.

## 19 December 2026 · Admin workspace

Migration 077 applied and grants checked. /admin and #growth show the live overview. #operations shows collection, scheduler, retry and storage data. #failing opens the employer filter. #growth-pages runs the five sequential checks on demand. #reddit, #chatgpt, #google and #bing share the same two PostHog queries. #activity opens Visitors and #members owns aggregate engagement. No personal timeline, manually entered work log or sample mode. No posts or submissions sent. Before deployment Supabase reported 6,963 fresh jobs, 480 employers, 460 MiB and four retries, including a first failure for Zoox. One non-admin paid-through account, zero renewing, based on stored webhooks. Check Stripe separately.

## 18 December 2026 · Monitor request load

Migration 076 supersedes 073. Growth checks public pages sequentially and stops on server or network failure. Unchecked pages have no recorded result. Check cold performance during ingestion before accepting p95.

## 18 December 2026 · Growth monitor

Open /admin#growth as an administrator. GET /api/admin?view=growth requires the existing server admin check. The two PostHog queries need POSTHOG_PERSONAL_API_KEY with query read access. Safari confirmed a successful signed-in query on 18 December, with zero attributed visitors reported for either channel. The browser checks the public pilot URLs directly because server self-requests timed out. Keep dated work notes current on releases. No Reddit post has been published.

## 18 December 2026 · Hybrid job classification

Only SmartRecruiters feed fingerprints changed. Each of the 26 enabled boards will reprocess at the next normal check. Keep missing work arrangements unclassified. ASOS was due at 14:56 UTC. Recheck the UK sample before publishing the draft.

## 18 December 2026 · Reddit discovery pilot

Read docs/reddit-launch.md for the drafts and channel rules. No submission or post has been sent. Use scripts/ops/reddit-uk-snapshot.sql to refresh the dated example. Confirm tag and referrer attribution with analytics traffic intercepted.

## 18 December 2026 · Returning visitor requests

Migration 075 exposes dated posting counts grouped by UTC hour in first-page facets. Keep the hour boundary in sync with the since filter. scripts/verify-laptop.mjs checks returning visitors do not make a separate count request.

## 18 December 2026 · Directory and catalogue query plans

Migrations 073 and 074 applied. Check generic query plans when literal EXPLAIN timings diverge from RPCs. City statistics estimated two enabled cities before ANALYZE, compared with 24 in production. Watch cold worldwide search during the next ingestion.

## 18 December 2026 · Directory payload and board confirmations

Migrations 071 and 072 are applied. Thoughtworks and Cribl confirmed. Cursor and xAI lack verified replacement feeds. Choco links to HiBob, which returned 401 for a direct read. Directory uses ezjobs_directory_rows, with tuple order checked against the previous function in database tests. Keep the original RPC available for rollback.

## 18 December 2026 · City reads and feed recovery

Migrations 069 and 070 are applied. Zable retains Lendable IDs. GetYourGuide has five additional city-only mappings. Speechmatics now uses its verified Ashby board. Remaining failures are Thoughtworks, xAI, Cursor, Choco and Cribl. Check official careers links before changing boards. Directory reads labels via ezjobs_directory_cities and the app still receives full counts.

## 18 December 2026 · Ingestion and Directory reliability

Watch directory_fallback and directory_failure events and compare scheduled ingestion with job update counts. An unchanged current job records its first confirmation each UTC day and refreshes after six hours. During a prolonged outage it can leave the three-day confirmation window up to six hours early. Source last_ok_at advances on every success.

## 18 December 2026 · Fresh feed repairs

Migration 067 moved the existing TrueLayer and Apollo source records to Ashby while preserving IDs and offices. Both confirmed on 18 December. Read `docs/growth-plan.md` for source checks. Eight failing boards remain, including Thoughtworks, xAI, Cursor, GetYourGuide, Choco, Cribl, Lendable and Speechmatics. Do not replace them until official source identity and data quality are checked. The service paid baseline is one active monthly account with renewal off. Stripe direct reconciliation remains unavailable from this workspace.

## 17 December 2026 · Source repairs and checkout return

Run scripts/verify-checkout-return.mjs with the local Vite preview on 5198. The browser uses a synthetic session with intercepted network traffic. Never trigger a real payment test. Role restoration uses the matching checkout key in the same tab and requires active access. Confirm the remaining 404 boards against official careers sites before approving replacements. Keep the 15 MB response ceiling and existing leases.

## 17 December 2026 · Search pilot and maintenance

Run node --env-file=.env.local scripts/seo/audit-reachability.mjs for same-snapshot link coverage. It checks role membership without calling every detail route. Live samples use scripts/seo/verify-directory.mjs. Migrations through 066 applied. Monitor analyze duration and keyword latency after the next cycle. The role timestamp on historical open records now advances on the first confirmed read each UTC day. Keep service keys out of logs.

## 17 December 2026 · Recovery and laptop navigation

Migration 064 applied. The board index now uses published_at so confirmations can use heap-only updates. Check pg_stat_user_tables after scheduled imports. Reverting application code does not require rolling back this index. Run scripts/verify-laptop.mjs against local Vite on 5197. The standalone Auth database check did not sign into a customer account.

## 17 December 2026 · Database outage

Check individual Supabase services even when overall status looks healthy. Check scheduled source runs after recovery. Directory retries a transient read only if it failed in under two seconds. Preserve uncached 503 and genuine 404 responses.

## 17 December 2026 · Search and page loading

Laptop only for now. Keep the desktop layout on narrow devices. Check navigation at 1024, 1120 and 1360px. Job List starts alongside authentication in SiteApp.tsx. Next, follow the ChatGPT search pilot in docs/growth-plan.md. Check raw HTML reachability and referral attribution first.

## 17 December 2026 · Growth execution

The multi-country normaliser invalidates fingerprints at the next scheduled check. No mass refresh. One office per supported eligible country is attached only when no explicit city matched.

Migrations 059 through 063 applied together before changing the API. Use 062 as the final directory definition, 8,000 candidates per cursor, whole snapshot still in memory, fail closed above 60,000 candidates. Reload 052 poll_interval only if rolling back schedule changes. Boards with 400+ jobs remain four-hourly. Other boards use 90 minutes, three hours, five hours or eight hours based on latest posting within one day, three days, 21 days or older. Run scripts/ops/growth-baseline.sql and paid-baseline.sql individually with supabase db query --linked -f. Review the 13 remaining failures. The submitted sitemap switches to 16 hash partitions above 8,000 URLs. IndexNow remains manual with a 20% removal guard.

## 17 December 2026 · Growth planning

Use the [growth plan](docs/growth-plan.md) for the acquisition and retention sequence. Start with the live funnel and polling capacity audit. Keep existing eligibility, prices and free allocation in place. No alert deliveries or paid services were enabled.

## 17 December 2026 · Search verification

Retain both public verification meta tags in index.html. The Google property uses the https://www.ezjobs.company/ URL prefix. The domain property requires separate verification.

## 17 December 2026 · Persistent navigation

DirectoryContent takes the initial HTML on direct visits and reads the same public documents during navigation. The server remains responsible for visibility rules. Only /jobs is warmed on hover or focus and reused for up to 30 seconds. Run scripts/verify-directory-navigation.mjs with PREVIEW_URL to verify continuity. Check Google and Bing with verified property reports before claiming search impressions or clicks.

## 17 December 2026 · Directory navigation and favicon

The directory response keeps its own title, canonical URL, schema and main content. The generated directory-app.js loads the application in header-only mode. Keep its Vercel rewrite exclusion and the standalone links for browsers without JavaScript. Test with scripts/verify-navigation.mjs and scripts/seo/verify-directory.mjs.

The public directory retries a temporary read failure once within its 20 second limit. A 503 response must remain uncached. Retain 404 and noindex for unavailable listings.

## 16 December 2026 · Cyan identity, navigation and latency

Migrations 056 to 058 add a service-only job page read, reuse candidate metadata for totals and isolate full-text matching from geographic joins. Keep the independent keyword subquery in 058 when editing eligibility. Match the same freshness rules in 054 and 056. Test with npm test, npm run build, npm run check:performance, scripts/verify-navigation.mjs and scripts/verify-discovery.mjs using PREVIEW_URL, plus scripts/seo/verify-directory.mjs using SEO_ORIGIN. Never preload an authenticated response. App mark cache version is signal-e-1.

## 16 December 2026 · Employer imports and public previews

Migration 052 adds 90 employer boards. The [CC0 directory](https://kalebconfer-sys.github.io/job-board-directory/) supplied leads only. The production adapters read official feeds. The 48 reads every ten minutes ceiling stays. Target intervals are 90 minutes for active feeds, three hours for recently active, six hours for quiet and four hours for large boards, plus jitter. Check stale boards and resource use before expanding again.

053 and 054 expose metadata for up to 12,000 active roles using enabled locations and the same 21-day posting and three-day confirmation limits. The size check uses byte length to avoid decompressing every description. Short descriptions below 200 bytes stay out of the sitemap. Only fully free, qualifying jobs use JobPosting. Paid pages show a short preview and WebPage metadata. The original stable hashes still decide free applications. Deploy the service-backed catalogue proxy before applying 055, which restricts four full-content RPCs to the service role. Keep those grants in mind when rolling back. Vite now uses the same proxy.

## 16 December 2026 · Search operations

The directory at `/jobs` links to public country, city, team and remote searches, and to public `/job/<id>` previews. Existing app sharing at `/?job=<id>` remains available. The same HTML is served to people and crawlers. Keep paid descriptions and links out of public HTML. The renderer checks access again. It caches a 12,000-row maximum directory for two minutes per warm process and uses five minutes of CDN caching. Each page lists up to 60 jobs. Detail requests recheck status and dates. JobPosting is limited to dated, single-city public roles with substantial description and a named matching location. No guessed closing dates or remote eligibility.

Run `node scripts/seo/verify-directory.mjs` against production. Robots advertises both `/sitemap.xml` and `/jobs-sitemap.xml`. The index Worker tells IndexNow about changes. That does not establish indexing. Use Search Console and Bing Webmaster Tools to check actual coverage. PostHog labels known search and AI referral sources only after analytics consent. Existing campaign tags take precedence. No raw referrer is stored by this logic.

## 16 December 2026 · Global search and role sharing

Migrations 047 through 050 applied. The homepage reads live countries from geographies. Use `?facets=true` on page one for counts. Each set ignores its own selection. The UK licence filter also requires a UK office. `/?job=<id>` uses the normal plan-checked job endpoint. Test with `PREVIEW_URL=https://www.ezjobs.company node scripts/verify-discovery.mjs`.

The local collection returned 176 successful, 17 unchanged and 9 failed boards. Review Cursor, OpenAI, Thoughtworks, xAI and Kpler for incomplete feeds, Celonis for timeout, BeyondTrust for a snapshot conflict and Euromonitor and Treatwell for duplicate identities in Admin. Existing polling continues with no new providers or schedule changes. There were 6,658 ingestion runs in the preceding 24 hours including the local wave. The Vercel Hobby CLI did not expose team CPU usage. Verify billing headroom in the dashboard before further growth. Monitor the weekly register import separately. The cleanup keeps the published and latest staging generations and does not establish that weekly publication is succeeding.

## Current: Job List at `/`, 7 December 2026

`/` renders `src/pages/JobList.tsx` (lazy) and `/about` the former landing (`src/pages/Landing.tsx`). The list reads `/api/catalogue` through `useCatalogue` with `city=world`, `country:XX` or a city id, and a second one-row request with `since` for the "new since your last visit" count. Free-plan masking is the server's: a locked role arrives as "Company #N"; in development, where the catalogue is read without the proxy, the page masks by `companyOpen`. URL keys on `/`: `city`, `country`, `q`, `posted`, `role`, `work`, `visa`, `senior`, `sort=pay`. Migrations 045 (global launch, counts) and 046 (`since`) are applied to production.

## 26 November 2026 · Vercel Web Analytics and phone sign-in

Vercel Web Analytics collects opted-in page views from the app and guides. `src/lib/analytics.ts` sends one view per standardised route change using the shared cookie choice. Product events and the admin's visitor reports use PostHog. The landing navigation offers Log in / Sign up to guests at every width and opens the existing account screen. [Vercel Analytics dashboard](https://vercel.com/grapevine9/ezjobs/analytics?environment=all) · [Analytics operation](docs/analytics.md)

## Current: Vercel CPU, 20 November 2026

The site is back: Vercel's support assistant granted a one-time grace (limit 3x for 30 days), so a second overrun would pause it again. The cause is fixed in code and in the database (see AGENTS.md, "Vercel CPU budget"); check Vercel Usage, Fluid Active CPU by function, a few days after the site is back. If CPU is still high, the next steps are reading busy boards every 2 hours instead of hourly (`ezjobs.poll_interval`) and caching the free catalogue response longer.

## Current: reels rebuilt, 17 November 2026

Read `videos/reels/README.md` first: the scripts, how a take is recorded and the temporary switch that opens every company for recording (never commit it). Renders are numbered in `videos/launch/renders/`. Open: the phone Traverse player is hidden behind the results sheet (`.map-tour` at `bottom: 84px`, z-index 12, under `.results-panel`); it needs a place above the sheets and a compact layout. Not made: 16:9 or square versions, a Manchester version, a testimonial reel.

## Current: landing additions, 16 November 2026

The landing's film sheet, the phone tile under the four moves and the share image all come from today's film and reel work (see AGENTS.md, "Landing additions"). To refresh the phone clip after UI changes: capture (`videos/reels/tools/capture.mjs`), then rebuild `public/media/reels/phone.mp4` from the shots (the frame order is in progress.md's reel notes: map, pull, list, company, role, swipe right, after, swipe left, after, saved). Open: the four "How it works" clips are still the 10 November recordings; social platforms cache link previews, so the new share image shows after their caches refresh.

## Current: marketing reels, 16 November 2026

`videos/reels/README.md` says what each reel shows, where the numbers come from and how to rebuild. Edit copy and timing in `videos/reels/tools/build.mjs`, never in `reels/*.html` (generated). Rendered reels and the launch film are local only (`videos/launch/renders/`): back them up. Not made: square or 16:9 versions of the reels, a testimonial reel, a Manchester version. The visa reel must keep its licence caution.

## Current: phone companion second pass, 16 November 2026

Phone styles are two files: `src/companion.css` (structure, sheets, tab bar) and `src/companion-fluid.css` (cards, swipe feedback, compact sheets, the docked cluster card, the hint); both only act at 600px and below. Role card markup is `PhoneRoleCard.tsx`; the tests rely on `.pr-swipe`, `.pr-card`, `.pr-title` and `.pr-web`. Look at any phone state with `node scripts/phone-shots.mjs 390 844` against a dev server started with an empty `MAPBOX_TOKEN`. Open: on Free the Roles list is mostly locked rows (truthful, but worth a product decision: open roles first, or a filter); `scripts/verify-workspace.mjs` needs a company that is open on Free instead of Monzo; real-device checks on iOS Safari (safe areas, rubber-banding) are still to do.

## Current: launch film, 16 November 2026

`videos/launch` (HyperFrames, 35 s, 16:9) is the launch film's second cut; read its `SPEC.md` and `REVIEW.md` first. Rendered files, the product clips, the music and the sound effects are local only (`.gitignore`): back up `videos/launch/renders/00-launch-film.mp4`. Rebuild: `node videos/launch/tools/encode.mjs`, `node videos/launch/tools/place.mjs`, then in `videos/launch` `PRODUCER_ENABLE_CHUNKED_ENCODE=true hyperframes render --output renders/00-launch-film.mp4` (the shared CLI in `~/.local/share/media-tools/bin`). The numbers on screen are the product's at recording time (11 November 2026); re-record before reusing the film much later. Vertical or square cuts for social feeds were not made.

## Current: landing story and login, 10 November 2026 (later)

`src/landing/story.ts` is scene-based (see its header); `StoryPins` takes `declutter` and `fromZoom` and marks several cities with `setCities`. Landing and login read live cities from `useLiveCities`. The four "How it works" reels and the film still show older UI and London only.

## Current: cities and admin activity, 10 November 2026

London and Manchester are public (`ezjobs.cities.enabled`). Add cities in Admin > Cities: name and country (the position comes from OpenStreetMap search, time zone and currency from `server/countries.ts`); a new city is hidden. Press "Read N boards hiring here" to read listed boards that already name the city, add employers that only hire there in Job sources, then switch the city to Public. To cover a country not in `server/countries.ts`, add it there. The sponsor board finder now searches licensed sponsors in every listed UK city.

Admin > Activity shows member activity and collection health from the database. Visitors (PostHog) needs a personal API key with only the Query: read scope for project 339484, set in Vercel Production as `POSTHOG_PERSONAL_API_KEY`, then a redeploy. Never expose it as a `VITE_` variable.

Open: the landing, login and pricing still read London only (`src/lib/livePlaces.ts`, `src/landing/*`, `src/pages/Login.tsx`); the user wants that rework done after switching models. On phones the consent banner covers the results sheet's grab handle until a choice is made. 6 boards are failing in Job sources.

## Current: visitor analytics, 8 November 2026

PostHog is implemented on the free EU project [339484](https://eu.posthog.com/project/339484/activity/events). The user completed EU organization creation; the original supplied key is US-only and is not used. Production `VITE_POSTHOG_KEY`/`VITE_POSTHOG_HOST` are configured; values exist only in ignored local/Vercel environment settings. Migration 038 stores signed-in consent for billing webhooks with owner isolation and service-only reads. No browser PostHog load or call occurs before acceptance. Broad autocapture and replay are disabled; the allowlist excludes visitor personal content and raw URLs. The privacy page is `/privacy`, with links from both footers and the account menu. The default product theme, map, pricing and logo are unchanged.

All 214 unit/integration tests, isolated database checks, build, existing bundle budgets and the 16 guide source/schema checks pass. All nine browser acceptance checks pass locally; real EU events, safe role properties and merged anonymous/account identifiers were inspected in PostHog. Released at https://www.ezjobs.company from application commit `89650b7`; all ten live browser checks and the 16 production guide source/link checks pass. Live-domain events are visible in the EU activity feed. The production guide consent event also received an EU HTTP 200 acknowledgement. Evidence is in [analytics-verification.json](docs/analytics-verification.json); detailed, token-redacted reports and screenshots remain under ignored `test-results/analytics-production`. Billing verification uses synthetic Stripe responses/signatures; no real charge or cancellation. See [analytics.md](docs/analytics.md) for the event contract, test commands, consent storage and current measurements. Keep the free tier; do not add a payment method or paid plan.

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

## Job sources admin (22 October 2026, multi-city)

/admin order: free-view switch, Members, Coupons, then Job sources, with sticky section shortcuts. Job sources is company-level and paged (20 per page): Country then City filters (non-public cities show "not live"), search, sort (name, most live roles, recently read, failing first) and status (all, failing, due now, no fresh roles, portal only, switched off), with figures scoped to the filter. Each employer expands to its boards: Refresh, Switch off/on and "Read for city" (adds the board to another city and reads it). Add employer takes any careers link: `detect` reads the provider and board from a board link, or reads the careers page (public https only, DNS checked against private networks, three checked redirects, 1.5 MB and 10 s caps) for embedded boards, names systems it cannot read yet (SuccessFactors, Eightfold, iCIMS, Oracle, Phenom, Avature), previews what the board would add in the chosen city, flags boards already listed, then adds and reads it. A portal with no readable board is saved as "Portal only" with its `careers_url`.

Code: `api/sources.ts` (actions run, detect, test, add, add_city; admin JWT and same origin), `server/boardDetect.ts`, `src/components/AdminSources.tsx`. SQL (migration 032, `202610220032_multi_city_admin.sql`): `ezjobs_admin_geographies`, `ezjobs_admin_companies`, `ezjobs_admin_add_employer`, `ezjobs_admin_add_board_city`, plus `ezjobs_admin_queue_sources` and `ezjobs_admin_set_source` from 030. Cities Manchester, Leeds, Milton Keynes, Dublin, Cork and Galway and countries IE and US exist with `enabled=false`: the collector reads boards for them now, the public map shows them only once enabled (`update ezjobs.cities set enabled=true where id='manchester'`, and the country for IE/US). Roles open anywhere in a country carry `jobs.location_scope='country'` and show "UK-wide" or "Remote (UK)". Non-London cities get stable approximate spreads around the centre (`placeInCity`); London keeps its own layout. Big employers (Big Four, Capgemini, Google, Meta, Microsoft, Amazon) still need connectors for SuccessFactors, Eightfold or their own sites; until then they can be saved as Portal only. Workday boards can be added today.

## Visa sponsors, more providers and suggestions (22 October 2026)

Register: `server/sponsorRegister.ts` reads GOV.UK's content API for the current Worker and Temporary Worker CSV, aggregates one row per organisation and town, loads a new generation in 4,000 row batches (`ezjobs_sponsor_begin/load/finish`) and re-matches every employer (`ezjobs_sponsor_candidates`, `ezjobs_sponsor_set_matches`). Weekly via pg_cron `ezjobs-sponsor-register` calling `/api/ingest?task=sponsors`; admins can load it from Job sources. Matching rules: same city only; exact name (legal wrapper removed) or trading name ("t/a") is confirmed; name plus business words ("Monzo Bank") goes to review; admins can confirm, change (register search) or mark Not a sponsor, and those decisions are never overwritten. Catalogue: `_job` company carries `sponsor`; `_eligible` honours `sponsor_only`.

Suggestions: `server/boardProbe.ts` claims London sponsors not yet checked (`ezjobs_probe_claim`; Scale-up, then Global Business Mobility, then sector words), tries up to four board names on Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Teamtailor, BambooHR and Recruitee, and records boards with London or UK-wide roles (`ezjobs_probe_record`). pg_cron `ezjobs-board-finder` every 10 minutes (`/api/ingest?task=probe`); pause from the admin view (`ezjobs_admin_set_probing`). About 1,700 sponsors a day; 42,646 London sponsors in all.

Providers: Teamtailor slugs are a teamtailor.com subdomain or the employer's careers host (board ids may contain dots); BambooHR reads details only for covered countries. Apply buttons link straight to `posting.url`.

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

## 24 October 2026: new UI direction requires prototype approval

User requests a drastic UI/UX overhaul based on their Google Maps and Nomadtable recordings, a Nomadtable-inspired palette, glass controls, white layouts and a mascot-free icon. They explicitly require research and a visual prototype before authorising implementation. Do not apply the pink palette, new icon or new workspace structure to production yet.

Isolated prototype: `design-prototypes/2026-10-24/index.html`; run `node design-prototypes/2026-10-24/server.mjs` then open `http://127.0.0.1:4188`. Source evidence and the proposed build sequence are in `research.md`. The pre-existing untracked `design-prototypes/2026-10-23` directory is unrelated and unchanged. Review uses six illustrative companies, sample roles/pay and unverified office positions. Revision 1 used no live APIs. Revision 2 adds public read-only catalogue/logo access for the existing web preview; no credentials, checkout or application submission. It is not a native build.

Preserve the approved durable backend and London-first production roadmap, measured capacity gates and existing sync/access rules. After UI approval: implement shared tokens and mark, mobile sheet state machine, desktop adaptation, related surfaces, real-device/accessibility/performance checks, then push to the requested GitHub repository and verify the connected Vercel deployment at https://www.ezjobs.company. No deployment is authorised by this prototype-only request.

## 24 October 2026: latest prototype feedback takes precedence

Do not simplify or remove capabilities from the web product. User likes the current web interface and asks only for theme enrichment there. Mobile continues the companion reimagination. Latest role-card direction: title left, Save / Star / Apply at right, pay and posted age beneath in the same compact glossy card, in-place expansion with clean text alignment. Uploaded Nomadtable and Google Maps recordings are the primary references.

Revision 2 lives in `design-prototypes/2026-10-24`. Start `server.mjs` on 4188 and `web-theme/server.mjs` on 4189. The Web tab uses the existing local `dist` application, with CSS/presentation changes only. Unlike revision 1 it reads public catalogue and logo GETs through a local cache; it does not forward auth/cookies, perform account writes or connect billing. Mobile sample state and web guest state are separate. Prototype label Star must retain the current application/save retention contract when implemented. Existing web route structure, all filters, Traverse, map tools and Tracker List/Board/Map must survive. No production implementation, push or deployment for this review; the approved backend/100,000-user capacity roadmap remains in scope after UI approval.

## 24 October 2026: mobile handoff revision 3

Latest user direction: mobile Save keeps a role; Apply on web prioritises it and creates one tracker application. Right swipe performs the same action; left swipe sets Later, keeps the save and preserves all application work. Replace the redundant mobile Star button with this handoff control. Provide visible instructions, a finite replayable swipe demonstration and button alternatives.

Prototype revision 3 uses compact content-sized sheets, a sticky company header and in-place role expansion, with white reading content and glass controls. Actual company colour logos are bundled from the existing logo service. Mobile review state persists locally. The 4189 preview bridge accepts only allowlisted illustrative role IDs from the 4188 parent and merges them into the existing guest tracker. Fixture responses have no employer submission link. This proves the flow locally; production account sync and backend remain unchanged until the new UI is approved. No desktop capability removal.

## Claude takeover brief, 24 October 2026

The user is transferring review, further enrichment and the subsequent build to Claude. The consolidated session prompt is `CLAUDE_HANDOFF_2026-10-24.md`, covering the original uploaded recordings and six links, all later corrections, revision 3 workflow, prototype launch/files/limits, source integration points, validation evidence and the existing visual review checkpoint. This handoff does not implement or deploy the redesign.

## 24 October 2026: public SEO guides

Added seven separate static guide pages and `/guides` from the supplied article pack, preserving the complete text, exact metadata, FAQ, captions and alt text. The build generates HTML, XML sitemap and plain-text robots, with clean URLs outside the app-shell rewrite. Added homepage SEO tags and native Guides links in its navigation/footer. The guides use the requested pink/white/charcoal palette without changing the product's map, tracker, accounts, pricing or billing implementation. Source/route/validation details and editorial issues are in `docs/seo/README.md`; repeatable checks are `npm run verify:seo` and `npm run verify:schemas`. This SEO release is authorised for main/production; it is separate from the pending mobile redesign.

## Startup/outreach SEO extension, 24 October 2026

Nine additional full HTML articles from Downloads/jobs are now content/guides fragments with per-source hashes and supplied routes in manifest.json. Do not merge the startup-area pages into the original generic area guides. The build/verifier support 16 guides, variable FAQs, rich sections and all inline images; guide-tools.js enhances only the supplied reader tools. Publication notes are in docs/seo/README.md and content/guides/startup-import-notes.json. Full startup Soho, London Bridge and White City articles are missing; keep their source overviews unlinked and do not invent pages. Preserve the current Vercel cleanUrls SPA destination /index. All local build/test/performance/source/schema/mobile checks pass. Verify www.ezjobs.company after the connected main deployment and submit the expanded sitemap through Search Console. Existing map, tracker, account and checkout code is unchanged.

Production verification, 25 October 2026: all 16 live guides, all 94 images, canonicals/metadata/internal links, XML sitemap and plain-text robots pass. Every guide and the index fit at 320px in production. The deployed schema exactly matches all 16 externally validated zero-error graphs; Schema.org blocked its repeat URL-fetch check with an anti-abuse redirect. Signed-in map/tracker, login and hosted sandbox Checkout passed and the disposable QA records were removed without charge or email. Live production map, guest tracker, login and weekly checkout entry also pass. Full routes, checks, missing articles and Search Console steps are in docs/seo/startup-release-2026-10-25.md.

## 26 October 2026: revision 4 prototype (Claude)

Run `node design-prototypes/2026-10-24/server.mjs` and `node design-prototypes/2026-10-24/web-theme/server.mjs`, open http://127.0.0.1:4188 (board at `/review.html`, revision 3 at `/archive/rev3/index.html`). Source map and validation are in that folder's README; recording observations and the revision 3 critique are in `research.md`. Fixtures come from `js/data.js`; after changing them run `node design-prototypes/2026-10-24/tools/build-review-roles.mjs` and restart the 4189 server. The handoff is same-browser only and must become the authenticated account backend in production. Awaiting the user's visual approval before any production implementation; do not deploy the prototype, its fixtures, bridge or theme override as the product.

## 26 October 2026: revision 4 shipped to production

The user approved the prototype and asked for the build, Lagoon as the default and an icon like Nomadtable's in our theme. Implemented in source, not by shipping the prototype: `src/lib/usePhone.ts`, `src/lib/useDetentSheet.ts`, `src/lib/companionMotion.ts`, `src/components/PhoneRoleCard.tsx`, `SwipeRow.tsx`, `SwipeGuide.tsx`, `src/companion.css`, phone branches in `App.tsx`, `CompanyPanel.tsx`, `MapCanvas.tsx` (tools toggle) and `AccountMenu.tsx` (preferences slot). The data contract uses the existing `prioritise` from `useWorkspace`, so guests stay local and signed-in accounts sync through `CloudWorkspace` exactly as on the web. Brand: `public/ezjobs-mark.svg`, favicons and icons (`lagoon-e`), `workspacePalettes.ts` (`lagoon`, key v4), landing accents. The prototype in `design-prototypes/2026-10-24/` is the design record only; its fixtures, bridge and theme layer are not part of the product. Verify with `PREVIEW_URL=<server> npm run test:companion`. Not yet done: physical devices, screen readers, 200% text, signed-in cross-device handoff, Lagoon re-record of the landing reels.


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

Where things are: the 3D city is `src/components/CityScene.tsx` with `src/city.css` (read the header comment before touching transforms: opacity, filter, mask or overflow inside the 3D chain flattens the scene). Data comes from `src/lib/cityBoard.ts` (`useCity`), which renders the anonymous snapshot in `src/data/cityFallback.ts` first, then the live public map and pulse. The board image is generated: `node scripts/landing/city-board.mjs` (needs network for OpenFreeMap tiles); its bounds must match `BOARD`. If the snapshot needs refreshing, regenerate positions and counts only, never names. Landing is `src/pages/Landing.tsx` + `src/landing-v3.css` (it still imports `landing-v2.css` for the shared quotes and reels styles); login is `src/pages/Login.tsx` + `src/login-v3.css`. `landing-v2.css` and `login-v2.css` stay for Pricing and Admin, and as the record of the previous design.

Map focus: `App.selectCompany` sets a `MapFocus` (zoom 15.8 located, 15 city-wide, tilt 40 on wide screens, 0 on phones); `MapCanvas` flies there with `flyTo` and re-centres the pin where a column of role cards fits (`openSpan`, bounded by the results list and the map tools' `offsetLeft`). `focusRoles` comes from the selected company's loaded roles in `App`. The raster fallback keeps the old settling without tilt. Closing the company eases the tilt back to 0 unless 3D buildings are on.

Verification recipe: run the dev server with `MAPBOX_TOKEN= npx vite --host 127.0.0.1 --port 5173` so browser checks never spend Mapbox loads; then `PREVIEW_URL=http://127.0.0.1:5173 npm run test:companion`, `npm test`, `npm run build`, `npm run check:performance`. `verify-live-ui` needs its animation wait to ignore paused animations before it can audit the landing again.

Next: user review of the new direction; physical-device and Safari passes; measure the 3D scene's frame rate on a mid-range phone and lower the beam count further if needed; consider re-recording the four reels and the film in the night style only if the user asks (they were kept unchanged on purpose).

City entrance contract: `CityScene` keeps its own copy of the city. It renders the live map if it arrives within 1.1 s, otherwise the snapshot; a later live answer swaps in with `data-settled` (no replayed entrance). Role cards wait 2.6 s for the plates. Production commits for this release: `279bfd8` (redesign), `fa57679` (focus rings on night sections), `e564aa4` (single entrance).


## 3 November 2026: Daylight prototype awaiting review

Production is `551c4d5`: dark landing with the centred 3D city, login card beside a black city panel, and the Apple-style neutral surfaces (`src/surfaces.css`). The user then asked for a light landing and login in the product's language, a light default map that lands close to the roles, a bigger satellite globe with stars at login, and premium motion and liquid materials, prototyped first.

Review: `node design-prototypes/2026-11-03/server.mjs`, then http://127.0.0.1:4321 (index, landing, login, workspace). After approval, port in this order: tokens and glass into `src/materials.css` and `designTokens.ts`; the map style (Positron recolour, imagery fade, stars) into `src/lib/geo/globe.ts` and `MapCanvas`, with the arrival fit replacing the current city view and the company fly-in values kept; the workspace shell (one search, one results sheet, quiet locked dots, open-first lists); then landing and login (both read `useCity` and the live pulse already). Keep the Mapbox budget rule: browser checks run on MapLibre. Open questions for the user: whether the 3D city stays anywhere, and whether the shelf replaces the friends ring.

## 4 November 2026: Daylight shipped

The prototype is now the product, improved on review (flight-path dive, live search beat, pricing lens). Where things live: landing `src/pages/Landing.tsx` with `src/landing/story.ts` (the scroll story), `CompanyShelf.tsx`, `PassPricing.tsx`, styles `src/landing-daylight.css`; shared map and motion `src/lib/geo/daylight.ts` (style, imagery fade, flight path, framing, `arrivalCamera`), `src/lib/geo/storyMap.ts` (globe and pins for landing and login), `src/lib/livePlaces.ts` (public map as a free viewer sees it, matches for a search), `src/lib/daylightMotion.ts`, `src/daylight.css`; login `src/pages/Login.tsx` with `src/login-daylight.css`; hand-off `src/lib/geo/handoff.ts`; workspace changes in `MapCanvas.tsx` (light default, opening, hand-off, quiet locked dots), `App.tsx` (results header, `?company=`) and `src/workspace-daylight.css`.

Follow-ups: check the Mapbox light-v11 imagery fade on production (development uses MapLibre); test in Safari and on a phone; re-record the four reels in the light UI (`videos/showreels/capture.mjs`) when the user wants them to match; `CityScene`, `landing-v3.css` and `login-v3.css` are no longer imported and can be deleted once the user is happy.


## 4 November 2026: workspace in the Daylight design

The map workspace and tracker now follow the approved `workspace.html` above 600px, through `src/workspace-daylight.css` (loaded last in `App.tsx`; the tracker reads it from the same bundle). Markup changes are small: `.map-workspace-nav` now sits inside `.header-right`; the avatar's initial is `.avatar-face`; the Traverse pill copy; company cards use `newestLabel`. Keep pins, stacks and count circles as they are (user requirement). Follow-up: update `scripts/verify-materials.mjs` to seed `ezjobs.palette.v6` instead of the retired `v2` key.


## 4 November 2026: workspace revision 2

`App.tsx`: the Filters button lives in `.search-toolbar` (`.search-filters`, not on phones); `STAGE_OPTIONS` is shared by the stage menu and the Filters panel; the results header for wider screens is `.results-head` (phones keep the companion header and `.nav-rail`); the switch has a Saved button above 600px; cards add `.company-card-role` and `.results-divider`. `MapCanvas.tsx`: no `search-area` button or `onSearchArea`/`areaChanged` props; a click on open map zooms in (double-click zoom is off so clicks stay single). `CompanyPanel.tsx`: About only when there is a description or sponsor licence; no facts box or pin paragraph. `src/lib/hoverGlow.ts` drives the hover light. `scripts/verify-companion.mjs` and `scripts/verify-ui.mjs` were updated for the new panel.

## 4 November 2026: new mark

Change the mark only in `scripts/brand/mark.mjs`, then run `node scripts/brand/icons.mjs` and bump the `eyes-1` cache version in `index.html`, `site.webmanifest`, `Brand.tsx`, `App.tsx` and `scripts/seo/build-guides.mjs`. The landing film and four reels still show the old mascot; re-record them to match.

On hold (user, 4 November 2026): do not re-record the landing film or the four reels yet. The user is choosing a product mascot first; re-record once it is decided.

## 6 December 2026: straight to roles (prototype, not yet in the product)

The founder approved making `/` the product (D1). Before anything in `src/` changes, the founder reviews `design-prototypes/2026-12-06/`. Run it with `node design-prototypes/2026-12-06/server.mjs` and check it with `check.mjs`. The approved roadmap is in `plan.md`:
- track B: enrichment in Postgres, never in the Vercel collector, because of the CPU budget;
- track C: phases C1 to C5.

The prototype's `js/enrich.js` and `js/facets.js` are the reference behaviour for the pay and skills readers and for the disjunctive counts. Port them to SQL, with tests, rather than shipping them to the browser.

Keep the product's role families in `src/lib/queryIntent.ts` as the single source; the prototype parses them from that file.

Second revision (same day): the founder asked for one line for the count, resizable panels, the globe opening, liquid glass and themes, RemJobs' addresses and map filters, and cities beyond the UK, then preferred the first revision's checkbox filters to pills. All of it is in the prototype (`js/panes.js`, `js/appearance.js`, `js/map.js`, `css/v2.css`, `collect.mjs`). World city snapshots in `data/` hold only what the free plan shows; rerun `collect.mjs` before a review because they age (roles past 21 days are dropped at view time). Still awaiting review and P1 to P4.

Third revision (same day): the founder asked for RemJobs' layout with Job List and Job Map in the top bar. `app.html` and `css/rj.css` (loaded last) hold it; `renderFacets`, `renderBar`, `card` and `renderMapSide` in `js/app.js` draw the Filters card, the Latest roles head, the cards and the Job Map sidebar. The sidebar redraws only when its signature (city, counts, companies in view) changes, so map moves do not steal focus. Still awaiting review and P1 to P4.

## 7 December 2026: global positioning, nine countries and their cities

The founder repositioned EzJobs as a global job search, after remjobs.works, and chose nine countries: the UK, Ireland, Germany, the Netherlands, Spain, Portugal, Croatia, the US and India, with their cities. The plan, with RemJobs' coverage and ours, is `docs/global-expansion-plan.md`.

Product, nothing visible yet:
- Croatia is in `server/countries.ts`.
- `server/cityAliases.ts` lets the collector match other city names (Bangalore, München, Lisboa, NYC), still only in the city's own country. Split and Reading count only beside their country.
- `NORMALISER` is `2026-12-07.city-aliases`.
- Migration `202612070043_global_cities.sql` adds the countries, 83 hidden cities with their time zones and currencies, and `ezjobs.cities.aliases` (kept in step by `server/cityAliases.test.ts`). Admin > Cities candidates use the aliases too.

Next:
- Apply 043 with `supabase db push`.
- Read each city's boards in Admin > Cities.
- Make a city public only at 30 or more fresh roles from 10 or more companies, after a spot check.
- Find boards per country.
- Check Vercel CPU before each wave.

Prototype fourth revision:
- Everywhere is the default scope.
- Job Map is back in the product's own design (`css/map-view.css`).
- 55 cities come from `collect.mjs`.
- Still awaiting review and P1 to P4.

Later on 7 December:
- **Decisions:** P2 is New since your last visit; P3 hides Company stage; P4 parks salaries; P1 is still open.
- **Migrations:** 043 and 044 are applied in production.
- **Boards:** attached for 65 hidden cities. Read them locally with `npm run ingest` (`node --env-file=.env.local scripts/backend/collect.ts 40`). Then check each city's fresh roles and companies before making any public. The bar is 30 or more fresh roles from 10 or more companies, plus a spot check.
- **Tests:** `supabase/tests/workspace.sql` fixtures now use Truro (unlisted) for filler sponsors and Tallinn, Estonia, for the new-city test.

P1 decided (7 December 2026): `/` opens on Job List; Job Map stays at `/map`.

## 2026-12-14 Fabric merchant rollout

The Fabric selector routes new purchases to the central merchant. Keep the original key and webhook secret and the legacy customer setting until the remaining renewal has migrated. Confirm both portals before removing the exception. The router signs events per app. All 234 tests passed.

Verified matching end and start timestamps for the monthly pass. Fabric now serves the portal. The legacy webhook remains scoped to the outgoing subscription customer for final events. Pending schedules block duplicate checkout.
