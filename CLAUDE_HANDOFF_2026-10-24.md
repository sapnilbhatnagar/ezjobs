# Claude takeover prompt: EzJobs mobile reimagination and web enrichment

You are taking over from Codex as the design reviewer and implementation owner for EzJobs. Review the existing prototype critically, enrich it, and carry the approved design into the real product. This document consolidates the user's requests and corrections from this session, beginning with their Google Maps and Nomadtable recordings. It is a faithful working brief, not a verbatim transcript. Later corrections below supersede earlier proposals.

## 1. Start here

Repository:

`/Users/sapnilbhatnagar/Documents/Product Stack/7. EzJobs`

GitHub remote: https://github.com/sapnilbhatnagar/ezjobs.git

Production: https://www.ezjobs.company

Read `AGENTS.md`, `design.md`, `plan.md`, `progress.md` and `handover.md`. Then read:

- `design-prototypes/2026-10-24/README.md`
- `design-prototypes/2026-10-24/research.md`
- This handoff, especially the latest mobile workflow and the desktop preservation requirement.

The repository instructions contain dated, superseded directions. Follow the latest user correction for the relevant surface. Do not restore an old colour or layout merely because an earlier paragraph names it. Do not discard existing changes: documentation is modified and `design-prototypes/` contains untracked work, including an unrelated pre-existing `2026-10-23` prototype. Inspect the working tree before editing.

## 2. The user's original request

EzJobs feels complicated and insufficiently refined, particularly on mobile. This is a substantial UI/UX reimagination, not a quick refactor or a generic reskin. The user asked for deep research, a plan, and a visual prototype to review before the proposed interface is built into production.

The main design reference is the **uploaded Nomadtable app recording**: its white layout, pink colour language, floating rounded controls, glass-like surfaces, tactile clicks and transitions. **The uploaded Google Maps recording** supplies the map/detail interaction reference: a continuous map, selected-place context and sheets that expand and collapse clearly.

The user specifically reminded Codex: “i gave u video of nomadtable and google maps to understand”. Treat the recordings as the primary evidence. Looking at Nomadtable's website is supplementary and does not substitute for studying its app recording.

They also asked to replace the EzJobs mascot icon with a much simpler app icon inspired by Nomadtable's level of simplicity. Develop an original EzJobs mark rather than duplicating Nomadtable's logo.

They want Apple/SwiftUI design principles and Google Material 3 interaction quality. This is currently a React web product with a mobile companion interface. Native iOS/Android binaries do not exist.

## 3. Original reference files and resources

### Uploaded recordings

Google Maps:

`/Users/sapnilbhatnagar/Downloads/Screen_Recording_20261024_000803_Maps.mp4`

Nomadtable:

`/Users/sapnilbhatnagar/Downloads/1000253104.mp4`

Both are 1080 × 2400 recordings. Maps is approximately 56.08 seconds; Nomadtable approximately 138.30 seconds. Verify the files yourself and inspect the interactions over time, not just one attractive still. Codex inspected sampled frames across their full time ranges, denser sheet-transition sequences and selected full-size frames. Do not describe that as a measured native-animation implementation or claim the source was reverse engineered.

Useful prior analysis, if still present:

`/tmp/ezjobs-review-24/`

This contains contact sheets, transition strips, selected Nomadtable map/list/menu frames, the Apple skill and selected HIG references. Temporary files may disappear; recreate evidence from the originals as needed. Timestamped observations are also recorded in `research.md`.

### All six links supplied by the user

1. https://github.com/dickwu/apple-design-skill
2. https://www.ui-skills.com/skills/emilkowalski/apple-design
3. https://m3.material.io
4. https://github.com/material-components/material-web/tree/main
5. https://github.com/material-components/material-components-android
6. https://github.com/material-components/material-components-ios

Review each. Codex's findings and access limitations are documented in `research.md`. The Apple skill was read as design guidance. The Material repositories include maintenance/archival considerations; verify their current status rather than adding libraries blindly. The existing product already uses Material UI. Preserve its interaction behaviour and avoid introducing a competing component framework without a concrete need.

Apple's material guidance distinguishes glass controls/navigation from readable content. Apply that hierarchy while fulfilling the user's request for a more polished, glossy experience. Do not use “Apple style” as a label for a generic blurred rectangle.

### User screenshots and their feedback

The first screenshot showed a Product Designer role with salary/workplace, oversized Save and Top pick pills below, a posted date at the far right, and an underlined Apply link on a separate row. The user wanted this compressed and aligned.

