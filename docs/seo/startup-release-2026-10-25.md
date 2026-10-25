# Startup and founder guides release

Published 24 October 2026; production verification completed 25 October 2026. Application release `e512214a947c0edd69fd890163167ad5885054d7` is live at https://www.ezjobs.company. The final documentation commit contains this report and release status only.

## Files changed, with paths

The expansion changes content, static guide templates, guide-only styles/tools, verification and documentation. No map, tracker, account, pricing, billing, payments or deployment routing code changed. Unrelated prototype work was left in the working tree.

<details><summary>Complete changed-file list</summary>

- `content/guides/finding-founder-emails.html`
- `content/guides/manifest.json`
- `content/guides/startup-import-notes.json`
- `content/guides/startup-jobs-in-bethnal-green.html`
- `content/guides/startup-jobs-in-camden.html`
- `content/guides/startup-jobs-in-canary-wharf.html`
- `content/guides/startup-jobs-in-clerkenwell.html`
- `content/guides/startup-jobs-in-kings-cross.html`
- `content/guides/startup-jobs-in-liverpool-street.html`
- `content/guides/startup-jobs-in-shoreditch.html`
- `content/guides/startup-jobs-in-stratford.html`
- `design.md`
- `docs/seo/README.md`
- `docs/seo/startup-release-2026-10-25.md`
- `handover.md`
- `plan.md`
- `progress.md`
- `public/guide-assets/finding-founder-emails-1-640.webp`
- `public/guide-assets/finding-founder-emails-1.webp`
- `public/guide-assets/finding-founder-emails-2-640.webp`
- `public/guide-assets/finding-founder-emails-2.webp`
- `public/guide-assets/finding-founder-emails-3-640.webp`
- `public/guide-assets/finding-founder-emails-3.webp`
- `public/guide-assets/guide-tools.js`
- `public/guide-assets/guides.css`
- `public/guide-assets/startup-jobs-in-bethnal-green-1-640.webp`
- `public/guide-assets/startup-jobs-in-bethnal-green-1.webp`
- `public/guide-assets/startup-jobs-in-bethnal-green-2-640.webp`
- `public/guide-assets/startup-jobs-in-bethnal-green-2.webp`
- `public/guide-assets/startup-jobs-in-bethnal-green-3-640.webp`
- `public/guide-assets/startup-jobs-in-bethnal-green-3.webp`
- `public/guide-assets/startup-jobs-in-camden-1-640.webp`
- `public/guide-assets/startup-jobs-in-camden-1.webp`
- `public/guide-assets/startup-jobs-in-camden-2-640.webp`
- `public/guide-assets/startup-jobs-in-camden-2.webp`
- `public/guide-assets/startup-jobs-in-camden-3-640.webp`
- `public/guide-assets/startup-jobs-in-camden-3.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-1-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-1.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-2-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-2.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-3-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-3.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-4-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-4.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-5-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-5.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-6-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-6.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-7-640.webp`
- `public/guide-assets/startup-jobs-in-canary-wharf-7.webp`
- `public/guide-assets/startup-jobs-in-clerkenwell-1-640.webp`
- `public/guide-assets/startup-jobs-in-clerkenwell-1.webp`
- `public/guide-assets/startup-jobs-in-clerkenwell-2-640.webp`
- `public/guide-assets/startup-jobs-in-clerkenwell-2.webp`
- `public/guide-assets/startup-jobs-in-clerkenwell-3-640.webp`
- `public/guide-assets/startup-jobs-in-clerkenwell-3.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-1-640.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-1.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-2-640.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-2.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-3-640.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-3.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-4-640.webp`
- `public/guide-assets/startup-jobs-in-kings-cross-4.webp`
- `public/guide-assets/startup-jobs-in-liverpool-street-1-640.webp`
- `public/guide-assets/startup-jobs-in-liverpool-street-1.webp`
- `public/guide-assets/startup-jobs-in-liverpool-street-2-640.webp`
- `public/guide-assets/startup-jobs-in-liverpool-street-2.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-1-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-1.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-10-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-10.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-2-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-2.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-3-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-3.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-4-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-4.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-5-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-5.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-6-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-6.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-7-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-7.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-8-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-8.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-9-640.webp`
- `public/guide-assets/startup-jobs-in-shoreditch-9.webp`
- `public/guide-assets/startup-jobs-in-stratford-1-640.webp`
- `public/guide-assets/startup-jobs-in-stratford-1.webp`
- `public/guide-assets/startup-jobs-in-stratford-2-640.webp`
- `public/guide-assets/startup-jobs-in-stratford-2.webp`
- `public/guide-assets/startup-jobs-in-stratford-3-640.webp`
- `public/guide-assets/startup-jobs-in-stratford-3.webp`
- `public/guide-assets/startup-jobs-in-stratford-4-640.webp`
- `public/guide-assets/startup-jobs-in-stratford-4.webp`
- `public/guide-assets/startup-jobs-in-stratford-5-640.webp`
- `public/guide-assets/startup-jobs-in-stratford-5.webp`
- `scripts/seo/build-guides.mjs`
- `scripts/seo/verify-guides.mjs`

