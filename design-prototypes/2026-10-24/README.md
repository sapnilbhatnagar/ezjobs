# EzJobs interface review · Revision 4 · 26 October 2026

Run these in separate terminals from the repository root:

```sh
node design-prototypes/2026-10-24/server.mjs
```

```sh
node design-prototypes/2026-10-24/web-theme/server.mjs
```

Open http://127.0.0.1:4188. Mobile, Web and Identity select the three views. The visual board is at `/review.html`. Revision 3 is preserved at `/archive/rev3/index.html` (its web theme as `archive/rev3/web-theme.css`). Reference evidence and the implementation sequence are in `research.md`.

## What revision 4 is

A rebuilt, high-fidelity mobile companion plus a refined theme layer for the existing web product. Revision 3's override pile was replaced by readable source:

- `index.html`: review shell, phone frame and app markup.
- `styles/app.css`: the proposed mobile design system (tokens, glass controls, white reading surfaces, cards, sheet, pins, pages, modals, motion, comfort modes).
- `styles/shell.css`: the review shell only.
- `js/data.js`: eleven real employers with illustrative roles, pay, posting times and positions.
- `js/motion.js`: simulated springs (also exported as CSS `linear()` easings), FLIP, flight tokens, bursts, rolling numbers, Web Audio sounds and haptics.
- `js/app.js`: map and clustering, the detent sheet, role cards, swipes, coach, pages, in-phone modals, walk mode, persistence.
- `js/bridge.js`: the local handoff to the 4189 web preview (same protocol as revision 3).
- `js/shell.js`: views, phone sizes and scaling, comfort controls, the journey checklist and the handoff curtain.
- `tools/build-review-roles.mjs`: regenerates `web-theme/review-roles.json` from `js/data.js`. Restart the 4189 server afterwards; it reads the file at startup.

## The mobile flow

- Map first: floating glass search (with the mark and a persistent mute), quick chips (London, All roles, New today, Remote, Design, Engineering, Filters), real logo pins with role counts, fanned logo clusters when pins crowd, a finite hiring-pulse ring on employers with roles from the last day, and a results preview that taps or drags up into the list.
- One sheet with peek, half and full detents: drag the handle or header with velocity projection, tap the handle, or scroll the content to expand. A tap on open map lowers it. List rows carry role titles and distance; opening a company flies its logo from the row into the sheet header and eases the map so the pin sits above the sheet.
- Company header: logo, name, area and distance, live roles, newest posting, sector, Website (real domain), Mark explored, and an About disclosure that points research to the web. The header compacts as you scroll.
- Role cards: title at left, Save and Apply on web at right, pay, workplace and age beneath. Tap opens the card in place; its title row and actions stay pinned under the company header while reading. Under 300 pixels of card width Apply on web becomes an icon button with the same label for assistive technology.
- Apply on web or a right swipe: saves, prioritises and creates one tracker application at Prioritised; a logo token flies into the Saved tab and the badge rolls. Repeating it says nothing was duplicated. Left swipe or Keep for later lowers priority and keeps the save; notes, stages and follow-ups are never touched. Snackbars offer View or Undo. In tracker opens an action sheet with Open web tracker and Keep for later.
- Swipes lock only on a clearly horizontal gesture; short or cancelled swipes return without changing anything; the threshold arms with a colour change, icon pop, tick sound and haptic. A one-time coach and a replayable guide demonstrate both directions; with a keyboard, the Right and Left arrow keys on a focused role title do the same.
- Saved: All, In tracker and Later segments, a handoff card counting roles waiting on web, and cards with company context. You: plan, sounds, haptics, reduce motion and solid controls. Walk the map (in Map options) visits companies nearest first and marks them explored.
- Sounds are on by default like production, finite and only on gestures, with the visible mute in the search field.

## The web view

The existing compiled app in `dist/` with `web-theme/theme.css` and `bootstrap.js`. Revision 4 theme changes are visual only: one wordmark with a pink full stop in a readable glass capsule (the duplicate mark is hidden in both headers), selections as blush pills so pink stays on primary actions, the live dot kept beside its text, white cards with a spring lift, and role rows with the posting time under the title instead of a stranded line. Every route, filter, map tool, Traverse, company research, Tracker List/Board/Map, stage, note, follow-up, export and confirmed removal is production's.

## Validation, 26 October 2026

Checked in headless Chrome (SwiftShader WebGL) at 390×844, 320×693 and 1500×1000, plus Chrome on desktop:

