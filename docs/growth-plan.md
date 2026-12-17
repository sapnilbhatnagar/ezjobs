# EzJobs growth plan | 17 December 2026

**Decision for review.** Spend the first six weeks proving that job seekers find enough relevant, current roles to buy and renew a pass. Start measuring purchases immediately. Expand towards 50,000 fresh roles and 100 active paying customers in stages. Neither outcome has a promised date. This document proposes work only.

## Starting point

| Metric | Observed on 17 December | How to interpret it |
|---|---:|---|
| Public roles / hiring companies | 6,151 / 462 | Snapshot of the 21-day directory. Counts change throughout the day. |
| Seven-day roles | 2,437 | Worldwide catalogue query. Compare identical windows each week. |
| RemJobs seven-day roles | 136,175 | [Public board](https://www.remjobs.works/) snapshot, about 56 times our weekly count. Collection rules can differ. |
| Google sitemap discovery | 5,934 jobs and collection URLs, 22 main URLs | Both submissions succeeded. Discovery is separate from indexed pages and visits. |
| Bing sitemap discovery | About 5,900 jobs and collection URLs | Jobs succeeded, main sitemap still processing at last check. |
| Search traffic and subscriptions | Baseline outstanding | Both consoles were preparing data. Reconcile live Stripe subscriptions before setting a revenue baseline. Never use admin sample figures. |

The current [RemJobs offer](https://www.remjobs.works/pricing) includes free daily matching emails. Treat that as a hypothesis worth testing. Keep the current EzJobs weekly £3.99, monthly £11.99 and quarterly £27.99 subscriptions, public previews, existing free application allocation and 21-day window. Do not add older jobs to hit a target. Show first-seen dates as Spotted and report their share separately.

## Sequence and ownership

Week numbers are planning estimates from kickoff for one primary engineering stream. Review outcomes weekly. Run content quality and acquisition reviews alongside engineering. The founder owns pricing, new spend and employer approval decisions. Engineering owns implementation, monitoring and rollback. A gate can delay a release without delaying independent measurement work.

| Window | Engineering deliverable | Founder or product review | Exit test |
|---|---|---|---|
| Days 1–3 | Establish the funnel, first search-console readings, Stripe reconciliation, source capacity and latency baseline | Select two candidate job markets using the scorecard below | A test journey is traceable, duplicate payment events count once and the real paying baseline is recorded |
| Days 4–7 | Fix the largest observed checkout or search obstacle. Profile collector lag and test the first 25 candidate boards without publishing | Inspect ten real searches per candidate market and five prospective users' feedback if available | Approve only boards that fit measured capacity. Record first price and value objections |
| Week 2 | Improve queue reliability, add source review metrics, start a small approved wave and implement automatic sitemap change notifications in dry-run mode | Review the first 100 sampled roles and missed employers | Two successful refresh cycles, 48 hours of quality checks and no freshness regression |
| Week 3 | Deliver saved searches and a daily digest preview. Build consent, suppression and unsubscribe paths. Begin paginated directory work | Approve a real digest preview and sender identity | No sends to non-subscribers. Test retries, expiry, duplicate suppression and account deletion |
| Week 4 | Pilot one free daily alert per opted-in account. Ship the first useful search hubs. Test partitioned sitemaps against the current set | Review search relevance, landing pages and paid offer | Confirm all eligible URLs survive partitioning. Review at least one week of digest delivery before broad rollout |
| Weeks 5–6 | Test one contextual upgrade offer, run capacity tests and expand approved sources towards 10,000 roles | Review first payments, renewals and cancellation reasons by plan | Decide whether the limiting factor is supply, discovery, checkout or retention. Expand only when operational gates pass |
| Weeks 7–12, conditional | Expand towards 25,000 roles. Add a provider only if existing sources cannot meet measured demand | Select the next market from evidence. Review spend before exceeding free tiers | Stable week at 25,000 simulated roles before equivalent production volume. A repeatable acquisition channel with paid conversions |
| Later, conditional | Test 50,000 roles, then expand in waves towards that count and 100 active paying customers | Review contribution margin and actual demand before 100,000 roles | Two stable weekly reviews, demonstrated renewal behaviour and funded capacity before another expansion |

## 1. Measure demand and sales first

- On 18 December check [Google Search Console](https://search.google.com/search-console/performance/search-analytics?resource_id=https%3A%2F%2Fwww.ezjobs.company%2F). On 19 December check [Bing Webmaster Tools](https://www.bing.com/webmasters/?siteUrl=https%3A%2F%2Fwww.ezjobs.company%2F) and confirm the main sitemap. These are proposed checks, not scheduled reminders. Record any remaining processing states as unknown.
- Record impressions, clicks, click-through rate, average position where available, indexed URLs, exclusions and sitemap errors separately by engine. Split job details, collections, guides and homepage. Compare complete seven-day windows and, later, 28-day windows. Keep search engine clicks separate from consented visits.
- Reuse shared/analytics.ts and src/lib/analytics.ts. Trace landing, search, role preview, pass view, plan choice, checkout start, settled payment, full access and employer visit. Add missing events for directory previews, outbound links, alert creation, digest return and zero-result searches. Never treat an outbound visit as an application. Carry only approved categories and opaque identifiers. Exclude raw searches, email addresses, CVs and precise locations.
- Use live Stripe webhooks and account entitlements as the payment record. Deduplicate invoices and separate first payment, renewal, refund, failed collection, cancellation requested and access ended. Exclude staff, test payments, complimentary passes and duplicate customers. Count paid-through customers and recurring customers separately.
- Test guest, signed-in free, paying, cancelled, expired and admin-preview accounts. Exercise failed and abandoned checkout, return before webhook, replayed webhook, billing portal and payment recovery in test mode. Verify no public response or cache exposes a paid URL or full protected description.
- Weekly report by acquisition source and market: distinct consented visitors, share viewing a role, checkout starts per paywall viewer, paid customers per checkout starter in the same measurable cohort, seven-day return, second successful billing cycle among customers due, refunds and net receipts. Report numerator and denominator. Keep unmatched payments separate.

### Market scorecard

Start by comparing UK sponsor-focused roles and remote engineering or product roles restricted to an explicitly supported region. Confirm the choice using 40% demonstrated demand, 30% shortage of relevant fresh results, 20% reachable verified employer supply and 10% evidence of purchase intent. Score each factor 0–5. Mark unavailable evidence unknown. Include zero-result searches, top console queries and user interviews. Do not infer visa sponsorship from an employer's licence or worldwide eligibility from a remote label.

For each selected market, maintain ten repeatable searches across experience levels and locations. Proposed minimum for promotion: eight of ten searches yield at least ten distinct relevant roles from five employers in the last week. Manually review relevance. A market with sparse supply gets employer sourcing before promotion.

## 2. Grow supply without degrading freshness

Current api/ingest.ts claims 48 boards every ten minutes with six concurrent reads. That is at most 6,912 attempts per day, before retries, runtime limits and outages. At 90-minute intervals a busy board consumes 16 reads a day. At six-hour intervals a quiet board consumes four. Even 5,000 quiet boards would need 20,000 daily reads. Employers and boards are different units.

1. Measure enabled boards by provider, cadence, size and market. Track successful confirmations, feed bytes, missed deadlines, retries, 429s, duration and fresh unique roles per thousand reads. Calculate daily demand as the sum of 1,440 divided by each board's interval in minutes, plus observed retry demand. Plan to use at most 75% of measured sustainable throughput. If already over budget, stop expansion and fix the backlog.
2. Source candidate boards from official careers pages and existing admin suggestions. Prioritise supported Greenhouse, Lever, Ashby and SmartRecruiters feeds. Keep NHS Jobs excluded. Review permitted use, host, company identity, geography and feed completeness before enabling. Continue using Admin Job sources for testing, approval, pause and rollback.
3. Trial 25 boards, then 50, then 100 when capacity permits. Record incremental distinct roles after cross-posting and duplicates. Link multiple offices to one job. Match provider identifiers first, canonical employer application URLs second. Flag uncertain title/location matches for review. Preserve saved IDs and application work.
4. Preserve fingerprints and unchanged-feed confirmation. Add per-provider rate limits, expiring work leases, bounded retries with backoff and a quarantine queue. Never close an entire board after an empty, partial or failed response. Remove confirmed closures from discovery, alerts and sitemaps. Retain the three-day verification limit. Avoid moving the original posting date on edits.
5. For the next provider, measure at least 20 prospective employers, unique relevant yield, implementation effort and recurring reads. Pilot Workday only after confirming access and sustainable cost. Move collection to independent workers if measured demand exceeds the current scheduler. Do not increase concurrency blindly.

**Proposed quality gates.** Review 100 roles per wave or all if fewer. At least 98% should lead to the correct live posting in an authorised check, at most 2% should be duplicates, and at least 95% should have accurate geography and workplace labels. No future dates, expired roles, access leaks or unsupported sponsor claims. At least 95% of scheduled confirmations should finish within twice the target interval. Pause a failing wave, isolate the offending feed, restore the previous source configuration and recheck before resuming.

At the current average of about 13.3 fresh jobs per hiring employer, 10,000 roles would require roughly 750 active employers, 25,000 about 1,880 and 50,000 about 3,760. Recalculate using actual incremental yield after every wave. These are estimates, not onboarding quotas.

## 3. Scale search discovery

- Start before 10,000 roles. Migration 054 caps the directory read at 12,000 candidates before location filtering. Replace the full snapshot dependency with indexed, bounded reads, stable cursor pagination and precomputed collection counts. Keep the compact detail lookup from 056. Preserve 055 service-only access and parity across search, public HTML and sitemaps.
- Build versioned sitemap partitions of up to 5,000 URLs each and a stable index at the existing jobs sitemap URL. Generate from one consistent snapshot and switch only after validating all partitions. Compare counts, eligibility, canonical URLs and duplicates. Retain the prior version for rollback. Use genuine material changes for modification dates.
- Turn scripts/seo/indexnow.mjs into a durable change queue for additions, updates and removals. Coalesce by canonical URL, retry transient failures, checkpoint accepted batches, protect against mass removals and show failures in admin. Compare dry-run output to the live sitemap before enabling delivery. Acknowledgements do not measure rankings.
- Pilot ten employer, city/role and remote-region pages where demand and content justify them. Reuse existing routes. Require distinct local inventory, useful details, internal links, unique titles and self-canonicals. Keep sparse combinations out of the index. Avoid duplicate filter permutations. Keep expired detail URLs unavailable without deleting saved application records.
- Of 24 sampled detail URLs, all returned 200 and matched their canonical URL. Only two used JobPosting. Audit why each free role fails eligibility. Improve location precision and description quality from employer evidence. Keep paid previews as ordinary pages. Preserve direct application access and valid markup on qualifying free roles. [Google job posting guidance](https://developers.google.com/search/docs/appearance/structured-data/job-posting)
- Inspect a weekly sample across page types in each console. If discovery rises without indexing, check rendering, canonicalisation, duplication and expired inventory before generating more pages. If impressions grow without clicks, test titles and relevance. If clicks grow without engagement, fix the landing experience.

## 4. Build a return habit and test willingness to pay

**First experience.** Let visitors browse immediately. Offer Save this search once they see results. Show a preview of the chosen criteria, matching volume and frequency. Preserve the original search through sign-in. Keep the existing list, map and phone controls consistent.

**Free digest pilot.** One explicitly opted-in daily search. Store account-owned filters, confirmed delivery address reference, timezone, consent version, last successful cursor and enabled state. Deduplicate delivery by subscription, local date and job ID. Recheck freshness, access and suppression immediately before delivery. Skip empty days. Send up to ten matches with job title, company, location, age and clear free or paid status. Open the public detail page. Include one-step unsubscribe and account settings. Handle bounces, complaints, opt-out and account deletion. Use preview fixtures and internal test addresses before any live pilot. No bulk enrolment or unapproved external campaigns.

**Paid experiment.** Keep price and free allocation fixed. Test the existing upgrade surface against a contextual offer after an explicit locked-role action. Show the actual number of additional matching roles unlocked, employer destination, recurring price, billing interval and cancellation route. Restore the intended role after checkout. Never promise an interview or hide automatic renewal.

**Decision rule.** Prioritise the first ten independent paying customers. Interview willing users about why they bought or left. Avoid claiming conversion uplift from ten sales. Once baseline traffic supports a comparison, predefine the minimum useful improvement and sample size, randomise by visitor, run through full weekly cycles and monitor refunds, free employer visits and repeat use. If demand is weak, improve relevance before discounting. Test faster alerts or multiple saved searches only after daily matches show repeat use. Defer CV processing and paid contact enrichment.

## 5. Capacity, costs and decision points

Use staging fixtures at 10k, 25k, 50k and 100k roles. Replay common searches, empty queries, directory pagination, cold job details and map queries with concurrent ingestion. Ramp 5, 20 and 50 virtual users for 15 minutes each, then hold the last passing level for an hour. Avoid live employer requests and real payments. Record p50, p75, p95, timeout rate, database utilisation, transfer and queued work. A load test does not demonstrate support for 100,000 people.

Proposed targets are p95 under 800 ms for warm search API reads, under 2 seconds for cold directory responses, under 1% server errors and no missing or duplicated pagination results. The earlier 3.7 second cold directory observation warrants profiling. Preserve existing bundle budgets, reduced motion and the Mapbox cap. Run npm test, npm run build, npm run check:performance, scripts/verify-navigation.mjs, scripts/verify-directory-navigation.mjs and scripts/seo/verify-directory.mjs. Exercise rollback on staging.

Track database storage, read time, compute, bandwidth, worker minutes, email deliveries, map loads and payment fees per week. Forecast monthly cost from seven days of actual use. At 75% of a free allowance review projected usage. At 90% pause new imports or pilot growth before sacrificing freshness. No paid infrastructure, advertising, new paid tools or raised service limits are authorised by this plan.

| Scenario | Assumption | Implication |
|---|---|---|
| First ten purchases | 1% of relevant visitors buy | 1,000 relevant visitors. At 0.5% it takes 2,000. These are sensitivity examples. |
| 100 active monthly passes | All pay £11.99 per month | £1,199 gross monthly billings before fees, refunds and costs. Actual plan mix will differ. |
| Maintaining 100 active customers | Ten lapse in a month | Ten new or reactivated customers are needed just to stay level. |

Report actual receipts separately from recurring run rate. Normalise active weekly prices by 52/12 and quarterly prices by 1/3. Count customers once, account for discounts and exclude cancelled renewals from forward run rate. Calculate contribution after refunds, fees and incremental delivery costs before buying traffic.

**Weekly go or pause review.** Publish a one-page scorecard of fresh roles and employers, quality sample, collection lag, search coverage, matching searches, digest returns, paid starts, eligible renewals, cancellations and operating cost. Name one bottleneck, one next experiment and its stop condition. Any access leak, duplicate charge or email after opt-out pauses the affected flow immediately. Keep independent feature switches for each import wave, notifications, digest sending and paywall experiment. Roll back to the previous verified experience while retaining account, entitlement and application data.
