# EzJobs design

Status: revised UI prototype with premium glass, NomadTable-inspired colour/motion and a mobile companion flow. Backend development has not started.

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
- System typography, warm neutral surfaces and a restrained coral accent replace the earlier sage and serif treatment. Company identity colours stay independent of the action palette.

## Discovery and interaction

- Companies and Jobs are two views of the same filtered catalogue and map. Jobs can be opened directly without first browsing a company. The default role order mixes employers; explicit salary and recency sorts apply to individual roles.
- Saved always shows individual roles. If the selected city has no saves, the empty state offers a city that does. If filters hide saves, the recovery action clears those filters.
- Active search terms, filters and map-area scope appear beside the results and can be removed individually. Counts announce changes politely for assistive technology.
- City, keyword, filters, result type, sorting and saved-view context are restored from the URL. A salary threshold resets when changing to a different currency.
- Save and remove actions offer Undo. Removing the last saved role moves focus to that recovery action; undo returns focus to the restored result.
- Opening a company focuses its inspector and reveals its result in the scrollable list. Escape closes the inspector and returns focus to its source. Role dialogs keep their own focus and dismissal behavior.
- Saved roles have Top pick, Interested or Later priorities. The default shortlist order puts top picks first; salary and recency remain available as explicit sorts. Priority filters include counts and a clear empty-state recovery. A top-pick badge connects the shortlist to its map pins.

## NomadTable reference and motion

The user requested colour and popout inspiration from [NomadTable](https://nomadtable.app/). The public website, an interactive activity popout and official app-store screenshots were reviewed. [The review](docs/nomadtable-review.md) records the evidence, source colours, observed website motion and the limits of the native-app observations.

EzJobs interprets its coral, blush and warm cream within the existing glass hierarchy. Action coral is darkened to `#c23855` for readable text and white button labels. Blush `#fff0f3` is a secondary surface, and decorative coral `#f3617c` appears in the brand gradient. Primary reading text retains its dark ink.

The browser favicon and Apple touch icon use the same coral map-pin/house mark as the product wordmark. The SVG is the source for 32px PNG, multi-size ICO and 180px touch-icon exports. Versioned icon URLs refresh the earlier cached favicon.

Pins enter with a short, lightly staggered scale/lift and rise slightly on selection. Inspectors enter over 360ms; role and transfer popouts use a 320ms scale/lift. Saved bookmarks get one brief pulse. The easing `cubic-bezier(0.22, 1.28, 0.36, 1)` supplies a restrained spring. Map panning stays immediate, and no decorative motion loops indefinitely. Reduced-motion preferences disable these animations and transitions; reduced-transparency preferences remove backdrop blur.

## Web and mobile companion contract

| Platform | Primary job | Prototype behaviour | Subsequent development |
| --- | --- | --- | --- |
| Web | Discover and take roles forward | Full map/list discovery, company research links, role previews, priorities and shortlist import | Application tracking, notes, follow-ups and account storage |
| iOS and Android | Search, filter and prioritise roles for later web work | Responsive companion preview with Map, Jobs and Shortlist navigation, essential role information, save/priority controls and a web handoff | Native apps using the same account, catalogue, filters and shortlist priorities |

The phone preview keeps deep company research actions on the web. A user can create a shortlist snapshot link, open it on another device and explicitly import it. Existing saves are kept, and incoming priorities update matching roles. The link contains only known example role IDs and priority values in its URL fragment. This works without a backend and does not imply live account sync. The interface explains that later changes stay in each browser. Native iOS/Android binaries have not been built in this frontend review phase.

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
| Primary          | `#c23855`                                   | Selection, actions and location accents  |
| Blush            | `#fff0f3`                                   | Warm selected and supporting surfaces    |
| Ink              | `#18212f`                                   | Primary text                             |
| Secondary        | `#526071`                                   | Supporting labels                        |
| Clear material   | Translucent warm-white-to-blush gradient    | Navigation and controls                  |
| Regular material | Denser warm-white-to-blush gradient         | Text-heavy surfaces                      |
| Edges            | Translucent white                           | Specular separation from the map         |
| Corners          | 13–28px                                     | Controls, capsules and panels            |
| Type             | Apple system stack, then platform fallbacks | Clear hierarchy and compact working text |

## Material UI and interaction

Material UI supplies the buttons, icon buttons, menus, dialogs, select inputs, switches, slider, tooltips and notifications. Its theme is configured with the system typography, coral action colour, rounded shapes and translucent Paper surfaces. [Material 3 interaction states](https://m3.material.io/foundations/interaction/states/overview) informs hover, focus, pressed and selected feedback; these remain distinct across the glass surfaces.

Search, filtering, local saved jobs, area search, pointer and keyboard map navigation retain the existing behavior. MUI dialogs maintain dismissal and focus management. Filter inputs have explicit accessible labels. Approximate map positions and fictional roles are disclosed in the interface.

At desktop widths the results panel and inspector float independently over the full map. On phones, the results panel becomes a sheet with Map, Jobs and Shortlist navigation in a glass dock. The search capsule and filters stay above the map.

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
