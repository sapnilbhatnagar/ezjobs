# EzJobs design system

## 1 January 2027 · Company list when pins fail

If the map request fails with no pins available, show employers from matching jobs with an office in the requested city. Keep the same distance filters and group offices by employer. Explain the source alongside Retry map. Leave the pins unchanged and restore the map results once the request succeeds.

## 1 January 2027 · Visitor dates and consent

Show the two daily visitor counts with their UTC dates and the exact time PostHog measured them. Keep the last result visible if a refresh fails and mark it as the last report. The latest visitor event has its own timestamp. A completed report with no activity can show zero. Missing data stays unavailable.

The consent prompt and privacy notice name PostHog. Accept and reject remain equally accessible in the app and static guides.

## 30 December 2026 · Map search feedback

The map list follows its selected data source. Loading pins and loading jobs can finish at different times. Keep existing results visible during refresh. Show search guidance while a first read is pending and a Directory link if it fails. Offer a reset only after a completed empty search. Show the end of the list only after displaying results.

The default London list can show job previews from the public browse cache even when the map pins and wider index are unavailable. Show only the count that the responding sources support. Keep the map retry available.

On the worldwide map, preserve the typed search and open selection when additional towns load. Reset the search when the visitor changes location. Let both sources report their countries before dropping an unknown country filter.

Admin uses the same pin and payments icons in navigation and the operational cards. The database card reports the space available for new catalogue jobs separately from the plan size.

Page availability shows seven UTC dates for the Directory and vacancy pages alongside verified Bingbot and Googlebot requests across www. Each search channel shows its own current-day failures. Distinguish missing counts from days with no observed requests.

## 30 December 2026 · Public vacancy previews

Selected free vacancies from the wider index use one canonical `/job/` address across Directory cards, structured links and sitemaps. Keep original `/role/` links working for bookmarks and the app. Show the employer excerpt under Job preview, link to the employer for the full description and application, and keep relevant collections alongside it. These pages use WebPage markup. Reserve JobPosting for qualifying full catalogue adverts.

## 30 December 2026 · International search

The revised Directory pages put geographic eligibility, free previews, pass access and one relevant guide above the job cards. National role lists keep their relevance order and include every published role. Admin separates tagged and referred traffic by service from verified crawler counts.

## 30 December 2026 · Locked previews

Show the employer application link and full description as the benefits. Explain that the full text can be on the employer’s site. Keep the weekly price and auto-renewal terms together above the action. On the map these stay visible while the preview scrolls. Selecting the action opens the choice of passes. Free applications keep their direct employer link.

## 30 December 2026 · Map landing

Open the worldwide map immediately on the homepage. Put Job Maps before Job List in the shared header, compact menu and guide navigation. Preserve direct list searches and use `/?list=1` when no filters are selected. Do not interrupt visitors with a view chooser.

## 27 December 2026 · Collection search results

On the trial pages, lead with the employer, or the number of jobs and their location or discipline. Use the second part of the title for an opening, employer or remote count. The introduction and description share the same dated postings, work arrangements and named employers or locations. Exclude Spotted roles from the seven-day posting count.

Keep the original heading, canonical link, list order and controls. A remote link on a worldwide role list opens that role alone. The London HR link explicitly covers sponsorship across all roles. Keep small subsets out of the sitemap under the usual thresholds.

On an employer list, “Filter these jobs” keeps the specific employer, all industries and the Directory’s 21 days. Carry the selected country, remote setting or internship filter into the Job List. A visit to the Job List without filters still opens on 45 days of tech roles.

## 27 December 2026 · Admin traffic

Keep each Bing count beside its reporting dates. Distinguish a measured zero from a missing report. Put the index change alongside the current count and show the earlier date. The Cloudflare table counts requests, including HTTP 402 failures. Keep referred requests separate from consented visitor IDs.

Pair visitors and page views for today, yesterday, seven days and fourteen days. Label the partial day and the Admin exclusion. Show preview and employer link activity with both event totals and distinct visitor IDs. Offer the daily report in PostHog EU when the Worker has no read access.

## 27 December 2026 · Billing history

Keep the Stripe check on Admin Payments. Compare receipts that Fabric can retrieve and show unavailable reads separately from discrepancies. Preserve historical receipts in payment totals. Existing subscribers and people with a scheduled pass use the EzJobs customer portal to manage it.

## 27 December 2026 · Public routing

Cloudflare serves the same static documents and application shell on www.ezjobs.company. Keep the noindex headers on private routes, preserve existing image aliases, and keep the four specific job and MCP routes separate from the site Worker. Requests to the bare domain retain their path and query on the way to www. No product layout changes.

For a job missing from the index, the index Worker asks the site Worker using only the public job path. A confirmed unavailable job returns 404 with noindex. A temporary failure keeps the original address and gives crawlers a retry time. Bing reads publication dates from the same site Worker.

## 26 December 2026 · Employer evidence and search readers

Use the existing reading column, table regions, contents links and download link for the English-language study. Give each table row and column headers. Name and date the download and show the calculation beside the table. Use the existing list summary and first-page questions to distinguish advert language, work requirements and hiring location. Break down search, user and training failures in the existing service report sentence. Preserve the navigation, layout, colours and controls.

## 26 December 2026 · Search and application guidance

Keep Job List, Map and Auto Apply on their existing layouts and controls. Use the existing search explanation, partial results notice and retry action. Show up to ten literal overlaps in the existing CV text, with shared technical terms and phrases first. Guide examples use ordinary links in the reading column. Add one relevant link to the first directory page’s existing summary. Keep the job count and action visible and omit the extra link from pagination.

## 26 December 2026 · Remote job checklist

Keep location, training, travel and hours in the same order online and on paper. The online guide offers one keyboard radio group per question. Put conflicts ahead of unknowns in suggested questions and return focus to the first group on reset. With scripts off, keep the questions, worked example and printable comparison available. The one-page PDF has separate columns for two jobs, space for the employer’s wording and a decision for each.

## 26 December 2026 · Auto Apply and Bing delivery

On /auto-apply the CV and job sit side by side above the review form. Either can come first. Keep the native file input keyboard accessible over the drop area. Show a chosen role in place of the results with Change role. Keep separate controls for removing or replacing the CV. Show one employer’s questions and identify the submission destination. Preserve shared navigation, parchment, white surfaces and night colours.

## 25 December 2026 · Availability reporting

The existing admin search activity table now has a seven-day availability table beneath it. Show failed GET requests out of total observed requests by UTC date for directory pages, vacancies and verified Bingbot across the site. Treat a missing sample separately from zero failures. Keep crawl traffic, referrals and Bing’s dated index count distinct.

## 25 December 2026 · Public list snapshots

Pre-rendered lists use the same collection renderer, headings, links, date, structured data and canonical URL as live HTML. Only anonymous requests for the clean list address qualify. Job details, personalized requests, link attribution, reports, pagination and sitemap files stay live. A missing, incompatible or expired copy falls through to the existing renderer. Never turn a temporary failure into a successful empty listing.

## 25 December 2026 · Temporary directory failures

Retain the requested page address and a retry link on temporary errors. For a catalogue job, also offer to open the same ID in Job List. Keep the ordinary access checks. A closed role still offers a search for current work. Neither notice counts as an application or preview.

## 25 December 2026 · Research for reuse

Keep the original study date and denominator with each figure. The UK work pattern study presents the four counts, shares, methodology and limitations beside an accessible chart and a CSV. The citation remains selectable when scripts are unavailable.

## 25 December 2026 · Guides and Bing reporting

The guide directory groups related searches. Keep a direct answer, named source, published date and any revision date visible in the initial HTML. Section and question links work without the app, and a question link opens the answer when scripts are available. Link similar job titles and use examples to distinguish the work. The same public URLs appear in the homepage footer and the assistant directory.

The Bing report separates pages held, pages opened, errors, HTTP status groups and robots exclusions. Preserve zeros and leave unavailable figures labelled. Counts can overlap.

## 25 December 2026 · Auto Apply

Job List, Job Maps, Job Tracker, Auto Apply and Directory appear in that order in both navigation menus, including Guides. Keep the role chooser beside the CV form. People can start on either side. On screen, distinguish direct submission through a verified Recruitee form from finishing on an employer’s site. Preserve contact edits while choosing the role and clear role-specific answers when the employer changes.

## 25 December 2026 · Applying from job details and reading search results in Admin

Header gaps shrink before the menu switches at 1200 pixels, so the account button stays inside the laptop window.

Top pick opens CV preparation for an accessible open role. People can also start from the button below priority. Reading a file, saving a role and opening an employer site leave submission to the applicant. Show the selected employer and role, editable contact fields and any supported screening questions before Send application. Offer the original employer link throughout. For Lever and Greenhouse the optional Chrome extension fills a form for review on the portal.

Admin shows visitor and Google reports together on laptops. Search indexing puts the date beside each engine’s count and separates submissions, failures and waiting pages. Unavailable readings remain distinct from zero. The parchment or night choice stays in the browser.

## 24 December 2026 · Weekly job emails and the lifetime tile

The email button sits beside Saved in the Job List toolbar and keeps its place while it loads. Once on, it reads "Weekly email is on" and one line under the toolbar says how to stop it. A guest creates an account first and returns to the same search, where the email is switched on. Your data in the account menu lists the searches someone follows. The lifetime pass is one full-width tile under the three passes.

## 23 December 2026 · Where EzJobs is listed

One pill at the top of the Job List reads "Featured in" with the logos and names of the sites that have a page about EzJobs. The founder wants names only: no "and soon", one line at every width, logos alone below 1440 pixels, and no links out, because the product is new. ScrollLaunch, Nick Launches and FoundrList are links, which the founder agreed to, because they ask for one in return. It replaces the "Job board" line, and the footer does not repeat it. "Live, checked" stands on the right, under Explore on map. Logos keep their own colours in both themes at 16 pixels. These are the real logos, so the rule about arrow logos does not apply to them.

## 23 December 2026 · One top bar and a shorter profile menu

The guide pages carry the product's own top bar: same places, order, fonts, sizes and controls, in plain HTML so they stay fast. scripts/seo/guideHeader.ts writes it and src/guideHeader.ts makes theme, sound, colour and account work with the choices saved in the app. A change to ProductControls needs the same change there, and a test compares the order. A member's account opens in the app at /#account. Job pages show a plain version of the same bar until the app has loaded, and "Page not found" keeps it (public/directory.css, server/discovery.ts).

The profile menu holds the email, the avatar, the plan and four or five short rows. No sentences, and nothing the top bar already offers. The plan is one line: free with See passes, a pass with days left, renewal date and Manage billing, or the administrator's switch. Keyboard shortcuts appear only on the map, where they work.

## 23 December 2026 · Tech first, six months and footer groups

Job List and the map open on "Tech and startup jobs worldwide". A two-part switch beside the heading reads "Tech and startups" and "All industries", each with its count, and the heading becomes "Jobs worldwide" for the second. An empty tech search offers "Show N roles in all industries".

The date filter starts with "Last 6 months" above "Last 45 days", which stays the default. When six months hold more, a plain text button on its own line under the count reads "Show N roles from the last 6 months". The same button closes the list and stands in the empty state. The line keeps its height when there is nothing to offer, so the search box does not move.

