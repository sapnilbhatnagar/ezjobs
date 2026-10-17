# EzJobs design

Status: prototype for UI review. Backend development has not started.

## Product boundary

EzJobs is geographic job discovery extracted from NextMove. Its central task is to explore a place, understand the companies there and find a relevant role. The map stays visible while the user moves between companies. Job tracking, resumes, candidate scoring and NextMove's other workflows are outside this product.

The prototype runs without credentials. It contains 36 company examples across London, San Francisco, New York, Berlin and Bengaluru. Company names and outbound domains are real. Job listings, salaries, hiring counts and company positions are illustrative. Pins represent approximate areas, not verified offices. The interface states this at the product, company and role levels.

## Reference investigation

The public [NextDoor.Company](https://www.nextdoor.company/) interface was inspected in Chromium and through REA's passive CDP observation. Evidence `ev_647e7bae98c3cba68b2a5654c907fde621241b3a2219428e28c0e3a1684ec71f` records company map markers, clustered company counts, a combined role/company/location search, workplace and department filters, company details, open jobs and save controls. A concise, non-sensitive extract is in [docs/reference-evidence.json](docs/reference-evidence.json).

EzJobs adopts that discovery model. The side-by-side results list, sage palette, typography and restrained navigation are EzJobs design decisions. No reference source code, private API, authenticated account or paid data was copied. Public observation does not establish the reference's backend architecture or data quality. The optional reverse-skill repository was reviewed; the already connected reverse-engineer-anything skill and REA tools supplied the browser evidence.

## Visual direction

A calm, light workspace with forest green actions and a muted map. Company identities provide the strongest colours. Warm whites make the discovery surface feel approachable. The title introduces the product without adding a separate landing page before the useful map.

| Token          | Value     | Purpose                              |
| -------------- | --------- | ------------------------------------ |
| Primary        | `#286349` | Main actions, selected navigation    |
| Ink            | `#2a3a30` | Headings and important labels        |
| Secondary text | `#64715e` | Readable metadata on pale surfaces   |
| Surface        | `#fafbf8` | Workspace and result background      |
| Accent surface | `#eaf0e5` | Selected controls and quiet emphasis |
| Border         | `#e6e9e2` | Surface boundaries                   |
| Corners        | 7–16px    | Controls, cards and floating panels  |
| Spacing        | 4px base  | Consistent layout rhythm             |

DM Sans carries working text. Libre Caslon Display is limited to the product title and the company panel's section heading. Fonts have system fallbacks. SVG company marks are served locally, with monograms for unavailable brands.

## Apple, Material and MUI

Apple's [layout guidance](https://developer.apple.com/design/human-interface-guidelines/layout) informs the separation of navigation, search, results and contextual detail. The implementation uses a strong hierarchy, consistent alignment, progressive detail and visible selection. Reduced motion respects the system preference.

[Material 3 interaction states](https://m3.material.io/foundations/interaction/states/overview) informs hover, focus and selection feedback. The primary action is filled, secondary actions are outlined or quiet, and filter changes are visible in the controls.

Material UI supplies the actual buttons, icon buttons, menus, dialogs, switches, select inputs, salary slider, tooltips and notifications. Filter and role dialogs use MUI's [dialog components](https://mui.com/material-ui/react-dialog/) with labelled controls, dismissal and focus management. This is a custom web theme inspired by these systems, rather than a claim of native Apple or complete M3 conformance.

## Layout and behavior

- Desktop: a compact navigation rail, global search, filter row, company list and map. Company details float on the map's right side. Selecting a company recentres its pin into the unobscured map area.
- Search: terms match company, industry, area, team and role title. Multiple terms must match the same role/company context.
- Filters: team, workplace, funding stage, minimum salary, seniority and posting recency. All conditions apply to each role; displayed company counts and job counts follow the filtered data.
- Geography: five city catalogues, pointer panning, cursor-anchored wheel zoom, keyboard arrow panning, plus/minus keys, zoom controls, reset, area search and basemap choices.
- Markers: real coordinates are projected through Web Mercator. Screen-space clustering prevents overlapping pins at low zoom. Company names and role counts are accessible button labels. Approximate location is explicitly disclosed.
- Saving: individual jobs can be saved from cards, company panels and role previews. Saved jobs persist in this browser and remain scoped to the selected city and current filters.
- Phone: a list/map switch provides space for each view. Selecting a company opens its map detail view. Search and filters remain available above it.
- Empty states explain the active search context and provide a recovery action. Map tile failures provide a retry.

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
