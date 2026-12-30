# Search coverage and the path to 1.4 million fresh jobs

## Limits measured on 23 December 2026

| Limit | Free each | Where it stood |
| --- | --- | --- |
| Cloudflare Worker requests, copies from the cache included | 100,000 a day | Used up at 13:30 UTC |
| Cloudflare store requests | 100,000 a day | Used up at 09:45 UTC |
| Memory of the store | 128 MB | 71 MB loaded and 80 MB after searches with 593,000 jobs |
| Vercel requests, copies included | 1,000,000 in 30 days | 888,000 at 13:39 UTC |
| Vercel computing | 4 hours in 30 days | 3 hours 56 minutes |
| Database | 500 MB, own ceiling 450 MB | 443.5 MB |

Crawlers caused the first four. The job routes now run directly on Cloudflare. A cache hit can avoid a store read. Worker requests and store requests have separate limits. The daily shares per crawler are in cloudflare/jobIndex/worker.ts. The index holds at most 700,000 jobs.

## Pages and who sees them

- Lists stay published until they fall below 60% of what a new one needs. A shorter list still answers with noindex, and an empty one leads to the nearest list with 302. Unknown addresses answer 404.
- Catalogue jobs have public pages at `/job/`. Wider jobs keep their original `/role/` links, which robots.txt and noindex exclude from search. Directory links and one additional sitemap use a canonical `/job/` address for selected free previews.
- The trial takes up to 5,000 free roles from the 21-day Directory window with a successful feed confirmation within 36 hours of the snapshot. Require an employer date, place or stated remote coverage, a classified role with a published collection, an HTTPS employer link and a complete source read. Look for duties in 300 to 850 characters with at least 30 distinct words. Exclude repeated opening or closing phrases across wider roles, then keep one preview per application address in stable fingerprint order. The preview remains a WebPage and gets no Google job notification.
- IndexNow receives changes under the adaptive limits in [operations](operations.md), with a ceiling of 400 URLs per day. The wider preview trial uses sitemap and link discovery only. Bing also gets up to 100 addresses a day through its own API, within its limits.
- Google's Indexing API receives up to 200 job pages a day, only pages that carry its job data. A notice asks Google to visit. It does not promise a place in the results.

## Compare like dates