Lists in the Directory show their technology version as a chip beside "Filter these jobs". The homepage footer has ten groups in two rows of five and starts with "Tech jobs". Each link needs at least 80 jobs when it is added.

## 22 December 2026 · Google Search Console OAuth

In Admin, Google Search shows the dates covered and the last successful sync. Offer Connect Google Search Console if disconnected, or Reconnect on access failure. Keep the last known results visible with their date when a refresh fails.

## 24 December 2026 · Admin channel pages

A channel page starts with counts from the server, which cover everyone: people who came, pages opened for a person, read for search, read for training. The figures of visitors who accepted analytics follow under their own title. Days before counting began are left out, never shown as zero.

## 22 December 2026 · Admin visitor and search reports

Admin Overview leads with visitor totals and a separate Google Search panel. Visitor windows include today in UTC. The last event, the Google performance period and the indexing snapshot each have their own date. A failed read or missing permission must be visible even when a saved report is available.

## 22 December 2026 · Light and dark themes

The product has the Admin portal's two themes. A sun and moon button sits between the colour and sound controls, and the choice is remembered. Light is the default and is unchanged. Dark uses the Admin night values: #191816 page, #23221f surfaces, #393731 lines, #f2eee7 text and #c4a574 gold with dark labels. Other colours keep their hue and move to a night lightness, with tests for readable contrast. The city map keeps its light ground under dark panels.

## 21 December 2026 · Shared icon

Use the gold dots in /ezjobs-mark.svg for the site, admin, graphics, and scalable favicon. The 32 px PNG and ICO support browser icons. Apple uses its 180 px touch icon. The manifest uses 192 px and 512 px app icons. The 512 px version also appears in structured data.

## 22 December 2026 · City labels on the world map

At world zoom a city with at least an eighth of the largest city's roles keeps its name, largest first. A country without such a city shows its own name and total, and opens that country. Everything else is a dot. Closer in, cities take over from country names. One country opens on its main cities. Where neighbours are close the label moves outward to a free spot with a thin gold line to its true point. Lines never cross each other or pass through another city. Smaller cities show a dot and gain a label as the map zooms.

## 21 December 2026 · Job Maps and hiring comparisons

The world view shows cities ranked by jobs or employers. City pin numbers count grouped employers. Each click zooms closer until named employers separate. Shift-click opens the ranked list immediately. Keep the gold world grid and project finer lines from the bounds at street scale. Give a mapped job its own title and employer above the pin, identify approximate locations and return to the previous view on dismissal. The right-hand reading panel keeps the city, filters and map visible. Find jobs searches the current market. Job cards give a date, workplace and salary when available, plus access status.

Directory pages use a dated employer summary and a comparison of up to eight city or team collections. Display the counting method beside the summary. Count first-seen dates separately from verified posting dates.

## 21 December 2026 · First list and refresh

Start the public first page with the document, including fixed London, UK, Germany and Netherlands links. Start Job List code and styles on the home route while the shell downloads. Let the list appear before optional freshness checks. Preserve the current rows on quiet updates, hold updates while a role is open and honour manual refresh. Only redacted public previews can use a saved copy. Keep personal and filtered responses separate.

## Reddit invitations · 21 December 2026

Admin Marketing links to /admin#reddit for private thread replies, rules review, editable copy and comment permalinks. The signed-in Reddit screen shows the last Agent37 scan in UTC, candidates and new drafts. An unavailable feed or a scan over nine hours old is flagged separately from website traffic. Queue one suggestion per invitation via scripts/seo/editorial.ts with id thread-POSTID. Open the thread before approving and check community rules. Commercial API access is pending, with zero budget. No automated Reddit reads or publishing.

## 21 December 2026 · Daily marketing approvals

Admin Marketing opens on Needs review. Each suggestion pairs the audience and rationale with a source, a draft and optional dated artwork. Approval opens the destination. Publication requires a separate recorded link. The queue supports editing, skipping, reopening and cross-device decisions. The previous editor remains available for existing local drafts. Social graphics combine a choice of three original illustrations with the shared dotted mark and type, with numbers rendered from the same snapshot as the draft.

## 21 December 2026 · Marketing and search visibility

Marketing sits under Acquisition. A two-column editor pairs editable copy and a separate optional tracking link with community guidance and a local follow-up record. The Google and Bing panels separate URL inspection from consented referral metrics. The study includes a labelled table and a downloadable 1200 by 630 chart in the existing gold and parchment palette.

## 21 December 2026 · Canary Wharf skyline

The Job Maps intro crops the shared level Canary Wharf artwork to the sidebar. Directory fades the header surface towards the skyline. Admin keeps the same artwork in parchment and night themes. Reduced transparency hides the illustration.

## 21 December 2026 · UK discovery shortlist

Admin Growth shows the UK subset of qualifying titles next to employer review leads when available. A zero or legacy missing value leaves the existing view intact. These remain private review candidates and never contribute to the published job count.

## 21 December 2026 · UK employer review and first visit

On first direct Job List entry, offer Job List and Job Maps with illustrated previews, the worldwide total for the current default date window and a short Job Tracker explanation. The native dialog uses the existing catalogue result. Dismissal, Escape and choosing List focus search. Save dismissal locally. Respect searches, shared links, returns and changes of view. Job List and standalone Tracker List and Board use a faint, level Canary Wharf SVG. Hide it for reduced transparency. Keep the map unobstructed.

## 20 December 2026 · Date posted

Job List and both Job Maps views share Last hour, 24 hours, 3, 7, 14, 21, 30 and 45 days. Default and reset are 45. Date choices travel in the URL, with posted=hour for an hour and no parameter for the default. Keep Spotted distinct from employer dates. Directory collections remain on 21 days.

## 20 December 2026 · Public search entry points

Job List, Map and Pricing supply useful direct HTML and matching metadata before the interactive product loads. Directory collection summaries explain employer counts, Posted, Spotted and free application access using actual matching rows. Job links preserve country or regional scope and prefer relevant suggestions. Admin distinguishes Claude and ChatGPT referrals and maintains attribution evidence.


## 20 December 2026 · Search page reporting

Admin Search pages pairs landing activity with the existing seven collection checks. Only active landing URLs appear. Keep Google or Bing and AI visitor counts separate from preview events and checkout starts. Explain the date of individual guide attribution, consent and staff activity. Missing access and failed reads must remain distinguishable from a quiet window.


## 20 December 2026 · About and video behaviour

About shares the compact navigation, gold mark, readable white surfaces and desktop typography. The first panel pairs the employer-source explanation with Job Maps, Job List and Job Tracker tours. Load only the selected poster. One native player starts on request, pauses offscreen and resets on a new choice. Preserve written steps, focus on retry, role-date definitions, free application limits and renewal language. Static visitors can read the article and open each film without running JavaScript. Use the smaller town illustration for the app backdrop.


## 20 December 2026 · Offline world overview and focused map links

The first coastline is a local Web Mercator rendering of Natural Earth public-domain 1:110m land. Gold city links use verified atlas coordinates. MapLibre starts on this same base and adds OpenFreeMap street detail only at close zoom. Keep the city list and filters available on WebGL or tile failures. Local map links open at the requested location without an automatic globe flight. Shared tooltips support keyboard focus and Escape. The London guides lead to London results and distinguish licensed employers from confirmed sponsorship.


## 20 December 2026 · Keyboard location selection

Focus the city or country search field when its dialog opens. A single matching country group or city can be selected with Enter. Leave ambiguous searches available for manual selection, protect text composition and return focus to the original control. Support UK and USA in both search surfaces. Explain when a country has regional listings without city pins.


## 20 December 2026 · Faster desktop screens and clearer controls

Keep the admin typography, warm paper, gold dotted mark and shared product navigation. Job List preserves readable results after failed reloads or pagination, returns keyboard focus to the originating role, and explains that minimum salary is compared in the listed currency. Location filters distinguish countries, cities and roles without a city pin. On Job Maps the employer list is usable while the vector engine loads. Keep one city cover, use small country flags for rows and retain supported search filters on the way to Job List.

Tracker opens directly in a standalone List or Board. Limit the initial List to 40 rows and the Board to ten cards per stage with explicit continuation. Show stage summaries once and keep stage hints in empty columns. Guest examples are labelled. The Directory links to available country, city, team and working arrangement sections above its cards. Guides keep the same navigation order and optional analytics controls without the full application. About searches worldwide and shows individual city figures without adding overlapping city totals.


## 20 December 2026 · Parchment desktop and gold brand

Use the admin paper theme across the desktop product. Pair the gold dotted mark with Newsreader, Texturina headings and Geist controls. Keep the four primary destinations in order, white reading areas, muted parchment surfaces, visible keyboard focus and explicit workspace colour choices. New visitors get a compact list. Keep Tracker List and Board independent of the map.

The atlas switches between globe and flat projection, ink and paper and counts of jobs or employers. Read the same aggregates in each view. On zoom, separate crowded markers or offer a picker at maximum zoom. Never infer distance from a city centroid. Country and regional results remain browsable without office pins.

The account menu offers six original faceted adult portraits in one 36 KB WebP. Members store a portrait ID in existing profile metadata. Guests use local storage. Reset is separate. Keep existing saved icons until the user changes them.


## 20 December 2026 · Unpinned employer registration

An approved employer can enter the normal lease and confirmation system without any office. Verify one new identity and a bounded set of exact location labels. The operator-only transaction uses the same portal generation, alias checks and storage and scheduling limits as the city-based path. It creates no job, pin, city or office. Separate new employer review from additions to active boards.


## 20 December 2026 · Country markets without a placeholder city

A country with eligible regional roles and no enabled city has one country scope in the picker and Directory. It has no coordinates, currency default or inferred workplace. Only actual cities can enter the map and saved city registry. The atlas counts each active country once and directs users to Hiring now when there are jobs without city pins. The country disappears from the picker when no eligible roles remain.


## 20 December 2026 · Country eligibility

A region used to disambiguate a city cannot by itself establish countrywide eligibility. Keep original labels for approved regional listings. A multi-country label can currently be attributed to one reviewed country only. Do not duplicate the vacancy or give it an office.


## 20 December 2026 · Directory consistency

Build all Directory pages and sitemap partitions from one validated snapshot per load. If the generation changes during pagination, discard partial results and use the original live read. Recheck freshness when building pages. Job detail and billing still use their direct paths.


## 20 December 2026 · Listings without offices

Keep the employer's location label on the job, including regional or national eligibility. An approved unpinned result counts once in worldwide and country totals. Never include it in a city, mapped-office filter or area search. Saved roles retain their source identity. Avoid inferred addresses in structured data. Exclude speculative openings and installation work while preserving data pipeline and IT roles.


## 20 December 2026 · Repeated openings

Job List, Job Maps and Directory show one entry when the same board repeats a listing with identical text, terms and location. Keep the original links and Tracker records usable. Different locations and descriptions stay separate.

## 20 December 2026 · Staged market visibility

Keep city-only locations approximate. A staged office can collect named roles without taking over a national posting from a public office. After publication, Job List can include national matches alongside local results. City Directory pages count the location-specific listings. Never sum city totals for the worldwide count.

