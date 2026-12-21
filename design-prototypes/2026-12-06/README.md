# Straight to roles: EzJobs prototype, 6 December 2026

A review prototype of the redesign the founder asked for after the RemJobs review
(`docs/remjobs-review.md`). The founder approved D1 (`/` opens the product straight to roles and the
landing page moves to `/about`). Nothing in `src/` changes until this prototype is approved.

## Run it

From the repository root:

```
node design-prototypes/2026-12-06/server.mjs
```

Open http://127.0.0.1:4322 for the new home (it opens on the globe once a session) and
http://127.0.0.1:4322/review for the review page. `PORT` changes the port. Addresses follow the
product: `/` jobs, `/map`, `/company`, `/job/<id>`, `/company/<id>`, `/salaries`, `/report`,
`/review`. Add `?noopening` to skip the globe. The server:

- serves these pages, MapLibre from `node_modules`, and the product mark from `public/`, and prototype assets from
  `design-prototypes/shared/`;
- proxies two public endpoints read-only, GET only: `/api/catalogue` (the redacted free view anyone
  gets) and `/api/logo`;
- answers each UK city from its dated snapshot at once and refreshes it from the live catalogue in
  the background, so a slow upstream never holds the page;
- lists every city for the picker (`/proto/cities`): London and Manchester live, then the world
  cities written by `collect.mjs`;
- builds a role index per city (`/proto/roles?city=`) by paging the public search, then tags each
  role with the title families from `src/lib/queryIntent.ts` through the same public search, and
  reads a level from title words. It is cached for 10 minutes and written to
  `data/snapshot-roles-<city>.json` (no posting text), so the prototype opens offline;
- fetches the text of **open** roles only (`/proto/detail`, `/proto/details`), at most two at a time,
  into the git-ignored `.cache/`. Locked roles answer 402, as in the product. Posting text is never
  committed.

The map is MapLibre on keyless OpenFreeMap tiles. It never calls Mapbox, so checks never spend the
Mapbox budget.

## Fourth revision: global, and our own Job Map (7 December 2026)

The founder repositioned EzJobs as a global job search, after remjobs.works, limited to nine countries
(UK, Ireland, Germany, Netherlands, Spain, Portugal, Croatia, US, India) with their cities.

- **Everywhere** (`city=world`, the default; omitted from URLs) merges every city: "Fresh jobs worldwide",
  "N open roles at N companies in N cities across 9 countries". The server's `everywhere()` lists a
  posting once and records the other cities it names in `alsoIn`, so per-city counts match the globe.
- **Cities**: `collect.mjs` reads 399 public boards and keeps cities with at least 5 fresh roles
  (Croatia 1): 55 cities in `data/world-cities.json`, snapshots in `data/snapshot-roles-<id>.json`.
- **Job Map** keeps the product's design (`css/map-view.css`): glass capsule with city chip and Filters,
  curved results panel (Cities, Companies, Roles, Saved), tools column, company sheet as a right panel,
  city bubbles on the globe below zoom 7.6 (smaller ones become dots when they overlap).
- The plan for the product is `docs/global-expansion-plan.md`.

## Third revision: the RemJobs layout (6 December 2026)

The founder asked for the view to follow remjobs.works, with Job List and Job Map in the top bar.

- **Top bar**: mark, Job List / Job Map, Tracker, Salaries, Pricing, Unlock, Appearance, mute, Sign in. Job Map adds a city search (Cmd or Ctrl K).
- **Job List** (`/`): Filters card (Search, Posted tray, sections opened by a plus with counts, checkbox lists inside), header card with the city and the count, Latest roles in two columns.
- **Job Map** (`/map`): city sidebar with the companies in view, full map, one floating filter bar, company panel on the right. The sidebar is resizable by its handle.
- Styles: `css/rj.css`, loaded after `v2.css`. Not copied: featured or paid slots, founder emails, blurred previews.

## Second revision (founder review, 6 December 2026)

- **One line for the count** ("N open roles at N companies"), with Roles, Companies and Saved beside
  it and chips, sort and alerts below. The live and 21 day lines are gone; the 21 day rule sits under
  Posted within.
- **Resizable panels** (`js/panes.js`): separators between filters, roles and map (and the results
  panel in Map view). Drag, arrow keys (Shift for bigger steps), Home and End, Enter or a double click
  to reset. Widths and a hidden filters column are kept as `ezjobs.proto.panes`.
- **The globe opening** (`js/map.js`, `js/app.js`): once per session (`ezjobs.proto.opened`) the
  map opens as a satellite globe with stars and turns, then flies to where the roles are densest
  while the imagery fades into the light map and the list slides in. Skip, Escape or focusing search
  ends it; reduced motion never plays it. Below zoom 7.6 every city is a glass bubble that flies you
  there.
- **Themes** (`js/appearance.js`, `ezjobs.proto.appearance`): seven palettes from the product
  (Cyan default), Daylight or Night, Clear, Frosted or Solid glass, Light, Streets or Satellite.
  Reading surfaces stay solid; reduced transparency always wins.
- **Filters**: the first revision's checkbox lists with counts (the founder preferred them to pills),
  with a spring on each choice, focus kept on the option, counts that roll and cards that settle in.
  In Map view the filters float over the map as glass pills that open small panels, after RemJobs.
  List and Map, tabs and hiding the filters glide as one motion (View Transitions where supported).
