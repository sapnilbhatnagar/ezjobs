# EzJobs design

Status: full-journey London prototype with landing, account design, glass map discovery and a prioritised application tracker. Backend development has not started.

## Explicit product rules

No arrows, chevrons, tick/checkmark symbols or em dashes may appear in product UI or copy, including icons supplied by libraries. Selection uses fills, borders and words. Menus use ellipsis controls. Arrow-shaped company marks use readable initials. These rules also apply to future work and are recorded in AGENTS.md.

## Product and reference

EzJobs is geographic job discovery extracted from NextMove. The main task is to explore a place, understand its companies and find a role. London launches first with 12 company examples and 54 roles. Six Monzo/Deliveroo roles have dated source snapshots, actual job-level employer URLs and authored summaries. Remaining roles, salaries and office positions are illustrative. The older five-city catalogue remains in internal fixtures for expansion/recovery, but other cities are disabled in the launch picker.

The public [NextDoor.Company](https://www.nextdoor.company/) interface was inspected in Chromium and through REA. It supplied the map-first interaction model: company marks on a real map, clustered counts, location and role filters, company inspection and job saving. Evidence `ev_647e7bae98c3cba68b2a5654c907fde621241b3a2219428e28c0e3a1684ec71f` is summarized in [docs/reference-evidence.json](docs/reference-evidence.json). Its private APIs, source code and hiring database were not copied.

## Current landing direction: ivory, charcoal, coral and glass

The 17 October review explicitly rejects generic blue and pastel blue/violet/green feature cards. The landing now has its own scoped palette: warm ivory `#faf8f4`, charcoal `#282522`, vivid coral `#ff5138`, accessible dark coral `#b93422` and neutral metallic edges. Actual company identity colours are retained. The previous blue/lime/violet landing direction is superseded. The existing account/map/tracker routes retain their established implementation while this request focuses on the landing.

A panoramic London map replaces the boxed split hero and duplicate map previews. Oversized system typography leads into a working search capsule. Eight company identities float at different phases around a frosted source-role card; role changes use a spring entrance. The map plane and company layer respond at different depths to pointer movement. The category dock has a sliding selection surface, and every company or role link opens its actual prototype destination. Positions in this marketing scene are labelled illustrative. Real product-map pins remain geographic.

The three static pastel feature cards are removed. A dark, shared interactive stage demonstrates Discover, Top pick and application tracking. The same role transforms between the three contexts, then moves into Applied on explicit interaction. This demo never writes to the user's workspace. Separate links open the actual role and optional example tracker. The mobile companion concept, London neighbourhood links, FAQ and final call to action complete a shorter narrative with varied scale and material density.

Motion is implemented in React/CSS without adding a runtime dependency. The visible Pause motion control stops the continuous atlas effects and automatic role changes. The scene also suspends offscreen and in hidden documents. Role rotation pauses while its card has keyboard focus or pointer hover, preserving the destination during interaction. Manual category selection pauses rotation. Reduced-motion removes animation and parallax; reduced-transparency provides solid reading surfaces. Section entrances, tactile buttons, borough-link movement and the phone's hover response provide additional bounded feedback.

Reference interpretation: [Apple Materials](https://developer.apple.com/design/human-interface-guidelines/materials) informed the distinction between a clear functional layer and thicker legible content surfaces. [Material UI transitions](https://mui.com/material-ui/transitions/) informed continuity and enter/exit behaviour; the implementation uses the repository's installed MUI 7 buttons and ButtonBase with custom CSS motion and explicit system preference handling. [NextDoor.Company](https://www.nextdoor.company/) remains the reference for a large product-led map, company identities and editorial scale. These are principles adapted to EzJobs, not a claim of native Apple UI or a copied template.

## Full journey and public pages

The landing page uses EzJobs’s own interactive map and workflow previews with actual navigation. Category controls select source-backed preview roles. Search and neighbourhood links open the map with a real query. FAQ disclosures explain application submission, data, native roadmap and browser-local state.

`/login` presents login/signup, Google/email options and a consistent guest path. Submitting opens an explicit design-preview dialog. It collects no password, sends no email and stores no email address. Guest access never masquerades as authentication.

`/map` keeps the full-screen glass experience, with Discover/Tracker navigation. A job opens the shared JD dialog. Choosing Top pick or Prioritise for application creates one application record per role. Other priorities only save a role. Removing a save or lowering priority never deletes application work.

`/tracker` adapts NextMove’s list-first tracker, optional board, stage overview, needs-attention filtering and a split JD/application workspace. Priority and application stage are independent. Stages are Prioritised, Preparing, Referral, Applied, Interview, Offer and Closed. Notes and next steps save after a short pause or on leaving the field. Follow-up dates use labelled DD/MM/YYYY input, avoiding native arrow controls. Activity shows recent changes. CSV exports the current filtered view. An explicit example action populates review data without replacing application plans.

Source snapshots show provenance/date and link to their exact ATS posting, with a separate full-posting link and employer apply action. Outbound clicks do not mark Applied. Fixtures cannot offer invented apply URLs. The web application workspace supports explicit submission/status tracking; native companions remain discovery/prioritisation only.

[Journey, NextMove source references and production direction](docs/journey-and-scale.md) define the frontend/production boundary and geography rollout. [Posting sources](docs/posting-sources.md) records the six source snapshots.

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

Pins enter with a short, lightly staggered scale/lift and rise slightly on selection. Inspectors enter over 360ms; role and transfer popouts use a 320ms scale/lift. Saved bookmarks get one brief pulse. The easing `cubic-bezier(0.22, 1.28, 0.36, 1)` supplies a restrained spring. Map panning stays immediate, and product motion remains brief. Marketing company drift has pause and reduced-motion controls. Reduced-motion preferences disable these animations and transitions; reduced-transparency preferences remove backdrop blur.

## Web and mobile companion contract

| Platform | Primary job | Prototype behaviour | Subsequent development |
| --- | --- | --- | --- |
| Web | Discover and take roles forward | Landing, account design, map/list discovery, JD/source links, priorities, shortlist import and application tracker with stages, next steps, notes and dates | Real authentication, durable private storage, live source ingestion and account sync |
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


## Product-led landing and global coral correction

The recording rejected the repetitive lower landing page. A full Safari review of NextDoor found large alternating demonstrations of map discovery, filters, company details and an application board. Its real testimonials and adoption claims are not appropriate for this prototype. NomadTable contributes pink coral (#fa526f), warm white and compact spring popouts, not blue controls. This direction supersedes the earlier blue interior palette on every route.

Implementation plan: replace slogan-heavy sections with working filter, role-inspection and application-stage demonstrations; reduce footer and mobile marketing repetition; restore coral MUI defaults and selected states across map, menus, login and tracker; preserve accessibility and motion controls; test the complete journey, publish and verify.

The implementation replaces the repeated coffee-break, neighbourhood slogan and large closing CTA with two alternating interactive product panels and a full-width tracker demonstration. Search/team/remote filters have genuine preview results and preserve their state in the map link. JD tabs use dated source summaries and exact employer links. Tracker preview state is isolated from workspace storage. The footer is compact. The shared MUI primary and base/interior CSS use coral; rendered-control palette assertions protect the rule across all routes and portals.

## Liquid glass workspace, 18 October

The product now uses an explicit material hierarchy inspired by [Apple's Materials guidance](https://developer.apple.com/design/human-interface-guidelines/materials): clear, specular glass for navigation and controls; a denser warm-white material for role descriptions and the company panel. This is a web implementation using CSS, not a native Liquid Glass API. [Material UI theming](https://mui.com/material-ui/customization/theming/) owns primary interaction colours and component behaviour, with [transition guidance](https://mui.com/material-ui/customization/transitions/) informing short, finite state changes.

Three warm palettes share the same semantic tokens: Coral, Papaya and Mulberry. `workspacePalettes.ts` defines accessible action/deep colours, soft selection surfaces, edges and bright decorative accents. `useWorkspaceAppearance` applies these consistently to map and tracker, including Material UI portals. Company logos retain their brand colours. Navigation, active filters, map selection, priority states and panel tabs draw from those tokens. Colour is a preference, while labels and shape still communicate state.

Company selection opens a roles-first panel on the right. Its compact persistent header identifies the company and role count; the reading area scrolls separately. Company background lives in the About tab. All company roles remain available in the panel even when the discovery list is filtered. Roles open the shared JD; a Top pick creates one application, and removing that priority leaves application work intact. Keyboard tabs support directional keys, Home and End. Hidden compact-layout results are inert, and closing the panel restores focus.

Existing fixed product typography increases by 1px, and Material UI's base type scale increases from 14 to 15. Responsive spacing and the phone shortlist header are adjusted to keep the first priority action visible. Navigation has generous press targets, tactile active fills and clear focus.

The panel springs in over 480ms, and role cards reveal with a short stagger. Reduced-motion removes spatial effects. Reduced-transparency gives solid materials. Company selection keeps the current map scale so loaded street tiles remain visible, and centres the company in the space between panels. Optional pop feedback is a quiet 100ms synthesized sine envelope, generated only after company selection, saving or priority actions. A persistent visible sound toggle controls it; no startup, hover or background sound plays.

Role cards use a generous full-card JD target. Save and Top pick sit above that target as independent controls, and focus outlines identify the whole role card. When a priority change removes the current company from a filtered shortlist, focus returns to the active priority filter. Application records remain intact.