## 20 December 2026 · Scheduled feeds and employer icons

Admin Operations shows the primary collector, dispatch totals and last checked Edge delivery in the existing Scheduler card. Board failures stay separate. Job cards load employer icons anonymously from the public cache, then try the original endpoint if needed. The initial, dark-logo backing and layout dimensions are unchanged.

## 19 December 2026 · Standalone Tracker and admin filters

Job List, Job Maps and Job Tracker use the same jl-top header, Brand and ProductControls. Tracker has a neutral canvas and solid working panels. The application map appears only on explicit selection.

## 19 December 2026 · Admin report loading and catalogue checks

The selected admin report loads once on opening. Background refreshes run only while visible, at most once per 15 minutes per report. A timed-out growth request offers Retry. Keep recent successful data visible on refresh failure.

## 19 December 2026 · Professional roles across all industries

Public eligibility applies the same professional role flag to list, map, geographic counts and Directory. Saved and tracked roles retain their history. The employer discovery section uses qualifying titles across industries and reports provider throttling. Public job counts stay separate from private review data.

## 19 December 2026 · Rotating technical employer discovery

The worldwide collection card shows the latest completed employer discovery sample separately from enabled source refresh. Each example names a board token, a sample role and distinct qualifying technical titles. Use the discovery timestamp separately from the index timestamp.

## 19 December 2026 · Worldwide index and quality correction

Admin Growth distinguishes the private worldwide collection snapshot from public fresh roles. The snapshot shows source coverage, raw postings, possible repeats, candidate count, unresolved country count and its own timestamp. The absence of a country match never creates a fabricated pin or worldwide remote eligibility.

## 19 December 2026 · Reviewed board expansion and sitemap verification

Job List, Job Maps and Directory share eligibility. Count a provider job once across city links. A map pin from a board location is approximate. Exclude Manhattan Beach, Brooklyn Park and Brooklyn Center from New York borough matches. Manhattan Beach belongs to the Los Angeles area. Source screening totals never enter customer-facing counts. The public Directory stays fourth after Job Tracker.

## 19 December 2026 · Directory follows Job Tracker

Use Job List, Job Maps, Job Tracker, Directory in this order across workspace tabs, the overflow menu, server-rendered Directory navigation and guide footer. Preserve tracker count, active route, focus prefetch and keyboard operation. Directory stays public at `/jobs`.

## 19 December 2026 · Free storage recovery and six verified boards

Overview and Operations display the PostgreSQL footprint in decimal MB against the 500 MB plan. The remaining amount refers to the internal 450 MB threshold for pausing expansion. At or above that threshold the overview flags attention. The monitor uses its existing authorised health response.

## 19 December 2026 · City and employer map, dotted identity and regional feed screening

The shared mark is a 3 by 3 grid on midnight with a rising cyan diagonal. Regenerate from scripts/brand/icons.mjs. The world map uses a light basemap, compact search and filters, city photographs, employer clusters and a white role panel. Country-wide roles stay in counts and lists without street pins. YC uses a reviewed subset. The local workspace remains available separately. City photography sources are listed in docs/market-photos.md.

## 19 December 2026 · Worldwide map and job search

The shared product header now sits above a ranked city sidebar and worldwide map. Labels collapse to dots when crowded. The list remains keyboard accessible and usable if WebGL fails. City links lead to the local workplace view. Job List combines search and location, keeps facets on the left and reuses the same role preview and actions at both densities. Hide unfiltered city totals while refining results.

## 19 December 2026 · Remote teams and hybrid cities

Discovery links pass a removable department chip to Job List. Keep the legacy team parameter for Map. Remote pages remind readers to verify geographic restrictions. Hybrid pages require an explicit hybrid classification and city scope.

## 19 December 2026 · Admin reporting and visual refresh

Admin uses the compact 42px glass header, shared ProductControls, 24px Newsreader wordmark and a gold compass. Use dark panels, optional parchment across every section, 28px headings and the subdued town skyline. No character artwork. The public product retains its cyan identity.

## 19 December 2026 · Directory diagnostics and verified receipts

Search pages identifies delivery separately from browser elapsed time. Mark a cold read of two seconds or more as Slow and a fallback as Review. Scope the latest admin report to the mounted account workspace, reuse it across sidebar navigation for up to 15 minutes and pause background reads when hidden.

## 19 December 2026 · Report reliability and invoice checks

The health and acquisition panels expose independent loading and retry states. Preserve the last successful read with its timestamp. On Members, the Stripe action reports matches, discrepancies and unavailable reads. Keep live gross invoice verification separate from refunds, scheduled passes and future renewals.

## 19 December 2026 · Admin workspace

Admin uses a sticky, independently scrollable left rail with labelled icons, a cyan current section, keyboard focus on the new heading, and one laptop layout. Group Workspace, Acquisition and Operations separately. Time-stamp reports, distinguish unavailable data from zero, separate paid-through and renewing accounts, and keep scheduler dispatch distinct from successful board reads. Show aggregate engagement only. Keep individual account details in Members. No simulated figures or task timeline.

## 18 December 2026 · Growth monitor

Admin > Growth shows two channel cards on one desktop layout, a shared 14-day scale for daily views, dated work history and five linked search checks. Missing analytics must remain distinct from zero traffic. Refresh when visible and offer a manual retry.

## 17 December 2026 · Source repairs and checkout return

The paid prompt names the selected role and counts other locked roles in the loaded results. It explains weekly renewal and account cancellation. Show confirmed access before opening the requested role again. Removed unsupported popularity labels.

## 17 December 2026 · Search pilot and maintenance

Five existing city and occupation collections show the inventory month, companies and free application links from the same snapshot. Long results add ordinary page shortcuts every ten pages. Raw URLs remain out of analytics except for the five explicitly allowed public collection paths.

## 17 December 2026 · Recovery and laptop navigation

Keep the Tracker map mounted and populate tracked pins from saved and application data. Defer public map and list searches behind Tracker. Keep rows visible during pulse refreshes, clear them on filter or entitlement changes and debounce typing once. The same desktop cookie banner is used everywhere.

## 17 December 2026 · Search and page loading

Laptop-first release. Use one desktop product layout with a 1280px viewport on narrow devices and allow browser zoom. Dedicated mobile tabs, swipe gestures, bottom sheets and mobile marketing are retired pending a later redesign. Keep the shared desktop toolbar and account controls.

## 17 December 2026 · Growth execution

Country-wide job eligibility can include multiple countries. A representative city pin is not evidence of an office or an on-site requirement.

The first growth release preserves public preview cards, pricing, the 21-day filter and the existing toolbar. A Workable posting repeated across cities keeps one identity. Map positions for the pilot are city approximations.

## 17 December 2026 · Growth planning

The proposed [growth plan](docs/growth-plan.md) keeps browsing open and previews the saved search before opt-in. Price, billing frequency and cancellation stay visible. No UI change in this revision.

## 17 December 2026 · Search verification

Search verification tags live in the homepage head and have no visible interface.

## 17 December 2026 · Persistent navigation

The active pill changes within a stationary toolbar. Only the reading area arrives with a small 180ms movement. Reduced motion removes the animation. Short requests skip the visible loading message.

## 17 December 2026 · Directory navigation and favicon

Jobs and Directory share a 56px toolbar, responsive menu and phone tabs. Directory gets the active pill throughout its collections and job details. The dotted E keeps its cyan dot and sits on a white rounded tile in browser tabs for contrast.

Unavailable listings keep the toolbar. Expired jobs link to current roles. A temporary outage offers Try again.

## 16 December 2026 · Cyan identity, navigation and latency

Cyan remains the default. The mark is a charcoal E drawn with round strokes and dots, plus a raised cyan dot. The white app tile, transparent wordmark and favicons use the same geometry. Jobs, Map, Tracker and Pricing share the header. At 1120px or below, the menu exposes secondary links. Below 986px it also carries the primary destinations. Keep the phone map search and companion tabs clear. The About header uses white for mark contrast.

## 16 December 2026 · Shared header, previews and Sunset

Jobs, Map and Tracker use the shared 56px desktop bar, 38px navigation with 32px charcoal selection, Instrument Sans 13px labels and 36px circular controls. The account panel uses the same type with Instrument Serif for the plan headline. Mobile keeps search and the companion tabs. A coral to orange ribbon forms the EzJobs e. The Sunset palette is available via ?theme=sunset for review without changing the saved preference. Cyan remains the default. All employers and role titles are visible. Only selected full descriptions and apply links are free.

## 16 December 2026 · Compact navigation and job board type

Job List uses a 56px header, 32px navigation segments, Instrument Sans 13/19.5 at 500 for navigation and 16/22 at 600 for role titles. Instrument Serif 400 sets the heading at 40/42 on desktop and 30/31.5 on phones, with 24/24 section headings. The two Latin fonts are self-hosted under OFL. The date control has one reset spanning both columns above four periods with matching counts. Keep prices static, full and explicit about weekly renewal. Map and Tracker share the smaller navigation controls. The EzJobs palette still controls selection and action colours.

## 16 December 2026 · Global Job List

Use warm paper behind white cards, Georgia for the list and filter headings and italic location text in the headline. Keep the system body, Google Sans Flex controls, workspace accent and shared navigation. The five leading cities show unfiltered counts. All locations searches active cities, countries and country codes. The drawer and sidebar share expandable sections with plus and minus controls. Phones have search in the header. Display the matching city and country on cards, or just the country for national roles. Copy link in the job sheet shares a canonical EzJobs link without search or account data.

## 7 December 2026 · Job List

White cards on the `#f5f5f7` canvas, charcoal text, accent from the workspace palette only (Unlock, New, filled divider action). Segmented controls (Job List and Job Map, Posted, Sort) use `#58585d` for unselected labels on their grey fill to keep AA contrast. Role cards: logo, title (the whole card opens the role; Save and Apply stay separate controls), company, quiet tags, place and posted time, New, Visa sponsor top right level with the title. Locked companies are compact dashed rows after an "Open with a pass" divider, three to a row on wide screens. Phones get a Filters drawer whose footer reads "Show N roles". No arrows, chevrons or ticks.

## 26 November 2026 · Phone access and analytics choices

The landing header pairs an outlined Log in / Sign up button for guests with the primary Explore jobs action. Both actions have 44px tap targets on phones. At 440px and below, the brand uses its mark with the accessible home label. At 355px and below, the button label shortens to Log in and still opens both account options. The existing cookie banner and privacy settings apply to both analytics providers.

## 8 November 2026: analytics consent and privacy

This addition preserves the live white `#ffffff`, black `#111113`, cyan `#22d3ee`, grey `#f5f5f7` and pale cyan `#ecfeff` direction. It adds no pink and does not restyle existing product surfaces, pricing or map interactions. The new non-modal cookie banner is a compact white card with neutral text, equal Reject/Accept choices, visible focus and a Privacy notice link. Its primary control uses the workspace token with a cyan fallback; it is still and opaque, including under reduced preferences. At phone widths its controls wrap without horizontal overflow. `/privacy` is a plain white reading page with the same controls and a visible current choice. Footer and account menu links keep opt-out discoverable. Analytics never captures input or replay text and is absent before acceptance. Desktop and 390px phone rendering were inspected, and production consent/opt-out checks pass. See [analytics operation](docs/analytics.md).