A later screenshot was referenced at:

`/var/folders/3_/wqb13g_x183b762fp7h7f4ph0000gn/T/TemporaryItems/NSIRD_screencaptureui_XiUxmO/Screenshot 2026-10-24 at 01.21.02.png`

macOS refused access to that temporary directory. Codex did not read it or bypass the restriction. If its exact appearance is needed and the path remains inaccessible, ask the user to attach it directly. Useful work can continue from their explicit feedback and the prototype.

## 4. The user's corrections, in order

### A. Compact, polished job cards

The first correction asked for Save, Top pick and Apply to the right of the role title. “Top pick” should be called “Star”. Pay and posted date should sit just below, within the same card. Cards should be compact, simple, individually glossy, aligned and attractive. Opening a card needed a better expansion with no orphan text.

This was implemented as prototype revision 2. The later workflow correction below supersedes the three-action mobile layout.

### B. Preserve the existing web interface

The user said critical web capabilities had been removed from the proposed desktop mockup. They explicitly like the current web product. **Web work is theme enrichment, material refinement and careful card polish. Preserve its interface, navigation and capabilities.**

Do not redesign the desktop workspace into a simplified mock dashboard. Retain, among other things:

- Map and Tracker navigation and the mounted-map continuity between them.
- Explore/Saved and Companies/Jobs modes.
- Search understanding, sort and the full filter set, including salary, seniority, visa sponsorship and freshness.
- Map layers and tools, home/distance functions, clusters, selected pins, saved views, pulse, globe/building controls and shortcuts.
- Traverse, its setup, start choices, order/range and explored state.
- Company research, supported insights, real Website/Job portal links and role reading.
- Tracker List/Board/Map, stages, drag/keyboard ordering, next steps, notes, follow-ups, calendar/CSV export and explicit confirmed removal.
- Account, sync, free/paid gating, billing and admin functions.

Use the production source and actual existing UI as your feature inventory. This list is not a licence to remove anything omitted from it.

### C. Latest mobile workflow: Save here, apply on web

The user's next correction was:

- Mobile users discover and save jobs.
- **Apply on web** marks a role for application and moves it into the tracker.
- The user then opens the web interface to do the application work.
- Improve how the job card opens.
- A right swipe should prioritise a role; a left swipe should deprioritise it.
- Explain swiping with a tooltip/hint and animation.
- Use actual company logos, not placeholder marks.
- The cards did not feel premium or sufficiently Apple-like and had too much whitespace. Rework them substantially.

This is the latest direction. The current mobile card has **Save** and **Apply on web**. Apply on web replaces the redundant Star action and the employer-opening Apply action on mobile. Do not restore three competing mobile buttons just because revision 2 had them.

## 5. Required behaviour and data semantics

Implement one coherent priority/application contract:

- Save adds a role to the shortlist without implying an application.
- Apply on web saves/prioritises the role and creates one tracker application if it does not already exist.
- Right swipe performs the same prioritisation action.
- The current prototype calls the resulting state **In tracker** / **Ready to apply on web**.
- Left swipe lowers priority, currently represented as **Later**, and keeps the role saved.
- Lowering priority, unsaving or repeating Apply on web must not delete, duplicate or reset application work, notes, stages or follow-ups.
- A queued role begins at **Prioritised**, never Applied. Visiting an employer posting never means submission.
- Only the tracker's explicit confirmed Remove action deletes an application, following the repository's existing save/priority rules.
- Use the existing authenticated workspace and guest state architecture. Signed-in mobile-to-web continuity must use the account backend, not a new parallel data store. Guests remain browser-local.
- Keep real employer posting links on web. Do not invent vacancy URLs.

Swipes must be understandable and optional:

- Right prioritises; left lowers priority.
- Show immediate directional feedback, a clear release threshold and a finite tactile return/commit transition.
- Preserve vertical scrolling. Short, cancelled or predominantly vertical gestures must not change state.
- Swiping must not accidentally open the card.
- Provide visible button/menu alternatives and keyboard/screen-reader access.
- Include a concise persistent hint and an accessible, replayable demonstration.
- Respect reduced motion/transparency and prevent hidden/offscreen animation work.

## 6. Visual quality expected

Review the prototype with independent judgement. The user has **not** endorsed it as the final premium design. Their criticism was explicit; do not rubber-stamp Codex's implementation.

Aim for:

