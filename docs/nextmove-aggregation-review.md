# NextMove aggregation and EzJobs implementation review

18 October 2026. Read-only review of the NextMove source repository and public employer metadata in its database. No NextMove code, configuration, candidate records or application data were changed or copied.

## Why its London coverage is larger

`src/lib/market/store.ts:gatherCandidates` combines a curated employer registry, discovered boards, curated geographic companies and already discovered employer boards. `registryRowsFrom` deduplicates by provider/slug and stores a canonical company domain where available. `seedBoards` uses conflict-ignore, preserving operator corrections. The committed employer file contains 86 employers (50 flagged London growth); the discovered-board file contains 211 more entries. Read-only database inspection found 896 non-hidden registry rows and 388 active London geo rows representing 387 distinct board pairs. These are registry/catalogue counts, not current live-role or unique-company claims.

`src/lib/sourcing/adapters.ts` reads eight ATS providers: Greenhouse, Lever, Ashby, Workable, SmartRecruiters, Workday, Recruitee and Breezy. Ashby includes secondary locations, which prevents missing London roles whose first office is elsewhere. SmartRecruiters and Workday are paginated and explicitly mark partial responses. Source IDs and application URLs survive normalization.

`refreshMarket` seeds candidates, claims due boards and runs a bounded worker pool. `crawlBoards` uses six workers, deadline checks, leases, per-source failures and a crawl receipt. Complete snapshots reconcile current jobs; a partial feed can add evidence but must not close missing postings. Board-level retries and next-poll state avoid fetching the same feed for each user.

`geo/catalogue.ts` joins the shared posting index to curated offices, uses descriptions only as excerpts, filters location matches, and then places companies. Office precision distinguishes addresses, districts and city-level hiring. A public board URL is not proof of an office address. `scripts/board-identity.mjs` also records genuine same-slug company collisions, so a feed returning HTTP 200 is not sufficient employer-identity validation.

## Database lessons

The main shared entities are market_boards, market_postings, geo_companies and geo_jobs. Candidate companies/jobs/applications are separate private entities. `(board_id,external_id)` identifies a shared posting; leases and snapshot ordering serialize source reconciliation. Partial indexes serve open/fresh postings, board identity and recency. Individual application work must reference a canonical role rather than copy the public description for every account.

The source records real historical problems, not hypothetical risks:

- Migration 0066 documents correlated JSON expansion during closure becoming quadratic for large boards. Incoming IDs are now expanded once.
- Migration 0069 adds missing partial freshness/order indexes after full scans timed out.
- Migration 0072 records a 500 MB Free database nearing capacity, with full descriptions plus stored head/excerpt text increasing storage. Later retention migrations align cleanup with the actual read window.
- `geo/catalogue.ts` and `market/read.ts` document multi-megabyte description pages. They switch to excerpts, but the reader can still scan up to 40,000 postings; map loading and expansion can make many round trips.
- `market/refresh.ts` records full-index expansion after a crawl exhausting route deadlines. Collection success and map bookkeeping must be separate, and metadata maintenance should be incremental.

## Applied EzJobs direction

A server-only source registry is being seeded from reviewed public London employer metadata, with provenance. Current import yields 385 canonical company/source entries after deduplication, validation and known collision exclusions. This is a candidate collection set; each board must be fetched successfully and advertise a matching location before it contributes roles. No NextMove user data is imported. Missing company domains use the actual ATS career board as their website rather than an invented domain.

EzJobs now has source leases, indexed due-time scheduling, bounded claims and four worker slots, whole-board completeness checks, provider adapters, per-source backoff and snapshot-order protection. Successful sources refresh after eight hours. Empty snapshots require a second observation before closing an existing live set. Unavailable sources retain their previous evidence; public reads expire stale evidence after three days. Incoming identity arrays are parsed once during reconciliation.

Public catalogue roles are stored once; preferences, applications and activity reference them. The description is no longer duplicated inside search_text. PostgreSQL's generated full-text vector includes the description plus small metadata. Result pages return only excerpts; full descriptions load on opening a role. A separate bounded map aggregate returns office counts and one representative role, avoiding a full-role download merely to draw companies. Role search uses keyset cursors and indexed geography/text conditions. Public CDN cache receives no private account JWT.

