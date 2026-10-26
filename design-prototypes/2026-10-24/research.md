# EzJobs: interface reimagination

24 October 2026. Research and visual prototype for approval. No production UI, brand assets, backend, account data or deployment changed.

## What I understand

This is a mobile reimagination and a theme/material refinement of the existing web product. The user explicitly corrected the first draft: preserve the web interface and all its capabilities. The request is for Nomadtable's white, friendly, tactile interface and colour language, with Google Maps' spatial clarity. The phone needs a focused hierarchy; the web already supports the working workflow and must retain it. The mascot must go. The next implementation begins only after review of this proposal.

The design thesis: explore a city, inspect one opportunity, keep the roles that matter. The map is the constant; the interface changes around the current task.

## Evidence from both recordings

I inspected the full time range of both supplied recordings using contact sheets, then denser transition sequences and full-size selected frames. This is sampled frame analysis, not a claim to have measured native spring constants or reviewed their source code. Nomadtable is 138.30 seconds; Google Maps is 56.08 seconds, both 1080 × 2400.

| Recording and time | What is visible | EzJobs proposal |
| --- | --- | --- |
| Nomadtable, 6–24s | Compact white identity bar, isolated search, floating category capsules; most of the screen remains map | One compact identity row, one search field, three initial filter controls |
| Nomadtable, 30–38s | A selected activity opens a white detail surface over the map, with a clear close and a prominent action | A selected employer opens a single company sheet; preserve map context |
| Nomadtable, 43–54s | List rises from the bottom; rounded top, grabber, count, search and dense readable rows | A thumb-reachable results preview expands into a company list; use compact role cards with neutral edges inside one company sheet |
| Nomadtable, 60–68s | Detail and list replace one another rather than staying side by side on the phone | Company content uses the sheet; in revision 2 each role expands in place. A text All companies control retains hierarchy |
| Nomadtable, 78–96s | Filters are anchored near their trigger; changing category updates the map | Fast Remote chip; detailed filters in one temporary task surface |
| Nomadtable, 108–138s | Trips, profile and notifications use white content surfaces, quieter separators and sparse accent colour | Saved and You are calm content destinations, not transparent dashboards |
| Google Maps, 0–6s | Search and category controls above the map; a small bottom preview and stable navigation | Keep initial map exposure high; use the bottom edge for results and navigation |
| Google Maps, 6–14s | A location moves between preview, medium and expanded details; the map remains spatially continuous | One resizable sheet, with tap and keyboard alternatives to dragging |
| Google Maps, 15–36s | The selected place stays selected during map exploration; details can be collapsed | Preserve selection, map camera and search through the reading flow |
| Google Maps, 39–49s | Map type and detail tools live together in one sheet | Put layers and occasional discovery tools behind Map options |
| Google Maps, 50–56s | Empty map-detail state explains absence instead of showing a misleading result | Explicit zero-result state and clear filters recovery |

Nomadtable's representative pink pixels were approximately RGB (250,81,110), `#FA516E`. Compression and colour management mean this is a sampled approximation, not an official brand specification. White surfaces and near-black labels dominate. The recording supports floating, softly elevated controls; it does not prove Apple Liquid Glass is used natively. The proposal uses a web approximation of that material.

I did not copy the recording's personal profiles, photographs, social content, four-loop brand symbol, notification noise or unlabeled navigation into EzJobs.

## Current EzJobs audit

The live desktop map was inspected at https://www.ezjobs.company/map, alongside `src/App.tsx`, `SiteApp.tsx`, the workspace rules and existing design documentation. Live mobile has not been exhaustively audited on physical hardware; mobile findings also use the responsive source structure and the new prototype checks.

**High: simultaneous control groups obscure the task.** The live map exposes a brand header, Map/Tracker tabs, search, multiple filter menus, Explore/Saved tabs, live-feed status, access messaging, Companies/Jobs tabs, result sorting, a large tool rail and Traverse. Individually useful controls become collective competition. Proposal: three stable mobile destinations and one task sheet. This observation informs mobile only. The user wants the existing web layout, control groups and Tracker preserved.

**High: the map carries too much visual activity.** Satellite imagery, employer marks, grey lock tiles and clusters all compete. Mobile proposal: a light street map as the initial view, with map styles inside Map options. Web retains its existing satellite default and layer controls. This is a proposed change to the current satellite-default rule, not an implemented migration.

