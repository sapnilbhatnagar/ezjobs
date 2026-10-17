# EzJobs design

Status: revised UI prototype, following the user's request for a premium glass design. Backend development has not started.

## Explicit product rules

No arrows, chevrons, tick/checkmark symbols or em dashes may appear in product UI or copy, including icons supplied by libraries. Selection uses fills, borders and words. Menus use ellipsis controls. Arrow-shaped company marks use readable initials. These rules also apply to future work and are recorded in AGENTS.md.

## Product and reference

EzJobs is geographic job discovery extracted from NextMove. The main task is to explore a place, understand its companies and find a role. Jobs, salaries and office positions in this prototype are illustrative; company names and outbound domains are real. There are 36 company examples across five cities.

The public [NextDoor.Company](https://www.nextdoor.company/) interface was inspected in Chromium and through REA. It supplied the map-first interaction model: company marks on a real map, clustered counts, location and role filters, company inspection and job saving. Evidence `ev_647e7bae98c3cba68b2a5654c907fde621241b3a2219428e28c0e3a1684ec71f` is summarized in [docs/reference-evidence.json](docs/reference-evidence.json). Its private APIs, source code and hiring database were not copied.

## Visual contract

The initial opaque sage sidebar, serif headline and page-style header were rejected by the user. The current design replaces that visual direction with a full-screen map and a functional layer of floating controls. The map remains visible around and beneath the interface.

- A floating search capsule combines role search and city selection.
- Independent glass filter controls sit beneath the search field.
- A compact, collapsible results panel holds Explore / Saved navigation and company results.
- A separate company inspector appears on the right, with a diffuse brand-colour cover, company identity and direct role actions.
- Company pins use locally served brand marks, a bright selected state and short labels.
- System typography, neutral surfaces and a restrained blue accent replace the earlier sage and serif treatment.

## Discovery and interaction

- Companies and Jobs are two views of the same filtered catalogue and map. Jobs can be opened directly without first browsing a company. The default role order mixes employers; explicit salary and recency sorts apply to individual roles.
- Saved always shows individual roles. If the selected city has no saves, the empty state offers a city that does. If filters hide saves, the recovery action clears those filters.
- Active search terms, filters and map-area scope appear beside the results and can be removed individually. Counts announce changes politely for assistive technology.
- City, keyword, filters, result type, sorting and saved-view context are restored from the URL. A salary threshold resets when changing to a different currency.
- Save and remove actions offer Undo. Removing the last saved role moves focus to that recovery action; undo returns focus to the restored result.
- Opening a company focuses its inspector and reveals its result in the scrollable list. Escape closes the inspector and returns focus to its source. Role dialogs keep their own focus and dismissal behavior.

## Material hierarchy

Apple's [materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials) distinguishes floating navigation from the content beneath it. The web implementation makes the same functional distinction:

| Layer                   | Treatment                                                                      | Use                                          |
| ----------------------- | ------------------------------------------------------------------------------ | -------------------------------------------- |
| Map                     | Full viewport, real Esri cartography                                           | Primary content and spatial context          |
| Navigation and controls | Translucent gradients, 26px blur, saturation, bright edges and layered shadows | Search, filters, map controls and navigation |
| Reading surfaces        | Denser translucent material with 32px blur                                     | Results and company information              |
| Transient surfaces      | Themed MUI Paper, menus and dialogs                                            | Filters, role preview and city selection     |

The effect uses actual `backdrop-filter` and WebKit support, allowing map colours to pass through the controls. Cards use simple tonal surfaces inside the reading panels instead of stacking a new blur on every row. Satellite mode increases material opacity for readable labels over dark imagery. Reduced-transparency and increased-contrast settings use more solid surfaces; reduced-motion settings suppress animation. Browsers without backdrop-filter receive a solid fallback.

This is a web interpretation of Apple's material hierarchy. It does not claim to execute the native Liquid Glass APIs.

## Design tokens

| Token            | Value                                       | Purpose                                  |
| ---------------- | ------------------------------------------- | ---------------------------------------- |
| Primary          | `#0065e8`                                   | Selection, actions and location accents  |
| Ink              | `#18212f`                                   | Primary text                             |
| Secondary        | `#526071`                                   | Supporting labels                        |
| Clear material   | Translucent white-to-blue gradient          | Navigation and controls                  |
| Regular material | Denser white-to-blue gradient               | Text-heavy surfaces                      |
| Edges            | Translucent white                           | Specular separation from the map         |
| Corners          | 13–28px                                     | Controls, capsules and panels            |
| Type             | Apple system stack, then platform fallbacks | Clear hierarchy and compact working text |

## Material UI and interaction

Material UI supplies the buttons, icon buttons, menus, dialogs, select inputs, switches, slider, tooltips and notifications. Its theme is configured with the new typography, blue action colour, rounded shapes and translucent Paper surfaces. [Material 3 interaction states](https://m3.material.io/foundations/interaction/states/overview) informs hover, focus, pressed and selected feedback; these remain distinct across the glass surfaces.

Search, filtering, local saved jobs, area search, pointer and keyboard map navigation retain the existing behavior. MUI dialogs maintain dismissal and focus management. Filter inputs have explicit accessible labels. Approximate map positions and fictional roles are disclosed in the interface.

At desktop widths the results panel and inspector float independently over the full map. On phones, the results panel becomes a sheet and a list/map switch creates room for exploration. The search capsule and filters stay above the map.

## Source reuse

From [sapnilbhatnagar/next-move](https://github.com/sapnilbhatnagar/next-move), local revision `4a7a1b423f4883a1bc01c8129d6e7267e3dc9c56`:

- `src/lib/geo/mercator.ts`: reused geographic projection, inverse projection, viewport conversion and bounds.
- `src/lib/geo/cluster.ts`: reused deterministic screen-space clustering and ordering.
- `src/lib/geo/basemaps.ts`: reused provider configuration and template functions; EzJobs defaults to a quiet light map and uses its own preference key.
- `src/components/MapCanvas.tsx`: adapted tile-grid rendering and anchored pan/zoom from NextMove's geo MapCanvas, with EzJobs controls and simplified standalone props.
- Projection and clustering regression tests were carried across, with NextMove-only city matching removed from the projection test.

No NextMove database client, production environment file, migration, ingestion job, auth module or server action is part of this prototype. The original NextMove checkout was not modified.

## Review boundary

UI review should cover the map/list balance, visual direction, company detail layout and discovery flow. After approval, a separate backend phase can connect verified offices and live ATS roles, define freshness and source provenance, add accounts and durable saving, and select a production map provider. Those capabilities are pending and are not simulated as live features.
