# EzJobs

## Working here

- Identify the requested outcome and how to verify it. Check assumptions against current code and evidence. Ask only when an unresolved decision materially changes the result.
- Make the smallest complete change. Preserve unrelated work. Skip speculative features, unrelated cleanup and new abstractions without a current need.
- Search by symbol or heading first. Read relevant sections, limit log output and reuse verified results. For simple questions, answer directly. For longer work, report meaningful findings briefly.
- Run focused checks first, and run checks that do not depend on each other in parallel. Expand coverage for shared behavior or production risk. Report what changed, what passed and any gaps.
- Keep plan.md, design.md, progress.md and handover.md current when their content changes. Put history there. Keep this file limited to durable rules. For growth work consult docs/growth-plan.md.
- Push completed work to sapnilbhatnagar/ezjobs. Deploy changed Workers to Cloudflare and verify the release at https://www.ezjobs.company using docs/operations.md. A Git push alone does not deploy the site. Never restore the retired Vercel domain.

## Product

- Job List at / and the map open worldwide on tech: every role at a technology employer or startup, and technology roles at any other. Other professional roles stay behind All industries. Keep shared ProductControls navigation stable across Directory, Map, Tracker and account surfaces. Focus on laptops. Use one desktop layout and defer phone-specific UI. Preserve keyboard focus and reduced motion and transparency.
- Keep the golden dotted logo, matching app icons, admin typography, parchment backgrounds, white reading surfaces and neutral text. Use shared theme tokens and typography. The dark theme is generated from the light colours by scripts/nightTheme.ts, so check both themes after a colour change. No generic blue controls, red text, arrows, chevrons, checkmarks or em dashes in product UI or copy. Use initials for arrow logos. Keep a visible mute control and trigger sounds only on user actions. Give looping motion a pause control.
- Job List and Job Maps default to 45 days, newest first. Beyond 21 days require an exact date, recent employer feed confirmation and a stored description. Last 6 months adds older open roles from the job index under the same rule, and no page, pin or metric counts them by default. Keep the Directory and fresh inventory metrics on 21 days. Prefer original posting dates and label first-seen dates as Spotted. Preserve saved and tracked history. Avoid disrupting open details during refresh.
- Preview every eligible role publicly. Preserve existing free applications and paid access checks. The £3.99 weekly pass renews until cancelled. The £39 lifetime pass is one payment, sold to the first 100 people until 31 January 2027. Use src/lib/accessRules.ts for pricing and eligibility. Stripe webhooks govern billing. Keep sample data out of production records and metrics.
- Top pick creates one application. Changing priority or removing a save preserves it. Only confirmed tracker removal deletes it and keeps the role saved as Interested. Employer visits never imply submission. Guests use local storage, signed-in users sync.
- Keep public page addresses, robots rules and answer pages stable, because search engines and AI assistants send people to them. Before a release, check that no address in the live sitemaps is lost by a code change.
- Before publishing a claim read from adverts, such as visa support or pay, read the real wording behind it, starting with the employers that contribute most.
- Preserve location precision. City-only pins are approximate. Require located_only for area searches. A sponsor licence never guarantees sponsorship. Keep NHS Jobs excluded and require review of discovered boards.

## Operations

- Stay within free Cloudflare and Supabase budgets. Keep Mapbox at 45,000 loads per month with MapLibre fallback. Never add a payment method. Bound queries and rendering, preserve conditional feed reads and check CPU usage after cadence changes.
- Keep secrets out of Git and logs. Preserve server-side authorization, confirmed admin checks and production data integrity. Never fabricate jobs, testimonials, revenue or capacity claims.
