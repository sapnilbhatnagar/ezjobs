# Production build checkpoint

19 October 2026. The approved London-first product is live at https://ezjobs-woad.vercel.app. Last verified runtime90368f6 added private account data controls and protected operational health. The coverage/colour follow-up below has passed local checks and is entering live verification.

| Area            | Evidence                                                                                                                                                                              |
| --------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Backend         | Dedicated EzJobs Supabase; migrations001–015 applied; NextMove unchanged                                                                                                              |
| Coverage        | 385 reviewed ATS source entries; current4223 fresh London roles,353 canonical employers,354 map locations                                                                             |
| Discovery       | Full employer directory independent of job pages, prominent totals, company-role paging, searchable dense-location groups, complete-city response reuse and bounded viewport fallback |
| Appearance      | Six panel previews on map/tracker, browser preference persistence and cross-tab updates, white reading cards, neutral edges, glossy expressive controls                               |
| Accounts        | Real email/password sessions, private plans, guest import, recovery, paginated account export and password-confirmed own-account deletion                                             |
| Correctness     | Idempotent Top pick, safe unsave, expected-version409, retained conflict drafts, offline retry, remote deletion identity check                                                        |
| Operation       | Source/maintenance schedules active, protected scheduler/source/storage health, finite safe retention                                                                                 |
| Email           | EzJobs <ezjobs@ezpost.tech>, scoped Resend/SMTP/templates configured; TLS/auth pass. Owner declined delivery emails; inbox delivery untested                                          |
| Local follow-up | 106 unit tests,12 existing accessibility states,8 new coverage/cache/paging/palette checks; new suite audits all six themes at1440/360px plus tracker/dense groups                    |
| Bundle          | Entry JS164306 bytes gzip, CSS27821, all app JS234486, font84884. Original budgets pass; ES2022-capable browser target                                                                |

Runtime90368f6 was verified live with8 account journeys,5 conflict/offline checks,12 UI states,5 account-control API checks,4 account-control browser checks and8 deployment/API/cache/collection checks. Earlier PostgreSQL integration verifies13 RLS tables, transactional owner-scoped writes, source reconciliation, indexed/bounded reads, retention and paginated export isolation. Disposable accounts and credential fixtures have been removed; no real customer accounts or emails were used. All four packaged native ESM handlers load and enforce their request boundaries.

The user's NextMove recording/live view showed186 companies/200 roles with Week selected and open-only off. EzJobs had misleading first-page header counts40 roles/29 companies and a279-location cluster despite a larger current catalogue. The follow-up corrects discoverability and presentation, rather than inventing additional live roles or unverified office coordinates. Read [the aggregation comparison](nextmove-aggregation-review.md).

The local synthetic benchmark used50000 roles,100000 accounts and1m applications: median33.71ms search/9.86ms viewport/.73ms own workspace, about484MB synthetic storage. Current cloud observation is about64MB. A small cloud smoke test first saw one503; its cause remains unconfirmed. An instrumented repeat passed20 warm cached reads,12 cold reads,12 private reads and5 sequential private writes, with medians13/244/105/61ms. Warm responses were STALE during revalidation. This is not sustained capacity proof, and the initial failure remains recorded.

Before a broad launch: external monitoring/alerts, backup/restore rehearsal, retention policy, map-provider terms/capacity, realistic sustained cloud load/soak/failure tests, rollout controls and email throughput planning. Existing Free resources are beta infrastructure. Google OAuth remains hidden; native iOS/Android companions remain planned. No paid commitment is authorised. See [operations](operations.md) and [production gates](production-plan.md).
