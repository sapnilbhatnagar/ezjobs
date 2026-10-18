# EzJobs handover

## Current request and authorization

18 October 2026: user approved product development and requested another prototype review. Deliver the prototype revision first: glossy liquid controls, tactile press and bouncy release, richer expressive motion, neutral white/warm-white canvas and neutral tile outlines. Follow Apple and Material 3, including the seven new links supplied in chat. Product development is authorized; the old backend approval gate is superseded. Do not infer that a static prototype supports one million users.

## Active production build

The user approved the Iris design and now explicitly asks to build the real product, add richer sounds/clicks and stronger visible hover feedback. Latest target: **100,000 users**, replacing earlier million-user assumptions. London first, progressive country/city rollout. The follow-up screenshot asks to remove the tracker marketing intro and pull stage/workspace capabilities up; this edit is published and verified live in `0ceddde`, Ready deployment `dpl_46VzG8vNtbqoEVkyXFB6tdK7smnm`. Preserve an sr-only h1 and move Find roles to the header.

Shared sound engine/provider, visible hover states and the compact tracker are published. 63 unit tests, build/budgets and all 53 existing browser states plus 23 materials checks pass. New feedback suite caught duplicate bubbling priority sounds; fixed with per-gesture deduplication held until the next task. The new feedback suite passes 11 checks for shared mute, exact effect counts, one audio context across routes, silent visible hover, the compact tracker and all four 360px headers. All 11 feedback checks also pass on the public deployment, with no runtime errors. All four public routes match the build. The live tracker screenshot is retained in `docs/screenshots/tracker-compact.png`. Next: continue auth/client/API/ingestion integration against the dedicated EzJobs project verified below. The initial SQL foundation is implemented in supabase/migrations/202610180001_ezjobs_core.sql. `npm run test:db` passes real PostgreSQL tests for all 11 tables’ RLS, private read/write isolation, idempotency, version conflicts, preservation of application work and bounded geo/full-text queries. Test runner creates/drops only a uniquely named disposable database on this project’s private local cluster. Local auth fixture is test-only. The user has now created the dedicated cloud project; schema deployment and app configuration remain pending. See the new final section of plan.md.

Infrastructure: user created a dedicated EzJobs Supabase project, verified in their signed-in Safari session: project `jwazxgxywjnlldufrowx`, organisation `tnudjegffatifajfqvar`, URL `https://jwazxgxywjnlldufrowx.supabase.co`, Free plan, Central EU (Frankfurt), eu-central-1. Dashboard reports Healthy; Database, PostgREST and Auth are healthy. It shows no migrations and no connected GitHub repository. This resolves the pending backend destination question; use this dedicated project and leave NextMove untouched. Existing management credential still returns 403 for EzJobs and lists only NextMove. Chrome is signed out of Supabase; Safari has the authorised user session and can reach the new project. No backend Vercel environment is configured yet. User has not supplied a paid-service spending cap; remain on existing Free resources until a concrete paid commitment is authorised. Do not paste or log credentials; inspect env key names only. Docker CLI exists but there is no daemon/app. Started an isolated PostgreSQL 17.11 test cluster: data `test-results/postgres`, socket `/tmp/ezjobs-pg-501`, port 56117, user postgres, Unix-only (no TCP), local trust in a 0700 socket directory. This does not use or modify NextMove. Production code/tests can proceed independently.

## Latest direction and release status

Latest UI milestone: `0cedddec364cd49bfabec5d3316fd4f80f0301a7`, Ready deployment `dpl_46VzG8vNtbqoEVkyXFB6tdK7smnm`. The tracker introduction is removed, stage summary and workbench start directly under navigation, and Find roles is in the header. Rich shared finite sounds, persistent mute and visible silent hover are live. Database foundation is tested locally only; cloud auth/persistence and live catalogue integration remain in progress.

The user’s Material 3 recording sets the current theme: Iris (`#62458b`) deep-violet primary actions, lilac functional selections, charcoal text and white canvas/cards. No red product buttons or text. Graphite and Forest are optional. Old warm palette preferences migrate to Iris. The EzJobs mark and favicon match the Iris gradient; company logos retain their own colours. Glossy material, expressive shapes and interruptible spring feedback remain.

Complete and live at https://ezjobs-woad.vercel.app. Final code `c30821e681be5f99e9ec5f6b79f65cc6054a6b73`, Ready deployment `dpl_a6BMgA7SNRNCxDrY73n63CyGxLLi`. All four routes and raster icon assets match the build. Code `3094f11` passed all 53 live browser/accessibility states; the final follow-up changed icon assets/link versions only, with identical application JS/CSS. All 23 material/input/icon checks pass live on the final version. 58 unit tests, build/type checks and performance budgets pass. Zero runtime errors and zero automated WCAG A/AA violations. Evidence: docs/journey-verification.json, docs/performance-verification.json and docs/screenshots. Reference interpretation: docs/material-video-review.md.

