# EzJobs

[Open EzJobs](https://ezjobs-woad.vercel.app)

London-first job discovery and application planning. React, TypeScript, Material UI and Vite, with an isolated Supabase backend and bounded Vercel APIs. White glass surfaces, Iris controls, expressive tactile motion and optional gesture-triggered sound follow the design contract in [design.md](design.md).

| Route            | Capability                                                                                                |
| ---------------- | --------------------------------------------------------------------------------------------------------- |
| `/`              | Animated landing page with illustrative product previews linked to current searches                       |
| `/login`         | Email/password accounts, recovery, browser-shortlist import and account data controls                     |
| `/account/reset` | Password recovery completion                                                                              |
| `/map`           | Current employer roles, company locations, search, filters, saved roles, priorities and full descriptions |
| `/tracker`       | Prioritised applications, stages, plans, private notes, follow-up dates and CSV export                    |

A Top pick creates one application record. Apply on the employer portal, then explicitly mark Applied. Visiting the portal never changes application stage. Account work syncs across browsers; guest work stays in local storage until explicitly imported. Source location precision is disclosed: a city-level hiring location is not a verified street address. iOS/Android companions are planned for discovery, filtering, saving and prioritisation.

The reviewed registry contains 385 London source entries across eight public ATS providers. The latest verified collection has 4,223 live roles across 353 employers at 354 map locations; coverage and availability change with employer feeds. Failed/partial feeds do not close existing roles. See [the NextMove review](docs/nextmove-aggregation-review.md) for source evidence and database decisions.

## Run and verify

```sh
npm ci
cp .env.example .env.local
npm run dev
```

Fill the public Vite URL/key for the real catalogue and accounts. Keep server keys out of browser variables. Without backend configuration, the site runs its illustrative UI mode. Never commit `.env.local` or test account fixtures.

```sh
npm test
npm run build
npm run check:performance
npm run db:local
npm run test:db
```

`db:local` requires PostgreSQL 17 binaries and uses a separate Unix-only cluster under ignored `test-results/`. Database tests create and drop only their own disposable database, after verifying the cluster's data directory. Supabase-only scheduler migrations are excluded from the local fixture.

`supabase db push` applies migrations to the linked dedicated EzJobs project. `supabase config push` requires `RESEND_API_KEY` in the environment for SMTP. `npm run ingest` performs bounded collection passes using server credentials. Environment deployment, registry seeding and scheduler activation are explicit scripts under `scripts/backend/`; they never run automatically during the frontend build.

The real-backend browser checks are `scripts/verify-production.mjs`, `verify-resilience.mjs` and `verify-live-ui.mjs`, with `PREVIEW_URL` for a deployment. The first two require the ignored disposable account fixture created by `scripts/backend/verify-cloud.mjs`. Original `test:ui` scripts exercise the illustrative prototype and must run against an unconfigured fixture server. Do not interpret fixture-specific count assertions as production requirements.

## Status and operation

- [Current build status and limits](docs/production-build-status.md)
- [Operator runbook and account controls](docs/operations.md)
- [Production roadmap and capacity gates](docs/production-plan.md)
- [Plan](plan.md), [progress](progress.md), [handover](handover.md)
- [Design](design.md) and [third-party sources](docs/THIRD_PARTY.md)

100,000 registered users is the planning target. Local synthetic query measurements and frontend budgets are evidence for specific code paths, not verified cloud capacity. Cloud load/soak tests, operational alerting, backup/restore rehearsal, map-provider capacity and account lifecycle controls remain gates before a broad public launch. SMTP is configured for `EzJobs <ezjobs@ezpost.tech>`; authentication was tested without sending mail, at the owner's request.
