import { themeScript } from "../shared/theme.ts";
import { studyPath } from "../shared/workPatterns.ts";
import { DEFAULT_POSTED } from "../shared/postingWindows.ts";
import { everyIndustry } from "../shared/browseMarkets.ts";
import { sharedHost } from "../shared/hiringHosts.ts";
import { jobPosting } from "../shared/jobPosting.ts";
import { jobDepartment } from "../shared/jobTeams.ts";
import { placeName } from "../shared/placeName.ts";
import { pilotPaths } from "../shared/searchPilot.ts";
import { fnv1a, isOpenRole, PASS_BENEFIT, WEEKLY_OFFER } from "../src/lib/accessRules.ts";
import type { CatalogueRole } from "../src/lib/catalogueTypes.ts";

export const origin = "https://www.ezjobs.company";
export interface City {
  id: string;
  label: string;
  country: string;
  country_code: string;
}
export interface Entry {
  id: string;
  company_id: string;
  title: string;
  name: string;
  team: string;
  cities: string[];
  listing_country?: string;
  location_label?: string;
  workplace: string;
  published_at: string;
  posted_precision: string;
  location_scope: string;
  substantive?: boolean;
  repeated_listing?: boolean;
  salary_min?: number | null;
  salary_max?: number | null;
  currency?: string | null;
}
type Listing = { title: string; jobs: Entry[]; link: string; kind: string; employers?: number };
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const fresh = (time: string, at = Date.now(), days = 21) =>
  Date.parse(time) >= at - days * 86400000 && Date.parse(time) <= at;
export const esc = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
export const clean = (value: string) =>
  value.replace(/[\u2190-\u21ff✓✔✅]/g, "").replaceAll("—", ", ");
export const anchor = (url: string, label: string) =>
  `<a href="${esc(url)}">${esc(label)}</a>`;
const postedDate = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const date = (iso: string) => postedDate.format(new Date(iso));
const jobUrl = (job: Entry) => "/job/" + job.id;

