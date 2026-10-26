# EzJobs interface review · Revision 3 · 24 October 2026

Archived 26 October 2026 when revision 4 replaced the root prototype. Open it at http://127.0.0.1:4188/archive/rev3/index.html (asset paths were rewritten to `../../assets/`). Its web theme is preserved as `web-theme.css` and its fixtures as `review-roles.json`; the live 4189 server now uses the revision 4 versions.

Run these in separate terminals from the repository root:

```sh
node design-prototypes/2026-10-24/server.mjs
```

```sh
node design-prototypes/2026-10-24/web-theme/server.mjs
```

Open http://127.0.0.1:4188. Mobile and Web select the two previews. Identity shows the proposed mark. A visual summary is at `/review.html`; reference evidence and implementation sequence are in `research.md`.

## Latest scope

Uploaded Nomadtable and Google Maps videos remain the primary references. The latest temporary screenshot path was inaccessible to macOS; this revision uses direct feedback and browser inspection.

Mobile has Save and Apply on web. Apply on web or a right swipe saves/prioritises the role and creates one application in the web tracker. Left swipe keeps it for later and preserves application records. The In tracker button opens options to view the web tracker or lower priority. A persistent swipe hint opens a finite, replayable animated guide. Keyboard users can open a card with Enter/Space and use the equivalent buttons. Vertical scrolling and cancelled/short swipes do not change priority.

Company sheets size to their content; expanding a role grows the same sheet, retains the company header and reveals aligned details. Closing returns to a compact sheet. Six real colour logos from EzJobs' existing logo service are bundled under `assets/logos/`, with provenance. Roles, salaries and office positions remain illustrative.

Mobile state persists locally under `ezjobs.design-review.v3`. The hidden local handoff bridge on 4189 accepts only known review role IDs from its known 4188 parent. It merges saved roles/priorities and creates one application, without removing existing application work. The existing compiled web app reads the same guest state and uses original Tracker List/Board/Map, notes, stages and follow-ups. Special local catalogue responses identify the fixture roles as illustrative and contain no employer posting URL. Public roles still use the real read-only catalogue proxy. This review handoff works in the same browser; production cross-device account sync is not connected here.

Run both servers above. The 4189 server reads `review-roles.json` at startup, so restart it after changing that file. Original compiled app modules, production source, branding, backend and deployment remain unchanged. Non-read requests and account APIs are refused. MapLibre is forced to avoid Mapbox loads. Do not deploy this review as the product.

## Revision 3 validation

- Handoff invariants checked in an isolated JavaScript harness: untrusted origins ignored, repeated prioritisation creates exactly one record, Applied is never inferred, and lowering priority preserves notes/stage/save.
- Browser verified: Apply on web adds the mobile Product Designer to the original tracker at Prioritised. Left swipe changes it to Saved for later; right swipe prioritises Operations Manager without accidentally opening it. Both persist through reload. Real company logos, the content-sized sheet, in-place expansion and replayable gesture guide were visually checked. Narrow-screen overflow was checked at 320px.

## Revision 2 validation

- JavaScript syntax and `git diff --check` pass.
- Inspected mobile cards and expanded details at 390×844 and 320×740. Page and card widths fit without horizontal overflow.
- Exercised Save, Star, unstar, unsave and Apply; actions do not expand the role. Apply opens the explanatory preview and does not submit an application.
- Verified expansion raises the sheet and aligns the role beneath sticky navigation. Hidden details are inert and carry `aria-hidden`; the title exposes `aria-expanded`.
- Verified Reduce motion and Solid controls through the UI, including a computed blur of `none` for Solid controls. Restored the glossy review defaults.
- Fixed sheet height recomputation when viewport size changes, so narrow/short screens keep content within their scroll region.
- Inspected original web filter dialog (category, workplace, salary, seniority, visa sponsor and freshness) and Traverse setup (start, order, range and explored state).
- Starred one public role in local guest state and exercised the original tracker List, Board and Map modes. No production account was changed.
- Inspected the real company sheet and its right-hand role actions; measured no card overflow. Existing web map tool rail, Companies/Jobs, Explore/Saved, research links and tracker tools remain.
- Full assistive-technology, OS preferences, 200% text, physical phones, authenticated integration and production performance testing remain implementation gates.

The first revision also exercised search/filter recovery and dragging the sheet. Screenshots in `review/` are replaced with the current revision. No production test suite was run because production source is unchanged.
