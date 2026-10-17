# Journey and production direction

## Scope

London, United Kingdom is the first launch geography. The user has set a goal of around one million users by the end of the following year. This is a capacity and product planning target, not a claim about measured throughput. Native iOS/Android companions discover, filter, save and prioritise. The web owns the application workspace, notes, follow-ups and stage tracking.

The current deliverable is a frontend prototype. Authentication, durable private records, scheduled ingestion and native applications remain subsequent implementation work. No NextMove production credentials, database modules or migrations are reused.

## End-to-end contract

1. Public landing explains the product with a genuine UI preview and a London discovery CTA. No invented adoption numbers or testimonials.
2. Login is a visual account preview with explicit guest access. No password is collected, email is not sent and a guest session is not represented as authentication.
3. Discovery filters companies and jobs on the map. Saving keeps a role for consideration; choosing Top pick or Prioritise for application also creates an idempotent tracker entry.
4. A role opens its job description. Source-backed examples carry the role's actual employer/ATS URL, source date and an authored summary. Fictional roles remain labelled and cannot offer a fabricated application link.
5. Tracker records have a single application stage independent of priority. Stages: Prioritised, Preparing, Referral, Applied, Interview, Offer, Closed. Opening an external posting does not change stage. Applied is set by an explicit user action.
6. A user can record a next step, follow-up date and notes, inspect activity, change a stage and return to the same role. List and board derive from the same records. Imported Top picks use the same deduplication path.

## NextMove references

Read-only references in `../3. NextMove`:

- `src/app/(app)/inbox/actions.ts`, `approveJob`: one application per user/job, original job URL retained, no automatic CV work.
- `src/app/(app)/funnel/FunnelBoard.tsx`: list-first tracker, optional board, stage counts, search, attention filtering and user-owned next steps.
- `src/components/studio/ApplicationsWorkspace.tsx`: selected role with readable JD alongside application actions and an original-posting link.
- `src/lib/pipeline/stages.ts` and `src/lib/home/applicationTabs.ts`: application state remains the source of truth, distinct from preparation/document state.

EzJobs adapts those interaction and data invariants into its own Material UI/coral design. NextMove's server actions and private app state are not copied.

## Production separation

| Concern | Prototype | Production direction |
| --- | --- | --- |
| Public catalogue | Small bundled fixtures and dated posting snapshots | Companies, offices, jobs and immutable source revisions in a shared catalogue, independently cacheable from user state |
| Geography | Client projection and screen-space clusters | Country/city IDs, verified office coordinates and PostGIS spatial indexes; viewport/zoom queries and server-side clusters, with bounded payloads |
| Search | In-memory bounded catalogue | Indexed full-text/faceted search; cursor pagination, cancellation and debounced client requests; no country-wide client download |
| User workflow | Browser-local priorities and applications | Authenticated, tenant-isolated saved roles, priorities, applications, notes and append-only events; unique `(user_id, job_id)`; versioned updates to avoid lost edits |
| Posting identity | Stable example IDs and explicit ATS source URL | Unique `(source, source_job_id)` plus canonical URL; source revisions and closure state; validate redirects/hostnames in ingestion, never infer an apply URL from a company homepage |
| Ingestion | Explicitly dated review snapshot | Queue-based per-provider workers, incremental refresh, rate limits, retries/backoff, deduplication and closure detection; no ingestion from request handlers |
| Application events | User-confirmed stage updates | Idempotency keys, transactional stage/event writes and auditable timestamps; outbound visits are events, not evidence of submission |
| Delivery | Static Vite bundle on Vercel | CDN public assets/catalogue caches; private authenticated APIs kept out of shared caches; route splitting and paginated/virtualised result lists |
| Native companion | Responsive web preview and snapshot transfer | Same authenticated API and stable job/application IDs; offline shortlist queue with conflict resolution and deep links to web management |

## Sizing and release gates

Model peak concurrent users, searches per second, viewport changes, ingest volume and private writes separately from registered-user count. Set measurable budgets before implementation: public-map payload size, search p95 latency, mobile time to interactive, private-write p95, ingest freshness and error rate. Validate representative London data before enabling additional cities.

Run staged load tests against isolated environments, including hot-city traffic, cold caches, many offices in one cluster, provider outages, duplicate imports, concurrent edits and tenant isolation. Establish dashboards, traces, queue/dead-letter alerts, backups and tested recovery. Country rollout should be configuration-driven, gated on office/data quality, language, currency and provider coverage. A million-user promise cannot be established by frontend tests alone.

### Initial capacity assumptions to validate

Use one million registered users as a planning envelope, with an initial hypothetical 100,000 daily active users and 5,000 concurrent sessions at peak. If each active session changes a viewport or filter once per ten seconds, design a load-test scenario around 500 public catalogue reads/second, then test a 3x burst and cold-cache recovery. These are modelling assumptions, not traffic forecasts or measured capacity. Private writes and provider ingestion require separate budgets and tests.

Proposed acceptance targets for the backend planning phase: bounded map responses under 150 KB compressed, public query p95 under 300 ms at the service boundary, private writes p95 under 500 ms, and core discovery usable within 3 seconds on a representative mid-range mobile device/network. Establish dataset sizes, error budgets, ingestion freshness and test hardware before interpreting these figures. Track browser rendering/interaction delay separately from server latency. Do not enable a new geography until catalogue quality, query performance, provider refresh and localisation checks pass.
