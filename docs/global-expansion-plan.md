# EzJobs goes global: the expansion plan (7 December 2026)

## 16 December 2026 · Second wave

Migrations 048 and 050 add five public cities using existing boards. At launch Toronto had 120 roles, Singapore 123, Sydney 74, Tokyo 96 and Paris 71. These are city counts, including country-wide roles, and must not be added to count distinct roles. Each city has a generated pricing plan. The following first-wave notes are historical.

The founder repositioned EzJobs as a global job search, after remjobs.works ("Startup and remote jobs
worldwide"). The founder limited the first wave to nine countries:

- the United Kingdom
- Ireland
- Germany
- the Netherlands (Amsterdam first)
- Spain
- Portugal
- Croatia
- the United States
- India

The founder then asked for cities in each of them.

This document covers four things:

- What RemJobs covers.
- What the public job boards we already read hold in those nine countries.
- What has been built so far.
- The stages that remain before each city goes public.

## 1. What RemJobs shows (read 6 and 7 December 2026)

RemJobs headlines "1,391,817 open jobs in 225 countries, straight from each company's careers page". It counts every posting on the boards it reads, with no freshness window. It has country pages at `/jobs/{country}` and city pages at `/jobs/{country}/{city}`, about 515 cities, plus `/jobs/remote/{country}`.

Its counts in our nine countries:

| Country | RemJobs roles | RemJobs cities in that country (from its pages) |
|---|---:|---|
| United States | 685,399 | about 200 |
| Germany | 98,676 | Berlin, Munich, Hamburg, Frankfurt, Düsseldorf, Cologne, Stuttgart and others |
| India | 67,587 | about 24 |
| United Kingdom | 59,590 | London, Manchester, Bristol, Birmingham, Oxford, Leeds, Edinburgh, Glasgow, Belfast, Liverpool, Nottingham, Newcastle, Cardiff, Reading, Sheffield, Cambridge, Southampton, Milton Keynes, Brighton, Leicester, Coventry, Aberdeen |
| Netherlands | 31,179 | Amsterdam, Utrecht, Rotterdam, Eindhoven, Groningen, The Hague |
| Spain | 12,148 | Madrid, Barcelona, Bilbao, Seville, Zaragoza, Málaga |
| Ireland | not split out | Dublin, Cork, Galway, Limerick, Waterford |
| Portugal | not split out | Lisbon, Porto, Braga |
| Croatia | not split out | Zagreb |

Our counts will be smaller than RemJobs' for two reasons:

- We list only roles posted in the last 21 days.
- We read fewer boards.

We say so plainly, and we do not compare our counts with theirs in the product.

## 2. What the boards we know hold (measured 7 December 2026)

`design-prototypes/2026-12-06/collect.mjs` read 399 public job boards (Greenhouse, Ashby, Lever and others) and kept roles posted in the last 21 days that name a city. 41 boards could not be read.

The result: 5,186 roles at 404 companies, in 55 cities across the nine countries. Cities with fewer than five roles are left out of the prototype, except Croatia's.

| Country | Fresh roles | Cities in the prototype |
|---|---:|---|
| United States | 3,325 | San Francisco Bay Area 1,191, New York 984, Seattle 216, Chicago 183, Boston 127, Austin 97, Washington, DC 88, Denver 77, Atlanta 67, Los Angeles 45, Dallas 45, Raleigh-Durham 43, Phoenix 41, Miami 21, Philadelphia 18, Houston 14, Nashville 14, San Diego 13, Pittsburgh 11, Minneapolis 10, Salt Lake City 10, Portland 10 |
| United Kingdom | 1,389 live in London, plus Manchester (live) and 242 from boards | Edinburgh 62, Belfast 52, Birmingham 46, Bristol 19, Brighton 16, Cardiff 12, Glasgow 10, Nottingham 10, Cambridge 8, Leeds 7 |
| India | 503 | Bengaluru 290, Delhi NCR 65, Hyderabad 49, Mumbai 45, Pune 36, Chennai 12, Chandigarh 6 |
| Germany | 275 | Berlin 141, Munich 88, Hamburg 18, Frankfurt 16, Düsseldorf 12 |
| Ireland | 178 | Dublin 169, Cork 9 |
| Spain | 152 | Barcelona 81, Madrid 64, Málaga 7 |
| Netherlands | 133 | Amsterdam 133 |
| Portugal | 43 | Lisbon 37, Porto 6 |
| Croatia | 16 | Zagreb 13, Split 3 |

Further cities were probed and fell under five roles: Oxford, Reading, Milton Keynes, Liverpool, Sheffield, Galway, Limerick, Cologne, Stuttgart, Leipzig, Karlsruhe, Dresden, Nuremberg, Rotterdam, Utrecht, Eindhoven, The Hague, Valencia, Seville, Bilbao, Braga, Coimbra, Rijeka, Osijek, Ahmedabad, Kolkata, Kochi, Jaipur and Coimbatore. They are seeded in the database anyway, hidden, so that boards hiring there can be found as coverage grows.

**The gap is boards, not countries.** Our boards were chosen for London. Outside the US, the counts are thin because few of our employers hire there. Board discovery per country (stage 3) matters more than any other step.

## 3. Built on 7 December 2026

**Product** (nothing visible changes yet; every new city is hidden):

- **Croatia added to `server/countries.ts`.** Its marker is the word "Croatia" or "Hrvatska", never the abbreviation "HR", which in listings means human resources.
- **`server/cityAliases.ts`.** Listings use other names for some cities: "Bangalore", "Gurugram", "München", "Köln", "Lisboa", "Den Haag", "NYC" and others. The collector now matches those, still only inside the city's own country.
  - "Split" and "Reading" are also everyday words. A listing counts for them only when it also names the country.
  - `NORMALISER` was bumped to `2026-12-07.city-aliases`, so boards are re-read under the new rules.
- **Migration `202612070043_global_cities.sql`:**
  - Adds the eight new countries and 83 cities in the nine countries, all hidden (`enabled=false`).
  - Each city carries the right time zone and currency (GBP, EUR, USD or INR).
  - Stores the city's other names in `ezjobs.cities.aliases`. `server/cityAliases.test.ts` keeps them in step with the code.
  - Admin > Cities now finds boards that hire in a city under any of its names.
- **Tests:** new collector tests cover the alias names, the country guard, Split and Reading, and Croatia versus HR. `npm test` passes (223 tests) and `npm run build` passes. Migration 043 was applied to a fresh local database: 85 cities, and only London public.
- **FAQ:** "roles open to anyone in the UK" now reads "in that country".

**Prototype** (`design-prototypes/2026-12-06`, fourth revision):

- **Everywhere is the default scope** at `/` and `/map`:
  - The headline reads "Fresh jobs worldwide".
  - The count line reads "5,186 open roles at 404 companies in 55 cities across 9 countries, straight from each company's careers page".
- **City picker:** Everywhere, then the countries in order of roles.
- **Job Map:** keeps the product's own design. That means the glass search capsule with the city chip and Filters, the curved results panel on the left (Cities, Companies, Roles and Saved), the round tools column, the company sheet as a curved panel on the right, and logo pins, stacks and count circles. On the globe each city is a bubble with its roles.
- **Postings in two cities** are listed once but counted for each city, so a city's row and its bubble agree.

## 4. The stages that remain

Each stage ships and is checked on its own. Stay inside the free Vercel and Supabase tiers, and watch Vercel's Usage page after every change that adds collection.

### Stage 1. Apply migration 043 (done 7 December 2026)

Applied with `supabase db push`. Nothing became public.

### Stage 2 so far (7 December 2026)

- **Boards attached:** every listed board that names one of the new cities was attached to it, the same step as Admin > Cities: 1,014 links, 330 boards, 65 cities (the 18 other seeded cities had no board naming them yet). Offices are city-wide, at the same spread positions the admin portal gives.
- **Big boards were too heavy to write.** Boards such as Stripe now match hundreds of roles across cities. Stripe matched 494 roles, but only 86 were posted in the last 21 days, and sending every posting's text made a 2.5 MB write that took longer than the collector's 10 seconds.
- **Fix, migration 044:**
  - Roles older than 21 days are sent without their text (the costly conversion is skipped), and the database keeps any text already stored.
  - The collector now waits up to the database's own 25 seconds.
- **Reading:** the boards are read from a local machine (`npm run ingest`), so the first heavy reads do not spend Vercel CPU.
- **Country-wide roles now go to the busiest office.** "Remote, USA" roles had landed at whichever American office was listed first, which made Atlanta look busy. They now go to the employer's busiest office in that country, with ties broken by the country's main cities. UK roles still go to London.
- **Result after every board was read (fresh roles in 21 days, companies).** 17 hidden cities meet the bar:

| City | Roles | Companies |
|---|---:|---:|
| New York | 918 | 150 |
| San Francisco Bay Area | 896 | 90 |
| Bengaluru | 190 | 27 |
| Dublin | 139 | 24 |
| Chicago | 138 | 37 |
| Berlin | 125 | 31 |
| Amsterdam | 110 | 27 |
| Boston | 97 | 23 |
| Austin | 94 | 20 |
| Barcelona | 93 | 12 |
| Munich | 68 | 21 |
| Seattle | 56 | 13 |
| Atlanta | 47 | 11 |
| Delhi NCR | 33 | 11 |
| Lisbon | 33 | 10 |
| Los Angeles | 32 | 13 |
| Denver | 31 | 10 |

- **Near misses:** Belfast (53 roles, 5 companies), Edinburgh (51, 4), Birmingham (43, 3), Madrid (41, 6), Phoenix (39, 4) and Raleigh (30, 5) have the roles but too few employers.
- **Spot check:** location labels sampled in each of the 17 matched their city, including Bangalore in Bengaluru and Gurugram in Delhi NCR. Making them public is the founder's call.

### Stage 2. Read the boards we already hold, city by city

For each city, Admin > Cities > "Read N boards hiring here" (20 boards at a time) attaches every listed board that names the city. Then read the admin counts.

Make a city public only when both of these are true:

- It has at least 30 fresh roles from at least 10 companies.
- A sample of 20 roles has been checked by eye for the right place.

On that bar, the first wave is likely:

- **US:** San Francisco Bay Area, New York, Seattle, Chicago, Boston, Austin, Washington, DC, Denver, Atlanta, Los Angeles, Dallas, Raleigh and Phoenix.
- **Europe:** Dublin, Berlin, Munich, Amsterdam, Barcelona, Madrid and Lisbon.
- **UK:** Edinburgh, Belfast and Birmingham.
- **India:** Bengaluru, Delhi NCR, Hyderabad, Mumbai and Pune.

### Stage 3. Find boards per country

The sponsor board finder (`server/boardProbe.ts`) is fed only by the UK Home Office register.

- **Feed it per country.** Give it a list per country: companies on our boards that mention the country, the employers that RemJobs and public startup lists show hiring there, and well-known employers per city.
- **Review first.** Every suggestion still waits for an administrator's review.
- **Stay cheap:** at most 12 probes a run, every 30 minutes, as today.
- **Measure it.** Re-run `collect.mjs` monthly to see coverage grow.

### Stage 4. CPU budget gate before each wave

Each public city adds boards read hourly or every two hours. Before a wave:

- Measure the reads per day.
- Keep conditional reads (Greenhouse, Ashby and Lever answer 304 when nothing changed).
- Confirm that Fluid Active CPU stays well under 4 hours a cycle.

A wave that would cross it waits, or quiet boards move to 6 hours.

### Stage 5. Positioning

When the first non-UK city goes public, update these together:

- **Copy:** landing, `/about`, meta description, share image text and FAQ. They already read live cities, so most of it follows on its own; the headline stays "Global Jobs".
- **Default scope:** the product's Everywhere scope (as in the prototype) becomes the default once the founder approves the prototype.
- **Visa sponsors:** the visa sponsor filter and badge stay UK only. The register is the Home Office's.
- **Pay:** pay shows in the city's own currency.
- **Country-wide roles:** "Remote, Germany" is a country-scope role at the employer's office in Germany, as "Remote, UK" is today.

### Stage 6. Country and city pages

`/jobs/{country}` and `/jobs/{country}/{city}` are prerendered from the daily database snapshot (plan track C5). They need JobPosting markup for open roles only, sitemaps, and gating moved into SQL first.

## 5. Rules that carry over

- **Locked companies stay masked everywhere.** The free plan's 1 in 4 rule is by company id, in every city.
- **A city is public only when its roles are right.** A city with a handful of roles stays hidden rather than look empty.
- **Places are honest.** City-wide positions are spread, never shown as an address.
- **Fresh roles only.** 21 days, newest first, in every city.
- **No copying:** no RemJobs branding, paid slots, blurred previews or founder emails.
