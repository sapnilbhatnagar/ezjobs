# EzJobs handover

## Current request and authorization

18 October 2026: user approved product development and requested another prototype review. Deliver the prototype revision first: glossy liquid controls, tactile press and bouncy release, richer expressive motion, neutral white/warm-white canvas and neutral tile outlines. Follow Apple and Material 3, including the seven new links supplied in chat. Product development is authorized; the old backend approval gate is superseded. Do not infer that a static prototype supports one million users.

## Latest steering and active revision

User rejected red buttons and red text, then provided a Material 3 screen recording. It supersedes the intermediate graphite-only trial. Iris (`#62458b`) deep-violet actions, lilac functional selections, charcoal text and white canvas/cards are now implemented locally. Graphite and Forest are optional. Old Coral/Papaya/Mulberry preferences migrate to Iris. EzJobs mark/favicon use the iris gradient; company logos retain their identity colours. Glossy material and spring feedback remain.

The current colour correction is in verification, not published yet. Run the four browser suites, build/performance checks, publish and refresh release evidence below. Never restore red product text/buttons. See docs/material-video-review.md.

## Current status and next work

The requested prototype revision is complete, live and verified at https://ezjobs-woad.vercel.app. Code revision `baac0e531ce5c449e4c862cc0508926bfffd3c23`, production deployment `dpl_34g4KzYx5ekYyi69kDHJxHSyzBPG`, Ready. All four routes match the production build. Documentation/evidence commits may trigger equivalent deployments without changing the application assets.

55 unit tests, all 53 live browser/accessibility states and 21 additional material/input checks pass. Zero browser runtime errors and zero automated WCAG A/AA violations. Performance budgets pass. Native Chrome and desktop/phone screenshots were inspected, including a 700px-height laptop regression that keeps the first priority action fully visible without reducing type size. Verification: docs/journey-verification.json and docs/performance-verification.json. Review images: docs/screenshots.

Continue authorised production development using docs/production-plan.md, starting with real authentication/private workspace schema and API contracts, then source-backed London ingestion and bounded geo/search endpoints. No production auth/database/ingestion is provisioned yet. Keep the current design and user workflow invariants; do not ask again for the product-development approval already given. User may steer the next phase after reviewing this prototype.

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
