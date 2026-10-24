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