Updated 18 October 2026 after the user’s colour correction. This is the current design contract. It supersedes earlier blush canvases, red tile borders and any blanket restriction on animation. Product development is approved; this release is the next prototype review. Authentication, server persistence and native apps remain planned, not simulated as live services.

## Product and interaction contract

EzJobs starts in London: find companies and roles on the map, inspect a company’s roles on the right, read the JD, choose a Top pick, then take that role forward in the web application tracker. Opening the employer posting never implies submission. Top pick creates one application record; changing priority or removing a save preserves notes, stages and application work. The mobile companion focuses on search, filters, saves and priorities. Web supports deeper research, next steps and application stages.

No arrows, chevrons, ticks/checkmarks or em dashes in product copy or icons, including library defaults. Use words, selected fills, close, plus and ellipsis controls. Arrow-shaped company marks use initials. No red buttons or product text. No generic blue controls. Company identity colours remain intact. Existing fixed product typography is 1px larger, and MUI’s base font size is 15.

The London catalogue contains 12 companies and 54 illustrative roles, including six dated sourced posting snapshots. Exact sourced employer links are preserved. Other roles, salaries and offices are illustrative. No invented application links. [Posting evidence](docs/posting-sources.md) records provenance.

## Research and interpretation

Primary guidance was reviewed from the sources below. Material’s interactive component pages and guidelines were read in the browser; Apple’s materials, buttons and motion articles were read from its official Markdown representations. The I/O session page and official video description were reviewed, with the companion article below; the full talk was not watched. This is an authored web adaptation on MUI 7, not native Apple Liquid Glass or a claim that MUI supplies Android Expressive components.

