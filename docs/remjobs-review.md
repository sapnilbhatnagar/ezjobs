# RemJobs review and EzJobs product requirements

6 December 2026. A hands-on review of https://www.remjobs.works ("RemJobs"), done in Chrome as a signed-out visitor at 1458 px desktop and 400 px phone widths, in two rounds. Round two (section 11) checked round one's claims, read the public search API, robots.txt, `llms.txt` and the sitemaps, and covered the pages round one missed. No account was created, nothing was paid for and no personal data was entered (one sample salary figure went into the salary checker, and a made-up text resume for a fictional person went into the on-device readability check). `rejobs.works` does not resolve in DNS, so this review covers `remjobs.works`. Screenshots are in `docs/screenshots/remjobs/` and are referenced by number below (for example [01]).

The aim is to decide what EzJobs should borrow, what it should do better and what it should leave alone. Section 8 holds the requirements, each with acceptance criteria. Section 9 lists the decisions that need the founder's sign-off, because some requirements supersede rules in `AGENTS.md`.

---

## 1. Verdict in one page

RemJobs is a **list-first, search-engine-shaped job board**. The home page is the job board itself: a filter rail on the left, role cards on the right and no marketing hero [01]. That is the "no fuss" quality the founder liked, and it is the most important thing to borrow.

What it does well:

1. **Straight to jobs.** `/` is the product. One headline line, one count ("1,262,897 open jobs in 224 countries") and then roles. Marketing lives on `/pricing`, `/about` and `/featured`.
2. **Facets with live counts.** Every filter option shows how many roles it leaves, updated as you type or tick, and options that would return nothing turn grey [04].
3. **The role page does the selling.** The page gives free facts (location, workplace, team, level, pay converted into the visitor's currency, language asked for, visa licence, posting date, skills named) plus salary context and similar roles. Then it gates only the description and the apply link [05][06][26].
4. **Pay as a product.** Salaries come only from pay that companies post (quartiles, a histogram, pay by level and city, and the companies paying most), plus a free "am I paid fairly" checker [10][11][19].
5. **Retention loops.** Daily email alerts from a saved search [25], Follow a company, Save and Hide on every card, a resume-to-role match checker [18] and a weekly hiring report [23].
6. **Distribution.** Thousands of server-rendered SEO pages (by team, title, city, country, remote region, visa, accelerator), an MCP server so people can query jobs from Claude, ChatGPT or Cursor [21], and a paid "Featured" row sold for $45 for 30 days.

Where it is weak (and where EzJobs is already stronger):

1. **Freshness and data quality.** It lists 1.26 M roles with no freshness window. It has obvious location and classification errors: a hotel chef in the Dolomites tagged Remote, Marriott's head office put in Moscow, AutoZone called a "startup", "Location Place Holder" left in, and "Production Manager" counted as product manager pay. It shows recruiter postings while claiming it takes none.
2. **The map is a founder directory, not a jobs map.** A company pin opens founders (locked) and an address (locked), with no roles at all [15]. EzJobs' map, where every pin opens that company's live roles, is the better product.
3. **Gating leaks.** The "blurred" description and the blurred top-payer names are sent in full in the HTML and only blurred with CSS [07][12]. EzJobs masks locked data on the server, which is the right way; keep it.
4. **Friction for guests.** Save needs an account [24]. EzJobs lets guests save and prioritise locally; keep that.
5. **Mixed price messages and ads everywhere.** "Unlock for $20/month" in the header, "From $6 a week" in the body, and a paid Featured row on every page dilute the focus.

**Recommendation:** EzJobs should become *list-and-map*. Make `/` open the workspace straight to roles, add a role list view and a facet rail with live counts, make role and company pages indexable, and add alerts, posted-pay salaries and a weekly report. Keep EzJobs' advantages: 21-day freshness, the jobs map, the tracker, the phone swipe companion, server-side masking and the visa licence caution.

---

## 2. RemJobs at a glance

| Aspect | What we observed |
|---|---|
| Positioning | "Startup and remote jobs worldwide", "Find the startup. Email the founder." |
| Scale claimed | 1,262,897 open roles, 224 countries, 79,135 hiring companies, 335,090 startups in the directory, 55,257 pinned at an office |
| Freshness | No window. Posted filter: any time, last hour, last 24 h, last 7 days. "Last hour" showed 0 while cards said "1 hour ago" [01] |
| Source | Companies' own careers pages and public job boards, "read several times a day" |
| Business model | Membership: $6 a week, $20 a month, $40 for 3 months, through Dodo Payments as merchant of record [20]. Featured listing: $45 for 30 days, one payment that does not renew. A free account gets the first part of each description, 5 resume checks, saved jobs and a daily alert |
| What is paid | Apply link, full description, founder names, emails, LinkedIn and office addresses, every company in a city, the full top-payer lists, more MCP results |
| Stack | Next.js (Turbopack), server-rendered and cached at the CDN, Tailwind with shadcn-style tokens, MapLibre on OpenFreeMap tiles (the same map stack as EzJobs), Microsoft Clarity analytics |
| Speed | Warm-cache home page: 25 ms to first byte, LCP about 90 ms, 49 requests. The HTML is heavy (640 KB decoded, 893 links, 2,889 DOM nodes) because of the SEO link blocks |
| Trust devices | A named founder in the FAQ and on About, a "What RemJobs never does" list, five real quotes from X each linked to the post, founder removal within 72 hours |

---

## 3. Feature-by-feature review

Each feature lists what it is, what works, what does not, and the takeaway for EzJobs.

### 3.1 Home is the job board [01][02][03]

- **What:** a sticky header with Jobs, Companies, Salaries, Map and Tools as a segmented pill, plus Resume checker, Startups, Pricing, a "Unlock for $20/month" button and Sign in. The body has a filter rail and a white header card ("Startup and remote jobs worldwide", the total count, an "Unlock apply links" button). Then a Featured row (one paid card and two "your product here" slots), then "Latest roles" as a two-column card grid with Job alert and Sort. Numbered pagination (1, 2 … 84,193, 84,194) closes the list, followed by a large "Browse startup jobs" link hub.
- **Works:** zero time to value. The first screen is roles. One clear CTA. The page title and meta description carry live counts ("2,410 new in the last 24 hours").
- **Does not:** the header count never changes when you filter. "Latest roles" becomes "Matching roles" but shows no result count. Numbered pagination across 84 k pages is meaningless. The ads row pushes roles down.
- **EzJobs:** adopt "the product is the home page" (R1). Show a live result count everywhere (R4). Do not add ad slots.

### 3.2 Filter rail and facets [04][29]

- **Search:** one field ("Job title, company, city") that filters as you type, with no Enter needed. The query goes into the URL (`?q=product+manager+london&workplace=remote`), so every state can be shared.
- **Posted:** a 2 x 2 segmented control, each option with its count (Any time 1,262,897; Last hour 0; Last 24 h 2,410; Last 7 days 256,308).
- **Collapsible groups, each with an option count:** Roles (24 families, the first 14 shown then "Show all 24"), Workplace (Remote, Hybrid, Onsite), Location (continent, then country, then city, as nested checkboxes), Remote region (US, Canada, UK, Europe, India, Asia-Pacific, Latin America, Middle East and Africa, Worldwide), Type (Full-time, Part-time, Contract, Internship), Level (Internship to Executive, including Founding), Stage (Pre-seed to Public, Bootstrapped, Acquired).
- **Live counts:** after "Remote" plus "product manager london", Workplace showed Remote 40, Hybrid 161, Onsite 51, and zero-count options turned grey.
- **Phone:** a floating "Filters" pill opens a full-height sheet whose footer button reads "Show 1,262,897 jobs" [29].
- **Clear filters** appears only once a filter is active.
- **Multi-select works** within a group (`?role=product,design&workplace=hybrid`), and the rail shows a "Filtering by" area with a removable chip per filter [33]. (Round one said selections did not stick; that was a double click undoing its own tick.)
- **Does not:** show the chips or a result count above the results, where the eye is; the chips live at the top of the rail only.
- **EzJobs:** R3 (facet rail with live counts), R4 (applied chips and a result count). "Show N roles" on the phone sheet maps directly onto `companion.css`.

### 3.3 Role cards [02][28]

- **Anatomy:** company logo or initial, title (600 weight), company name, then tags: team (beige), workplace, level, and pay in a green tint ("€100k to €120k a year"). Then a pin icon, location, the age ("1 hour ago") and "Apply" on the right. Top right: Save (heart) and Hide (eye-off).
- **Works:** scannable, and pay stands out in green. Hide is a smart, rare control: it lets the user train their own feed.
- **Does not:** both Save and Hide open a sign-up modal for guests [24]. "Apply" opens the role page, not the employer, which is misleading. Cards use arrow glyphs ("Apply" with an arrow), which EzJobs' rules forbid.
- **EzJobs:** add Hide ("Not for me") with Undo (R8). Keep guest saving. Keep "Apply on web" opening the employer, as now.

### 3.4 Role page [05][06][07][26]

The strongest page on the site. Top to bottom:

1. A Featured strip, then breadcrumbs (Jobs / Company / Role).
2. Logo, title in serif display, company link.
3. "Posted Dec 3, 2026 on SAGE Publications's own careers page, one of its 38 open roles."
4. A cross-sell card: "See 161 more product manager jobs with visa sponsorship in the United Kingdom. Free to browse."
5. Two stat tiles: "1,494 companies hiring for remote product manager roles" and "£143.4k+ top pay a year for product manager jobs in the United Kingdom (top 10% of 82 postings)", each linking to its hub.
6. "Similar roles open now": three text links.
7. **A facts grid**: Location, Workplace, Team, Level, **Salary, with a conversion into the visitor's currency** ("€100k to €120k a year, about £83k to £99k"), **Language** ("English, no Maltese asked for"), Visa sponsor ("Licensed UK sponsor (Skilled Worker)"), Posted.
8. A salary context sentence: "Product manager salary in the United Kingdom: the median posted on 82 open jobs is £80.5k a year."
9. A visa sentence: "on the government register as Sage Publications Ltd, so it can sponsor a work visa; ask whether this role does." (The same caution EzJobs uses.)
10. "Skills named in the posting" as chips (for example Jira).
11. "About this role": the first lines readable, the rest blurred, with a gate card: "Unlock to apply", "Create a free account", "I have an account". It also lists the section headings still to read ("Your new role", "Overview of Benefits" and so on), which is a clever teaser.
12. Resume match teaser ("A match score out of 100, each requirement shown or missing, keywords to add").
13. Ten similar roles, then hub links.
14. A sticky right column: "Apply for this role" (Unlock to apply, "Every apply link, description and founder contact. From $6 a week."), "The founder and contacts" (locked rows), "Does your resume fit this role?", "Get jobs like this by email", "About {company}", and "More open roles at {company}" (12 cards).

- **Bugs:** the sticky Apply card overlaps the card below it, leaving "open roles" clipped. "No recruiter" is printed on a role posted by a headhunter (R77 Global).
- **Gating leak:** `get_page_text` returned the full 9,270-character description, so the blur is cosmetic.
- **EzJobs:** R6 (facts grid with language, converted pay, pay context, "one of N roles", skills named, a section-headings teaser), and R5 (an indexable page per role). Keep server-side masking.

### 3.5 Company page [08]

- **Tabs as real routes:** About, Jobs (38), Salaries, Reviews (`/company/x/salaries` and so on).
- **Header:** logo, serif name, "Careers and open jobs", a "Licensed UK visa sponsor" badge, Follow.
- **Generated summary sentence:** "SAGE Publications is hiring: 38 open roles as of Dec 6, 2026, mostly in sales and operations, in India, the United States and the United Kingdom and 1 more country. All of them are remote."
- **Facts:** Based in, Open roles, Remote roles, Hiring most for, Website. Breakdowns by team, workplace and country. The 25 newest roles, then "See all 38 jobs". A six-question FAQ (built for SEO). A locked founders and contacts card. Nearby startups. A founder self-removal notice.
- **Salaries tab:** an honest empty state, "states no pay on its postings … RemJobs shows only what a company posts and estimates nothing."
- **Reviews tab:** an empty state ("has not opened reviews yet"). This is a placeholder for a feature that does not exist.
- **Does not:** the tab bar jumps vertically between tabs because the header card changes height (layout shift).
- **EzJobs:** our `CompanyPanel` covers most of this. Borrow the generated one-sentence summary from real data, the team and workplace breakdown, a pay tab from posted pay, and Follow (R7). Do not add an empty Reviews tab.

### 3.6 Companies index [09]

A search by name. Dropdown filters: Hiring for (23 families with counts), Country, Industry (19), then Remote jobs, States pay and Y Combinator toggles. Sort: Most open jobs, Highest posted pay, A to Z. Each card shows the company, its place, "hiring most for", stage, remote count, open jobs, a "middle" posted pay, and About, Jobs and Reviews links. A right column shows "Salaries by job title".

- **Data quality:** Marriott is placed in "Moscow, Russia" and AutoZone in "Place not known", and both are listed as startups.
- **EzJobs:** a `/companies` index with "hiring most for", "middle posted pay" and "States pay" filters is cheap to build from data we already hold (R9, R15).

### 3.7 Salaries [10][11][12][19]

- **Hub:** "What startups say they pay: the pay range written on 286,918 open job postings at 18,422 companies." A search box, "Often looked up" chips, a table by title for each country (with a "work" family filter and Most postings or Highest pay sort), a table by company (lowest to highest posted), internship pay by country (hourly or monthly, as posted locally), and official-statistics pages where postings are too few, with the source named.
- **Title x country page:** quartile tiles (a quarter under £65k, median £80.5k, a quarter over £104.8k, the top tenth over £143.4k), a histogram with the middle half darker, "Companies that pay product managers the most" (the top 3 free, the rest blurred behind a free account), pay by level parsed from the title, pay by city, and the newest open roles that state pay.
- **Salary checker:** pick a title and country, type your pay, and get "£75,000 a year is below the middle … more than about 41% of the 82 postings", with a range bar and the middle by level. Only the title and country leave the device. No account needed.
- **Honesty:** "Posted pay, straight from the postings. Not estimates, and not what anyone reported earning."
- **Does not:** title families are loose ("Production Manager" and "Product Launch Manager" count as product manager), and placeholder locations leak into the lists.
- **EzJobs:** R9 and R10. London and Manchester postings that state pay are enough to start. Use a minimum sample and strict title families (our `queryIntent` title-prefix families already help).

### 3.8 Map [13][14][15][16][30]

- **Globe** with photo bubbles per city ("London, 4,329 companies"). A left panel offers "Exploring: Latin America" with a Change region menu, a city list of photo cards, and a "Find the startup. Email the founder." upsell.
- **City view:** a city photo card, "3,594 more in London, office not on the map yet (locked)", "Location not available, 4,331 companies (locked)", and "On the map in view" (a list synced to the viewport).
- **Pins:** orange count circles, logo pins, and place labels such as "Harrow, 4 not on the map, locked".
- **Filter bar:** Hiring now (25,782), Role, Location, Work type, YC, Accelerator, Industry. The Role menu lists companies with open roles per family.
- **Search** (Command K) with disambiguation (London in England, Ontario, US, Egypt and the Philippines).
- **Company panel:** name, place, website, and locked Founders, Founder emails and Office address. **No roles.**
- **Does not:** place labels collide with count circles. When the company panel opens, the filter bar wraps onto two lines [15]. On phones the bar wraps over the content and the List button [30]. It is a directory, so there is nothing to apply to from the map.
- **EzJobs:** our map is better for job seekers; keep it. Borrow two things: search disambiguation for cities with the same name (useful when more cities go public), and "N companies in this city we cannot place yet" as a quiet, honest count.

### 3.9 Tools hub [17][18]

A table titled "What do you need to do?", mapping intent to tool to cost: see if my resume fits a job (ATS resume checker), know which skills to put on my resume, know if I am paid fairly, find open roles, find remote jobs I can apply to, see which startups are near me, hear about new roles without searching, ask my AI assistant for jobs. Each tool has a sample output and a three-step "How to use it".

- **Inconsistency:** the hub says "First check without an account", but `/tools/ats-resume-checker/check` demands an account [18].
- **EzJobs:** the format of intent, then tool, then cost is good for an EzJobs "Tools" or Help surface. The resume checker is a P2 candidate (R13).

### 3.10 Job alerts [25]

A dialog titled "Get new jobs by email": pick roles (multi-select), Where (Remote, Hybrid, Onsite, any country), Level chips, Keywords, then a live preview ("Every new job: 2,412 jobs like this in the last 24 hours"), then "Create a free account and start". "Emails arrive around 13:00 UTC." Each role page also offers "Email me jobs like this".

- **EzJobs:** R7. This is the biggest retention gap. The live "N roles like this in the last 24 hours" preview is the detail worth copying.

### 3.11 MCP server [21]

`https://www.remjobs.works/mcp` offers three read-only tools (`search_companies`, `get_company`, `search_jobs`) with OAuth sign-in, a free account being enough. The free and member split mirrors the site: free gets the first 6 companies per list, the first 5 jobs per search and no apply links. Setup instructions cover Claude Code, Claude.ai, ChatGPT and Cursor.

- **EzJobs:** R14. This is cheap distribution in a new channel. It must reuse the same server-side redaction (`accessRules.ts`) and stay inside the Vercel CPU budget.

### 3.12 Visa sponsorship hub [22]

UK (Skilled Worker register) and Netherlands (IND recognised sponsors): totals per country, links by team and by city (London 4,970, Manchester 176 and so on). The caution "The register says a company can sponsor, not that every role does" is the same as EzJobs' rule.

- **EzJobs:** we already hold the register and the matching. R12 turns it into indexable hub pages (by team, by area) linking into the map with `visa=1`.

### 3.13 Weekly hiring report [23]

`/startup-hiring-report/2026-11-23`: new roles that week, startups hiring, remote %, % that state pay, the top 25 funded companies by new roles, and breakdowns by team and by country, each with "Most: …" leaders. It is generated, dated and archived.

- **EzJobs:** R11. Generate one per public city each Monday. It is shareable on LinkedIn and X, and it is a press hook.

### 3.14 Programmatic SEO hubs [03][31][32]

Pages by role family, title, remote, remote by title, country, city (hundreds), continent, accelerator, visa, "English-speaking jobs in Europe", internships and entry level. Each hub has stat tiles (open roles, posted this week, with a salary, posted today), "Hiring now: …", and the newest roles. Comparison pages exist too ("StartupBlink alternative").

- **EzJobs:** we have 16 static guides. R15 adds data-driven hubs for London and Manchester (team, area, visa, remote UK, entry level, pay stated). Keep link blocks bounded; 893 links on a home page is too many.

### 3.15 Pricing, About, Featured [20]

- **Pricing:** three cards (1 week $6, 1 month $20 marked "Most chosen", 3 months $40), "Cancel any time". "Every plan includes" lists 9 lines. Live directory stats. Five real quotes from X, each dated and linked. A 10-question FAQ, including "Is RemJobs legit?" and "Why pay when the jobs are on the companies' own sites?". That second answer is honest: "You do not have to … What the membership saves is the finding."
- **About:** what is free, what the membership adds, who runs it (named), "What RemJobs never does" (no fee to apply, no job offers, never asks for bank details or ID, never takes your card), and the payment provider.
- **Featured:** $45 for 30 days, for hiring companies or SaaS makers, with audience stats (10,000+ visitors on the busiest day, 40,000 page views a week, 150+ countries).
- **EzJobs:** borrow the honest "Why pay?" answer and the "What EzJobs never does" trust block (R16). Our prices are already lower (£3.99, £11.99, £27.99), so no change is needed. Do not sell ad slots in the product while the catalogue is small.

### 3.16 Accounts [27]

A modal over the current page with "Continue with Google", email and password, and "Create an account". It keeps context, which is good. Guests cannot save or hide.

- **EzJobs:** consider Google sign-in (one tap, which matters for conversion). Keep guest local state.

### 3.17 Phone [28][29][30]

The board works well on a phone: stacked cards, a floating Filters pill and a full-height sheet with a "Show N jobs" button. The Featured row scrolls sideways. The map is poor on a phone, with its filter bar wrapping over the content.

- **EzJobs:** our phone companion (swipes, detent sheets) is ahead. Borrow only the "Show N roles" button on the filter sheet.

---

## 4. Design language

| Token | RemJobs |
|---|---|
| Display type | Instrument Serif 400 (h1 40 px, h2 24 px), condensed editorial headlines, with italic orange for emphasis ("From $6 a week.") |
| Body | Instrument Sans, 16 px. Card titles are 16 px at 600 weight |
| Labels | Uppercase, letter-spaced eyebrows at 11 px ("JOB BOARD", "FEATURED", "POSTED") and JetBrains Mono for small technical labels |
| Canvas | A warm beige page with white cards. Foreground `#10131a`, muted `#6c7280`, border `#e8e9ee` |
| Primary | Orange `#ff6a1f`: full pill buttons with a soft orange glow, and an orange focus ring |
| Semantic tags | Pay on mint `#eaf8ef` with ink `#1e8a4c`; neutral tags on beige `#f3eee6` with ink `#444a56`; radius 12 px, padding 4 px x 8 px, 12 px type |
| Cards | 20 px radius, 16 px padding, a white hairline border and a two-layer shadow (`0 1px 2px` at 4% plus `0 12px 32px -16px` at 16%) |
| Controls | Segmented pill nav, chips with counts, collapsible groups with a count on the right |
| Motion | Minimal. Reduced-motion CSS is present |
| Icons | Lucide-style line icons, with arrow glyphs on Apply and on links |

**What works:** a calm, editorial, low-chrome look. The hierarchy is clear: one orange action per area, green only for pay, numbers set large in serif.

**For EzJobs:** keep our own system (Google Sans Flex display, system body, the workspace palette variables, Apple-style surfaces, no arrows, chevrons or ticks, no red buttons). Borrow the hierarchy, not the look:

- A facts grid on role pages (label above value, three columns).
- Stat tiles with large numerals for hubs and reports.
- One semantic colour for stated pay (a tag tinted in our palette, never red).
- Eyebrow labels for sections.
- Counts beside every filter option.

---

## 5. Engineering notes

- **Server rendering is their growth engine.** Every role, company, salary, hub and report page is server-rendered HTML with a canonical URL, a title carrying live counts and the month ("Remote jobs: 136,570 open roles (December 2026)"), and Organization JSON-LD. EzJobs is a Vite SPA plus 16 static guides, so no role or company is indexable today.
- **CPU budget.** EzJobs is on Vercel Hobby with a 4-hour Fluid Active CPU limit and has already been paused once (`AGENTS.md`, 20 November). Indexable pages must be prerendered at build time, or written by the daily collector as static or cached HTML. They must not be rendered by a serverless function on every crawl.
- **Gating.** RemJobs ships locked text and blurs it. EzJobs' proxy redaction is correct. The open item in `AGENTS.md` (direct anonymous Supabase catalogue RPCs remain ungated) matters more once role pages are public.
- **Analytics:** Microsoft Clarity (session replay). EzJobs uses PostHog and Vercel Analytics; nothing to change.

---

## 6. Weaknesses and bugs seen on RemJobs (do not copy)

| # | Issue | Evidence |
|---|---|---|
| W1 | The header count ignores filters, and there is no result count above the list (the "Filtering by" chips sit only in the rail) | [04][33] |
| W2 | "Last hour 0" while cards read "1 hour ago" | [01] |
| W3 | Wrong workplace: a hotel "Chef de rang" listed as Remote | `/jobs/remote` |
| W4 | Wrong head offices: Marriott in Moscow, AutoZone "Place not known"; "Location Place Holder" left in | [09], salary page |
| W5 | Recruiters listed (R77 Global, Spade Recruiting, TALPRO) despite "does not take postings from recruiters", and "No recruiter" printed on a headhunter role | [26], `/about` |
| W6 | Duplicate roles (the same VoIP engineer posted twice, once as UK and once as Remote) | `/jobs/remote` |
| W7 | Loose title families inflate the pay statistics | salary page |
| W8 | Locked text and names are in the HTML and only blurred | [07][12] |
| W9 | Mixed prices: "Unlock for $20/month" next to "From $6 a week" | [05] |
| W10 | Withdrawn in round two: the readability check really is free with no account and runs on the device; only the match against a job needs an account | [40][41] |
| W11 | The map company panel has no roles; the filter bar wraps on panel open and on phones; labels collide | [15][30] |
| W12 | The sticky Apply card overlaps the next card; the company tab bar shifts between tabs | [06][08] |
| W13 | Ads on every page | all |
| W14 | Founder emails (verified, published or "likely") are sold. In the UK and EU, inferred personal emails sold for outreach raise UK GDPR and PECR risk | [15], `/pricing` |
| W15 | An empty "Reviews" tab on every company page | [08] |

---

## 7. RemJobs compared with EzJobs today

| Capability | RemJobs | EzJobs (as documented in `AGENTS.md`) | Gap |
|---|---|---|---|
| First screen | Job list | Landing story (Daylight), with the map one click away | **Close** (R1) |
| Coverage | 1.26 M roles worldwide, no freshness window. London: 2,976 roles posted in the last 7 days | London 1,413 fresh roles (21 days) at 317 companies; Manchester 93 at 17 (pulse, 6 December) | Freshness is deliberate; **volume is the largest gap** (R18) |
| Map | Founder directory | Jobs map with role cards beside pins, Traverse, Home lens | **EzJobs ahead** |
| List view of roles | Yes, the primary view | Company list plus role list inside the workspace | Add a role-first list (R2) |
| Facet counts | Yes, live | Filters panel without per-option counts | **Close** (R3) |
| Role detail facts | Rich (language, converted pay, pay context, skills) | Role sheet with pay, team, workplace, visa | Enrich (R6) |
| Save, Hide | Account only | Save and priority for guests; no Hide | Add Hide (R8) |
| Tracker | None | Full tracker (stages, board, calendar) | **EzJobs ahead** |
| Phone | Responsive web | Companion with swipe shortlisting | **EzJobs ahead** |
| Email alerts | Daily, from a saved search | None (Resend configured; delivery emails declined earlier) | **Close** (R7) |
| Follow company | Yes | No | R7 |
| Posted-pay salaries | Hub, title x country pages, checker | None | R9, R10 |
| Weekly report | Yes | No | R11 |
| Visa sponsors | UK and NL hub pages | Badge, filter, admin review | Hub pages (R12) |
| Resume checker | Readability check free and on the device; job match needs an account | No | P2 (R13, R19) |
| MCP server | Yes | No | P2 (R14) |
| Indexable pages | Hundreds of thousands | 16 guides | **Close** (R5, R15) |
| Gating | Blur (leaks) | Server-side masking | **EzJobs ahead** |
| Pricing | $6, $20, $40 | £3.99, £11.99, £27.99 | Fine |

---

## 8. Requirements for EzJobs

Priorities: **P0** reimagines the core path, **P1** adds retention and growth, **P2** extends reach. Every requirement respects `AGENTS.md`: no arrows, chevrons, ticks or em dashes in the UI; accent colour from the workspace palette variables; keyboard, focus, contrast, and reduced motion and transparency support; the 21-day freshness rule; the licence-is-not-sponsorship wording; and guest state kept local.

### P0: straight to roles

**R1. `/` opens the product.**
Visiting `ezjobs.company` lands in the workspace with the search capsule, results and map, for guests and members alike. The film, reels, testimonials and FAQ move to `/about` (with "How it works" linked from the account menu and footer). Pricing stays at `/pricing`.
- Acceptance:
  - The first paint shows roles (a list or cards) with no hero and no film; the search field is reachable with one Tab.
  - LCP is at most 2.0 s on a mid-range phone over 4G.
  - The page title and meta description carry live counts ("1,240 fresh roles in London, 86 posted today").
  - The globe opening plays at most once per session, never blocks interaction and can be skipped. Reduced motion skips it.
  - `/about` keeps every currently approved landing element unchanged.
- Note: this supersedes the landing and Daylight entries in `AGENTS.md`. **Approved by the founder on 6 December 2026 (D1).**

**R2. List and Map as equal views.**
A Map | List switch (words, not icons only) in the capsule row. List is a two-column grid on desktop and one column on a phone, showing role cards (not company cards), with the same filters, URL state and counts as the map. Choosing "Show on map" on a card flies the map to that company.
- Acceptance:
  - Switching views keeps the query, filters, scroll position and selection.
  - `view=list` is in the URL.
  - The list renders in bounded pages (keyset, 30 at a time, with a "Show more" button and no infinite scroll trap) and announces new results to screen readers.

**R3. Facet rail with live counts.**
The Filters panel lists every option with the number of fresh roles it would leave, recomputed on each change. Options with zero roles are disabled and say so to assistive technology.
- Facets: Posted within (24 h, 3, 7, 14, 21 days); Team (role family); Workplace (On-site, Hybrid, Remote UK); Level (parsed from the title); Company stage; Pay stated; Licensed visa sponsor; Area (borough or district, where we hold located offices); Type (Full-time, Contract, Internship), where the source states it.
- Acceptance:
  - Counts come from one aggregate query per change, at most 300 ms server time, cached per normalised filter key.
  - The phone sheet's primary button reads "Show N roles".
  - Counts respect Free and pass access: locked roles count but stay masked.

**R4. Always-visible result summary.**
Above results, "N roles at M companies" plus removable chips for each active filter and the query, and a "Clear all" button. The city header count reflects the filters.
- Acceptance: chips close with a close control (not an arrow), are keyboard reachable and update the URL.

**R5. Indexable role and company pages.**
- `/jobs/{company-slug}/{role-slug}-{id}` and `/companies/{slug}` are prerendered to static HTML (at build, or written by the collector), with a canonical URL, a title of the form "{Role} at {Company}, {Area}, London · EzJobs", and JSON-LD: `JobPosting` (`datePosted`, `validThrough` = posted + 21 days, `hiringOrganization`, `jobLocation`, `employmentType` when stated, `baseSalary` only when posted) and `Organization`.
- A role page shows the free facts (R6) and the opening lines of the description. Locked companies follow the existing masking rules (the page does not exist publicly, or shows the masked "Company #N" form).
- A "Open in EzJobs" button opens `/map?company=…&role=…`.
- A role older than 21 days returns 410, or a page saying it closed with links to fresh similar roles. A sitemap is generated daily.
- Acceptance:
  - No serverless render per request (Vercel CPU budget).
  - The Google Rich Results test passes on a sample of 20 pages.
  - Nothing locked appears anywhere in the HTML.

**R6. Richer role detail (sheet and page).**
- Facts grid: location with its precision label, workplace, team, level, pay (with a conversion for non-GBP pay, labelled "about"), posted or spotted date, licensed sponsor with the caution, and the language asked for (when the posting names a language requirement).
- Lines: "One of {N} open roles at {Company}", and pay context ("Median posted pay for {title family} in London: £X, from N postings") shown only above a minimum sample.
- "Skills named in the posting" (up to 8, from a reviewed vocabulary).
- "Similar fresh roles" (6) and "More at {Company}" (6).
- For locked text, list the section headings still to read instead of shipping the hidden text.
- Acceptance:
  - Every fact has a source field and is hidden when unknown (never "Not stated" filler).
  - The language and skills extractors have fixture tests.

### P1: reasons to come back

**R7. Email alerts and Follow.**
- "Email me roles like this" saves the current query and filters as an alert, sending one email a day at a chosen time with only roles first seen since the last send, at most 20 per email.
- The dialog previews "N roles like this in the last 24 hours".
- Follow on a company sends an email when it posts a new role.
- Unsubscribe in one click, a list-unsubscribe header, alerts managed in the account menu.
- Acceptance:
  - Uses the configured Resend domain. Batched by the daily cron, inside the free tiers.
  - No email for empty days. Alerts need a confirmed account.
  - Needs sign-off, because delivery emails were previously declined (D2).

**R8. Hide ("Not for me").**
On every role card, swipe, sheet and list. Hidden roles leave lists, counts and the map's role cards. An Undo toast appears for 6 s, and a "Hidden" list sits in Saved so they can be restored. Stored as `ezjobs.hidden` for guests and in a table for accounts.
- Acceptance:
  - Hiding never touches application records.
  - The phone's left swipe stays "Keep for later"; Hide is a separate button.

**R9. Posted-pay salaries.**
`/salaries` (hub) and `/salaries/{title-family}/{city}`: quartiles, a histogram (middle half emphasised), pay by level, by area, the companies paying most (a minimum of 2 postings each), and the newest roles that state pay.
- Only posted pay, annualised from hourly or daily pay with the basis shown. "Not estimates" is stated.
- Minimum sample: 10 postings from at least 3 companies, otherwise "Not enough posted pay yet".
- On Free, locked companies appear as "Company #N".
- Acceptance: title-family mapping has tests for the false positives seen on RemJobs ("Production Manager", "Product Launch Manager").

**R10. Pay checker.**
Title family, city and your pay give a percentile among posted pay, the middle, and a range bar, with no account. The pay never leaves the device (the distribution is fetched by title and city).
- Acceptance: works with keyboard only; announces the result.

**R11. Weekly hiring report.**
`/reports/{city}/{week}` is generated each Monday from the fresh-role history:
- New roles, companies hiring, % remote or hybrid, % stating pay.
- The top 20 companies by new roles.
- Breakdowns by team and area, with their leaders.
- Licensed sponsors hiring.

The report is archived, has a share image, and is linked from the footer and the map's live line.
- Acceptance: numbers reproduce from SQL; no invented commentary.

**R12. Visa sponsor hubs.**
`/visa-sponsors/{city}` and `/visa-sponsors/{city}/{team}` list fresh roles at licensed sponsors, with register attribution (Open Government Licence) and the caution. They link to the map with `visa=1`.
- Acceptance: only confirmed matches (exact or trading name, or admin-approved).

### P2: reach

**R13. Resume match.** Parse the CV on the device (PDF, DOCX, text). For an open role, show requirements found and missing, and keywords to add. Free: 3 checks; passes: unlimited. The CV is never uploaded. Needs a decision on whether a model call is allowed (D4); `AGENTS.md` currently says search sends nothing to an AI service.

**R14. MCP server.** `https://www.ezjobs.company/mcp` with read-only `search_roles`, `get_company` and `search_companies` tools, OAuth with an EzJobs account, and the same redaction and limits as the proxy (Free: first 5 roles, open companies only). Every answer links back to EzJobs. It needs rate limits sized to the CPU budget.

**R15. Data-driven hubs.** For each public city: by team, by area (Shoreditch, King's Cross, Canary Wharf and so on), remote UK, entry level, internships, pay stated, sponsors. Each has stat tiles (open, this week, with pay, today) and the newest 12 roles. Prerendered daily, at most 60 internal links per page, linked from the existing guides.

**R16. Trust block.** On `/about` and `/pricing`: who runs EzJobs; where roles come from; "What EzJobs never does" (charge to apply, send offers, ask for bank details or ID, take card details: Stripe does); and an honest "Why pay?" answer. Real testimonials only.

**R17. Google sign-in.** Supabase OAuth with Google beside email and password, keeping the 6-character password rule. Account logic is otherwise unchanged.

### Explicitly out of scope

- Selling founder or employee personal emails or contacts (W14).
- Ad slots inside the product (W13).
- Shipping locked text or names to the browser (W8).
- Listing roles older than 21 days in discovery.
- Numbered pagination over large result sets.
- Empty Reviews tabs.
- Calling large employers "startups".

---

## 9. Decisions needed from the founder

| # | Decision | Why it needs you |
|---|---|---|
| D1 | Make `/` the workspace and move the story to `/about` (R1) | **Approved 6 December 2026.** `AGENTS.md` updated |
| D2 | Turn on alert and Follow emails (R7) | You declined delivery emails earlier; it adds a sending obligation (unsubscribe, sender reputation) |
| D3 | Where indexable pages are generated: at build, or by the collector writing static files (R5) | Affects deploy frequency and the Vercel CPU budget |
| D4 | Whether resume match may use a model call, or stays on-device keyword matching (R13) | `AGENTS.md` currently says no query is sent to an AI service |
| D5 | Order of P1 items | Suggested: R3 and R4, then R7 and R8, then R9 to R11 |

---

## 10. Suggested sequence

1. **Sprint 1:** R1, R2, R3 and R4 (straight to roles, a list view, facets with counts, a result summary). Measure the time to first role and the filter interaction cost.
2. **Sprint 2:** R6 and R8 (richer role detail, Hide), then R5 for roles and companies, with prerendering and sitemaps.
3. **Sprint 3:** R7 (alerts and Follow, after D2), R9 and R10 (posted-pay salaries and the checker).
4. **Sprint 4:** R11 and R12 (weekly report, sponsor hubs), then R15 and R16.
5. **Later:** R14 (MCP), R13 (resume match), R17 (Google sign-in).

---

## 11. Round two: deeper research (6 December 2026)

### 11.1 Corrections to round one

- Multi-select within a filter group works, and the rail has removable "Filtering by" chips with nested location (continent, then country, then city) [33]. Section 3.2 and W1 are corrected.
- The readability check is free with no account and runs on the device. W10 is withdrawn.
- D1 is approved: `/` becomes the workspace and the story moves to `/about`.

### 11.2 How their search works

- **One endpoint.** `/api/jobs` returns everything a results page needs in one response: `total`; `facets` (14 groups, counted disjunctively, so ticking Remote does not shrink the Workplace group's own counts); `rows` (15 per page, compact: skills as integer ids, the posting day as a number, `salary {min, max, currency}`); `hiring[]` (companies for the side card); `page {pageSize, pages, tier}`; `generatedAt`; and a `version`. It is served from a prebuilt snapshot index, takes about 350 ms and is not cached at the edge.
- `workplace` is "unknown" on a large share of rows, so their Remote, Hybrid and Onsite counts undercount.
- `/api/window-numbers` gives counts personalised to the visitor's country, and `/api/tools/pay-check?title=&cc=` is an open JSON API behind the pay checker.
- Logos come from `logos.remjobs.works/<domain>.png`; a 404 falls back to an initial, as ours does.
- **For EzJobs:** our city catalogue is small enough to count facets in the browser. London's map payload is 1,413 roles at 317 companies (321 KB). Counting facets there costs no server CPU, which matters on the Vercel Hobby budget, and gives instant counts as the person ticks.

### 11.3 Pages round one missed

- **Empty state** [34]: "No jobs match" with one Clear filters button. It offers no nearest relaxation such as "remove Hybrid for 12 more".
- **New jobs** [35]: `/jobs/new`, rebuilt every 2 hours.
- **City hub** [36]: London shows 19,221 open roles, 2,976 this week, 3,107 with pay and 1,076 remote. Recruiters appear under "hiring now", and cruise ship roles are placed in London.
- **Localised hubs** [37]: 49 languages with locale number formatting, but no hreflang, so search engines may treat them as duplicates.
- **English-speaking jobs**: 6,332 roles in 15 countries, found from the posting's language and the absence of a local language requirement. Internships are grouped by season and new-grad roles by year.
- **Company page** [38]: tagline, accelerator batch, industry, B2B or B2C, and the countries it hires remotely in. Roles from August were still listed. The startup directory's remote data was last read on 20 October.
- **Company salaries** [39]: the lowest, middle and highest posted pay in the company's main currency (other currencies listed apart), with range bars by team, level and title.
- **Role page** [48][49]:
  - A cross-link card ("See 161 more product manager jobs with visa sponsorship in the United Kingdom").
  - Two stat tiles: companies hiring this family, and top pay ("£143.4k+, top 10% of 82 postings").
  - Similar roles open now.
  - A locked founder card.
  - A blurred teaser with "Read the whole role and apply" offering Unlock, Create a free account or I have an account.
  - "Not the one for you?" links back out.
- **Resume tools** [40][41][42][43]:
  - The readability check runs 10 tests on the device: clean characters, words in one piece, email, phone, experience, education and skills headings, dates on roles, measurable results and length.
  - The result reads "9 of 10 checks passed" and leads with the one thing to fix.
  - It then lists "Open jobs that fit your resume", from the job titles the resume names, with "Email me new product manager jobs", then invites a match against a real job.
  - **Skills by role pages** ("We read 702 data analyst postings from 543 companies") show the share of postings naming each skill, tool, people skill and qualification, and the years of experience asked for. They add example lines labelled as being about made-up people.
- **Checkout** [44]: the chosen pass carries into a two-step dialog ("Step 1 of 2: Your account, then payment") with Google or email and password (8 characters).
- **Map depth** [45][46][47]:
  - A region switcher with counts (World 335,090, Europe 94,421 and so on).
  - City cards with photos.
  - London says "4,329 startups, 735 on the map", "3,594 more in London, office not on the map yet" (locked) and "Location not available, 4,331 companies".
  - At street level the panel becomes "Companies in view", a list kept in step with the viewport. Count circles still dominate the map at street level.
- **Feedback** has a topic picker ("Every answer is read by the founder"). **Contact** routes account, payment, wrong-listing, founder-removal (72 hours) and missing-company requests to one address. **404** reads "This page isn't here." with Back to home.
- **Privacy:** listed founders' work emails are "checked by asking the company's mail server whether the address exists". This confirms the W14 risk; EzJobs must not copy it.
- **Blog:** dated, data-led posts generated from their index ("609 part-time remote jobs … open worldwide on 5 December 2026").

### 11.4 Discovery and SEO

- **robots.txt:** disallows every facet query parameter; blocks AI training crawlers from `/job/` and `/company/` while allowing search and user-initiated bots; sets a 10 second crawl delay; lists 5 sitemap indexes.
- **Sitemaps:** 131 children (city by title ×60, language ×49, remote titles ×8, remote cities ×8, companies, salaries, hubs with 1,690 URLs, job hubs with 13,439 URLs, blog 13). Individual roles are not in the sitemaps, and the job sitemap took 110 s to generate.
- **`llms.txt` (44 KB) and `llms-full.txt`:** every URL pattern, coverage figures, how remote is read (Greenhouse, Lever and Ashby only), sources, free versus paid, tools, the MCP server and articles. Blog posts also have markdown versions.
- **Structured data:** FAQPage, Occupation, CollectionPage, BlogPosting and ItemList. Role pages carry only WebPage and BreadcrumbList, with **no JobPosting**, so they miss Google for Jobs. The full description is in the HTML for everyone, sent with `cache-control: private, no-store`.
- Titles carry live counts and the month. Pages too thin to be useful return 404.
- **Analytics:** Microsoft Clarity, GA4, a self-hosted endpoint and a hackathon traffic beacon.
- A web search found no public coverage of RemJobs' founders or growth.

### 11.5 Volume, the gap that matters most

The EzJobs pulse read at 00:46 UTC on 6 December showed 1,413 fresh London roles (21 days) at 317 companies and 93 Manchester roles at 17 companies. RemJobs' London hub shows 2,976 roles in the last 7 days: about 425 a day against our 67. Their figure includes recruiters, duplicates and misplaced roles, but the difference is still several times over. A cleaner interface will not close a coverage gap of that size. The board finder, sponsor-led discovery and new providers need a measured target (R18).

The pulse's "posted today" read 2 because the day was 46 minutes old. Counts that go in titles and headlines should use the last 24 hours, not the calendar day.

### 11.6 Requirements added in round two

**R18. Coverage target (P0, parallel track).** Grow fresh London roles from 1,413 towards 4,000 in 21 days by widening the board finder (more providers, the remaining sponsor register, startup directories we can read lawfully) and adding portals already found as suggestions. Measure weekly in Admin.
- Acceptance: a weekly coverage line in Admin (fresh roles, companies, boards, share by provider) and a written list of the providers added.
- Rule: no recruiters, no duplicates. A role appears once, at its real place.

**R19. Free resume readability check, on the device (P2).** It replaces the account-first idea in R13 for the first step. The same 10 tests as RemJobs, run in the browser with no upload and no AI service, followed by "Roles that fit your resume" from the titles it names. An alert offer follows (R7).
- Acceptance: the file never leaves the device (a network check shows no request carrying it), and the result names the one thing to fix first.

**R20. Results follow the map (P1).** An "Only what's in view" switch in the results panel keeps the list in step with the map viewport, and the count reads "N roles in view". Off by default.
- Acceptance: panning updates the list within one animation frame budget (no more than 16 ms for scripting) for London.

**R21. Skills by role pages (P2, with R5 and R15).** For each title family and city with at least 30 fresh postings: the share naming each skill and tool, and the years asked for. Pages are prerendered from our own postings, dated, and say how many postings were read.
- Acceptance: no page with fewer than 30 postings is published, and every share is recomputable from the stored roles.

**Amendments:**
- R3: counts are computed in the browser from the loaded catalogue, disjunctively.
- R4: the empty state offers the single filter whose removal brings back the most roles ("Remove Hybrid for 12 more"), plus Clear filters.
- R5: add `/llms.txt`, and JobPosting JSON-LD only for open, unlocked facts.
- R6: add a cross-link card and two stat tiles (companies hiring this family; where the role's posted pay sits among posted pay). Every figure must be computed from our data, never estimated.

### 11.7 Not tested

- Free-account flows (Save, alerts, the first part of descriptions, the match check): they need an account, which needs your go-ahead.
- Paid views.
- Phone views of role and company pages in round two: the window resize did not change the page's viewport. Round one's phone screenshots [28][29][30] stand.

---

## Screenshot index

| # | File | Shows |
|---|---|---|
| 01 | `01-home-jobs-board.jpg` | Home is the job board: filter rail, header card, Featured row, role grid |
| 02 | `02-job-cards.jpg` | Role card anatomy, Save and Hide, green pay tag |
| 03 | `03-pagination-and-browse-links.jpg` | Numbered pagination and the SEO link hub |
| 04 | `04-filters-remote-facets.jpg` | Live facet counts after choosing Remote |
| 05 | `05-job-detail-top.jpg` | Role page top: cross-sell, stat tiles, sticky Apply card |
| 06 | `06-job-detail-facts-visa-salary.jpg` | Facts grid, pay context, visa register sentence, skills |
| 07 | `07-job-detail-paywall-blur.jpg` | Blurred description gate |
| 08 | `08-company-page.jpg` | Company page: tabs, Follow, sponsor badge, summary |
| 09 | `09-companies-index.jpg` | Companies index with filters and sort |
| 10 | `10-salaries-hub.jpg` | Salaries hub |
| 11 | `11-salary-title-country.jpg` | Product manager pay in the UK: quartiles |
| 12 | `12-salary-top-payers-gated.jpg` | Histogram and top payers behind a free account |
| 13 | `13-map-globe.jpg` | Map globe with city photo bubbles |
| 14 | `14-map-london.jpg` | London: count circles, logo pins, locked place labels |
| 15 | `15-map-company-panel.jpg` | Company panel: founders locked, no roles |
| 16 | `16-map-cluster-zoom.jpg` | Cluster zoom and the viewport list |
| 17 | `17-tools-hub.jpg` | Tools hub, "What do you need to do?" |
| 18 | `18-resume-checker-gate.jpg` | Resume checker requires an account |
| 19 | `19-salary-checker-result.jpg` | Salary checker result |
| 20 | `20-pricing.jpg` | Pricing |
| 21 | `21-mcp-server.jpg` | MCP server page |
| 22 | `22-visa-sponsorship-hub.jpg` | Visa sponsorship hub (UK and NL) |
| 23 | `23-weekly-hiring-report.jpg` | Weekly startup hiring report |
| 24 | `24-save-requires-signin.jpg` | Save needs an account |
| 25 | `25-job-alert-dialog.jpg` | Job alert dialog with a live preview count |
| 26 | `26-job-detail-language-currency.jpg` | Language asked for and converted pay |
| 27 | `27-sign-in-modal.jpg` | Sign-in modal with Google |
| 28 | `28-mobile-board.jpg` | Phone: board and the floating Filters pill |
| 29 | `29-mobile-filters-sheet.jpg` | Phone: filter sheet with "Show N jobs" |
| 30 | `30-mobile-map.jpg` | Phone: map with the filter bar wrapping |
| 31 | `31-remote-jobs-hub.jpg` | Remote jobs hub with stat tiles |
| 32 | `32-startup-directory.jpg` | Startup directory |
| 33 | `33-filter-chips-nested-location.jpg` | "Filtering by" chips and nested continent, country and city filters |
| 34 | `34-empty-state.jpg` | Empty state: "No jobs match" and Clear filters |
| 35 | `35-new-jobs-page.jpg` | New jobs page, rebuilt every 2 hours |
| 36 | `36-london-hub.jpg` | London hub with weekly, pay and remote counts |
| 37 | `37-localised-page-de.jpg` | A German localised hub page |
| 38 | `38-company-page.jpg` | Company page with tagline, batch and remote countries |
| 39 | `39-company-salaries-by-team.jpg` | Company salaries tab: posted pay by team, level and title |
| 40 | `40-ats-checker-landing.jpg` | Resume checker landing with a sample report |
| 41 | `41-ats-readability-result.jpg` | Readability result for a made-up resume: 9 of 10 checks |
| 42 | `42-ats-result-matching-jobs.jpg` | After the check: jobs that fit the resume and an alert offer |
| 43 | `43-resume-skills-data-analyst.jpg` | Skills by role page built from 702 postings |
| 44 | `44-checkout-account-step.jpg` | Checkout step 1 of 2: account, then payment |
| 45 | `45-map-region-switcher.jpg` | Map region switcher with counts |
| 46 | `46-map-london-city.jpg` | Map city view of London with "not on the map" counts |
| 47 | `47-map-street-level.jpg` | Street level: "Companies in view" list beside count circles |
| 48 | `48-role-page-pay-context.jpg` | Role page: cross-link card, stat tiles, similar roles, founder card |
| 49 | `49-role-page-teaser-gate.jpg` | Role page: blurred teaser and the "Read the whole role and apply" gate |