- A compact, legible company header with its real logo and useful context.
- Content-sized sheets that reveal more map rather than reserving empty white space.
- A role title with clear hierarchy and a compact action group on the right.
- Pay/workplace/date immediately underneath, inside the same card.
- Smooth in-place opening that preserves identity and control positions, with a sticky company context where useful.
- Consistent spacing, balanced titles, controlled reading measure and no stranded words or awkward wrapping.
- White/warm-white reading surfaces; charcoal text; neutral edges; selective pearl highlights and liquid-glass treatment on functional controls.
- Intentional tactile press/release, springs and clear hover/focus states.
- Enough spacing for touch and reading, without large unexplained gaps or tiny text used merely to make a layout fit.
- Actual company identity colours and logos via the existing `/api/logo` service and reviewed domain data. Never guess an ambiguous employer's domain. Initials are fallback only; company marks that are arrows follow the repository's initial fallback rule.

The Nomadtable recording-sampled accent is approximately `#FA516E`, with soft selection `#FFF0F3` and charcoal `#232326`. These are sampled approximations, not official brand tokens. Charcoal on that pink was calculated at roughly 4.83:1; small white text on it fails normal-text contrast at roughly 3.25:1. Re-evaluate any colour changes.

The user requested Nomadtable colours in this session, superseding older violet-only directions for this review. Production still uses EzJobs Violet `#6352cc` and the existing mascot because the redesign has not been applied there. Make intentional tokens and migrations when implementing an approved new palette. Preserve existing optional palette behaviour. Avoid blue product controls, red product text, blanket blush washes and generic pastel feature cards.

An original open e-loop with a pink dot is proposed in `assets/ezjobs-loop.svg`. It is a starting concept, not an approved final identity. Review and enrich it if needed. The user asked to remove the mascot in the new direction.

## 7. Run and inspect Codex's revision 3

From the repository root, use separate terminals:

```sh
node design-prototypes/2026-10-24/server.mjs
```

```sh
node design-prototypes/2026-10-24/web-theme/server.mjs
```

If those ports are occupied, check whether the correct preview servers are already running before starting duplicates.

- Interactive review: http://127.0.0.1:4188/?view=mobile
- Visual board: http://127.0.0.1:4188/review.html
- Existing compiled web app with review theme: http://127.0.0.1:4189/map
- Web tracker: http://127.0.0.1:4189/tracker

Use the Mobile/Web/Identity controls. Open a company, save/prioritise a role, try both swipes, open the swipe guide and follow In tracker / Open web tracker. Inspect both small phones and desktop. Test the full product itself as well as the review.

### Prototype files

`design-prototypes/2026-10-24/` contains:

- `index.html`: review shell and mobile map interface.
- `prototype.js`: fixtures, map, sheets, card expansion and base interactions.
- `mobile-v3.js`: prioritisation, swipe handling, guide, persistence and local handoff.
- `prototype.css`: accumulated visual revisions. Refactor deliberately; do not copy the override pile into production.
- `assets/logos/`: six real company site logos, with `SOURCES.md` provenance.
- `assets/ezjobs-loop.svg`: proposed mascot-free icon.
- `web-theme/server.mjs`: serves existing `dist/` with the review theme and read-only public proxy.
- `web-theme/theme.css`: theme and role-card overrides for the existing web app.
- `web-theme/bootstrap.js`: review-only presentation adapter, including Top pick to Star text changes.
- `web-theme/handoff.html` and `handoff.js`: local guest handoff bridge.
- `web-theme/review-roles.json`: clearly illustrative mobile role responses.
- `review/`: current mobile board, company/card/detail screenshots, web theme and handoff screenshots.

### Important prototype limits

Mobile uses six companies, illustrative roles/salaries and unverified office display positions. Real logos do not make those vacancies real. Mobile review state persists under `ezjobs.design-review.v3`.

The Web tab embeds the existing compiled app in `dist/`; it does not replace the real product's source. The local 4189 bridge accepts messages from the known 4188 parent for allowlisted `greenhouse-ezreview-*` fixture IDs and merges state into that local guest tracker. Special local catalogue responses let the existing tracker display those examples. Their employer posting URL is empty.

This demonstrates the handoff **in the same browser only**. It is not production cross-device sync. Port 4189 proxies public catalogue/logo reads without forwarding account cookies or authorization; account/non-read operations are refused and MapLibre is forced to avoid consuming Mapbox loads. Restart this server if changing its startup fixture file.

Do not ship the iframe architecture, DOM text replacement, fixture IDs, review bridge, localhost endpoints, sample state or mock catalogue as the real application. Translate the design into source components and existing backend contracts.

## 8. Production implementation starting points