- Discovery, list, company, in-place role reading, save, Apply on web, right and left swipes (including a sub-threshold drag that changed nothing), Saved segments, You, filters, search suggestions, map options, walk, guide and intro all rendered and behaved as described, with no console errors.
- Contract: repeated prioritisation kept exactly one application; Later kept the save and the application; Applied was never set.
- Handoff: two roles prioritised on the phone appeared in the existing web tracker at Prioritised with real logos, after the curtain.
- Keyboard: tab order, Enter on a pin and on a role title, arrow-key prioritise and later, Escape stepping back with focus restored, modal focus trap and inert background.
- Reduced motion (system emulation and the review control): no intro, flights or swipe demonstrations; state changes apply immediately.
- 320 pixels: no horizontal overflow in the sheet, top controls, preview or tab bar.

Not yet done: physical phones, screen readers, 200% text, real authenticated cross-device sync, production performance. Sound was exercised for errors only, not listened to in this session.

## Prototype limits

Roles, salaries, posting times and office positions are illustrative. Company names and logos are real. Mobile state persists under `ezjobs.design-review.v4` (migrating `v3`). The 4189 bridge accepts messages only from the 4188 parent and only for `greenhouse-ezreview-*` fixture IDs, merging saves and priorities into the local guest tracker and creating one application per newly prioritised role. Fixture roles have no employer posting URL. This works in one browser; it is not production cross-device sync. Non-read and account requests are refused, and MapLibre is forced so no Mapbox loads are used. Do not ship the iframe bridge, fixtures, review theme or localhost endpoints; implement the approved design in source with the existing account backend.

## Revision 4.1, 26 October 2026 (later)

User feedback: colour, web and mobile could be much better; the prototype's globe lacked the production starfield.

- **Colour:** four palettes switch live in the review controls, on both phone and web: **Rosé** (recommended default: raspberry `#DB2E6A` actions with white labels at 4.55:1, ink selected chips, blush soft states, coral full stop in the mark), **Coral** (revision 4), **Ink** (monochrome, coral only in the mark and badges) and **Iris** (today's production violet, for comparison). Mobile styles use semantic tokens (`--accent`, `--on-accent`, `--select-bg`, `--badge`, `--mark-dot`); the web layer maps the same palette onto production's `--workspace-*` variables. No accent-coloured body text.
- **Globe and stars:** the phone now uses MapLibre's globe projection over a generated starfield (`assets/stars.svg`, from `tools/build-stars.mjs`) with an atmosphere glow; the first visit draws the mark and dives from the globe into London; Map options has See the globe. The web preview's globe gets the same denser, seamless starfield and glow (production's own CSS stars were present but sparse under MapLibre).
- **Mobile:** a warm, colourful "EzJobs" basemap (parks, water, roads recoloured at runtime; Minimal and Street remain); a horizontal reel of the newest roles over the map that highlights and pans to each card's company and opens the role in place; a slimmer dock; brand-colour glows behind company logos in lists and headers; deeper glass.
- **Web:** palette-aware theme, quieter locked pins so open employers lead, charcoal pin counts, crisp selected-pin ring, tracker stage cards with the accent share bar.
- Verified in headless Chrome: dive from zoom 1.15 to 11.95, reel focus and open-in-place, all four palettes on phone and live palette switching in the web frame, swipe and priority contract, 320 px with no overflow, no console errors.

## Revision 4.2, 26 October 2026 (later)

- **Icon and favicon:** a bold white open "e" on a deep Lagoon gradient tile with a glossy amber point (`assets/ezjobs-e.svg`), plus light and charcoal variants. Used for the prototype favicon, the web preview's favicon, the intro and the Identity view. Revision 4 marks are kept in `archive/rev3/`.
- **Lagoon is the default palette** on phone and web preview (saved earlier choices reset once). Other palettes stay in the Colour control.
- **Web:** no further design changes; production layout and features untouched.
- **Mobile motion:** ripples from the touch point, cascading entrances for sheets and pages, pins popping back as filters change, a scroll-linked reel, bookmark pop, celebration burst on Apply on web, tab icon bounce, search lift, a finite selected-pin glow and New-tag shimmer, and an intro where the tile springs in and the e draws itself. All removed under reduced motion.

## Approved and built, 26 October 2026

The user approved revision 4 and asked for the build. It is implemented in the product source (see the repository's `handover.md`), with an icon in Nomadtable's flat style in our own colours (`public/ezjobs-mark.svg`) replacing the glossy revision 4.2 tile. This folder stays a design record; nothing here is served by the product.