Private mutations are transactional, idempotent and versioned. SQL/API integration caught that retryable SQLSTATE 40001 caused a live stale-edit request to time out. An explicit PT409 response now carries the deterministic conflict to the browser. Receipt retention, coalesced plan activity, finite collection-history retention and safe closed-role cleanup are implemented. Unchanged descriptions avoid a content/vector update while freshness evidence refreshes separately. Changed apply URLs and office assignments are reconciled. Referenced application work must remain intact.

## Verification required before launch

Run provider fixture tests for secondary locations, partial pagination, source identity and dates; actual PostgreSQL tests for claims, leases, complete/empty snapshots and cross-account isolation; a broader real London crawl; EXPLAIN ANALYZE with representative catalogue/account sizes; compressed map/result payload budgets; two-browser save/priority/notes/conflict flows; scheduled collection and operational health checks. Current Free resources are a development environment, not proof of 100,000-user capacity. Native companions remain the subsequent discovery/filter/prioritisation phase.

## Observed verification

The initial crawl and corrected custom-career-link retries produced 4,216 current London roles across 353 companies. Five unavailable feeds remain in backoff; 385 registry candidates is not a claim of 385 live employers. A public 40-role page measured about 10.9 KB gzip and the 353-location city map about 119 KB gzip. Small HTTP samples were roughly 98–335 ms, not a percentile or concurrency capacity result.

The isolated local PostgreSQL benchmark used 50,000 synthetic roles, 100,000 accounts and one million applications. Median query execution was 33.71 ms for public full-text search, 9.86 ms for a bounded viewport and 0.73 ms for one account workspace. The synthetic database was about 484 MB; description compressibility and missing real note/event distributions make this unsuitable as a storage forecast. The current cloud database was about 61 MB. Existing Free resources are a development/beta environment, not the eventual capacity plan.

Real SQL tests cover leases, complete/confirmed-empty reconciliation, stale edits, all-table RLS, current office assignments, changed apply URLs, content/freshness separation and retention that preserves tracked work. Real cloud tests cover authenticated ownership and idempotency. Browser checks verify cross-session persistence, stale-draft handling and offline retry. Reports are summarized in production-build-status.md; raw fixtures and credentials stay in ignored test-results/.

## Follow-up comparison, 19 October 2026

The user's recording and a signed-in Safari review of https://nextmoveai.vercel.app/geo show186 London companies and200 roles. Its Filters panel has Week selected and Open London roles only switched off. This is a filtered UI observation, not an unfiltered backend coverage measurement. The current `geo/catalogue.ts` also maps every curated company even when its matching jobs array is empty, then calls `scatterStacks` to separate overlapping coordinates. EzJobs includes fresh open matching roles and does not treat a curated employer with no matching role as currently hiring.

A direct EzJobs live UI review exposed the more immediate problem: the introduction and Companies tab used only the first40-role search page, showing29 companies, although the map had354 locations and the full search count was4223. A279-member cluster also hid much of the city-level hiring directory. The job-level page was incorrectly doing double duty as the employer directory. These display scopes were not equivalent to NextMove's company catalogue.

The correction uses the existing bounded map aggregate for a separately paginated employer directory, deduplicates employer identities, surfaces full role totals near the top, shows aggregate role counts on company cards, and provides a searchable40-item-at-a-time chooser for overlapping locations. Selecting an employer still fetches its complete roles independently; descriptions load on demand. Actual geographic coordinates and explicit location uncertainty are preserved. London currently fits the500-location city cap, so the city result can be reused on pan/zoom; oversized cities retain bounded viewport requests. This is a discoverability/network improvement, not a claim to have added4223 new roles during this follow-up.

Current observed coverage:4223 fresh London roles,353 canonical employers,354 map locations from385 reviewed public source entries. Counts are live observations and can change. No NextMove files, candidate data or application records were modified.

## Geographic plotting correction

The directory fix alone left hundreds of employers on one centroid. The user explicitly asked for NextMove-like geographic plotting. EzJobs now adapts its stable city-level spreading principle, using independent ID-seeded positions across London land areas. Unlike a client-only scatter, the display positions are shared through the indexed catalogue so map queries, role details and selection agree. Source-located office coordinates are preserved. City precision, original area/address metadata and source uncertainty remain. Explicit area searches use located_only, excluding city-wide display positions from street-proximity evidence. The registry has346 city-only display positions and39 unchanged source-located entries; only current hiring locations contribute to the live map. Future geography layouts require separate review.