export function directory(rows: Entry[], cities: City[], at = new Date(), previewId?: string) {
  const places = new Map(cities.map((c) => [c.id, c]));
  const countriesByCode = new Map(cities.map((c) => [c.country_code, c]));
  const roles = new Map<string, Entry>();
  const pages = new Map<string, Listing>();
  const add = (
    path: string,
    title: string,
    job: Entry,
    kind: string,
    link = "/",
  ) => {
    if (!pages.has(path)) pages.set(path, { title, jobs: [], kind, link });
    pages.get(path)!.jobs.push(job);
  };
  for (const row of rows) {
    if (
      !/^[a-z0-9-]{1,180}$/.test(row.id) ||
      !row.company_id ||
      !row.name.trim() ||
      !row.title.trim() ||
      !fresh(row.published_at, at.getTime(), row.id === previewId ? DEFAULT_POSTED : 21) ||
      roles.has(row.id)
    )
      continue;
    const job = { ...row, cities: [...new Set(row.cities.filter((id) => places.has(id)))] };
    const regional = job.location_scope === "regional" && job.location_label && job.listing_country
      ? countriesByCode.get(job.listing_country) : undefined;
    if (!job.cities.length && !regional) continue;
    roles.set(job.id, job);
    add("/jobs", "jobs worldwide", job, "all");
    const team = slug(job.team);
    const department = jobDepartment(job.team);
    if (team) add("/jobs/team/" + team, job.team + " jobs", job, "team",
      department ? "/?department=" + department : "/");
    const countries = new Set<string>();
    if (job.workplace === "Remote") {
      add("/jobs/remote", "remote jobs", job, "remote", "/?work=Remote");
      if (department) add("/jobs/remote/" + team, "remote " + team + " jobs", job,
        "remoteTeam", "/?work=Remote&department=" + department);
    }
    for (const c of regional ? [regional] : job.cities.map((id) => places.get(id)!)) {
      const id = c.id;
      const country = "/jobs/" + slug(c.country);
      if (!countries.has(country)) {
        countries.add(country);
        const name =
          (["US", "GB", "NL"].includes(c.country_code) ? "the " : "") +
          c.country;
        const link = "/?country=" + c.country_code;
        add(country, "jobs in " + name, job, "country", link);
        if (job.workplace === "Remote")
          add(
            country + "/remote",
            "remote jobs in " + name,
            job,
            "remote",
            link + "&work=Remote",
          );
      }
      if (regional || job.location_scope === "country" || slug(c.country) === id) continue;
      const path = country + "/" + id;
      add(path, "jobs in " + c.label, job, "city", "/?city=" + id);
      if (job.workplace === "Hybrid")
        add(path + "/hybrid", "hybrid jobs in " + c.label, job, "hybrid", "/?city=" + id + "&work=Hybrid");
      if (team)
        add(
          path + "/" + team,
          job.team + " jobs in " + c.label,
          job,
          "local",
          "/?city=" + id + (department ? "&department=" + department : ""),
        );
    }
  }
  // Avoid empty or near-duplicate long-tail collections. Never publish filter combinations blindly.
  for (const [path, page] of pages) {
    const min =
      (
        { country: 3, city: 3, remote: 5, team: 10, local: 15, remoteTeam: 15, hybrid: 25 } as Record<
          string,
          number
        >
      )[page.kind] ?? 1;
    const parent = pages.get(path.slice(0, path.lastIndexOf("/")));
    const focused = page.kind === "hybrid" || page.kind === "remoteTeam";
    if (page.jobs.length < min || (parent && page.jobs.length === parent.jobs.length)) {
      pages.delete(path);
      continue;
    }
    // Reuse the count needed for publication when rendering and paging.
    if (page.kind === "all") continue;
    page.employers = new Set(page.jobs.map(job => job.company_id)).size;
    if (
      page.employers < 2 ||
      (focused && (page.employers < 5 ||
        page.jobs.filter(j => j.substantive !== false).length < 10 ||
        (parent && page.jobs.length >= parent.jobs.length * 0.9)))
    )
      pages.delete(path);
  }
  return { places, pages, roles, at };
}
type Directory = ReturnType<typeof directory>;
// Build the partitions at most once per immutable Directory snapshot. A child
// request then serialises only its own paths. Keep the original sixteen hash
// groups and give a group another file if it exceeds the per-file budget.
const sitemapCache = new WeakMap<Directory, Map<number, string[]>>();
const singleFile = -1;
const shardSize = 5000;
function partitions(d: Directory) {
  const existing = sitemapCache.get(d);
  if (existing) return existing;
  const files = new Map<number, string[]>();
  const paths: string[] = [...d.pages.keys()];
  for (const job of d.roles.values()) {
    if (job.substantive !== false && !job.repeated_listing) paths.push(jobUrl(job));
  }
  if (paths.length <= shardSize) {
    files.set(singleFile, paths);
  } else {
    const counts = Array<number>(16).fill(0);
    for (const path of paths) {
      const bucket = fnv1a(path) >>> 28;
      const id = bucket + 16 * Math.floor(counts[bucket]++ / shardSize);
      const file = files.get(id);
      if (file) file.push(path);
      else files.set(id, [path]);
    }
  }
  sitemapCache.set(d, files);
  return files;
}
export function sitemap(d: Directory, shard?: number) {
  const files = partitions(d);
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  if (shard === undefined && !files.has(singleFile)) {
    // Each file lists both /job/ and /jobs/. Its public URL must be at root.
    return xml + `<sitemapindex ${ns}>` + [...files.keys()].sort((a, b) => a - b).map(id =>
      `<sitemap><loc>${origin}/jobs-sitemap-${id}.xml</loc></sitemap>`).join("\n") + "</sitemapindex>";
  }
  const selected = files.get(shard ?? singleFile);
  if (!selected) return "";
  return xml + `<urlset ${ns}>` + selected.map(path =>
    `<url><loc>${origin + path}</loc></url>`).join("\n") + "</urlset>";
}
export function frame(
  path: string,
  title: string,
  summary: string,
  body: string,
  schema: object | object[],
  index = true,
) {
  const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
  const canonical = esc(origin + path);
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=1280">${themeScript}
 ${index ? "" : '<meta name="robots" content="noindex">'}<title>${esc(title)} | EzJobs</title><meta name="description" content="${esc(summary)}"><link rel="canonical" href="${canonical}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(summary)}"><meta property="og:url" content="${canonical}">
 <meta property="og:site_name" content="EzJobs"><meta property="og:image" content="${origin}/og-image.jpg?v=gold-2"><meta property="og:image:alt" content="EzJobs. Jobs worldwide from employer career pages"><meta name="twitter:card" content="summary_large_image">
 <link rel="license" href="/lucide-license.txt"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png?v=gold-2"><link rel="icon" type="image/png" sizes="192x192" href="/icon-192.png?v=gold-2"><link rel="icon" sizes="any" type="image/svg+xml" href="/ezjobs-mark.svg?v=gold-2"><link rel="preload" href="/fonts/admin/geist.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/directory.css"><script type="module" src="/directory-app.js"></script>
 <script type="application/ld+json">${json}</script></head><body>
 <div id="root"></div>
 <header class="directory-fallback"><nav><a href="/"><img alt="" src="/ezjobs-mark.svg?v=gold-2" width="22" height="22">EzJobs</a><a href="/map">Job Maps</a><a href="/?list=1">Job List</a><a href="/tracker">Job Tracker</a><a href="/auto-apply">Auto Apply</a><a href="/jobs"${/^\/jobs?(\/|$)/.test(path) ? ' aria-current="page"' : ""}>Directory</a><a href="/guides">Guides</a><a href="/about">About</a><a href="/pricing">Pricing</a></nav></header>
 <div id="directory-content"><main>${body}</main><footer><a href="/">Search all roles</a> <a href="/guides">Guides</a> <a href="/privacy">Privacy</a></footer></div></body></html>`;
}
// Keep the real navigation available even when the catalogue cannot answer.
export function directoryNotice(path: string, temporary: boolean) {
  const job = temporary && /^\/job\/([a-z0-9-]{1,180})$/.exec(path)?.[1];
  const title = temporary ? "Page temporarily unavailable" : "Listing unavailable";
  const summary = temporary
    ? job
      ? "We couldn’t load this job page. You can look for the role in Job List or try again later."
      : "We couldn’t load the latest jobs. Please try again later."
    : "This listing is no longer available. Browse current roles in the directory.";
  // DirectoryContent treats .action links as evidence of a role preview.
  const links = temporary
    ? [job ? anchor("/?job=" + job, "Open in Job List") : anchor("/", "Search jobs"), anchor(path, "Try again")]
    : [anchor("/jobs", "Browse current roles"), anchor("/", "Search jobs")];
  return frame(
    path, title, summary,
    `<article><h1>${title}</h1><p>${summary}</p><div class="links">${links.join(" ")}</div></article>`,
    { "@context": "https://schema.org", "@type": "WebPage", name: title },
    temporary,
  );
}

function location(d: Directory, j: Entry) {
  if (j.location_scope === "regional" && j.location_label) return placeName(j.location_label);
  return [
    ...new Set(
      j.cities.map((id) => {
        const c = d.places.get(id)!;
        return j.location_scope === "country" || c.label === c.country
          ? c.country
          : c.label + ", " + c.country;
      }),
    ),
  ].join(" · ");
}
const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });
function salary(j: Entry) {
  if (j.currency !== "GBP" || !j.salary_min) return "";
  const high = j.salary_max && j.salary_max > j.salary_min ? " to " + pounds.format(j.salary_max) : "";
  return " · " + pounds.format(j.salary_min) + high + " a year";
}
function cards(d: Directory, jobs: Entry[]) {
  return `<ul class="cards">${jobs
    .map(
      (j) => `<li><a href="${jobUrl(j)}"><strong>${esc(clean(j.title))}</strong>
 <span>${esc(clean(j.name))}</span><small>${isOpenRole(j.id, j.company_id) ? "Free to apply" : "Preview"} · ${esc(location(d, j))}${j.workplace && j.workplace !== "Not stated" ? " · " + esc(j.workplace) : ""}${salary(j)} · ${j.posted_precision === "unknown" ? "Spotted" : "Posted"} ${date(j.published_at)}</small></a></li>`,
    )
    .join("")}</ul>`;
}
export function breadcrumbs(items: [string, string][]) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: items.map(([path, name], index) => ({
      "@type": "ListItem", position: index + 1, name, item: origin + path,
    })),
  };
}

// Only build the visible first-page facts when a collection is requested.
// Pagination and subsequent visits reuse the same snapshot's counts.
const highlights = new WeakMap<Listing, { copy: string; examples: string }>();
function hiringSummary(p: Listing, at: Date) {
  const cached = highlights.get(p);
  if (cached !== undefined) return cached;
  let free = 0, spotted = 0, recent = 0;
  const week = at.getTime() - 7 * 86400000;
  const work = { Remote: 0, Hybrid: 0, "On-site": 0, "Not stated": 0 };
  const companies = new Map<string, { name: string; count: number }>();
  for (const j of p.jobs) {
    if (isOpenRole(j.id, j.company_id)) free++;
    if (j.posted_precision === "unknown") spotted++;
    else if (j.posted_precision === "exact" && Date.parse(j.published_at) >= week) recent++;
    const pattern = Object.hasOwn(work, j.workplace) ? j.workplace as keyof typeof work : "Not stated";
    work[pattern]++;
    const company = companies.get(j.company_id);
    if (company) company.count++;
    else companies.set(j.company_id, { name: clean(j.name), count: 1 });
  }
  const featured = [...companies.values()].sort((a, b) => b.count - a.count)
    .slice(0, 3);
  const posted = p.jobs.length - spotted;
  const dates = [
    posted && posted.toLocaleString("en-GB") + " with an employer posting date",
    spotted && spotted.toLocaleString("en-GB") + " marked Spotted using the first date we saw them",
  ].filter(Boolean).join(" and ");
  const access = free === 0 ? "Application links require a pass."
    : free.toLocaleString("en-GB") + (free === 1 ? " role includes" : " roles include") + " a free application link.";
  const places = Object.entries(work).filter(([, n]) => n > 0);
  const patterns = places.length < 2 ? "" :
    '<div class="work-patterns" role="group" aria-label="Jobs by work arrangement">' +
    places.map(([key, n]) => '<span><b>' + n.toLocaleString("en-GB") + "</b> " + key + "</span>").join("") + "</div>";
  const time = at.toISOString();
  const when = '<time datetime="' + time + '">' + date(time) + " UTC</time>";
  const lastWeek = recent ? recent.toLocaleString("en-GB") +
    (recent === 1 ? " job has" : " jobs have") + " an employer posting date in the past 7 days. " : "";
  const names = featured.map(({name, count}) => esc(name) + " (" + count.toLocaleString("en-GB") + ")").join(" · ");
  const question = p.kind === "country" || p.kind === "city"
    ? "Which employers are hiring " + esc(p.title.slice(5)) + "?"
    : "Which employers have the most listings?";
  const copy = '<div class="hiring-summary"><h2>' + question + '</h2><p>' + names + '</p>' + patterns +
    '<p>' + lastWeek + access + '</p><details><summary>How EzJobs counts these jobs · ' + when + '</summary>' +
    '<p>Each listing counts once in this collection, even if it names several cities. We use employer career feeds from the last 21 days. ' +
    'This includes ' + dates + '. <a href="/about">How we check listings</a></p></details></div>';
  const result = { copy, examples: featured.map(c => c.name).filter(name => name && name.length <= 35).join(", ") };
  highlights.set(p, result);
  return result;
}
const groupNames: Record<string, string> = {
  country: "By country",
  city: "By city",
  team: "By team",
  remote: "Remote work",
  remoteTeam: "Remote jobs by team",
  hybrid: "Hybrid jobs by city",
  local: "Teams by city",
};
// Compare like-for-like collections from this snapshot. Avoid summing across
// overlapping locations or running a second catalogue query.
function comparison(d: Directory, path: string, parent: Listing) {
  const teams = parent.kind === "city";
  if (!teams && parent.kind !== "all" && parent.kind !== "country") return "";
  const ranked = [...d.pages].filter(([url, p]) =>
    p.kind === (teams ? "local" : "city") && url.startsWith(path + "/"),
  ).sort(([, a], [, b]) => b.jobs.length - a.jobs.length).slice(0, 8);
  if (ranked.length < 2) return "";
  const cutoff = d.at.getTime() - 7 * 86400000;
  const rows = ranked.map(([url, p]) => {
    let posted = 0, hybrid = 0;
    for (const j of p.jobs) {
      if (j.posted_precision === "exact" && Date.parse(j.published_at) >= cutoff) posted++;
      if (j.workplace === "Hybrid") hybrid++;
    }
    const cells = [p.jobs.length, p.employers!, posted, hybrid];
    return '<tr><th scope="row">' + anchor(url, p.title) + '</th>' +
      cells.map(n => '<td>' + n.toLocaleString("en-GB") + '</td>').join("") + '</tr>';
  });
  const title = teams ? "Compare teams " + parent.title.slice(5) :
    "Compare cities" + (parent.kind === "country" ? " " + parent.title.slice(5) : "");
  return `<section class="market-comparison" id="compare-jobs" tabindex="-1">
    <h2>${esc(title)}</h2>
    <table><caption>Largest published collections by job count · ${date(d.at.toISOString())} UTC</caption>
    <thead><tr><th scope="col">Collection</th><th scope="col">Jobs</th><th scope="col">Employers</th>
    <th scope="col">Posted in 7 days</th><th scope="col">Hybrid</th></tr></thead>
    <tbody>${rows.join("")}</tbody></table>
    <small>Jobs cover 21 days. The seven-day figure uses exact employer dates. Hybrid counts only roles marked hybrid.${teams ? "" : " Jobs can appear in several cities."}</small>
  </section>`;
}
const relatedLinks = new WeakMap<Listing, { menu: string; body: string }>();
function links(d: Directory, path: string) {
  const listing = d.pages.get(path)!;
  const cached = relatedLinks.get(listing);
  if (cached) return cached;
  const groups = new Map<string, string[]>();
  // Every public collection is related to the root. Avoid constructing a
  // membership set of the entire catalogue for every visit to /jobs.
  const members = path === "/jobs" ? null : new Set(listing.jobs);
  const geographic = ["country", "city", "local", "hybrid"].includes(listing.kind);
  for (const [url, p] of d.pages) {
    if (url === path || url === "/jobs") continue;
    if (members && !url.startsWith(path + "/") && !path.startsWith(url + "/")) {
      // A single cross-listed role should not send a city visitor to unrelated cities.
      if (geographic && !["team", "remoteTeam"].includes(p.kind) && url !== "/jobs/remote") continue;
      if (!p.jobs.some(j => members.has(j))) continue;
    }
    const label = p.kind;
    if (!groups.has(label)) groups.set(label, []);
    groups
      .get(label)!
      .push(
        anchor(
          url,
          p.title.charAt(0).toUpperCase() +
            p.title.slice(1) +
            " (" +
            p.jobs.length +
            ")",
        ),
      );
  }
  const sections = Object.entries(groupNames).filter(([key]) => groups.has(key));
  const table = comparison(d, path, listing);
  const result = {
    menu: table || sections.length > 1
      ? '<nav class="directory-jumps" aria-label="Browse job groups">' +
        (table ? anchor("#compare-jobs", listing.kind === "city" ? "Compare teams" : "Compare cities") : "") +
        sections.map(([key, label]) => anchor("#by-" + key, label)).join("") + "</nav>"
      : "",
    body: table + sections.map(([key, label]) =>
      `<section id="by-${key}" tabindex="-1"><h2>${label}</h2><div class="links">${groups.get(key)!.sort().join(" ")}</div></section>`,
    ).join(""),
  };
  relatedLinks.set(listing, result);
  return result;
}
export function collection(d: Directory, path: string) {
  const parts = path.match(/^(.*)\/page\/([1-9]\d*)$/);
  const base = parts?.[1] ?? path;
  const page = parts ? Number(parts[2]) : 1;
  const size = 60;
  const p = d.pages.get(base);
  if (!p || (parts && page === 1) || (page - 1) * size >= p.jobs.length)
    return null;
  const employers = p.employers ??= new Set(p.jobs.map(j => j.company_id)).size;
  const related = parts ? null : links(d, base);
  const pilot = !parts && pilotPaths.includes(base) && p.jobs.length >= 10 && employers >= 3;
  const month = pilot ? d.at.toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }) : "";
  const title = p.jobs.length + " " + p.title +
    (pilot ? " | " + month : parts ? " · Page " + page : "");
  const stream = p.jobs.slice((page - 1) * size, page * size);
  const more =
    page * size < p.jobs.length
      ? anchor(base + "/page/" + (page + 1), "Next page")
      : "";
  const earlier =
    page > 1
      ? anchor(
          page === 2 ? base : base + "/page/" + (page - 1),
          "Previous page",
        )
      : "";
  // The hub reaches each block of ten. Each block links its remaining
  // pages directly, without duplicating the adjacent Previous/Next links.
  const jumps: string[] = [];
  const pages = Math.ceil(p.jobs.length / size);
  if (page === 1 || page % 10 === 0) {
    const end = Math.min(pages, page === 1 ? 9 : page + 9);
    for (let n = page + 2; n <= end; n++)
      jumps.push(anchor(base + "/page/" + n, "Page " + n));
  }
  if (page === 1) {
    for (let n = 10; n <= pages; n += 10)
      jumps.push(anchor(base + "/page/" + n, "Page " + n));
  }
  const pagination = earlier || more
    ? '<nav class="links" aria-label="Results pages">' + earlier + more + jumps.join(" ") + "</nav>" : "";
  const facts = parts ? null : hiringSummary(p, d.at);
  const lead = `${title} at ${employers} companies`;
  const examples = facts?.examples && lead.length + facts.examples.length < 103 ? ", including " + facts.examples : "";
  const summary = lead + examples + ". Preview jobs posted or spotted in the last 21 days.";
  const scope = new URL(p.link, origin).searchParams;
  const map = p.kind === "city" ? "focus=" + scope.get("city")
    : p.kind === "country" ? "market=" + scope.get("country") : "";
  const trail: [string, string][] = [["/jobs", "Job directory"]];
  const ancestors = base.split("/").slice(2, -1);
  let parent = "/jobs";
  for (const slug of ancestors) {
    parent += "/" + slug;
    const collection = d.pages.get(parent);
    if (collection) trail.push([parent, collection.title]);
  }
  if (base !== "/jobs") trail.push([base, p.title]);
  if (parts) trail.push([path, "Page " + page]);
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: origin + path,
    description: summary,
    publisher: { "@type": "Organization", name: "EzJobs", url: origin + "/" },
    ...(trail.length > 1 && { breadcrumb: breadcrumbs(trail) }),
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: p.jobs.length,
      itemListElement: stream.map((j, i) => ({
        "@type": "ListItem", position: (page - 1) * size + i + 1, url: origin + jobUrl(j),
        name: clean(j.title) + " at " + clean(j.name),
      })),
    },
  };
  return frame(
    path,
    title,
    summary,
    `<section>${path === "/jobs" ? '<span class="directory-label">Job directory</span>' : '<a href="/jobs">Job directory</a>'}
 <h1>${esc(title.replace(/^\d+/, p.jobs.length.toLocaleString("en-GB")))}</h1>
 <p>${employers.toLocaleString("en-GB")} ${path === "/jobs" ? "employers" : "companies"} · Preview every role for free.</p>
 ${facts?.copy ?? ""}
 ${path === "/jobs/united-kingdom" || path === "/jobs/united-kingdom/london/hybrid" ? `<p><a href="${studyPath}">How to check UK jobs with no work pattern listed</a></p>` : ""}
 ${p.kind === "hybrid" ? "<p>Hybrid schedules vary. Check the office address and number of days on site before applying.</p>" : ""}
 ${p.kind === "remote" || p.kind === "remoteTeam" ? "<p>Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.</p>" : ""}
 <a class="action" href="${esc(everyIndustry(p.link))}" rel="nofollow">${p.link === "/" ? "Search the full catalogue" : "Filter these jobs"}</a> ${map ? anchor(everyIndustry("/map?" + map + "&posted=21"), "Explore the area on Job Maps") : ""}${related?.menu ?? ""}</section>
 <h2>${parts ? "More roles" : "Latest roles"}</h2>${cards(d, stream)}${pagination}${related?.body ?? ""}`,
    schema,
  );
}
// Employer feeds often decorate section headings with icons or bullets.
const roleHeading = /^([^\p{L}\p{N}\r\n]{0,32})(?:about (?:the|this) (?:role|position|job)|the (?:role|opportunity)|in this role|what you(?:[’']ll| will) (?:do|be doing)|how you(?:[’']ll| will) contribute|your (?:role|mission|responsibilities)|responsibilities|job description|(?:deine|ihre) aufgaben|was dich erwartet|wat ga je doen|jouw rol)\b/imu;

/** A free excerpt needs to describe the work. A company introduction or a short fragment alone is insufficient. */
export function searchPreview(link: string, text: string) {
  if (text.length < 300 || text.length > 850 || !URL.canParse(link)) return false;
  const url = new URL(link);
  if (url.protocol !== "https:" || url.username || url.password || url.port || !url.hostname.includes(".") ||
      (url.pathname === "/" && !url.search)) return false;
  if (!roleHeading.test(text) && !/\b(?:you(?:[’']ll| will) (?:be|work|lead|build|manage|develop|design|support|help)|responsible for|key responsibilities|in this (?:position|role)|deine aufgaben|ihre aufgaben|tes missions|vos missions|tus responsabilidades)\b/i.test(text)) return false;
  return new Set(text.toLowerCase().match(/\p{L}+/gu)).size >= 30;
}

// Keep the rest of the description, embedded links and contact details out of previews.
// Never include a short description in its entirety.
export function previewText(full: string) {
  const plain = full
    .replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+|\b[\w.-]+\.[a-z]{2,}\/\S+/gi, "")
    .trim();
  // Match at a line boundary and leave the decoration out of the excerpt.
  const heading = roleHeading.exec(plain);
  const offset = heading ? heading.index + heading[1].length : 0;
  const start = plain.length - offset >= 450 ? offset : 0;
  const cut = plain
    .slice(start, start + Math.min(850, Math.floor(plain.length * 0.32)))
    .trim();
  if (cut.length < 50) return "";
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return end > cut.length * 0.6
    ? cut.slice(0, end + 1)
    : cut.replace(/\s+\S*$/, "").slice(0, cut.length - 1) + "…";
}
export function lockedOffer(id: string) {
  return `<p>Free preview · ${PASS_BENEFIT}</p>
 <p><strong>${WEEKLY_OFFER}</strong></p>
 <div class="links"><a class="action" href="/?job=${esc(id)}">Unlock with a pass</a><a href="/pricing">Compare passes</a></div>`;
}

export function detail(d: Directory, j: Entry, r: CatalogueRole) {
  if (
    !r ||
    r.id !== j.id ||
    r.company.id !== j.company_id ||
    r.status !== "open" ||
    !fresh(r.published_at, Date.now(), DEFAULT_POSTED) ||
    (!fresh(r.published_at) && (r.posted_precision !== "exact" || !j.substantive ||
      !(Date.parse(r.fetched_at) >= Date.now() - 36 * 3600000))) ||
    !(Date.parse(r.fetched_at) >= Date.now() - 3 * 86400000) ||
    !/^https:\/\//i.test(r.source_url)
  )
    return null;
  const title = clean(r.title + " at " + r.company.name);
  const place = location(d, j);
  const free = isOpenRole(r.id, r.company.id);
  const summary = [
    title, place, r.workplace !== "Not stated" && r.workplace,
    (r.posted_precision === "unknown" ? "Spotted " : "Posted ") + date(r.published_at),
    free ? "Free application on the employer site" : "Free preview. A pass opens the application link",
  ].filter(Boolean).join(" · ");
  const full = clean(r.description ?? "").trim();
  const text = free ? full : previewText(full);
  const facts = [r.team, r.workplace, r.seniority].filter(
    (v) => v && v !== "Not stated",
  );
  if (r.salary_min && r.currency === "GBP")
    facts.push(
      "£" +
        r.salary_min.toLocaleString("en-GB") +
        (r.salary_max ? " to £" + r.salary_max.toLocaleString("en-GB") : "+") +
        " a year",
    );
  const description = text
    .split(/\n+/)
    .filter(Boolean)
    .map((line) => "<p>" + esc(line) + "</p>")
    .join("");
  const path = jobUrl(j);
  const index = fresh(r.published_at) && !j.repeated_listing && j.substantive !== false && !!text;
  // Google's job data applies only to complete, freely readable postings. Never infer remote
  // eligibility, an employer deadline, or an exact address from a map marker.
  const offices = j.cities.map((id) => d.places.get(id)!);
  const named = offices.length > 0 && r.location_scope === "city" && offices.every((c) =>
    !c.id.startsWith("country:") && r.location_label?.toLowerCase().includes(c.label.toLowerCase()));
  const website = /^https:\/\/[^/]+/.exec(r.company.website ?? "")?.[0];
  const schema =
    (index && free && r.posted_precision === "exact" && r.workplace !== "Remote" && named
      ? jobPosting({
          title: clean(r.title), employer: clean(r.company.name), description, length: text.length,
          site: website && !sharedHost.test(new URL(website).hostname) ? r.company.website : undefined,
          posted: r.published_at, url: origin + path,
          places: offices.map((c) => [c.label, "", c.country_code]),
          pay: r.salary_min && r.currency === "GBP"
            ? { min: r.salary_min, max: r.salary_max ?? r.salary_min, currency: r.currency } : null,
        })
      : null) ?? {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description: summary,
          breadcrumb: breadcrumbs([["/jobs", "Job directory"], [path, title]]),
          url: origin + path,
        };
  const countries = (job: Entry) => new Set(job.listing_country ? [job.listing_country]
    : job.cities.map(id => d.places.get(id)!.country_code));
  const markets = countries(j);
  // Direct requests only contain the target and at most 24 suggestions.
  // Link confirmed collection paths from that subset, never an invented city.
  const browse = new Set<string>();
  const addCollection = (url: string) => {
    const page = d.pages.get(url);
    if (page) browse.add(anchor(url, page.title.charAt(0).toUpperCase() + page.title.slice(1)));
  };
  for (const place of d.places.values()) {
    if (!markets.has(place.country_code)) continue;
    const country = "/jobs/" + slug(place.country);
    addCollection(country);
    if (j.location_scope === "city" && j.cities.includes(place.id)) {
      addCollection(country + "/" + place.id);
    }
  }
  addCollection("/jobs/team/" + slug(j.team));
  if (j.workplace === "Remote") addCollection("/jobs/remote");
  browse.add(anchor(everyIndustry("/?employer=" + encodeURIComponent(j.company_id)), "Jobs at " + clean(j.name)));
  const pool = [...d.roles.values()].filter(a => a.team === j.team && !a.repeated_listing);
  const similar: Entry[] = [];
  const seen = new Set([j.company_id]);
  for (const scope of ["city", "country", "world"]) {
    for (const a of pool) {
      if (similar.length >= 6) break;
      if (seen.has(a.company_id)) continue;
      if (scope === "city" && (j.location_scope !== "city" || a.location_scope !== "city" ||
          !a.cities.some(id => j.cities.includes(id)))) continue;
      if (scope === "country" && ![...countries(a)].some(code => markets.has(code))) continue;
      seen.add(a.company_id);
      similar.push(a);
    }
  }
  return frame(
    path,
    title,
    summary,
    `<section><a href="/jobs">Job directory</a><h1>${esc(clean(r.title))}</h1>
 <strong>${esc(clean(r.company.name))}</strong><p>${esc(place)} · ${r.posted_precision === "unknown" ? "Spotted" : "Posted"} ${date(r.published_at)}</p>
 <p>${esc(facts.join(" · "))}</p>
 ${
   free
     ? `<div class="links"><a class="action" href="${esc(r.source_url)}" rel="noopener noreferrer" target="_blank">Apply on employer site</a>
 <a href="/?job=${r.id}">Save or prioritise</a></div>`
     : lockedOffer(r.id)
 }</section>
 ${description ? `<article><h2>${free ? "Job description" : "Job preview"}</h2><div data-role-preview>${description}</div></article>` : ""}
 ${similar.length ? "<h2>More roles in " + esc(j.team) + "</h2>" + cards(d, similar) : ""}<section><h2>Keep searching</h2><div class="links">${[...browse].join(" ")}</div></section>`,
    schema,
    index,
  );
}