The stack is React 19, TypeScript, Vite, Material UI 7, Supabase, Mapbox/MapLibre and the existing API layer. Confirm current code before editing. Relevant areas include:

- `src/App.tsx` and `src/SiteApp.tsx`
- `src/components/CompanyPanel.tsx` and its styles
- `src/components/JobDetail.tsx`
- `src/components/MapCanvas.tsx`
- `src/components/AccountMenu.tsx`
- `src/pages/Tracker.tsx`
- `src/lib/Workspace.tsx` and `CloudWorkspace.tsx`
- `src/lib/WorkspaceStage.tsx`
- `src/lib/shortlist.ts` and `tracker.ts`
- `src/lib/useCatalogue.ts` and `catalogueTypes.ts`
- `src/lib/workspacePalettes.ts` and `useWorkspaceAppearance.ts`
- Existing sound providers/preferences, access rules, API logo service and reviewed logo domains.

Preserve existing service boundaries, geographical truth, masked locked data, paid/admin rules and authenticated sync. London is the first live city, while the product hook is Global Jobs. Discovery uses the last 21 days; saved/tracked roles remain readable when older. The scale target is 100,000 users by the end of next year, with measured capacity gates, not an unverified capacity claim. Keep Mapbox within its existing cap/free-tier configuration and preserve its MapLibre fallback.

Product UI must contain no arrows, chevrons, tick/checkmark symbols or em dashes, including library-default icons. Retain clear focus, readable contrast, keyboard navigation, reduced preferences and the persistent sound/mute controls. Use shared theme tokens in the real implementation instead of scattered hardcoded accents.

## 9. What was tested, and what still needs review

Codex checked syntax and diff whitespace, mobile layouts at 390×844 and 320×740, independent actions, card-body expansion, the compact/open sheet, actual logos and the replayable guide. Browser gestures verified left swipe to Later and right swipe to prioritise without opening a card. Apply on web was followed into the existing tracker, showing the illustrative Deliveroo Product Designer at Prioritised.

A separate invariant harness checked that the bridge rejects untrusted origins, repeated prioritisation creates one record, Applied is not inferred, and lowering priority preserves application stage/notes/save. Prior review checked the existing filter dialog, Traverse setup, and tracker List/Board/Map modes. Screenshots are evidence of specific states, not proof of comprehensive product correctness.

Production source/backend/assets were not changed for this redesign. The production test suite was not run for a prototype-only revision. No redesign commit, push or deployment was made. Full assistive-technology testing, physical-device gestures, text enlargement, real authenticated cross-device handoff, billing/access regression checks and production performance validation remain build gates.

Useful scripts from `package.json` include `npm run build`, `npm test`, `npm run check:performance`, `npm run test:materials`, `npm run test:feedback`, `npm run test:ui` and `npm run test:db`. Inspect their prerequisites and run checks appropriate to the actual changes. Some historic UI scripts assume sample data while local development uses the live catalogue; diagnose failures rather than declaring them new or ignoring them.

## 10. How to take the work forward

1. Study both uploaded videos and every supplied design resource. Open revision 3 and the actual current web product. Independently audit the design, interaction quality and feature preservation.
2. Give a concrete critique and improve the prototype where needed, especially card craft, sheet continuity, typography, density, gestures, logo treatment and mobile-to-web clarity. Use rendered evidence and working interactions, not just a verbal plan.
3. Preserve the user's original visual-review-before-build checkpoint. This handoff transfers ownership to you; it does not record approval of a particular final screen. The product/backend roadmap was already authorised, so do not ask the user to reauthorise that work. Resolve any remaining visual sign-off with the concrete revised prototype rather than repeated vague permission questions.
4. Once the interface direction is approved, implement it in the real application using existing components, account sync and tracker contracts. Mobile receives the focused redesign. Web receives careful enrichment with every capability intact.
5. Validate the actual behaviours, accessibility, responsive states, real account handoff, data retention, access controls and measured interaction/bundle costs. Keep `plan.md`, `design.md`, `progress.md` and `handover.md` current.
6. Follow the repository's release instructions for the approved build: use the existing GitHub repository and verify its connected Vercel deployment at https://www.ezjobs.company. Keep the prototype artefact separate from the shipped product.

Work with care and initiative. The user wants a thoughtful, distinctive, polished product and is dissatisfied by generic design, unexplained whitespace and claims of “premium” without visible craft. Communicate progress concisely, show the result, and be precise about what is implemented, what is demonstrated only locally, and what has actually been tested.