| Reference                                                                                                                                                            | Applied decision                                                                                                                                                                         |
| -------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [Apple Design](https://developer.apple.com/design/) and [Materials](https://developer.apple.com/design/human-interface-guidelines/materials)                         | Glass belongs to functional layers above content. Navigation, floating controls and sidebars carry specular light; reading cards remain dense, white and legible. Do not blur every row. |
| [Apple Buttons](https://developer.apple.com/design/human-interface-guidelines/buttons)                                                                               | Recognisable hierarchy, clear press state, generous targets and a small number of primary actions per view.                                                                              |
| [Apple Motion](https://developer.apple.com/design/human-interface-guidelines/motion)                                                                                 | Respond immediately to input, preserve context, allow interruption and honour accessibility preferences.                                                                                 |
| [Material button groups](https://m3.material.io/components/button-groups/overview)                                                                                   | Related choices share geometry, spacing and sizes. Connected selections morph the pressed shape inside fixed bounds. Avoid mixed visual styles and layout shifts.                        |
| [Material motion fundamentals](https://m3.material.io/styles/motion/overview/how-it-works) and [specifications](https://m3.material.io/styles/motion/overview/specs) | Separate spatial motion from colour/opacity effects. Spatial motion may bounce; readability and opacity do not overshoot. Centralise theme tokens.                                       |
| [Material expressive motion theming](https://m3.material.io/blog/m3-expressive-motion-theming)                                                                       | Interruptible spring feedback preserves position and velocity when another press arrives. Spring tuning is shared rather than copied into components.                                    |
| [Material toolbars](https://m3.material.io/components/toolbars/overview)                                                                                             | Keep contextual actions distinct from route navigation. Compact layouts retain one clear mobile navigation dock. Floating controls stay inside safe margins.                             |
| [Material shape](https://m3.material.io/styles/shape/overview-principles)                                                                                            | Harmonious rounded geometry with meaningful state changes, not random shapes on every content tile.                                                                                      |
| [Google Sans Flex](https://design.google/library/google-sans-flex-font)                                                                                              | Variable optical size and weight for headings and control labels. System font for longer reading text. No perpetual font-axis animation.                                                 |
| [I/O 2025 session](https://io.google/2025/explore/technical-session-24/)                                                                                             | Companion to expressive theming and component guidance; platform-specific API examples are not presented as web APIs.                                                                    |

[NextDoor.Company](https://www.nextdoor.company/) supplies the map-led product narrative, company identities, filters and large working demonstrations. Its private APIs, database and adoption claims are not copied. [NomadTable](https://nomadtable.app/) informs playful popouts and tactile interactions. Its blush background is not the current EzJobs canvas direction. The [reference evidence](docs/reference-evidence.json) and [NomadTable review](docs/nomadtable-review.md) preserve earlier research.

## Colour and materials

Shared tokens live in `src/lib/designTokens.ts`, `workspacePalettes.ts` and `src/materials.css`.

| Role                       | Current value or treatment                                                                      |
| -------------------------- | ----------------------------------------------------------------------------------------------- |
| Canvas                     | Warm white `#fafaf8`                                                                            |
| Reading surface            | White `#ffffff`, no rosy wash                                                                   |
| Quiet reading surface      | Neutral `#f4f4f1`                                                                               |
| Functional selection       | Lilac `#ede6f7` for Iris controls; white reading cards                                          |
| Tile edge                  | `#e1e1dc`; selected `#bdbdb6`                                                                   |
| Primary text               | Charcoal `#242426`                                                                              |
| Secondary text             | `#626260`                                                                                       |
| Primary action             | Iris `#62458b`, deeper hover `#463064`                                                          |
| Palettes                   | Generated from OKLCH seeds: Teal `#00ccbc` (default), Iris, Violet, Onyx, Ruby, Light Ruby, Rose, Jade |
| Navigation glass           | White translucent layers, bright inset edge, neutral shadow and backdrop blur                   |
| Buttons                    | Specular top highlight, glossy secondary surface or accent-filled primary, inset pressed shadow |

Iris is the default action colour, based on the supplied Material recording. Red buttons and red product text are prohibited across headings, links, labels, previews, menus and alternative palettes. Graphite and Forest offer non-red alternatives. Previous Coral/Papaya/Mulberry preferences migrate automatically to Iris. Accent colours belong mainly to actions, icons and small status details. Selected tiles use neutral edges and a quiet fill. Focus is charcoal, visible independently of accent or selected state. Company marks retain their own identity colours. Canvas, login illustration background, landing visual stages and tracker stay neutral across palette choices. Remove old rose hardcodes instead of relying only on a final overriding blush token.

Glass is strongest on the floating functional layer. Results and role panels use a denser white material; inner cards have no independent backdrop filter. Dialogs and menus use MUI Paper and focus management. Reduced-transparency replaces glass with solid readable material; unsupported backdrop-filter has an opaque fallback. These are CSS materials, not the native Liquid Glass rendering API.

## Shape, buttons and toolbars

Use a coherent family: roughly 20px cards and controls, 26–32px panels, and full rounding for compact circular controls and capsules. A press can morph a control toward a 12px corner while its hit region/layout allocation stays stable. Connected choice groups keep their allocation fixed and change the pressed member’s shape; do not squeeze neighbouring labels or extend beyond the group. Do not add a second bottom navigation layer for contextual actions.

Primary actions use accent fill and readable white labels. Secondary actions use glossy white and neutral edges. Presses compress immediately, deepen the inset shadow and release with a small spring overshoot. Pointer, keyboard and touch share the same response. Disabled controls remain disabled; feedback never delays the underlying action. Keep independent Save/Top pick controls above the full-card JD target. Never style arbitrary button child spans, which can paint MUI’s ripple container.

Phone header controls remain at least 44px. Roomy desktop toolbar icons use 48px. Keep mobile search, filters and navigation within the viewport, preserve the first priority action in the phone shortlist, and avoid growing every dense row simply to make a decorative effect larger.

## Motion system

`PressFeedback.tsx` is one delegated controller for all routes and MUI portals. It uses analytic springs sampled into bounded Web Animations keyframes. There is no React state update per press, listener per role or permanent frame loop per control. Retargeting samples the previous position and velocity. Pointer cancellation, focus loss, hidden documents, preference changes and unmount clear feedback. Visible pressed shadows remain available with reduced motion.

| Token           | Specification                           | Use                                |
| --------------- | --------------------------------------- | ---------------------------------- |
| Press           | Stiffness 3000, damping ratio 1         | Fast compression with no bounce    |
| Release         | Stiffness 1400, damping ratio 0.6       | Small overshoot back to rest       |
| Fast spatial    | 350ms, `cubic-bezier(.42,1.67,.21,.9)`  | Role entrance and shape change     |
| Default spatial | 500ms, `cubic-bezier(.38,1.21,.22,1)`   | Company inspector entrance         |
| Slow spatial    | 650ms, `cubic-bezier(.39,1.29,.35,.98)` | Reserved for larger scene changes  |
| Effects         | 150ms, `cubic-bezier(.31,.94,.34,1)`    | Colour, shadow and opacity changes |

The spatial/effect curves are Material’s published web conversions. Press/release values are custom tuning informed by the supplied motion-theming example, not claimed official default tokens. Scale trajectories contain at most 44 keyframes and finish within 717ms. Buttons do not wait for motion to finish before acting. Use scale/transform for movement; avoid animating blur or layout on every frame.

Animation is encouraged. Company roles pop into the right panel with a short stagger. Save/priority actions provide finite feedback, and optional sound is a short, audible gesture-triggered pop (louder and punchier since 19 October 2026) with a persistent visible mute. Marketing companies may drift and roles rotate, with a visible pause control, offscreen/document pausing and a stable destination during hover/focus. Actual product pins never drift from geographic coordinates. Reduced-motion removes spatial transitions, autonomous motion and parallax; the pressed state remains visible.

## Routes and layout

- `/`: editorial headline, working search, panoramic London scene, company identities, source-role popouts, interactive filter/JD/application demonstrations, honest mobile roadmap and FAQ. Demonstration state is separate from workspace state. No fabricated testimonials or user counts.
- `/login`: coherent white form, glossy controls and spatial illustration. Account actions open an explicit design-preview dialog; no password/email is collected or sent. Guest access remains available.
- `/map`: full-screen accurate map with floating search/filter controls, company or role results and roles-first company inspector on the right. Escape restores source focus; compact hidden results are inert. Selection preserves map scale and loaded tiles.
- `/tracker`: list-first prioritised applications, optional board, explicit stages, notes, next steps, follow-up dates and source links. Stage and priority are independent. Source visits do not mark Applied.

Keyboard navigation, visible focus, labels, readable contrast, responsive content and motion/transparency preferences are release requirements. Phone companion previews do not claim native binaries or account sync exist. Browser-local snapshot transfer remains explicitly imported and contains only known role IDs and priorities.

## Performance and production direction

A million registered users is a planning target, not validated capacity. Keep the public geographic catalogue separate from the private workspace. Use indexed, bounded viewport requests, server clusters and pagination as the live catalogue grows; never ship an entire global job database into a browser. Public cacheable responses must not contain private user data. Private APIs need authentication, per-user authorisation, idempotency, monitoring and backups.

The client’s deterministic screen-space clustering uses spatial buckets for candidate lookup while preserving original seed/member ordering and centroids. It avoids scanning every later pin for every seed on sparse maps. This is a frontend algorithm improvement, not a backend capacity test. Existing 54-role fixture payloads and local storage are prototype data, not the production architecture.

`npm run check:performance` enforces gzip budgets: initial entry plus preload JS 180KiB, entry CSS 30KiB, all app JS 230KiB and the self-hosted Latin font 90KiB. Route chunks remain lazy. Font is 84,884 bytes, served locally with swap and its SIL Open Font License, avoiding a runtime Google Fonts request. The script also records local synthetic 50,000-point sparse/dense cluster timings separately from capacity claims. See [production phases and gates](docs/production-plan.md) and [journey/scale assumptions](docs/journey-and-scale.md).

## Source reuse

From [sapnilbhatnagar/next-move](https://github.com/sapnilbhatnagar/next-move), local revision `4a7a1b423f4883a1bc01c8129d6e7267e3dc9c56`:

- `src/lib/geo/mercator.ts`: reused geographic projection, inverse projection, viewport conversion and bounds.
- `src/lib/geo/cluster.ts`: reused deterministic screen-space clustering and ordering.
- `src/lib/geo/basemaps.ts`: reused provider configuration and template functions; EzJobs defaults to a quiet light map and uses its own preference key.
- `src/components/MapCanvas.tsx`: adapted tile-grid rendering and anchored pan/zoom from NextMove's geo MapCanvas, with EzJobs controls and simplified standalone props.
- Projection and clustering regression tests were carried across, with NextMove-only city matching removed from the projection test.

No NextMove database client, production environment file, migration, ingestion job, auth module or server action is part of this prototype. The original NextMove checkout was not modified.

## Validation and continuity

Maintain `plan.md`, `progress.md` and `handover.md` at implementation, verification and release checkpoints. Validate unit contracts, production build, performance budgets, full journey accessibility checks, actual pointer/keyboard press behaviour, reduced preferences, neutral selected tiles and desktop/phone screenshots. Publish the verified prototype to the existing GitHub/Vercel project. Production service work is authorised and follows the staged gates; it does not require asking for the same product approval again.

Release verification, 18 October: 58 unit tests, 53 live browser/accessibility states and 23 dedicated material/input/icon checks pass. Desktop, phone and a 700px-height laptop layout have been inspected. Shared materials and motion are live; the production services and load validation described above remain pending.

## Latest colour correction

The user rejected red buttons and all red text after the expressive materials review. Iris deep-violet primary buttons and pearl/lilac glass secondaries now replace coral actions. Default headings, links and labels are charcoal. The map and tracker offer Iris, Graphite and Forest, with automatic migration from older preferences. Company identity marks retain their own colours. All glossy materials, press compression and bouncy spring release remain. Rendered palette checks now inspect text nodes, control states, menus and button gradients for red, in addition to the existing no-blue rule.

## Material recording, final reference

The user’s 65-second screen recording of the Material 3 website establishes the new colour direction: lilac functional surfaces, deep violet emphasis, charcoal typography, large rounded geometry and expressive selection states. [Reference review](docs/material-video-review.md) records observations and the adaptation. It supersedes the intermediate graphite-only trial and the original coral action palette. Keep the canvas and reading cards white as previously requested. The EzJobs map/house brand mark and favicon use the matching iris gradient. Company identities remain unchanged. No red product text or buttons in any palette.

The Iris correction is published and verified. All product colour assertions cover red text/buttons and generic blue controls; deliberate reference violet is distinguished from blue. Legacy palettes migrate to Iris. Raster icon exports are browser-rendered from the SVG and pixel-checked to preserve its gradient.

## Production build: sound, hover and compact tracker

The tracker marketing intro has been removed; stage overview and workspace begin directly below navigation. A screen-reader h1 remains, and Find roles is in the desktop header. The map navigation remains available on phones. Shared route-level mute controls preserve the existing sound preference. One lazy audio engine now provides finite click, selection, company, close, save, remove, priority and stage effects. Gesture-level deduplication prevents React handlers and bubbling clicks from playing twice; delayed audio is cancelled on mute/cleanup, and concurrent voices are bounded. Hover is visibly highlighted and remains silent.

The current scale target is 100,000 users. Production implementation has begun with an isolated database namespace and real RLS/mutation/search integration tests. Account/cloud/catalogue integration continues; a local schema test is not production capacity proof.


## Production integration, 18 October 2026

The approved Iris/white/glass and expressive motion contract remains unchanged. Account states now reflect real authentication, and guest/account work are separate. Saved/Top pick actions use idempotent transactions, private plans expose pending/retry/conflict states and employer visits never imply Applied. Public source uncertainty is visible: unknown compensation/workplace/date are not invented; city-level hiring is not a street office claim. Landing cards remain illustrative and lead to current company searches. Native companions remain planned. Branded confirmation/recovery email templates use white, neutral edges and Iris actions without tracking assets.

## Personal workspace colours and coverage, 19 October 2026

The user explicitly requested a standard workspace colour panel. `WorkspaceColourPicker` provides six labelled miniature panel previews: Iris, Graphite, Forest, Olive, Sand and Orchid. Iris remains the default. Selected choices have a neutral outline, an accessible pressed state and a word label rather than a tick. The picker remains open for immediate comparison, closes with Escape or its visible close control, and restores focus. The browser preference applies across map and tracker; no account-sync claim is made. Legacy preferences still migrate safely.

Personal colour applies to navigation, search glass, inspector headers, focus and controls. Job descriptions, result reading cards and the canvas stay white or warm white with neutral edges. Every theme must pass text/action contrast and the no-red/no-generic-blue rules, including portal controls. Preserve glossy press/release feedback, visible hover and reduced-motion/transparency behavior. This explicit personalisation expands the earlier three-theme offering.

Company browsing uses all matching map summaries, independently of the first40-role page. Full matching role and employer counts appear near the top, and both company and job browsing paginate separately. Company counts deduplicate canonical employers; map counts describe locations. A dense city-level cluster opens a searchable, paginated directory rather than requiring repeated zooming. Office uncertainty remains visible; no invented street positions are used to make the map look busier. Complete city summaries below500 locations are reused during pan/zoom; larger city results switch to bounded viewport requests. Explicit Search this area remains authoritative.

The compiled client targets ES2022-capable browsers. This removes unnecessary downlevel helpers while retaining route laziness and the existing bundle budgets; native apps remain a future deliverable.

## Geographic plotting, latest user direction

The user explicitly requested geographic or geographic-proximity plotting like NextMove after the directory-only correction. City-level employers now receive stable approximate positions across London, rather than sharing one centroid. These are browsing positions, not an address or a district claim. Location precision stays city, original area/address values stay unchanged and39 source-located registry entries retain their coordinates. The layout is generated once from office IDs into shared catalogue positions, so filtering, role count changes, reloads, map selection and future clients cannot reshuffle pins. New geographies require their own reviewed layout; London coordinates must never be applied elsewhere.

At overview zoom,44px markers and smaller clusters make the full city legible; names appear on hover/focus and at closer zoom to avoid overlapping text. City-level pins use a neutral dashed edge, with explanatory legend and company-panel copy. Pins remain geographic and stable, with no decorative drift. Explicit area search shows located offices, excluding city-only display points from proximity claims. This supersedes the previous decision to leave city-wide employers in a single searchable cluster.

## Company logos, map clusters and louder sound, 19 October 2026

User request: real company icons instead of A, B, C, D; crowded places shown as cluster circles that expand on click to show their companies and roles; audible, punchier and more frequent sound effects.

- Logos: `BrandMark` keeps bundled tinted marks and otherwise draws the company's real icon from `/api/logo`, over its initial, so nothing is empty while loading or when no logo exists. `/api/logo?domain=` serves the site icon (Google then DuckDuckGo favicon services, 128px). 232 of 385 London employers list a job board as their website, so `/api/logo?board=` reads the logo from the board itself: Ashby's square logo, Lever's header logo, a Greenhouse board logo, or the Greenhouse company's own site found from its job links. Only those boards and their image hosts are fetched; the bytes decide the type and SVG/HTML is never served; responses are cached at the edge for a week. Icons under 32px keep the initial; white logos get a dark tile. SmartRecruiters, Workable and unresolved Greenhouse boards keep the initial rather than risk a wrong logo.
- Clusters: a crowded place is an Iris count circle. Clicking it fans its companies (up to 8, real logos and names) around the circle and opens a roles card (newest six roles, company, salary) with See all N companies (the searchable list) and Zoom in here. Esc, the close button, a map drag or the circle itself collapses it and focus returns to the circle. The map recentres if the fan would leave the open area. Grouping distance is 40px at street zoom (the overview keeps at least 70 markers), 54px below zoom 13.
- Sound: every earcon layers a 10-20ms filtered tick over a pitched body on a compressed shared bus, at laptop-audible levels (peaks 0.1 to 0.34 before compression, previously 0.014 to 0.035). New expand, collapse, toggle and navigate sounds; aria-expanded, switches and links now sound; turning sound on answers with a toggle sound. Still finite, gesture-only, bounded to 12 voices, silent when hidden and behind the visible mute.

## Premium palettes and glass clusters, 19 October 2026

The user asked for six premium choices chosen on their behalf, and for map cluster bubbles to return to white liquid glass. The picker now offers Iris (default), Onyx (black lacquer with a champagne glow), Emerald, Aubergine, Champagne and Magenta. Every accent carries white labels at WCAG AA or better (lowest is Champagne at 6.0:1) and passes the rendered no-red/no-blue audit; Magenta was tuned to `#741a6e` so it reads as plum-magenta, not red. Retired palettes migrate to their nearest successor.

Cluster bubbles default to white liquid glass: a specular highlight, inset depth, white halo and charcoal count. The workspace accent appears only as the hover, focus and expanded ring. A second "Map clusters" row in the picker offers Tinted glass (the theme's soft and glow colours with a deep count), Solid colour (accent discs) and By role count (glass, then tinted, then lighter accent, then full accent as roles in a place pass 15, 40 and 100). The map wash carries a faint breath of the theme glow. Reduced transparency swaps the bubble glass for solid white.

## EzJobs mascot mark, 19 October 2026

The user asked to repurpose the EzPost logo for EzJobs everywhere, including the favicon. The EzPost mascot (black round character, curled ear, large highlighted eyes, small nose, motion lines) now holds a white map pin with an Iris briefcase instead of an envelope. The envelope flap is a chevron, which the product rules exclude, and the pin plus briefcase says jobs on a map. The tile is Iris lilac rather than EzPost's periwinkle, to keep the no-blue rule. `public/ezjobs-mark.svg` is the single source for the header mark and the SVG favicon. The 16/32/48 ICO, 32px PNG, full-bleed 180px apple-touch icon and 192/512 manifest icons are rendered from it. Retired Iris and coral favicon files were removed.

## EzPost purple and the user's prioritised palettes, 19 October 2026

The user pointed to the EzPost tile purple and asked for it on the theme, removed Emerald, Aubergine, Champagne and Magenta, and asked for the themes they prioritised in Theme Studio. Iris is rebuilt on `#a5a0f9`: deep violet `#49379e` actions, `#332178` deep text, `#eeeeff` soft fills and the periwinkle itself as the glow; the logo tile uses the same purple. The palettes are Iris, Onyx, Ruby, Rose, Jade and Violet. Ruby, Rose and Violet have gradient fills, with end stops deepened from the studio picks so white labels pass AA (5.0:1 or better). Jade is a light jade fill with deep green labels.

Every accent use now reads the workspace variables. `--workspace-fill` paints primary surfaces, `--workspace-on` is their label colour, and `--workspace-ink` is used for accent-coloured text, rings and outlines (the deep shade when the fill is light). About 30 hardcoded Iris hex values in shared stylesheets were replaced, so other themes no longer show stray purple. The landing page falls back to Iris.

Tracker list rows have a grip handle: drag with a pointer or touch, or focus it and use the up and down arrow keys. A drop line shows where a row will land, and a polite status announces the new position. Each row and board card has Remove, which asks for confirmation inline (neutral charcoal, never red) before deleting the application.

## Reimagined colour system, 19 October 2026

The user asked for a dramatic rethink rather than patches: add a light Ruby and the Deliveroo tile teal, make Teal the default, make chrome white like NextMove, and keep white glass bubbles in every theme.

Research basis. Premium interfaces (Apple, NextMove, Linear and Deliveroo's own app) keep the chrome neutral and spend one accent on very few pixels. Material 3 generates every role from tonal steps of one seed, so themes stay consistent. Doing that in OKLCH keeps perceived lightness equal across hues, which is why the old hand-picked palettes looked uneven beside each other.

System. `workspacePalettes.ts` builds each theme from a seed hue, chroma and style (solid, gradient or light). The fixed steps are fill (solid L 0.45, gradient L 0.50 to 0.55, or an exact brand fill), on (white, or L 0.27 on light fills), ink (L at most 0.48, for accent text, rings and small markers on white), deep (L 0.33, text on soft containers), soft (L 0.962, selected chips) and glow (L 0.82, halos). Unit tests fail if any theme's label, ink or chip contrast drops below AA.

Surfaces. Search, navigation, the result rail, page and company headers are white glass with a neutral hairline and soft shadow. The map wash and the tracker's corner glow are clear. Cluster bubbles default to white glass. The picker shows each theme as a miniature product scene (map, glass bubble, Top pick action, selected chip) with its description.

## Globe map, list insights and module transition, 20 October 2026

Reverse-engineering of nextdoor.company (user request) found Mapbox GL JS 3.14.0 on a custom Studio style ("v1 - Greener", Mapbox Streets v8 with terrain and bathymetry). The style declares globe projection and fog with space colour and star intensity. Hiring markers use a green border and a 1s expanding box-shadow `borderPulse`, toggled by a body class from a map control. Other controls are locate, save default location, auto-rotate and a 3D toggle. The opening flies from a world view to the visitor's IP country. The Track module's code ships only to signed-in sessions, so their transition could not be decoded. They animate with Framer Motion.

EzJobs adaptation, not a copy. MapLibre GL (same API family, open source) on OpenFreeMap tiles avoids a paid token. The ground is restyled at runtime: warm white land, sage parks, calm sky-blue water, quiet charcoal labels, no shields, POIs or one-way arrows. The globe has a white atmosphere over a navy starfield, and glass chrome stays opaque white while it shows. The pulse uses the theme ink as two staggered rings, not a status green. It runs on the selected company and, when switched on, on companies with a role from the last three days. It is static under reduced motion. Every motion has a visible control: the globe toggle pauses rotation and any touch stops it.

List cards add a hiring line ("Hiring now · new role 2 days ago"), a facts panel (teams hiring, pay listed, stage and size) and the workplace mix. Each appears only when the loaded roles support it.

Map and Tracker use a shared-element View Transition: the brand holds, the current-page pill slides, and the page moves on a shared axis (recede and blur out, rise and sharpen in).

The app icon is a white tile with a dark-outlined pin, so the mascot and what it holds read at favicon size.

## Landing film, landing page and login, 20 October 2026

The landing hero is a 28-second HyperFrames film (`videos/landing-flow`). It opens with the real product globe, captured frame by frame from MapLibre, diving from space to London. The view then dissolves into an illustrated London where the mascot hops a drawn route. Three waves of role chips flash over the city (logo, role, pay in teal, a pulsing anchor). Soho reveals three companies and their roles; Shoreditch blooms into a ring of logos, each naming a role. The camera pushes in, Explore cascades, a tap cursor filters Engineering and Hybrid, Top pick lifts the Monzo role into the tracker's Prioritised column and the next step types itself. The film ends on the globe's first frame so the loop is seamless. It is silent by design; the cursor is a round tap indicator, never an arrow.

The page around it: a sticky white glass nav, the headline "Find your next role on the map." with a teal second line, a search pill, and the film in a glass frame with a visible pause control. Four chapter steps track the film's playhead and seek it when pressed. "Used by friends from some pretty cool places" is three drifting rows of app-icon logos with a pause control. A three-card feature row, a dark teal call-to-action band, the FAQ and the footer follow. The testimonial feed (X post, Google review and App Store review cards) shows only real quotes, with a labelled sample preview for design review.

Login: a white glass form beside the same film and a friends logo stack, in the Teal theme.

Map clustering: a count circle needs three or more companies; two companies are individual logo pins.


Pricing: small white tiles with a large price (pounds large, pence and currency small), a soft workspace-tint pill giving the daily cost, a filled "Most chosen" flag on Monthly and a charcoal "Save" flag on Quarterly. Actions are full-width glossy workspace buttons with spring press. The plans dialog is a springy glass sheet; success shows a short particle burst (removed under reduced motion).

Locked roles keep their team, pay and work mode readable with a blurred title and a lock in place of Save. The map tour is a white glass player above the map: progress bar, Back and Next as words, a round Play/Pause, and a Mark explored chip with a filled dot when selected. Explored pins are desaturated with a small ring until hovered or selected. Loading uses the Apple activity indicator (twelve fading spokes, still under reduced motion).


Landing (20 October 2026, later): centred hero with the headline on one line and the film beneath at the headline's width. Each step card has a tinted picture well with a looping scene and a numbered badge; a dashed path behind the cards fills with the film. Feature tiles put a 172px illustration above the copy and tilt slightly on hover. Testimonials are one large quote card at a time, words settling in, with a timer bar, person chips and a Pause control. Plan tiles each have a small character; the Free tile has a yellow rotated "Free forever" flag.

## Company sheet and freshness, 21 October 2026

The company sheet is a Material 3 side sheet on white: logo with a soft halo in the employer's own colour, name, place, a live role count that counts up, the newest posting time and distance, then assist chips (Mark explored with a circle indicator, Website, Job portal) and secondary tabs whose indicator follows the section being read. The header tightens to logo, name and chips once the reader scrolls. Role cards rise in sequence, carry a New badge inside their first day, and keep the posting time beside Top pick. The sheet lists the company's roles from the last 21 days, newest first, and a "Not listed on EzJobs" card says how many older roles and roles elsewhere their portal still has, with a link. Freshness elsewhere: a live line with a pulsing ink dot in the results panel, a filled "N new roles · Show" pill that never reorders the list on its own, and "Posted 3 hours ago" labels. Reduced motion removes the pulses, count-up, staggered arrivals and header transition.


## Map chrome over satellite, 22 October 2026

Map buttons (palette, sound, help, avatar, filter chips, location badge, zoom and layer controls) are opaque white (#fbfbfa to #f5f5f3) with no backdrop saturation, so grass and trees under the satellite view never tint them. Selected chips and pressed states keep their palette colours. The search bar and panels keep their glass.

## Admin job sources, 22 October 2026

Company rows on white with neutral borders; figures in display type with tabular numbers; warnings in dark amber text, never red. Filters are Material outlined selects (ellipsis icon, never chevrons) and a segmented status control. Pagination uses words (Previous, Next) and numbered pages with the current page in the workspace soft fill. The Add employer dialog is three numbered steps with a soft-fill preview of what the board would add.

## Apply and visa sponsors, 22 October 2026

Apply is a compact filled button in the workspace fill colour (Teal by default, dark label), deep fill on hover, a small press scale, and a clear focus ring. It sits beside Make Top pick in the company sheet and at the bottom right of each result card. The Visa sponsor pill uses the workspace soft fill with deep text and a landmark icon (never a tick); on company cards it is a neutral outlined tag so it never competes with New. The sheet's licence block is a quiet bordered card on warm white with the caveat in smaller grey text and a GOV.UK link.

## Teal mascot mark and hero globe, 23 October 2026

The mascot now sits on the Teal tile with a white map pin and a dark briefcase, matching the product's default theme. The landing hero has a faint globe outline (7% charcoal lines, radial fade) with five teal points at its edges, clear of the headline, search and film; the page and login backgrounds are plain white (#ffffff, no tinted washes, user request 23 October 2026).

## 24 October 2026: proposed replacement direction, pending approval

The new request is a substantial mobile and web reimagination, researched from the supplied Nomadtable and Google Maps recordings and Apple/Material resources. Review artifact: `design-prototypes/2026-10-24/`. Production branding remains EzJobs Violet and the existing mascot until the user approves the replacement.

Proposal: white reading surfaces; high-opacity white glass controls; charcoal `#232326`; Nomadtable recording-sampled pink `#FA516E`; soft selection `#FFF0F3`. Charcoal on pink is 4.83:1; white on pink is 3.25:1, so use dark button labels. User's new colour request authorises exploring pink despite older no-red-fill rules. The original open e-loop icon replaces the mascot in the prototype only. No copied Nomadtable brand mark. Mobile uses Explore, Saved and You, one results/company/role sheet, and quiet map options. A light street-map default is proposed, not released. Existing business, accessibility, geographical and data-retention contracts remain.

See `design-prototypes/2026-10-24/research.md` for timestamped reference observations, source status, system tokens, architecture and implementation phases. This prototype is browser UI, not native SwiftUI/Compose or a finished mobile app.

## 24 October 2026: revised prototype cards and web preservation

Revision 2 in `design-prototypes/2026-10-24` supersedes the earlier simplified desktop proposal. Existing web layout, filters, tools, Traverse, company research and Tracker views stay in place. The local web review applies a visual layer to the existing compiled application. Mobile role cards have a neutral pearl-gloss shell, role title at left, three independent 44px-wide Save / Star / Apply controls at right, and pay/workplace/age on the row below. Each card expands in place; details use white reading materials, aligned headings and balanced/pretty text wrapping. The sheet raises and aligns the selected card beneath its sticky navigation. Star is a label change, never permission to delete application work.

Primary reference evidence is the supplied Nomadtable and Google Maps videos, rechecked at full-size selected frames and dense transition sequences. Website measurements are supplementary and separately identified in `research.md`. Nomadtable's compact white bordered rows and floating capsules inform the shapes; Google Maps informs sheet/map continuity. Added gloss is a requested interpretation. Reduced motion and solid-control alternatives remain. Production Violet branding and source stay unchanged pending prototype approval.

## 24 October 2026: mobile handoff revision 3

Latest user direction: mobile Save keeps a role; Apply on web prioritises it and creates one tracker application. Right swipe performs the same action; left swipe sets Later, keeps the save and preserves all application work. Replace the redundant mobile Star button with this handoff control. Provide visible instructions, a finite replayable swipe demonstration and button alternatives.

Prototype revision 3 uses compact content-sized sheets, a sticky company header and in-place role expansion, with white reading content and glass controls. Actual company colour logos are bundled from the existing logo service. Mobile review state persists locally. The 4189 preview bridge accepts only allowlisted illustrative role IDs from the 4188 parent and merges them into the existing guest tracker. Fixture responses have no employer submission link. This proves the flow locally; production account sync and backend remain unchanged until the new UI is approved. No desktop capability removal.

## 24 October 2026: public SEO guides

Added seven separate static guide pages and `/guides` from the supplied article pack, preserving the complete text, exact metadata, FAQ, captions and alt text. The build generates HTML, XML sitemap and plain-text robots, with clean URLs outside the app-shell rewrite. Added homepage SEO tags and native Guides links in its navigation/footer. The guides use the requested pink/white/charcoal palette without changing the product's map, tracker, accounts, pricing or billing implementation. Source/route/validation details and editorial issues are in `docs/seo/README.md`; repeatable checks are `npm run verify:seo` and `npm run verify:schemas`. This SEO release is authorised for main/production; it is separate from the pending mobile redesign.

## Startup guide reading layouts, 24 October 2026

Extend the existing white/charcoal guide theme with the user-requested #FA516E actions and #FFF0F3 selections. Rich articles use responsive photo cards, readable subheadings, contained keyboard-focusable table scrolling and wrapping email templates. Founder reader tools and hub filters have explicit labels, focus states and neutral status text. Native details retain the complete FAQ in HTML, with plus/close controls. No product workspace theme or capability changes.

Production verification, 25 October 2026: all 16 live guides, all 94 images, canonicals/metadata/internal links, XML sitemap and plain-text robots pass. Every guide and the index fit at 320px in production. The deployed schema exactly matches all 16 externally validated zero-error graphs; Schema.org blocked its repeat URL-fetch check with an anti-abuse redirect. Signed-in map/tracker, login and hosted sandbox Checkout passed and the disposable QA records were removed without charge or email. Live production map, guest tracker, login and weekly checkout entry also pass. Full routes, checks, missing articles and Search Console steps are in docs/seo/startup-release-2026-10-25.md.

## 26 October 2026: mobile and web review, revision 4 (pending approval)

Claude rebuilt the isolated prototype in `design-prototypes/2026-10-24` as readable source (revision 3 archived in `archive/rev3/`). Mobile: controls float over a continuous map (glass search holding the proposed mark and the persistent mute, one chip row), logo pins with fanned clusters and a finite hiring pulse, one sheet with peek/half/full detents, a company header that compacts on scroll, and role cards with the title left, Save and Apply on web right, pay/workplace/age beneath, opening in place with the title row pinned. Apply on web and right swipe prioritise into the web tracker with a flying logo token, rolling badge and View action; left swipe or Keep for later lowers priority with Undo. Saved has All/In tracker/Later and a web handoff card; You holds plan and comfort switches. Minimum text 12 px (13 px metadata); charcoal on pink only; selections are blush pills, never red borders. Motion uses one simulated spring family (CSS `linear()` easings, WAAPI and the dragged sheet) and is removed under reduced motion; glass becomes white under reduced transparency.

Web review theme (still the compiled production app): one "ezjobs." wordmark with a pink full stop in a glass capsule, blush selection pills so pink fills only primary actions, white cards with a spring lift, and company role rows with the posting time under the title. No capability moved or removed. Proposed mark: an open e with a pink full stop (`assets/ezjobs-e*.svg`); production keeps EzJobs Violet and the mascot until approval.

## 26 October 2026: revision 4.1 colour proposal (pending approval)

Recommended palette "Rosé": raspberry `#DB2E6A` primary actions with white labels (4.55:1), ink `#1D1C21` selected chips and text, blush `#FFF0F5` soft states, coral `#FA516E` only as the mark's full stop and live dot. Alternatives kept for comparison in the prototype: Coral (`#FA516E` with charcoal labels), Ink (monochrome) and Iris (production violet). Phone globe uses a starfield and atmosphere like production's Mapbox globe; the default phone basemap is a warm recolour with clear parks and water.

## 26 October 2026: phone companion and Lagoon identity (released)

The user approved design review revision 4 and asked for it to be built, with Lagoon as the default colour and an icon in Nomadtable's style in our own colours. Production now has:

- **Identity.** A flat Lagoon tile with a white geometric open "e" and an amber full stop, the same flat two-colour approach as Nomadtable's icon but our own letterform and palette. Favicons, touch and manifest icons regenerated (cache `lagoon-e`). Lagoon (`#0f766e`) is the default workspace and marketing palette; the wordmark's dot is amber.
- **Phone (600px and below).** Map first. A glass search capsule (mark, field, mute), quick chips, layers and a tools toggle on the right. The results list is a bottom sheet (peek shows the live count and freshness line, half the first results, full the list); a company opens its own sheet at half, roles first and About after. Role cards: title and team on the left, Save and Apply on web on the right, pay, workplace and posting time beneath; tapping opens the card in place with level, team, workplace, pay, a description excerpt and a note that applying happens on the web. Below 330px of card width Apply on web becomes an icon with the same accessible name.
- **Swipes.** Right is Apply on web, left is Later. The layer under the card reveals with the drag, fills Lagoon (right) or charcoal (left) at the threshold with a tick sound and haptic, and the card springs back after committing. Only clearly sideways drags count. A one-time coach nudges the first card both ways; a guide demonstrates it on demand.
- **Motion.** Spring-settled sheets with velocity projection, a rising company sheet, cascading role cards, in-place expansion with a grid-row spring, bookmark pop, a dot burst and a logo flying into Saved on Apply on web, tab icon bounce, a lifting search capsule with a tilting mark. All of it stops under reduced motion; glass becomes white under reduced transparency.
- **Web.** Layout, navigation and features unchanged; only the palette default, the mark and the wordmark dot changed.


## 26 October 2026: landing page editorial refresh

The user requested a substantial landing-page improvement using free design resources, with the freight hero prompt as composition inspiration only. The production landing now uses a split editorial hero: a large Lagoon headline and working role search beside the existing map-traversal film, four accessible film chapter buttons and a pausable company row. Search suggestions open the real map query. A three-part facts strip explains freshness, direct employer applications and tracking; larger two-column product reels, the founder-attested friends wall, real user quotes, four-plan pricing and FAQ complete the page. On phones the story becomes one column; search and persistent mute remain usable down to 320px. Plans stack on narrow phones and always show their actual price immediately rather than counting up from zero. Billing, access rules and workspace behavior are retained.

Free reference research and implementation choices are in `docs/landing-refresh-2026-10-26.md`. No paid template, MotionSites connection, new font or runtime package was added. The existing product film/reels are reused; they retain the earlier UI/mascot, explicitly illustrative in the film. CSS is scoped to `.lp-refresh`, with existing workspace appearance tokens, a white canvas, reduced-motion/transparency rules and no new background wash. Company drift pauses offscreen, rotation has a visible pause, and the shared film now pauses when the tab is hidden as well as offscreen. Homepage metadata follows Global Jobs.

Validation: production build and 183 unit tests pass; bundle budgets pass. Chrome review at desktop, 390px and 320px confirms no horizontal overflow, usable search, film seek/pause and visible keyboard focus on pricing. Search submission opens `/map?view=jobs&q=product%20designer`. All displayed prices match the pricing constants; no forbidden glyphs or directional icons found in the page. Reduced preference paths were reviewed in code; this is not a physical-device or assistive-technology certification. No checkout or account writes were performed.


## 26 October 2026: pink brand and journey mark (latest user direction)

The user’s button reference supersedes Lagoon and the earlier prohibition on pink/red primary fills. Colour-managed sampling of its Display P3 screenshot yields sRGB `#fa516e`; the new `pink` seed uses this exact solid fill with charcoal `#232326` on/ink/deep labels. Pale functional selections are generated from its OKLCH seed, while canvas, glass chrome and reading panels stay white. `ezjobs.palette.v5` starts everyone on Pink; all prior themes remain selectable. The shared MUI theme follows the same label colour, including portalled controls. Existing company identity colours remain intact.

The new original vector mark is a walking professional with a briefcase inside a circular journey, pink on charcoal, based on the user’s supplied visual direction. Source: `public/ezjobs-mark.svg`; SVG/ICO/32px favicon, full-bleed 192/512px app icons and 180px touch icon were regenerated, cache version `journey-pink-1`. The previous e tile is preserved in `logo-options/8-lagoon-e.svg`. Manifest and static guide favicon references are updated. Vector rasterisation used a temporary resvg tool outside the repository; no app dependency was added.

Landing typography is lighter, shared controls use the new pink with dark labels, and hardcoded green companion/login/landing accents now read workspace tokens. The HyperFrames hero film was refreshed with the new mark, pink route/controls and neutral labels, preserving real geographic positions and timing; it remains illustrative. The four real-product reels were re-recorded from the local app. Public video sources are cache-versioned. The film is 28 seconds, encoded at 1280×720 as MP4/WebM, with a new poster. HyperFrames check passes with no lint/runtime errors or warnings; its existing small-text/short-hold motion advisories remain, and were reviewed as a separate polish limitation. No payments, account changes or backend migrations are involved.


## 26 October 2026: landing layout restored at the user’s request

The user rejected the editorial landing refresh. Restored `src/pages/Landing.tsx` from the preceding production version (`2d15072`): centred two-line rotating-company headline, listing badges above it, original search and full-width film beneath, four-column walkthroughs and the original section order/copy. `landing-refresh.css` is no longer imported. The separately requested pink theme, walking-professional logo/favicons and refreshed branded film/reels remain. Persistent mute remains visible on phones. No workspace behavior, pricing amounts or account state changed. This restoration supersedes the editorial landing-layout direction above.


## 26 October 2026: restore the original mascot and media

Latest user correction rejects the walking-professional mark and the changed film. The original violet mascot is restored from `logo-options/7-mascot-violet.svg`, including generated SVG/ICO/PNG favicons, app/touch icons and mark references (`mascot-restored-1`). The hero film, poster, all four reel MP4s/JPGs and film composition sources/assets are restored byte-for-byte from `2d15072`; media URLs get a fresh cache key. The earlier centred landing layout remains restored. These instructions supersede the walking-professional logo and film directions above. Pink theme settings are retained from the separate colour request.


## 26 October 2026: Cyan everywhere (latest)

The user rejected Pink and explicitly requested Cyan throughout the product, including every guide. The `cyan` seed uses bright cyan `#22d3ee` with charcoal labels and neutral readable text. Default/storage key: Cyan / `ezjobs.palette.v6`; the rejected Pink seed is removed. Marketing, login, pricing, workspace, admin and portals read the shared palette. Static guide generation now imports that same palette and injects its variables, so guides and their tools cannot retain an independent pink theme. White reading surfaces remain. The restored original mascot retains its artwork on a cyan tile (`mascot-cyan-1` icons), while the restored previous video, poster and four walkthroughs remain unchanged as explicitly requested. This supersedes all Pink and walking-professional mark directions.


## 2 November 2026: night city landing, login and map focus (latest)

The user called the white landing and login dull and asked for a dramatic, 3D, animated reimagining with less text and new colour, with nextdoor.company and postiz.com as content references, and for a premium company selection on the map that zooms in far enough to show its roles.

**References, read not copied.** NextDoor.Company (captured 2 November): a bold headline with inline icon chips, a mascot over the product frame, a map of company logos, message-bubble testimonials. Postiz: a black canvas, vivid gradient bento cards and hand-drawn accents. EzJobs keeps its own mark, copy, real data and film; it borrows the punch (contrast, depth, a working product image above the fold) and the bento rhythm.

**Concept: London, lit by who is hiring.** The hero is a night stage with London's street plan as a 3D model: a tilted board with real thickness, the Thames and parks from the product's own OpenFreeMap tiles, and a beam of light on every place the public map shows, as tall as its live roles. The busiest companies open on the free plan carry logo plates that always face the viewer; role cards pop above them in turn (the newest open title, otherwise the role count); places with a role posted in the last day burn amber and ring. A light runs up each tower because the feed is live. The board is a foreground object with a pool of light beneath it, not a backdrop.

**Colour.** Night ink `#07080b` (panels `#0f1015`), white reading surfaces, cyan `#22d3ee` light for live things (beams, counts, primary buttons with ink labels), amber `#fbbf24` only for new-today markers, charcoal text on white and `#0e7490` for small cyan text on white (contrast AA). The workspace keeps the Cyan default. Brand identity colours stay intact. Contrast is checked by axe on every new state.

**Typography and copy.** Google Sans Flex display at 46 to 104px with tight tracking; the first line is a white-to-silver gradient, the turning company a cyan gradient. Copy is cut to one line under the headline ("Every company hiring near you, on one living map."), one line per step and short section titles. Factual copy (FAQ, freshness, pricing) is kept and tightened.

**Layout.** Hero (listed buttons, live chip, headline, search, 3D city, glass stats with live counts), a dark band with a 3D ring of friends' companies ending in a large rounded edge, the film on a dark screen that rises from 32 degrees to flat as it scrolls into view with chapter chips, a four-card bento of live reels (night, cyan, white, night) that tilts toward the pointer with a cursor spotlight, real quotes on a mist panel, pricing, questions with a dark "Still curious?" card, and a dark footer. Login: a calm white form (sliding Log in / Create an account thumb, 54px fields, cyan focus ring) beside a night panel with the same city, the live counts and friends' marks.

**Motion.** The board tilts in from flat, beams rise from the centre outward, plates pop on springs, the board sways a few degrees on one compositor animation, and the rig leans toward the pointer. Every rule for keeping CSS 3D intact is in `src/city.css`: no opacity, filter, mask or overflow between the rig and the beams; fades happen on the stage and on leaves; scroll and pointer values are non-inheriting registered properties so 1,000 scene elements never restyle on scroll. Pauses: hero, ring and reels each have a visible control; off screen and hidden tabs pause; reduced motion shows the finished city with no rise, sway, parallax, flips or rotation.

**Map focus.** Choosing a company now flies the camera (MapLibre or Mapbox `flyTo`) down to street level, 15.8 for located offices and 15 for city-wide browsing positions, with a 40 degree tilt, settling the pin where a column of role cards fits in the open map. Other pins step back to 36% opacity and 86% scale; the chosen pin lifts with a white and cyan halo. On screens at least 900px wide its newest roles (open before locked, up to five, then "See all N roles") fan out beside the pin on dashed threads, bounded by the results list and the map tools, with loading shimmer while roles arrive. A card opens the same role detail, or the paywall for a locked role. Closing lays the map flat again unless 3D buildings are on. Phones fly flat to the area above the half sheet, without cards. Reduced motion jumps instead of flying and removes the card springs.


## 2 November 2026 (later): dark landing rework and Apple-style neutrals (released)

After review (misaligned 3D map, mixed colours, stray side borders, faint pale white), the landing became one dark world (black, Apple dark greys, white type, cyan only) with the 3D city centred and square to the screen and its edges dissolving; login became a white card on #f5f5f7 beside a full-bleed black city panel. Product surfaces moved to measured Apple and Google values: canvas #f5f5f7, opaque white panels with a hairline and crisp shadow (`src/surfaces.css`, loaded last), text #1d1d1f and #6e6e73, dividers #d2d2d7; 156 warm greys and 52 faint text colours were replaced. Released as `551c4d5`.


## 3 November 2026: Daylight prototype (pending approval)

The user asked for the landing and login to match the light product, for premium motion and liquid materials, a light default map that lands close to the roles, and a bigger satellite globe with stars at login that becomes the light map on the way down; and for a prototype before any product change. Prototype: `design-prototypes/2026-11-03` (see its README).

- **Palette.** Paper #ffffff, canvas #f5f5f7, ink #1d1d1f, ink 2 #6e6e73, hairlines rgba(0,0,0,.08), cyan #22d3ee for primary actions and live markers, cyan ink #0e7490 for small cyan text on white, space #03050a only around the globe.
- **Type.** Google Sans Flex for display and controls; system text for reading; Google Sans Code for small uppercase labels (counts, freshness, metadata), the catalogue voice.
- **Materials.** Liquid glass for floating chrome: 74% white, 22px blur at 1.9 saturation, a specular rim drawn with a masked gradient border, an inset top highlight and a crisp shadow; on Chromium a turbulence displacement bends the map behind it. Reading surfaces stay opaque white. Reduced transparency makes all of it solid.
- **Map.** One MapLibre globe on recoloured OpenFreeMap Positron. Esri World Imagery under the labels fades out between zoom 3.6 and 6.8 over a starfield and atmosphere. Arrival frames the 10th to 90th percentile of role-weighted places at up to zoom 13.4; a company flies in to 15.8 (15 city-wide) with a 42 degree tilt. Locked companies are quiet dots at city zoom so the logos you can open lead.
- **Workspace.** One search capsule, one results sheet (open companies first, then one "on a pass" divider), one company sheet, five map tools, a Traverse dock. Role cards fan out beside the chosen pin; a role opens in a sheet that grows from the tapped row and shrinks back into it.
- **Motion vocabulary.** Words slide through masks, never fade; headlines wipe in; the hero window opens from a hairline to a slit, a circle and a wide stadium (after the Wild pill prompt); the shelf turns a company to face you (after the Vasari prompt); a step rail and typing prompt (after Nova); black pill navigation and a headline wipe (after Quantum²). Springs on presses. Every autonomous motion has a visible pause, stops off screen and stands still under reduced motion.

## 4 November 2026: Daylight in the product (approved, then improved)

The user approved the prototype and asked for a better landing, globe journey and pricing. What changed from the prototype:

- **The globe journey is one flight.** The dive follows MapLibre's own optimal flight path (`flightPath`, van Wijk and Nuij): the camera travels high while it crosses the Atlantic, then comes down on London, with a short swoop of tilt and bearing that settles flat for reading. A small camera altitude readout (35,000 km to a few hundred metres) and the centre's coordinates make the descent legible.
- **The story has five steps**: globe, London (new open roles pop up over their pins, two at a time), search ("Product designer" types itself, then the companies with a matching title light up with the real count of roles and companies), company (street level, 52 degree tilt, newest roles fanned out on dashed threads; locked roles blurred), tracker (three example stages, labelled examples). A step rail, a Pause motion control and an Explore the live map button stay with the caption.
- **Pricing shows what a pass opens.** London's street plan in the Daylight palette carries every live company as a point: on Free the open quarter is cyan and the rest grey, with lock badges on the busiest locked places; switching to a pass spreads the light outward from the middle and the locks lift. The pass card's price rolls digit by digit when the length changes. The call to action uses real logos and the live company count.
- **Workspace map.** Light map by default; the first visit opens on a big satellite globe and flies to the densest roles; landing and login hand over their camera so arriving never repeats the globe. Locked companies are quiet dots across the city so the logos you can open lead; closer in they are lock tiles again.
- **Unchanged on purpose.** The film, the four reels, the testimonials (restyled, still real), the questions, the 21 day freshness copy and all account logic.


## 4 November 2026: the workspace in the Daylight design

The approved workspace prototype applied to the product's interface (the earlier release had only changed the map beneath it). One search capsule with the mark inside; Map and Tracker as a sliding switch at the top right of both pages with round glass controls and an account pill; filter pills floating over the map beside a results sheet whose cards are compact (logo, name, place, newest freshness in the catalogue voice, role count, newest role); a company sheet whose roles are cards with Save, Top pick and Apply; the role sheet, one glass tools column and a Traverse pill in the same language. Pins, logo stacks, count circles and role cards beside a pin are deliberately unchanged. Colour comes from the workspace palette, so every theme in the colour picker still applies.


## 4 November 2026: workspace revision 2 (user review)

Filters moved inside the search capsule; Workplace and Company stage live only in the Filters panel. The left panel now matches the prototype (city and live label, count, window, free note, one Companies / Roles / Saved switch, compact cards with the newest role line, an "Open with a pass" divider). The company sheet drops filler (the city-wide pin paragraph, the teams and workplace box, an empty About). The map has no "Search this area": a click on open map zooms in there, under a ring cursor with a ripple. Hover uses a soft palette-coloured light that follows the pointer instead of underlines; focus keeps a ring and glow.

## 4 November 2026: the map-and-eyes mark

New mark, approved: a map scrap behind a white tile with two searching eyes, on cyan. Generated from `scripts/brand/mark.mjs` into a still mark, a finitely animated mark (the eyes glance across the map and settle), a simplified favicon and full-bleed app icons. Version `eyes-1`.

## 10 November 2026: admin Activity and Cities

Admin stays one column of white cards. Activity has two tabs (Members, Visitors), one status line for collection health (green dot when fresh, amber when collection is late or boards fail), four quiet figures, one single-series bar chart per tab in the workspace accent with a hover label per day and a screen-reader table, and a short feed or ranked lists. Cities is a list of rows (name, three counts, a Public/Hidden switch) and one small add form. In the workspace the city name keeps its room in the results heading; the live label gives way first.

## Phone companion, second pass (16 November 2026)

- Cards are white, 20 to 22px radius, a hairline and a soft shadow; pressing a card scales it to 0.985 and buttons to 0.94 with a spring back. Locked rows are flat on #fafafb.
- Role card order: who (company with logo, or the team in small capitals) and Save; title 18px/650 on up to two lines; tags 13px on #f2f2f5, pay on the palette's soft tint; posting time 13px beside Later (outlined) and Apply on web (palette fill). Under about 352px of card width the time takes its own line and Apply fills the row.
- Swipe tray: palette soft tint for Apply, neutral for Later; a 38px white disc holds the icon and grows with the drag; past the threshold the tray takes the palette fill (Apply) or charcoal (Later) and the label changes to say what a release does. The card leans up to about 1.4 degrees; no lean under reduced motion.
- Peek shows the count, the live line and the free note only. Hints: one dark pill above the list on the first visit, gone after 8 seconds or any use of the sheet.
- The cluster card on phones is a solid white card above the tab bar with 56px rows and two soft buttons.

