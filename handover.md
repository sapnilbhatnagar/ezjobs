# EzJobs handover

## Current request and authorization

18 October 2026: user approved product development and requested another prototype review. Deliver the prototype revision first: glossy liquid controls, tactile press and bouncy release, richer expressive motion, neutral white/warm-white canvas and neutral tile outlines. Follow Apple and Material 3, including the seven new links supplied in chat. Product development is authorized; the old backend approval gate is superseded. Do not infer that a static prototype supports one million users.

## Active plan

See the final section of plan.md. Research is complete and implementation is in verification. Shared neutral tokens, self-hosted Google Sans Flex, a delegated interruptible press spring controller, glossy controls, neutralised legacy surfaces and indexed screen-space clustering are implemented. Build and 55 unit tests pass. All 53 existing browser states and 19 materials checks pass locally, with desktop/phone screenshots inspected. Initial code `ab0bfc4` is live and verified (53 states + 20 material/input checks). A final short-laptop panel spacing refinement and its 700px-height regression are in progress; verify, publish and refresh release evidence. Keep this file and progress.md current at meaningful checkpoints and before ending work.

## Current implementation

React 19 / TypeScript / Vite / Material UI. Routes: landing `/`, login `/login`, map `/map`, tracker `/tracker`. Shared browser-local workspace data; exact sourced employer links, role priorities and application records. Production: https://ezjobs-woad.vercel.app, GitHub sapnilbhatnagar/ezjobs main, Vercel grapevine9/ezjobs.

Last shipped code: `5b7738d`; final documentation commit `19090a3`. All 53 live browser states and 50 unit tests passed. Current verification: docs/journey-verification.json; screenshots: docs/screenshots.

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
