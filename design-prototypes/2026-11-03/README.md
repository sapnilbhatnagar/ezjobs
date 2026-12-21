# Daylight: EzJobs design prototype, 3 November 2026

A review prototype for one light design language across the landing page, login and workspace.
Nothing in `src/` changes until the user approves it.

## Run it

From the repository root:

```
node design-prototypes/2026-11-03/server.mjs
```

Open http://127.0.0.1:4321. The server serves these pages, MapLibre from `node_modules`, the
product mark from `public/`, the font and reels from `design-prototypes/shared/`, and proxies two public endpoints read-only:
`/api/catalogue` (the redacted free view anyone gets) and `/api/logo`. With no network, the map
data falls back to `data/snapshot-map.json` (1 November and 3 November public snapshots).

## Pages

- `index.html`: the review page, with the palette and decisions.
- `landing.html`: light page, black pill navigation, a headline that wipes in with a turning
  company, a typing search, and a window that opens from a hairline into a wide stadium onto the
  live satellite globe. Scrolling grows the window to the whole screen and flies from the globe to
  the light map of London, into one company with its roles fanned out, then to a tracker view.
  Then a 3D shelf of companies hiring now (the active one turns to face you; click it and a sheet
  grows from its cover into the workspace), the four product reels, real quotes, pricing,
  questions and a footer.
- `login.html`: a white form beside a big satellite globe in space. Log in or explore as a guest
  and the globe widens to the whole screen and dives into the roles; the workspace continues from
  the same camera (`sessionStorage` `ezjobs.proto.arrive`).
- `workspace.html`: opens on the globe. Clicking it (or London, or Dive) frames where roles are
  densest on the light map at zoom 13.4. Choosing a company tilts in to 15.8 (15 for city-wide
  positions), its newest roles fan out beside the pin, and a role opens in a sheet that grows from
  where you tapped. Tracker, filters, Traverse, layers, paywall and account are present at
  prototype depth. `#arrive` skips the globe; `#company=<id>` opens a company; `?q=` searches.

## Map

- One MapLibre globe on OpenFreeMap Positron, recoloured light (`js/earth.js`).
- Esri World Imagery sits under the labels and fades out between zoom 3.6 and 6.8, so space is
  satellite with an atmosphere and stars, and the city is the clean light map.
- Locked companies on Free are quiet dots at city zoom; open companies are logo pins, stacks or
  count circles, after the product's clustering.

## Files

- `css/tokens.css`: palette, type, buttons, segmented control, liquid glass, labels, masks.
- `css/earth.css`, `js/earth.js`: globe, light map, pins, role cards beside a pin.
- `js/motion.js`: mask swaps, rising lines, headline wipe, sheets that grow from a rect, reveals,
  typing placeholder, refraction filter for `.glass.lens` (Chromium).
- `js/data.js`: live data, logos (the product's reviewed domains), words, sound.

## Checks run

Every page at 1440 and 390 wide: no forbidden glyphs or directional icons, zero axe WCAG 2.1 AA
violations, no horizontal overflow, no page errors. Reduced motion: no endless animations and a
still globe. Headless Chrome only; not tested on Safari or physical phones.
