# Approved production plan

18 October 2026. Product development is approved. A live London product milestone is being released. 100,000 registered users by the end of next year is the planning target. The dedicated backend is implemented; local synthetic measurements do not establish cloud capacity.

## Delivery phases and acceptance gates

| Phase                                    | Deliverable                                                                                                                                       | Required gate                                                                                                                                         |
| ---------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1. Prototype foundation, current release | Shared design tokens, neutral materials, glossy tactile controls, web discovery and tracker, responsive companion scope, algorithm/bundle budgets | Build, type checks, unit contracts, all browser flows, automated accessibility, visual review, live deployment                                        |
| 2. Accounts and private workspace        | Real authentication, schema migrations, per-user saved roles/applications, stage history, notes, follow-ups and cross-device state                | Server-side authorisation tests, uniqueness on user/role, idempotent priority promotion, migration/backup/restore rehearsal, no private cache leakage |
| 3. London catalogue                      | Canonical companies/offices, verified role-source URLs, ingestion workers, freshness/expiry, dedupe and indexed viewport search                   | Provenance for every apply action, stale-role policy, bounded response/pagination, reliable retry/dead-letter handling, geo-query plans               |
| 4. Operated beta                         | Observability, error budgets, abuse protection, rate limiting, map provider terms/cache strategy, support and deletion/export                     | Instrumented journeys, alert ownership, security review, load/soak test and rollback drill                                                            |
| 5. Native companions and geography       | iOS/Android discovery/filter/save/prioritise, shared API/account, configuration-driven countries/cities/currency/time zones                       | Offline/retry consistency, accessibility/device tests, reviewed country data and jurisdiction requirements, staged rollout                            |

## Service boundaries

Public catalogue: read-only companies, verified offices, source-backed live roles, filters and clustered viewport results. Public cache keys include geography, bounds/zoom, filters and catalogue version. Apply cardinality/payload limits and cursor pagination before implementing global coverage. The browser never receives the entire global catalogue.

Private workspace: all requests derive identity server-side; scope reads and mutations to that identity. Enforce unique `(user_id, role_id)` saves/applications. Priority changes and application creation form an idempotent operation; lowering priority cannot delete application work. Explicit Applied is a separate mutation with history. Use optimistic concurrency/versioning for notes and stages to avoid silent device overwrites.

Ingestion: source adapters create canonical roles and exact posting URLs, track source/fetched timestamps, expire closed jobs, and use idempotent upserts and dedupe. Workers have bounded concurrency, retries and dead-letter inspection. Never infer that a generic careers page is a valid role application link.

The web and native apps share versioned catalogue/workspace contracts. London is initial configuration, not hardcoded domain logic in a future service. Private data never enters public CDN caches. Credentials remain server-side.

## Capacity assumptions and proof

Planning assumptions in journey-and-scale.md are 100k registered, 10k daily active, 500 peak concurrent and 50 public reads/second with a 3x burst. Validate these against actual traffic and query mix. Registration count alone does not define load.

Proposed gates: compressed bounded viewport response under 150KB, service p95 public reads 300ms/private writes 500ms, useful discovery within 3s on a representative midrange phone. Provision targets only after recording dataset size, region, map-provider behaviour, cache warm/cold conditions, concurrency and failure/recovery scenarios. Exercise login, geo search, saving, priority promotion, tracker notes and stage transitions under sustained load. Measure p95/p99, errors, saturation, queues and cost. No current benchmark substitutes for these service tests.

## Current measurable frontend work

- Route code splitting remains in place. `npm run check:performance` fails if initial HTML entry/preload JS exceeds 180KiB gzip, entry CSS 30KiB, all application JS 230KiB, or self-hosted display font 90KiB. The report distinguishes shared entry assets from asynchronously requested route assets.
- One delegated press controller, no listener per rendered role or permanent per-control animation loop. At most 44 keyframes per active spring; cancellations clear feedback. Spatial preferences bypass the animation.
- Spatial-index candidate lookup replaces sparse all-pairs pin scans. Randomized compatibility tests preserve seed order, cluster members and centroids. Local synthetic sparse/dense timings are reported separately; they do not model network, rendering, databases or user concurrency.
- Readable white inner cards avoid adding blur per result. Current public fixtures are small; live catalogue rendering must stay bounded through server clustering, cursors and virtualisation if measured result counts require it.

## Remaining decisions

Supabase and Vercel are configured for the dedicated EzJobs project. Resend SMTP uses the approved ezpost.tech sender with a dedicated scoped key. Remaining operation decisions include map-provider capacity/terms, account deletion/retention, observability/alerts, backup/restore and native framework. Stay within existing plans; do not make paid commitments without authorization.

## Implemented database foundation

The initial `ezjobs` schema now includes country/city rollout configuration, canonical companies/offices/jobs, a native PostgreSQL point GiST viewport index, full-text/recency/salary indexes, per-user role preferences, application records, append-only events, idempotency receipts and ingestion run records. Private reads use row-level security. Private writes use authenticated transactional functions with explicit ownership, allowed-field validation, idempotency and version-conflict checks. Removing a save cannot delete application work. Public search is bounded (maximum 100 results), cursor-based, and excludes disabled geographies, closed roles and illustrative roles.

`npm run test:db` applies the migration to a disposable database on the isolated local PostgreSQL cluster and exercises anonymous denial, cross-user isolation, direct-write denial, idempotent retries, conflicts, priority/application independence and bounded geographic/search queries. The local auth fixture simulates claims for SQL tests only; production uses Supabase Auth. Cloud migrations 001–013 are applied to the dedicated EzJobs project. Real API and browser tests cover account isolation, persistence and conflicts; NextMove remains unchanged. Source reconciliation refreshes evidence separately from changed searchable content, updates apply URLs and replaces obsolete office assignments. Retry receipts expire after seven days, operational source runs after 30 days and unreferenced closed roles after 30 days, in bounded batches.


## Operated-beta controls, 19 October

Owner-scoped account export, password-confirmed self-deletion and protected operational health are implemented. Export pages complete activity separately from the workspace preview; deletion verifies identity/password and preserves enrolled-factor assurance. Health reports scheduler/HTTP failures, source lag and storage size without personal records. See operations.md for the runbook. External alerts, backup/restore rehearsal and sustained capacity proof remain open. A small cloud test recorded an initial503 followed by a successful repeat; keep that observation rather than claiming a complete load-test pass.