- **World cities** (`collect.mjs`): reads 397 reviewed public boards (Greenhouse, Ashby, Lever,
  SmartRecruiters, Workable), keeps roles from the last 21 days whose location names a city, masks
  them by the free plan rules and writes `data/snapshot-roles-<city>.json` and
  `data/world-cities.json`. Posting text for open roles goes only to the git-ignored `.cache/world/`.
  Nine US, five Indian and twelve European cities have 25 or more roles. Positions are city-wide
  spreads around named districts, never invented addresses. Rerun with
  `node design-prototypes/2026-12-06/collect.mjs`.

## Pages

- `index.html` (`/review`): the review page. It covers the proposal, the stills, the data findings, what changes
  and what stays, and decisions P1 to P4.
- `app.html` (`/`, `/map`, `/company`): the new home.
  - **Top bar:** one search capsule with the city chip. Filters live in the capsule on narrow widths.
    A List and Map switch, Tracker, the mute and the account pill.
  - **Filters rail:** Posted within, Role type (the product's 29 title families plus "Other roles"),
    Level, Workplace, and "Pay stated", "Licensed visa sponsors" and "Open on Free". Every option
    shows a live count, and the counts are disjunctive.
  - **Results:** "N roles at N companies in London" with the live line. A Roles, Companies and Saved
    switch, removable chips, Sort, and "Email me roles like these".
  - **Role cards:** each card offers Save, an ellipsis menu (Top pick, Hide role, Hide company, Show on
    the map, the role's page, Copy link) and Apply on the employer's own site. Roles locked on Free are
    compact rows after an "Open with a pass" divider. "Show 40 more" loads the next roles.
  - **Docked map:** from 1280 px the map sits beside the list. Hovering a card lifts its pin, and
    "Only roles in view" filters results to the map.
  - **Empty state:** it offers to remove the one filter that brings back the most roles.
  - **Role sheet:**
    - The facts grid: role type, level, workplace, pay as stated, years, languages, place, the visa
      licence with its caution, and source.
    - The tools and skills named in the posting.
    - Pay context with its n.
    - The posting itself.
    - More like this, More at the company, and cross-links.
  - **Company sheet:** what the company hires for, Follow, its roles, and the "Not listed on EzJobs"
    card from `company_summary`.
  - **Phone:** quick chips, a filter sheet ending in "Show N roles", and swipe cards (right is Top
    pick, left is Later). The arrow keys on a role title do the same as the swipes. There is a Map
    pill and the Explore, Saved and You tabs.
  - **The URL keeps the state:** `city`, `q`, `posted`, `family`, `level`, `work`, `pay`, `visa`,
    `open`, `sort`, `view=map`, `tab`, `inview`.
- `role.html` (`/job/<id>`): a role's own page, for search and sharing. It includes a preview of the job posting
  markup, with only facts the page already shows. Roles locked on Free carry no markup, and roles at
  locked companies have no public page (noindex).
- `company.html` (`/company/<id>`): a company's own page, only for companies open on Free. It shows organisation
  markup.
- `salaries.html` (`/salaries`): pay as employers state it.
  - Each posting is a dot, and its stated range is a thin line.
  - A middle-half band appears only when a role type has 10 or more postings.
  - The "Is this offer in range?" checker needs 5 or more postings and always shows its n.
  - The table view lists every posting that states pay.
- `report.html` (`/report`): the city's week.
  - New roles by day, and by role type.
  - The busiest hirers among companies open on Free. Locked companies are counted but never named.
  - The licensed visa sponsors hiring.

## What is read from the posting (prototype of plan track B)

`js/enrich.js` reads only what the employer wrote:

- **Pay:** £, $ or € ranges, with "k" and per year, day or hour. Implausible amounts and company
  money ("raised $50m") are dropped, and OTE is flagged.
- **Workplace:** only when the board says nothing.
- **Years of experience** asked for.
- **Tools and skills:** whole words, so "SEO" does not match "Seoul". Ambiguous names (Outreach,
  Segment, Greenhouse) are left out.
- **Languages** asked for.
- **What the posting says about visas.**

Anything read from the text is labelled that way. In the product, this moves into Postgres (migration
`role_enrichment`, run by pg_cron), so the Vercel CPU budget stays flat.

## Checks

With the server running:

```
node design-prototypes/2026-12-06/check.mjs
```

Every page runs at 1440 × 900 and 390 × 844, and each must pass:

- axe at WCAG 2.1 A and AA;
- no arrows, chevrons, ticks or em dashes in our own words (employer titles and posting text are
  quoted as published);
- no horizontal overflow;
- no page errors;
- no Mapbox requests.

It also checks:

- the keyboard path: skip link, then the mark, then search, and `/` focuses search;
- Space on filters;
- Enter opens a role with focus on its title, and Escape returns focus to the role;
- the menu with the arrow keys and Escape;
- the right arrow on a phone role title makes it a Top pick;
- under reduced motion, no endless animation runs;
- the reduced transparency rules exist. Headless Chrome cannot emulate that preference yet, so the
  check reads the stylesheet.

Stills are saved to `shots/`, and the review page shows them.

## Data findings behind it (London, 6 December 2026)

The catalogue held 1,413 roles posted in the last 21 days, at 317 companies.

| Field | Finding |
|---|---|
| Team | "Operations" is 900 of the 1,413, a catch-all |
| Pay | 0 roles have figures; 14 of 151 open postings state pay in their text |
| Company stage | Empty |
| Seniority | Only "Senior" or not stated |
| Workplace | Not stated for 780 roles |
| Place | 90% are city-wide positions |
| Volume | RemJobs listed 2,976 London roles posted in one week |