**High: the phone needs its own information hierarchy.** Shrinking the desktop workspace cannot resolve its simultaneous modes. Proposal: mobile handles discovery, filtering, saves and priorities; detailed application work stays on web.

**Medium: the mark is too detailed for a quiet utility.** Replace the mascot with an original open e-loop and one pink dot, tested at small size. Nomadtable inspires simplicity, not the shape itself.

**Keep:** real employer identities, geographical continuity, fresh-role explanations, direct Apply, account syncing, distinct priority and application state, keyboard access, visible sound control and readable white surfaces.

## Every supplied resource

| Resource | Review and decision |
| --- | --- |
| https://github.com/dickwu/apple-design-skill | Read SKILL.md and selected references on accessibility, layout, typography, colour, iOS, cross-platform translation, tab bars, sheets, materials, motion, buttons and app icons. Applied as a design-review framework, not installed or executed. |
| https://www.ui-skills.com/skills/emilkowalski/apple-design | Read the fluid-interaction guidance: immediate press response, direct dragging, momentum projection, interruptibility and accessibility. Prototype sheet uses a bounded spring with velocity handoff. |
| https://m3.material.io | Opened the site and rendered bottom-sheet and motion guidance in Chrome because the text fetch returned a JavaScript shell. Applied standard versus modal sheets, a generous grabber hit region, and separate spatial/effect motion. |
| https://github.com/material-components/material-web/tree/main | Initial web fetch failed; reviewed the repository's raw README and component documentation links. Maintenance mode. Treat as component reference; do not add a second UI framework to the existing React/MUI product. |
| https://github.com/material-components/material-components-android | Reviewed repository and raw README. The Views library is now in maintenance mode and recommends Compose. Useful platform reference, not a dependency for this web prototype. |
| https://github.com/material-components/material-components-ios | Reviewed repository and README. Archived; iOS libraries entered maintenance mode in 2021 and recommend Apple's HIG and modern UIKit or SwiftUI. Not a foundation for a new native build. |

