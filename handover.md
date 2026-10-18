# EzJobs handover

## Current objective and authorization

The user approved the real product build. Continue the London-first web product, using the approved Iris/white/glass Apple and Material direction. Latest planning target is 100,000 registered users by next year; this is not measured capacity. Native companions are a later discovery/filter/save/prioritise phase. The user additionally requested a deep NextMove aggregation/database review and larger London coverage. That review and the implementation below are complete; the released London milestone is verified live.

## Current implementation

- Dedicated Supabase project `jwazxgxywjnlldufrowx`, organisation `tnudjegffatifajfqvar`, Frankfurt, existing Free plan. CLI access is resolved. Migrations 001–013 applied remotely. Leave NextMove unchanged.
- React/Vite web application on GitHub `sapnilbhatnagar/ezjobs`, main, Vercel project `ezjobs` in `grapevine9`. Public URL https://ezjobs-woad.vercel.app. Runtime release `ab3021f` is Ready and verified live. Runtime validation deployment: `dpl_2HsMcwpT7h7XmG8Yb8nco1rfDXhh`; later documentation-only deployments use identical application code.
- Real email/password auth, PKCE sessions, confirmation/recovery routes, private account workspace, separate guest state and explicit batched guest import. Google OAuth hidden until actually configured.
- Atomic/idempotent Top pick creates one application. Unsave/lower priority never deletes work. Employer visits never mark Applied. Plans use expected versions, 409 conflicts, retained visible drafts and explicit account-version resolution. Offline mutations retain request keys and a visible Retry sync.
- Reviewed 385 public London source entries across eight ATS providers from NextMove's catalogue. Initial collection produced 4,216 live roles across 352 employers at 353 map locations. Unavailable feeds retry with backoff. Counts change over time. No NextMove private user data copied.
- Bounded public search/keyset pages, 500-location map aggregate, on-demand descriptions, exact employer URLs, source freshness and location precision. SmartRecruiters public detail enrichment is restricted to its official endpoint, timeout/size bounded and public-cacheable.
- Source leases, four-worker bounded collection, retry backoff, confirmed-empty protection, 8-hour successful refresh, 3-day public freshness window. Incremental content updates avoid rebuilding unchanged description/vector data. Apply links and current office assignments reconcile correctly.
- Retry receipts retain fingerprints instead of copied notes and expire after seven days. Plan events coalesce for five minutes. Unreferenced closed roles and operational collection history expire after 30 days. Tracked application work is preserved. Bounded maintenance runs separately from public reads.

## Resend and secrets

User selected **EzJobs <ezjobs@ezpost.tech>**, explicitly confirmed a dedicated sending-only key restricted to ezpost.tech and its Supabase SMTP use. Resend sending DKIM/SPF records are verified. Its “Partially Failed” domain warning concerns receiving MX; no DNS changes were made. Supabase SMTP is configured with branded confirmation/recovery HTML templates. TLS and SMTP authentication pass. **User declined test emails. Do not send delivery checks. Inbox delivery remains untested.**

Ignored mode-0600 `.env.local` contains public Vite URL/key, server Supabase URL/publishable/secret keys, CRON_SECRET and RESEND_API_KEY. Never print values or pass them in shell argv. The Resend credential is needed only for Supabase config push, not browser/Vercel application code. Vercel production has the six Supabase/cron environment variables configured via stdin. Google OAuth credentials and native apps do not exist.

Do not use the old NextMove env management token: it reaches only NextMove. The current Supabase CLI credential reaches EzJobs and is linked correctly. `supabase db push` applies successfully, then warns about its optional pg-delta cache because Docker is absent. This is not a migration failure. Do not repeatedly try Docker or upgrade plans.

## Verification

- 96 unit tests pass; client/server TypeScript, build, unused-client-local check and diff whitespace pass.
- Real PostgreSQL integration verifies all 13 tables' RLS, anonymous/cross-account denial, direct-write denial, idempotency, expected-version conflicts, priority/application independence, bounded search/map/workspace, imports, leases, complete/empty snapshots, incremental content/current office/apply URL updates and safe retention.
- Eight cloud API checks pass using two disposable admin-confirmed example.invalid accounts, without emails. Foreign mutation now returns deterministic 404 and stale edits 409.
- Eight browser account checks pass: real login, durable Top pick and plans, reload, second session, account isolation, separate guest logout and 360px screens.
- Five browser resilience checks pass: stale draft visible, close preserves remote work, explicit resolution loads account version, offline pending notice and successful retry.
- Twelve real-data desktop/360px accessibility/palette/symbol states pass. No automated WCAG A/AA violations or page errors. Phone caption contrast was corrected. The same checks pass on the public deployment.
- Final local bundle: entry JS 165,561 bytes gzip, entry CSS 27,448, all app JS 233,986, font 84,884. All original budgets pass; do not raise them casually.
- Local synthetic PostgreSQL benchmark: 50k roles, 100k accounts, 1m applications; median search 33.71ms, viewport 9.86ms, own workspace 0.73ms. Synthetic database ~484MB; current cloud observation ~61MB. These are not cloud/concurrency or realistic storage guarantees. Existing Free resources are for development/beta.

