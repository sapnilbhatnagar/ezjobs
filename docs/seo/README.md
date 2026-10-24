# London guides release, 24 October 2026

Seven separate public guide pages are generated as static HTML around the existing React product. They do not load the app bundle, require authentication or change map, tracker, pricing, account or billing behaviour.

## Content and routes

Imported from the user-supplied `Visa Sponsorship Jobs in London.html` pack. `content/guides/manifest.json` records its SHA-256, exact title/description/H1, summary, standfirst, image caption/alt text, FAQ and related links. Seven neighbouring HTML files retain all article prose; the import changes section heading levels and resolves pack fragment links to real guide routes without rewriting visible text. The verifier checks the complete prose text against the source hash, not just an excerpt.

- https://www.ezjobs.company/guides
- https://www.ezjobs.company/guides/visa-sponsorship-jobs-london
- https://www.ezjobs.company/guides/jobs-in-canary-wharf
- https://www.ezjobs.company/guides/jobs-in-kings-cross
- https://www.ezjobs.company/guides/jobs-in-shoreditch
- https://www.ezjobs.company/guides/jobs-in-liverpool-street-city
- https://www.ezjobs.company/guides/jobs-in-london-bridge
- https://www.ezjobs.company/guides/graduate-jobs-london

All seven routes, hero images, captions, alt text, article sections and four FAQs per guide were present. No fallback routes or replacement content were invented. The pack has no historical article dates; publication and modification dates are the actual release date, 2026-10-24.

Embedded pack photos were extracted, EXIF orientation applied, resized to at most 1600px and encoded to the specified JPEG/WebP filenames. Each has a 640px WebP alternative. Width, height, srcset, alt text and captions are present. Guides use white, charcoal `#232326`, coral pink `#FA516E` and soft selection `#FFF0F3`, with neutral borders. Photos retain their original colours.

## Build and routing

`npm run build` runs the existing TypeScript and Vite build, then `scripts/seo/build-guides.mjs`. Generated files include `dist/guides.html`, `dist/guides/*.html`, `dist/sitemap.xml` and `dist/robots.txt`. All content, links, metadata and JSON-LD are in the response source.

`vercel.json` uses clean URLs and excludes guides/assets/sitemap/robots from the SPA rewrite. Its SPA destination is the extensionless `/index`, as required by Vercel when clean URLs are enabled. XML and plain-text response types are explicit. Unknown guide slugs do not fall through to the app shell. `vite.config.ts` serves equivalent documents for local development and preview. `npm run dev` generates the guides first.

The homepage has the exact requested title and description, canonical, Open Graph, Twitter and Organization metadata. Its existing client route effect keeps the title and canonical correct when navigating the SPA. Plain anchors in the homepage navigation/footer load the static guide index rather than routing it through the app shell. No map/tracker or payment implementation was changed.

## Homepage metadata

Before title: `EzJobs · Your next role, closer than you think`

After title: `London Jobs on a Map | EzJobs`

Before description: `Global Jobs: discover live jobs and companies on the map. Prioritise your next role and plan every application with EzJobs.`

After description: `Explore live London jobs on a map, by area, role, and visa sponsorship. See companies hiring near you, save roles, and track applications. Free to explore, no account needed.`

## Verification

```sh
npm run build
npm test
npm run check:performance
npm run dev -- --port 4176
npm run verify:seo
npm run verify:schemas
```

For the deployed site:

```sh
SEO_ORIGIN=https://www.ezjobs.company npm run verify:seo
SEO_ORIGIN=https://www.ezjobs.company npm run verify:schemas
```

The source verifier fetches every page and checks complete pack text, exact metadata, unique titles, one H1, canonicals, OG/Twitter, image dimensions/resources, FAQ agreement, Article/FAQPage/BreadcrumbList/Organization fields, related/internal links, XML sitemap, plain-text robots and the existing app route shells. The external schema check submits each built document, or each deployed URL, to Schema.org's validator and requires zero errors and all three article schema types. Reports are written under ignored `test-results/seo/`.

Local build, 183 unit tests, existing performance budgets, source checks and all seven external schema checks passed. External validation returned zero errors and zero warnings for each guide. Every guide and the index were inspected at 320px with no horizontal overflow; FAQ disclosure was exercised. A disposable confirmed QA account signed in and opened the live-data map and account tracker. The unchanged billing API created a Stripe sandbox Checkout session at the existing weekly price; the hosted payment form loaded. No charge, purchase, subscription or email was made. The QA account and sandbox session/customer are cleaned up after verification.

## Source issues preserved for editorial review