</details>

## Routes created, with full URLs

- Index updated: https://www.ezjobs.company/guides
- https://www.ezjobs.company/guides/finding-founder-emails
- https://www.ezjobs.company/guides/startup-jobs-in-bethnal-green
- https://www.ezjobs.company/guides/startup-jobs-in-camden
- https://www.ezjobs.company/guides/startup-jobs-in-canary-wharf
- https://www.ezjobs.company/guides/startup-jobs-in-clerkenwell
- https://www.ezjobs.company/guides/startup-jobs-in-kings-cross
- https://www.ezjobs.company/guides/startup-jobs-in-liverpool-street
- https://www.ezjobs.company/guides/startup-jobs-in-shoreditch
- https://www.ezjobs.company/guides/startup-jobs-in-stratford

The original seven guide URLs remain unchanged. Each new guide uses its supplied canonical/publish route. No fallback slug was needed. The index lists all 16 guides; the sitemap lists 18 URLs including the homepage and index.

## Homepage title and meta, before and after

This expansion preserves the homepage metadata already deployed by the first seven-guide release.

- Before and after title: `London Jobs on a Map | EzJobs`
- Before and after description: `Explore live London jobs on a map, by area, role, and visa sponsorship. See companies hiring near you, save roles, and track applications. Free to explore, no account needed.`

The earlier change from the original Global Jobs homepage metadata is recorded in README.md. Canonical, Open Graph and Twitter tags remain intact.

## Verification results

| Check | Result | Evidence |
| --- | --- | --- |
| Every guide returns 200; exact title, single H1 and description in HTML | PASS | All 16 fetched from production; full imported prose hashes match. |
| Sitemap returns XML and includes all guide URLs and lastmod | PASS | 18 URLs, with application/xml response. |
| Robots returns plain text and points to sitemap | PASS | Allows /, /guides and descendants. |
| Unique titles, canonicals, images and internal links | PASS | All 16 unique; all 94 image resources return image responses; no broken or empty internal targets. |
| Article, FAQPage and BreadcrumbList schema | PASS | All 16 built pages externally validated with zero errors and warnings. All 16 deployed JSON-LD graphs exactly match that validated markup; FAQ answers match on-page text. |
| Direct external validation by deployed URL | BLOCKED | Schema.org returned a Google anti-abuse /sorry redirect on the repeat check. No challenge was attempted. This does not invalidate the successful markup validation and production parity check. |
| Mobile horizontal viewport overflow | PASS | Index plus all 16 guides: local 320px/390px, production 320px. Tables scroll inside labelled, focusable regions. |
| Founder tools and hub filters | PASS | Pattern generation, score changes, copy templates and Fintech hub selection exercised in Chrome. |
| Map | PASS | Live production catalogue and controls loaded; signed-in local map also loaded from the real backend. |
| Login and account tracker | PASS | Disposable confirmed account signed in through the real backend and UI; account tracker opened. Production login and guest tracker also render. |
| Checkout | PASS, sandbox | Existing billing API opened the hosted Stripe test form at the existing weekly price. No payment submitted. Production weekly entry correctly goes to login with plan=weekly; no production charge attempted. |
| QA cleanup | PASS | Test Checkout expired, test customer/account removed and browser signed out. No email sent. |
| Build, unit tests and performance budgets | PASS | Production build, 183 tests and existing app/bundle/clustering budgets passed. |