Raw reports/screenshots are under ignored `test-results/production/`; a non-sensitive summary belongs in docs/production-build-status.md. Four disposable ezjobs-test-*@example.invalid users and the credential fixture were deleted after live QA. Recreate fixtures with verify-cloud.mjs only when further account testing is needed; never log their values.

## Resume commands and remaining release steps

1. Read `AGENTS.md`, docs/production-build-status.md and progress.md. Respect latest design rules: Iris #62458b, warm white, neutral edges; no red text/buttons, generic blue controls, arrows/chevrons/ticks/em dashes. Keep expressive motion, mute/reduced effects and +1px baseline.
2. Local Vite runs on 5174. Isolated PostgreSQL17 cluster: `test-results/postgres`, socket `/tmp/ezjobs-pg-501`, port56117, user postgres, Unix-only, no TCP. `npm run db:local` starts it; test runner verifies its data_directory before creating/dropping a uniquely named disposable DB. No NextMove test DB use.
3. `npm test`, `npm run test:db`, `npm run build`, `npm run check:performance`, `npx tsc --noEmit --noUnusedLocals`, `git diff --check`.
4. `node --env-file=.env.local scripts/backend/verify-cloud.mjs` creates fresh no-email test accounts/fixture. `node scripts/verify-production.mjs`, `node scripts/verify-resilience.mjs`, `node scripts/verify-live-ui.mjs` support PREVIEW_URL. Original `test:ui` scripts assume fixture counts/account preview and must run against an unconfigured fixture server, not the real catalogue.
5. Review secret scan, commit/push main and inspect Vercel Ready deployment. Verify route assets, bounded public APIs/cache headers, no private cache propagation, unauthenticated ingest denial and one authenticated bounded ingestion.
6. **Only after API deployment**, run `node --env-file=.env.local scripts/backend/schedule.ts`. It installs protected collection every15min and maintenance every5min with Vault token storage. Confirm both cron jobs active and inspect a scheduled outcome. Both schedules are active and their first runs succeeded at 22:45 UTC; scheduled HTTP collection returned 200.
7. Delete disposable test accounts/fixture after final live QA. Update docs with commit/deployment IDs and remaining operation gates.

## Continued product roadmap

Before a broad launch: operated-beta monitoring and alerts, account deletion/retention/export review, backup/restore rehearsal, map-provider terms/capacity, cloud load/soak and failure tests against stated traffic assumptions, rollout controls and measured resource/cost decisions. Current email rate limits remain conservative and must be planned with Resend capacity before opening registration widely. Inbox delivery is untested at the owner's request. No paid commitment is authorized. Native apps and new countries need separate implementation and reviewed source/geography data.

## Released milestone

18 October 2026, 22:45 UTC: runtime `ab3021f0b2acb9c42cc65c71e87f20bd2ba5e3ad` is Ready at the public URL. Catalogue observation after the final location correction: **4,223 live roles, 353 canonical employers, 354 map locations**, 385 registry entries. New London, Connecticut was a false match; corrected matcher and a complete Toast refresh closed that role while retaining legitimate East London and on-site roles. Initial 4,216/352/353 counts above are earlier crawl observations, not hardcoded product data.

Production checks: 8 deployment/API/cache/collection checks, 8 account journey checks, 5 conflict/offline checks and 12 accessibility/palette/symbol states all pass. SmartRecruiters full detail was exercised live (6,764 characters) with the apply link preserved. Source scheduler every15min and maintenance every5min are active; both first runs succeeded at 22:45 UTC and scheduled collection returned HTTP200. Four disposable test users were removed and accounts.json deleted. No emails were sent.

The ESM packaging failure found during deployment was corrected with explicit TypeScript import paths and emitted relative-path rewriting. `vercel build --prod` plus `node scripts/check-server-package.mjs` verifies the actual emitted functions, beyond the source runner. Keep tests outside api/ so they cannot become public serverless routes. Normal npm build matches the Git deployment assets; the local Vercel build may use different injected environment substitutions, so compare the normal build for frontend asset verification.

Next: operated-beta gates in docs/production-plan.md. Do not re-provision infrastructure, re-request the approved sender/key or send delivery checks the user declined.