Exact pack text takes precedence over approximate length targets. The source's character-count labels are inaccurate; actual title lengths are 62, 60, 60, 60, 60, 62 and 61. Actual description lengths are 157, 153, 146, 158, 156, 149 and 154. They are preserved exactly rather than silently rewritten. Details are in `content/guides/import-notes.json`.

Visa figures in the pack differ from current GOV.UK guidance (checked 24 October 2026). They were preserved under the user's explicit no-rewrite instruction. The content also discusses hospital/trust roles; this guide does not change the product's existing NHS source exclusion. No editorial claims about salary bands, commuting or visa eligibility were invented or independently endorsed by this implementation.

Primary reference for the visa discrepancy: https://www.gov.uk/skilled-worker-visa/your-job

Schema validation demonstrates valid markup, not Google rich-result eligibility, indexing or ranking.

## Search Console after deployment

1. Submit `https://www.ezjobs.company/sitemap.xml`.
2. Inspect and request indexing for `/guides` and each of the seven guide URLs separately.
3. Check that Google's fetched HTML contains the article, FAQ, canonical and links, and that the selected canonical matches the submitted URL.
4. Monitor indexing, crawl failures and queries for the seven requested primary topics: visa sponsorship jobs in London; jobs in Canary Wharf; jobs in King's Cross; jobs in Shoreditch; jobs in Liverpool Street and the City of London; jobs in London Bridge; graduate jobs in London. The Liverpool Street pack's exact primary keyword is `jobs in Liverpool Street London`.

Search Console actions require the verified property and are pending; this task prepares the files and deployment, not a ranking guarantee.

## Startup and outreach expansion, 24 October 2026

Nine additional full articles were imported from the founder-supplied `Downloads/jobs` folder. The initially quoted standalone founder-email path was absent; the identical named article was present in that folder. There are now 16 public static guide pages and 18 sitemap entries. The original seven routes and homepage metadata are unchanged.

New routes:

- https://www.ezjobs.company/guides/finding-founder-emails
- https://www.ezjobs.company/guides/startup-jobs-in-bethnal-green
- https://www.ezjobs.company/guides/startup-jobs-in-camden
- https://www.ezjobs.company/guides/startup-jobs-in-canary-wharf
- https://www.ezjobs.company/guides/startup-jobs-in-clerkenwell
- https://www.ezjobs.company/guides/startup-jobs-in-kings-cross
- https://www.ezjobs.company/guides/startup-jobs-in-liverpool-street
- https://www.ezjobs.company/guides/startup-jobs-in-shoreditch
- https://www.ezjobs.company/guides/startup-jobs-in-stratford

Each new manifest entry records its original filename, source SHA-256, supplied canonical route, exact H1, publish-spec SEO metadata, FAQ and body-text checksum. All 40 embedded photos were retained and converted to responsive WebP pairs, including inline and related-hub photos. Article tables scroll within their own focusable regions on small screens. All source email templates retain their line breaks. Publish specifications, source navigation and the publisher-facing keyword allocation panel are omitted from reader pages; article prose, hub overviews, comparisons, FAQs and captions are retained.

`public/guide-assets/guide-tools.js` progressively enhances the founder pattern generator, list score, template copy buttons and Shoreditch hub filters. It sends no form data or email and adds no framework dependency. Article text and FAQ content remain in HTML without JavaScript.

The build and source verifier now support arbitrary guide/FAQ counts and check all inline photos as well as heroes, dimension attributes, empty link targets and full source text. Local build, all 183 tests, existing performance budgets and all 16 external Schema.org validations passed. Each schema validation returned zero errors and warnings. All 17 reading/index pages had no horizontal viewport overflow at both 320px and 390px. The reader tools were exercised in Chrome. Generated production reports are under ignored `test-results/seo/`; repeat the production commands above after release.

Gaps: the Shoreditch series references startup guides for Soho, London Bridge and White City, but those three full articles were not supplied. Their overview copy/photos remain in Shoreditch; unavailable links were removed. They have no invented full page, canonical or sitemap entry. The existing generic London Bridge guide remains a separate article. Legacy spelling variants for graduate jobs, visa sponsorship, Liverpool Street and Clerkenwell/Farringdon were resolved to the actual supplied/existing routes. See `content/guides/startup-import-notes.json` for the audit.

Supplied metadata was preserved even when over the recommended length: new title lengths are 67, 45, 61, 69, 55, 44, 41, 42 and 67 characters; description lengths are 169, 155, 153, 157, 191, 148, 152, 163 and 180. No counts, employers, pay bands, visa figures or editorial claims were invented. Founder outreach and visa guidance are supplied editorial content, rather than new product functionality or independently verified advice.

After deployment, submit the expanded sitemap in Search Console, inspect/request indexing for all nine new URLs and monitor their manifest primary keywords. Publishing and sitemap inclusion do not themselves confirm Google indexing.