Primary cross-checks: [Apple materials](https://developer.apple.com/design/human-interface-guidelines/materials), [Apple sheets](https://developer.apple.com/design/human-interface-guidelines/sheets), [Material bottom sheets](https://m3.material.io/components/bottom-sheets/overview), [Material motion](https://m3.material.io/styles/motion/overview/how-it-works). Read the Apple Markdown representations as well as the skill's references.

Apple's material guidance says “Don’t use Liquid Glass in the content layer.” That is why reading panels stay opaque white. Apple's tab-bar guidance separates destinations from actions: filters and layers are not navigation tabs. The flow is a web adaptation of these principles, not a claim to be native SwiftUI or Android Compose.

## Proposed system

### Colour and material

| Token | Value | Purpose |
| --- | --- | --- |
| Accent | `#FA516E` | Primary control fill, selection, tiny status detail |
| Soft selection | `#FFF0F3` | Active navigation only; no blush page wash |
| Content | `#232326` | Headings, labels and primary body text |
| Secondary | `#66666B` | Supporting information on white |
| Paper | `#FFFFFF` | Reading sheets, app background, icon tile |
| Edge | `#E9E9EC` | Quiet separation and neutral control borders |

Calculated sRGB contrast: charcoal on pink 4.83:1; secondary on white 5.71:1; charcoal on soft selection 14.19:1. White on the sampled pink is only 3.25:1, so small primary-button labels are charcoal. No pink body text. Company logos retain their own identity. The reference's latest requested pink supersedes violet and the older no-red-fill rule **for this proposal only**; production remains violet until approved.

Floating controls: high-opacity white glass, modest backdrop blur, a narrow highlight and low shadow. Reading content: white, no blur. One layer of glass at a time. Solid controls under reduced transparency. Brightness and saturation are not animated.

Type: Google Sans Flex for short headings and controls; system text for reading. Compact role titles 16px (14px at 320px), headings 25–28px, expanded reading text 14px with 1.65 leading. Metadata 11.5px, short age labels 11px. Save, Star and Apply use three 44px-wide touch controls on the right. Product copy stays factual and concise.

### Structure

Compact:

    identity / city / sound
    search
    All roles   Remote   Filters

             map + companies
                     map options
                     recenter
    companies hiring / open list
    Explore       Saved       You

    On selection: one white sheet replaces the result preview.
    Tap a role card to expand its details in place inside the same sheet.

Regular:

    Keep the existing production web interface and all its destinations.
    Apply the proposed white glass, pink controls and compact role cards.
    Existing filters, tools, Traverse, company research and tracker stay in place.

The signature is the small company group in the results preview opening into one focused reading surface. It belongs to discovering jobs on a map; it does not need a mascot, celebratory particles or a generic dashboard.

### Proposed mobile-only relocations

- Remove duplicate mobile account entry; You is the destination.
- Remove the brand tagline from working screens.
- Remove the persistent Traverse invitation; offer Company walk inside Map options.
- Move appearance, globe rotation, hiring pulse and 3D buildings into Map options.
- Put access messaging at a locked-company decision, retaining a quiet plan entry in You. Paid gating remains required.
- Replace Companies/Jobs/Explore/Saved mode combinations with one coherent company-to-role hierarchy.
- Keep saved and tracked content readable after its posting ages out. Never equate opening Apply with submitting an application.

### Revision 2: role cards and reference fidelity

The uploaded videos are the primary references. Rechecked their overview frames, dense sheet-transition sequences and full-size map/list/menu frames after the user's reminder. In the phone recording, Nomadtable's rows have a fine neutral outline, white fill and a slight lower shadow; map controls are white capsules/circles and selected controls use pink. Google Maps supplies the continuous selected-place map and resizable sheet pattern. The extra pearl gloss and elastic button release are a requested enrichment of these observed patterns, not a claim that the recording proves native Apple Liquid Glass.

Role cards now put the title left and Save / Star / Apply right, with pay, workplace and posted age in one compact second row. Each card has its own neutral glossy shell. Details expand inside that shell with a single heading rhythm, balanced title wrapping and readable paragraph measures. Expanding the card raises the sheet and aligns the card under a sticky All companies / Close row. Other expanded cards close; Save, Star and Apply remain independent. Star changes presentation only: existing application retention semantics stay unchanged.

Supplementary live-web inspection of [Nomadtable](https://nomadtable.app/) found activity cards with a 20px radius, 1px neutral edge and white fill. Its modal has a 24px radius, larger shadow, an 8px blurred backdrop and a 300ms spring-shaped transform transition. These values describe the website inspected on this date, not the uploaded native app recording. They are supporting evidence only.

### Motion

Immediate press compression; short, interruptible release. Sheet drag tracks the handle; release projects velocity and selects a detent. New input can retarget the running spring. Tap the handle to resize without dragging. No automatic globe spin, decorative drifting or looping effects. Reduced motion removes spring travel. Sound is finite, opt-in in this isolated review, and controlled by the visible mute button. Production must preserve the existing user's sound preference.

## Revision 3: mobile to web, compact sheets and swipes

The user clarified the workflow: Save keeps a role; Apply on web prioritises it and creates one tracker application. Right swipe is the same prioritisation action. Left swipe sets Later and keeps the role saved. Neither action deletes notes, stages or existing application records. It never marks an application submitted. Mobile now has two card controls, Save and Apply on web; the latter becomes In tracker. The priority menu and expanded Keep for later action are non-gesture alternatives. A persistent short hint opens a finite, replayable swipe demonstration. Vertical scrolling wins until a clearly horizontal gesture locks; sub-threshold and cancelled swipes return without changing priority. Reduced motion removes instructional movement and release animation.

Company headers are compact and sticky. A closed sheet sizes to its content instead of reserving a large empty area. Opening a card grows the same sheet with spring travel and expands its reading content in place, retaining company context; closing returns to the compact size. Reading surfaces are white; glass highlights and tactile press feedback sit on controls. This follows the distinction in [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) and the alignment/grouping guidance in [Apple Layout](https://developer.apple.com/design/human-interface-guidelines/layout). This is a browser adaptation, not native SwiftUI material rendering. Actual company site logos replace monochrome renderings; provenance is in `assets/logos/SOURCES.md`.

The latest temporary screenshot path was refused by macOS. It was not read, and the restriction was not bypassed. Changes use the available earlier screenshot, uploaded reference recordings, direct user feedback and rendered prototype checks.

## Prototype boundary

Mobile uses six companies with clearly illustrative roles, pay and positions. Its review state persists locally under `ezjobs.design-review.v3`. The real company logo files are bundled. Map tiles use public OpenFreeMap. No real application link is invented.

Web still uses the existing compiled application from `dist/` with its original navigation and features. The isolated preview server adds a small fixture response for only `greenhouse-ezreview-*` role IDs, so mobile examples can appear in the real tracker. Other catalogue/logo GETs remain public requests to www.ezjobs.company. A hidden bridge on local port 4189 accepts messages only from the known 4188 parent and only for allowlisted fixture IDs. It merges saves/priorities and creates one application record per newly prioritised role, preserving existing records. No production credential or cookie is forwarded; non-read and account APIs remain blocked. No live backend, source, asset or deployment changes.

This local, same-browser handoff proves the review flow. Cross-device account sync remains the existing product's authenticated implementation and must be wired to the approved new mobile controls later. It is not connected to the prototype. The prototype's generated role responses are labelled illustrative, have no employer submission URL and never enter production data. The existing `2026-10-23` review remains untouched.

## Plan after approval

1. Agree on mobile hierarchy, pink/charcoal palette, e-loop icon and mobile street-map initial view. Refine any rejected direction here first.
2. Implement shared tokens and original brand assets without changing backend contracts. Retain accessible contrast for every retained optional palette.
3. Replace mobile workspace orchestration with one sheet state machine. Preserve map URL state, filtering, account sync, locked-data masking and keyboard focus.
4. Apply theme and card polish to the existing desktop interface without relocating or removing features. Keep all filter capabilities, Traverse, map tools, company research and Tracker modes. Preserve data contracts and application records independently from saves and stars.
5. Extend the same materials to login, landing, pricing and admin. Regenerate the landing reels after the new product UI is approved and implemented.
6. Test physical phones, narrow widths, text enlargement, keyboard/screen readers, reduced preferences, free/full access and route recovery. Measure interaction latency, map cost and bounded catalogue rendering against existing budgets.
7. Push the approved implementation to the existing GitHub repository, verify its connected Vercel deployment on https://www.ezjobs.company, and update the production roadmap. No production deployment is part of this review.

## Revision 4: high-fidelity companion and calmer web theme (26 October 2026)

Claude took over from Codex and re-sampled both original recordings itself (still at `~/Downloads/1000253104.mp4` and `~/Downloads/Screen_Recording_20261024_000803_Maps.mp4`): Nomadtable 28–70 s at 1–2 fps and a full-size list frame at 47 s, Google Maps 4–10 s at 4 fps. Confirmed patterns: Nomadtable's list sheet is a white surface with a centred bold count title, a grey search field, a selected pink count chip, and rows as white 16 px-radius cards with a fine grey edge, a soft lower shadow and an icon at left; its map keeps a floating search circle, category capsules and a bottom List capsule. Google Maps' place sheet opens at a short peek with the title, small save/share/close icons and a primary action, then rises to a medium detent with photos and to full with tabs, while the selected pin stays visible above it. Sampled frames, not measured native springs.

Critique of revision 3 that drove revision 4: a stacked app bar, search and chips took about 200 px before any map; hints, metadata and button labels at 10–11 px; the swipe hint glyph read as a toggle switch; three tiny competing controls in the company header; motion limited to a sheet spring and the card swipe, with no shared-element continuity, no sign of where a prioritised role goes, no undo; the active tab looked like a smudge; dialogs rendered outside the phone; the review frame was clipped on laptop-height screens. On web, the brand read "e ezjobs." with an overlapping caption, pink filled both selections and actions, and role rows left the posting time stranded on its own line.

Revision 4 responses: floating glass search with the mark inside it and the mute beside it; 13 px minimum metadata and 13.5 px button labels; a hint glyph that shows a card pulled aside over pink; one close control plus assist chips in the company header; logo FLIP from list to header, a flying logo token into Saved with a rolling badge, snackbars with View or Undo, staggered list entrances, pin drop and finite hiring pulse, sliding tab and segment pills, iOS-style switches, an intro that draws the mark; all modals as in-phone sheets with focus traps; the phone scales to fit any height. Springs are simulated once and shared by dragged values, CSS `linear()` easings and WAAPI flights. Reduced motion removes travel; reduced transparency or Solid controls replace glass with white.

Colour use follows the earlier contrast calculation: charcoal labels on pink (about 4.8:1, higher on the lighter top of the gradient), no white text on pink, no pink body text, neutral borders on selected controls. Selections are blush pills; pink fills are primary actions (Apply on web, chips that are on, Open web tracker), small badges and the full stop in the mark.