Live per-page HTML results:

| URL | HTTP | Exact title/H1/meta | Canonical and schema |
| --- | --- | --- | --- |
| https://www.ezjobs.company/guides/visa-sponsorship-jobs-london | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/jobs-in-canary-wharf | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/jobs-in-kings-cross | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/jobs-in-shoreditch | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/jobs-in-liverpool-street-city | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/jobs-in-london-bridge | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/graduate-jobs-london | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/finding-founder-emails | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-bethnal-green | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-camden | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-canary-wharf | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-clerkenwell | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-kings-cross | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-liverpool-street | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-shoreditch | 200 | PASS | PASS |
| https://www.ezjobs.company/guides/startup-jobs-in-stratford | 200 | PASS | PASS |

Machine-readable evidence is under ignored `test-results/seo/`: `production-source-verification.json`, `local-schema-validator.json`, `production-schema-parity.json`, `startup-mobile-local.json`, `startup-mobile-production.json` and `auth-checkout.json`. A transient fetch timeout occurred on the first live source run; the complete repeat passed every assertion. Schema validity does not establish Google indexing, ranking or rich-result eligibility.

## Gaps in the pack, with no invented replacement

- Full startup articles for Soho, London Bridge and White City were referenced but absent. Their supplied overview copy/photos remain in Shoreditch; unavailable links are unlinked. No full pages or sitemap entries were invented. The existing generic London Bridge guide stays separate.
- The quoted standalone founder-email path was absent. The complete same-named article was found inside Downloads/jobs and used.
- Some supplied title/description lengths exceed preferred SEO limits. They were preserved exactly under the no-rewrite instruction.

| New guide | Title characters | Description characters |
| --- | --- | --- |
| Find Founder Emails and Get Replies from Startups | 67 | 169 |
| Startup Jobs in Bethnal Green | 45 | 155 |
| Startup Jobs in Camden | 61 | 153 |
| Startup Jobs in Canary Wharf | 69 | 157 |
| Startup Jobs in Clerkenwell | 55 | 191 |
| Startup Jobs in King's Cross | 44 | 148 |
| Startup Jobs in Liverpool Street | 41 | 152 |
| Startup Jobs in Shoreditch | 42 | 163 |
| Startup Jobs in Stratford | 67 | 180 |

All nine supplied full guides have routes, hero photos, captions, alt text, sections and FAQs. All 40 embedded photos were retained as 80 responsive WebP files, with dimensions. Publisher-facing specs, keyword allocation instructions and duplicate source navigation are not reader prose and were omitted. Original email templates and all reader article sections were retained. Legacy link spellings were resolved to existing supplied routes; see `content/guides/startup-import-notes.json`. No salary, employer, job-count or visa claims were invented or rewritten.

## What to check in Google Search Console after deploy

1. Submit https://www.ezjobs.company/sitemap.xml.
2. Inspect/request indexing for https://www.ezjobs.company/guides and all 16 full guide URLs, including each of the nine new URLs above.
3. Confirm Google sees the article HTML, selects each self-canonical, and reports no crawl/image/schema issues.
4. Watch the original seven requested primary topics and the nine new primary keywords below.

- `find founder emails`
- `startup jobs in Bethnal Green`
- `startup jobs in Camden`
- `startup jobs in Canary Wharf`
- `startup jobs in Clerkenwell`
- `startup jobs in King's Cross`
- `startup jobs in Liverpool Street`
- `startup jobs in Shoreditch`
- `startup jobs in Stratford`

Search Console submission and indexing requests remain pending; they were not claimed as completed by publication.