A raster export issue was caught and corrected: render the authoritative SVG through a browser, then resize/export PNG/ICO. ImageMagick’s internal SVG renderer lost the gradient. The materials suite pixel-checks the 32px favicon to prevent recurrence. Current icon links use the iris-3 version.

## Next work

The requested prototype revision is complete. Continue authorised production development using docs/production-plan.md, starting with authentication/private workspace schema and API contracts, then source-backed London ingestion and bounded geo/search endpoints. The dedicated cloud project exists and is healthy, but production schema, authentication integration and ingestion are not deployed yet. Keep current design and workflow invariants. Do not ask again for product-development approval already given. The user may steer the next phase after reviewing this prototype.

## Current implementation

React 19 / TypeScript / Vite / Material UI. Routes: landing `/`, login `/login`, map `/map`, tracker `/tracker`. Shared browser-local workspace data; exact sourced employer links, role priorities and application records. GitHub sapnilbhatnagar/ezjobs main, Vercel grapevine9/ezjobs.

Shared neutral tokens and materials, self-hosted Google Sans Flex, one delegated interruptible spring controller, glossy controls, expressive panel/group motion and indexed screen-space clustering are implemented. There is no per-control persistent animation loop or new animation dependency. Body/canvas is warm white, selected card edges are neutral in all three palettes, and optional gesture-only sounds retain the visible mute control.

## Important files

- src/main.tsx: Material UI base theme and stylesheet order.
- src/lib/designTokens.ts, src/materials.css: shared neutral surfaces, glass, shape and motion tokens.
- src/components/PressFeedback.tsx, src/lib/spring.ts: single delegated controller, analytic interruptible springs; no per-control animation loop.
- scripts/check-performance.mjs: enforced built asset budgets and separately labelled synthetic clustering benchmark.
- scripts/verify-materials.mjs: new pointer/keyboard/touch, preference, material and layout regression checks.
- public/fonts: self-hosted Google Sans Flex Latin variable WOFF2 and its official SIL Open Font License.
- src/lib/geo/cluster.ts: spatial bucket lookup with seed-order compatibility and extreme-coordinate safety tests.
- src/workspace.css, src/editorial.css, src/styles.css, src/journey.css: existing style layers with accumulated pink/rose hardcodes to neutralise.
- src/lib/workspacePalettes.ts and useWorkspaceAppearance.ts: map/tracker palette tokens and MUI theming.
- src/components/CompanyPanel.tsx: roles-first panel, full-card JD target, independent save/priority controls, keyboard tabs.
- src/App.tsx: map selection, sound controls, focus recovery, filters.
- src/lib/useInteractionSound.ts: gesture-only 100ms synthesized feedback, persistent mute.
- src/lib/Workspace.tsx: local prototype persistence, application invariants.
- docs/journey-and-scale.md: proposed production architecture and capacity assumptions, not measured capacity.

## Non-negotiable product invariants

No arrows, chevrons, ticks/checkmarks or em dashes in product UI, including library defaults. No generic blue controls. Company identity colours remain intact. A Top pick creates one application; changing priority never deletes application work. Opening an employer posting never marks applied. London first. Future mobile apps focus on discovery/filtering/prioritisation; deep application work is web-oriented.

Animations are actively requested. Use expressive springs, press/release feedback and useful transitions. Respect device accessibility preferences and keep controls available during motion; do not use an old 'restrained animation' rule to suppress the requested design.

## Verification and deployment

npm test; npm run build; npm run check:performance; npx tsc --noEmit --noUnusedLocals; git diff --check.
Browser scripts: scripts/verify-ui.mjs, verify-journey.mjs, verify-workspace.mjs and verify-materials.mjs. Use PREVIEW_URL and SCREENSHOT_DIR for production checks. These use isolated Puppeteer profiles. Source changes must be followed by relevant checks; inspect screenshots as well as automated reports.
Push completed work to main and inspect the linked Vercel deployment. Check `/`, `/login`, `/map`, `/tracker` against dist/index.html. Retain final screenshots and verification data. Never claim a build/deployment/test passed without observing it.

## Production work still pending

Real authentication, server persistence, private per-user APIs, reliable ingest/freshness, catalogue pagination/clustering, indexed geo queries, provider/cache strategy, monitoring, backups and load tests. Plan these with explicit service boundaries and performance budgets. No production credentials or infrastructure have been provisioned in this revision.