At 19:15 UTC on 20 December 2026 the public snapshot contained 10,260 fresh jobs, 3,957 dated within seven days, 561 employers and 661 enabled feeds. [RemJobs](https://www.remjobs.works/) showed roughly 1.49 million across 226 countries with the date filter on “Any time” and about 146,000 in the last seven days. The seven-day gap was about 37 times. Neither duplication, geographic scope, age handling nor professional filters are established as equivalent. Compare weekly additions, close detection and unique live applications separately. Keep the EzJobs 21-day limit.

### What the target requires

A job can contribute up to 21 job-days. Divide target inventory by 21 to get the minimum average number of new qualified roles per day in steady state. Earlier closure, late detection or rejection raises the requirement. Employer counts below assume the current 18.29 eligible roles per active employer. That yield may fall as smaller employers join. Volume estimates use the current mean 6,551 uncompressed bytes of description per role. Neither storage overhead nor the cost of preserving history is included.

| Target jobs | Minimum new jobs per day | Employers at today's yield | Description data alone |
| ---: | ---: | ---: | ---: |
| 50,000 | 2,381 | 2,734 | 328 MB |
| 100,000 | 4,762 | 5,468 | 655 MB |
| 1,400,000 | 66,667 | 76,550 | 9.17 GB |

The observed 10,260 included 6,355 Greenhouse and 3,287 Ashby jobs. Those two sources represent 94% of inventory. Seven providers and a private list of board addresses are a starting point. Candidate addresses are neither reviewed employers nor verified listings. The team used 94.72% of its rolling Vercel CPU allowance. The live database occupied about 408 MB with a 500 MB free budget. Capacity planning must include traffic and egress, retained history, access checks and editorial review.

## Priorities and decisions

1. Start with employers that provide official feeds, stable job IDs, original dates, locations and closures. Direct introductions to ATS operators and employer networks with permission for syndication would materially increase coverage. Ask for change feeds, deletion events, attribution and permitted refresh rates. Measure unique qualifying roles per 100 boards, closure lag, duplicate rate, fetch bytes and cost. Review employer identity and ambiguous locations before publishing. Retain the UK, India and US as measurable starting markets without preventing other legitimate coverage.
2. Before the 60,000-row Directory limit, move full snapshot assembly out of request handlers. Publish incremental, immutable versions of small public search records, page memberships and sitemaps. Verify every part and total, then swap the manifest and retain the last good version. Keep private text, application URLs for locked jobs and transactional records behind the existing access service. Remove closed roles from search immediately at reconciliation, preserve saved history and stop advertising expired roles. The [founder's write-up](https://punyakrit.dev/pow/remjobs) describes a comparable version publication design.
3. Test 50,000 then 100,000 locally under refresh, measuring p95 latency, consistency, size and rebuild cost. Only then size the next storage and compute tier. Use measured cost per thousand fresh, distinct roles and per qualified preview to decide the budget. A local 1.4 million URL test covered XML serialization only. That result says nothing about live search throughput or collection.
4. For an on-demand review, the [free personal agent](https://www.agent37.com/personal) sleeps when idle. If a paid experiment is authorised later, compare the existing scheduled collector with an isolated [Agent37](https://www.agent37.com/docs) worker on the same small reviewed board sample. Supply only public board references. Return bounded candidate records for verification, never database keys or publication rights. Record unique incremental jobs, request failures, bytes and total spend including retained disk. [Cloud API pricing](https://www.agent37.com/pricing) requires a card for the initial credit. No new account, purchase or service was configured.

## Search verification

- Check raw HTML, metadata and guide updates using `SEO_ORIGIN=https://www.ezjobs.company npm run verify:seo`. Run `node scripts/seo/verify-directory.mjs` for sitemap uniqueness, representative pages and expired links. Run `node scripts/seo/verify-search.mjs` to check the wildcard robots group and public responses to self-identified compatibility checks. These requests do not prove that any search vendor fetched the site.
- Use `node --env-file=.env.local scripts/seo/audit-reachability.mjs` for one private, read-only snapshot and local traversal. Check live counts independently. Under the [Sitemaps protocol](https://www.sitemaps.org/protocol.html) child files listing both /job/ and /jobs/ belong at the root. The public index remains /jobs-sitemap.xml. Each child has at most 5,000 URLs. Use real content changes for lastmod.
- On 22 December 2026 the founder widened free applications to every catalogue role at half of the employers. See LISTED_SHARE in src/lib/accessRules.ts.
- [Google's posting rules](https://developers.google.com/search/docs/appearance/structured-data/job-posting) exclude applicant payments. Of 10,260 jobs, 1,439 included free applications. Only 979 passed the initial single-city, substantive text, exact date and workplace checks. The detail renderer also checks the actual description and location. A public paid preview can be an ordinary search result. Keep paid text out of HTML, schemas, analytics and public indexes. An experiment expanding free applications or moving payment to optional tools requires a separate product decision.
- In Search Console compare pages indexed, valid job results, impressions, clicks and canonical selection. In Bing compare sitemap retrieval with indexed pages and [AI Performance](https://blogs.bing.com/webmaster/February-2026/Introducing-AI-Performance-in-Bing-Webmaster-Tools-Public-Preview). Verify access for [OpenAI search](https://developers.openai.com/api/docs/bots) and [Claude search](https://support.claude.com/en/articles/8896518-does-anthropic-crawl-data-from-the-web-and-how-can-site-owners-block-the-crawler). Training and user-request agents have different purposes. Do not grant privileges on a user-agent string.
- Compare 14 and 28 day cohorts of landing pages with Admin's consented previews, saves, checkouts and verified paid returns. Review tag and referrer evidence separately. Missing referrers and same-tab attribution limit precision. Report independent subscribers separately. No external submissions, IndexNow notifications or public outreach without explicit permission.
