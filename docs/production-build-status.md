# Production build checkpoint

18 October 2026. Product development is authorized. Runtime release ab3021f is Ready and verified at https://ezjobs-woad.vercel.app.

| Area        | Evidence                                                                                                                                                            |
| ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend     | Dedicated EzJobs Supabase; migrations 001–013 applied, no NextMove changes                                                                                          |
| Coverage    | 385 reviewed source entries; latest observation 4,223 live London roles across 353 employers at 354 map locations; failed feeds retry with backoff                  |
| Accounts    | Real email/password sessions, durable private shortlist/plans, explicit browser import and recovery                                                                 |
| Correctness | Idempotent Top pick, safe unsave, expected-version 409, paused conflict drafts, offline retry                                                                       |
| Catalogue   | Bounded public search/map, cursors, cached public-only proxy, on-demand full JDs and exact employer links                                                           |
| Storage     | Shared descriptions, indexed queries, incremental content updates, finite receipt/source history retention, tracked-role-safe cleanup                               |
| Email       | Approved EzJobs <ezjobs@ezpost.tech>, scoped Resend key, SMTP/templates configured; TLS/auth pass; no emails sent, inbox delivery untested at owner's request       |
| Tests       | 96 unit tests, expanded PostgreSQL integration, 8 cloud API checks, 8 account browser checks, 5 resilience checks, 12 real-data accessibility/palette/symbol states |
| Bundle      | Entry JS 165,561 bytes gzip; entry CSS 27,448; all app JS 233,986; font 84,884; all existing budgets pass                                                           |

The isolated local database benchmark used 50,000 synthetic roles, 100,000 accounts and one million applications. Median query execution: search33.71ms, viewport9.86ms and one private workspace0.73ms. Synthetic database ~484MB; cloud observation ~61MB. A 40-role response was ~10.9KB gzip and the 353-location city map ~119KB gzip. These local queries and small HTTP samples do not establish cloud load capacity, p95 latency or future storage cost.

Release verification completed: 8 deployment/API/cache checks, 8 live account checks, 5 live resilience checks and 12 live accessibility/palette/symbol states pass. Collection every15min and maintenance every5min are active; both first scheduled runs succeeded at 22:45 UTC, with HTTP200 from collection. Four disposable test users and their credential fixture were removed. Before broad public launch: monitoring/alerts, account lifecycle and retention review, backup/restore rehearsal, map-provider capacity/terms, staged cloud load/soak tests and email throughput planning. Google OAuth stays hidden. Native binaries remain planned.

Serverless functions are pinned to Frankfurt (fra1), beside the dedicated Supabase database, to avoid cross-Atlantic database round trips. Static content remains on the CDN. Latest direct count distinguishes 353 canonical employers from 354 office/map locations. New London, Connecticut false matches are excluded.

Non-sensitive release evidence: [production-verification.json](production-verification.json). Runtime validation deployment: dpl_2HsMcwpT7h7XmG8Yb8nco1rfDXhh.
