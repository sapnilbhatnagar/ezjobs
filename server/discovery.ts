import { jobDepartment } from "../shared/jobTeams.ts";
import { pilotPaths } from "../shared/searchPilot.ts";
import { fnv1a, isOpenRole } from "../src/lib/accessRules.ts";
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
const fresh = (time: string, at = Date.now()) =>
  Date.parse(time) >= at - 21 * 86400000 && Date.parse(time) <= at;
const esc = (value: string) =>
  value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
const clean = (value: string) =>
  value.replace(/[\u2190-\u21ff✓✔✅]/g, "").replaceAll("—", ", ");
const anchor = (url: string, label: string) =>
  `<a href="${esc(url)}">${esc(label)}</a>`;
const postedDate = new Intl.DateTimeFormat("en-GB", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const date = (iso: string) => postedDate.format(new Date(iso));
const jobUrl = (job: Entry) => "/job/" + job.id;

export function directory(rows: Entry[], cities: City[], at = new Date()) {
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
      !fresh(row.published_at, at.getTime()) ||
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
// Keep the submitted URL stable. Hashing by canonical path avoids moving
// thousands of URLs between files whenever a new role reaches the front.
export function sitemap(d: Directory, shard?: number) {
  const paths = [
    ...d.pages.keys(),
    ...Array.from(d.roles.values()).filter(j=>j.substantive!==false).map(jobUrl),
  ];
  const xml = '<?xml version="1.0" encoding="UTF-8"?>\n';
  const ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
  const bucket = (path:string) => fnv1a(path) >>> 28;
  if (shard === undefined && paths.length > 8000) {
    const ids = [...new Set(paths.map(bucket))].sort((a,b)=>a-b);
    return xml + `<sitemapindex ${ns}>` + ids.map(id=>
      `<sitemap><loc>${origin}/jobs/sitemap/${id}</loc></sitemap>`).join("\n") + "</sitemapindex>";
  }
  const selected = shard === undefined ? paths : paths.filter(path=>bucket(path)===shard);
  return xml + `<urlset ${ns}>` + selected.map(path=>
    `<url><loc>${origin + path}</loc></url>`).join("\n") + "</urlset>";
}
function frame(
  path: string,
  title: string,
  summary: string,
  body: string,
  schema: object,
  index = true,
) {
  const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=1280">
 ${index ? "" : '<meta name="robots" content="noindex">'}<title>${esc(title)} | EzJobs</title><meta name="description" content="${esc(summary)}"><link rel="canonical" href="${origin + path}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(summary)}"><meta property="og:url" content="${origin + path}">
 <link rel="license" href="/lucide-license.txt"><link rel="icon" type="image/png" sizes="32x32" href="/favicon-signal-32.png?v=gold-2"><link rel="icon" sizes="any" type="image/svg+xml" href="/favicon-signal.svg?v=gold-2"><link rel="preload" href="/fonts/admin/geist.woff2" as="font" type="font/woff2" crossorigin><link rel="stylesheet" href="/directory.css"><script type="module" src="/directory-app.js"></script>
 <script type="application/ld+json">${json}</script></head><body>
 <div id="root"></div>
 <header class="directory-fallback"><nav><a href="/"><img alt="" src="/ezjobs-mark.svg?v=gold-2" width="22" height="22">EzJobs</a><a href="/">Job List</a><a href="/map">Job Maps</a><a href="/tracker">Job Tracker</a><a href="/jobs">Directory</a><a href="/pricing">Pricing</a></nav></header>
 <div id="directory-content"><main>${body}</main><footer><a href="/">Search all roles</a> <a href="/guides">Guides</a> <a href="/privacy">Privacy</a></footer></div></body></html>`;
}
// Keep the real navigation available even when the catalogue cannot answer.
export function directoryNotice(path: string, temporary: boolean) {
  const title = temporary ? "Jobs are taking longer to load" : "Listing unavailable";
  const summary = temporary
    ? "We couldn’t load the latest jobs. Please try again in a minute."
    : "This listing is no longer available. Browse current roles in the directory.";
  const link = temporary
    ? `<a class="action" href="${esc(path)}">Try again</a>`
    : '<a class="action" href="/jobs">Browse current roles</a>';
  return frame(
    path, title, summary,
    `<article><h1>${title}</h1><p>${summary}</p><div class="links">${link}<a href="/">Search jobs</a></div></article>`,
    { "@context": "https://schema.org", "@type": "WebPage", name: title },
    false,
  );
}

function location(d: Directory, j: Entry) {
  if (j.location_scope === "regional" && j.location_label) return j.location_label;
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
const groupNames: Record<string, string> = {
  country: "By country",
  city: "By city",
  team: "By team",
  remote: "Remote work",
  remoteTeam: "Remote jobs by team",
  hybrid: "Hybrid jobs by city",
  local: "Teams by city",
};
function links(d: Directory, path: string) {
  const groups = new Map<string, string[]>();
  // Every public collection is related to the root. Avoid constructing a
  // membership set of the entire catalogue for every visit to /jobs.
  const members = path === "/jobs" ? null : new Set(d.pages.get(path)?.jobs);
  for (const [url, p] of d.pages) {
    if (url === path || url === "/jobs") continue;
    if (members && !url.startsWith(path + "/") && !p.jobs.some(j => members.has(j))) continue;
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
  return {
    menu: sections.length > 1
      ? '<nav class="directory-jumps" aria-label="Browse job groups">' +
        sections.map(([key, label]) => anchor("#by-" + key, label)).join("") + "</nav>"
      : "",
    body: sections.map(([key, label]) =>
      `<section id="by-${key}" tabindex="-1"><h2>${label}</h2><div class="links">${groups.get(key)!.sort().join(" ")}</div></section>`,
    ).join(""),
  };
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
  const focused = p.kind === "hybrid" || p.kind === "remoteTeam";
  const free = pilot || focused ? p.jobs.filter(j => isOpenRole(j.id, j.company_id)).length : 0;
  const summary = focused
    ? `${title} from ${employers} companies in the last 21 days. Preview every role. ${free} include a free application link.`
    : pilot
    ? `${employers} companies have listed ${p.jobs.length} roles in the last 21 days. ${free} include a free application link. Preview every role and check the location and work arrangements before applying.`
    : `${title} at ${employers} companies. Browse the last 21 days of employer postings. Preview every role for free. Selected roles include a free application link.`;
  const schema = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: title,
    url: origin + path,
    description: summary,
  };
  return frame(
    path,
    title,
    summary,
    `<section>${path === "/jobs" ? '<span class="directory-label">Job directory</span>' : '<a href="/jobs">Job directory</a>'}
 <h1>${esc(title.replace(/^\d+/, p.jobs.length.toLocaleString("en-GB")))}</h1>
 <p>${path === "/jobs" ? `${employers.toLocaleString("en-GB")} employers · Last 21 days · Preview every role for free. Selected roles include a free application link.` : esc(summary)}</p>
 ${p.kind === "hybrid" ? "<p>Hybrid schedules vary. Check the office address and number of days on site before applying.</p>" : ""}
 ${p.kind === "remote" || p.kind === "remoteTeam" ? "<p>Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.</p>" : ""}
 <a class="action" href="${esc(p.link)}">${p.link === "/" ? "Search the full catalogue" : "Filter these jobs"}</a>${related?.menu ?? ""}</section>
 <h2>Latest roles</h2>${cards(d, stream)}${pagination}${related?.body ?? ""}`,
    schema,
  );
}
// Keep the rest of the description, embedded links and contact details out of previews.
// Never include a short description in its entirety.
export function previewText(full: string) {
  const plain = full
    .replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+|\b[\w.-]+\.[a-z]{2,}\/\S+/gi, "")
    .trim();
  // Prefer role-specific sections to repeated employer introductions.
  const heading = plain.search(
    /(?:^|\n) *(?:about (?:the|this) (?:role|position|job)|the role|what you(?:’|')ll do|your (?:role|responsibilities)|responsibilities|job description)\b/i,
  );
  const start = heading > 0 && plain.length - heading >= 450 ? heading : 0;
  const cut = plain
    .slice(start, start + Math.min(850, Math.floor(plain.length * 0.32)))
    .trim();
  if (cut.length < 50) return "";
  const end = Math.max(cut.lastIndexOf(". "), cut.lastIndexOf(".\n"));
  return end > cut.length * 0.6
    ? cut.slice(0, end + 1)
    : cut.replace(/\s+\S*$/, "") + "…";
}
export function detail(d: Directory, j: Entry, r: CatalogueRole) {
  if (
    !r ||
    r.id !== j.id ||
    r.company.id !== j.company_id ||
    r.status !== "open" ||
    !fresh(r.published_at) ||
    !(Date.parse(r.fetched_at) >= Date.now() - 3 * 86400000) ||
    !/^https:\/\//i.test(r.source_url)
  )
    return null;
  const title = clean(r.title + " at " + r.company.name);
  const place = location(d, j);
  const summary =
    title +
    " · " +
    place +
    " · " +
    (r.posted_precision === "unknown" ? "Spotted " : "Posted ") +
    date(r.published_at);
  const free = isOpenRole(r.id, r.company.id);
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
    .map((line) => "<p>" + esc(line) + "</p>")
    .join("");
  const city = d.places.get(j.cities[0])!;
  const path = jobUrl(j);
  // JobPosting applies only to complete, freely readable individual postings. Never infer
  // remote eligibility, an employer deadline, or an exact address from a map marker.
  const schema =
    free &&
    r.posted_precision === "exact" &&
    text.length >= 300 &&
    r.workplace !== "Remote" &&
    r.location_scope === "city" &&
    j.cities.length === 1 &&
    r.location_label?.toLowerCase().includes(city.label.toLowerCase())
      ? {
          "@context": "https://schema.org",
          "@type": "JobPosting",
          title: clean(r.title),
          description,
          datePosted: r.published_at,
          hiringOrganization: {
            "@type": "Organization",
            name: clean(r.company.name),
          },
          jobLocation: {
            "@type": "Place",
            address: {
              "@type": "PostalAddress",
              addressLocality: city.label,
              addressCountry: city.country_code,
            },
          },
          url: origin + path,
        }
      : {
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          url: origin + path,
        };
  const pool = [...d.roles.values()].filter(a=>a.team === j.team);
  const similar: Entry[] = [];
  const seen = new Set([j.company_id]);
  for (const local of [true, false]) {
    for (const a of pool) {
      if (similar.length >= 6) break;
      if (
        seen.has(a.company_id) ||
        (local && !a.cities.some((id) => j.cities.includes(id)))
      )
        continue;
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
     : `<p>Free preview · A pass includes the full description and apply link.</p>
 <div class="links"><a class="action" href="/?job=${r.id}">Unlock with a pass</a><a href="/pricing">From £3.99 a week</a></div>`
 }</section>
 ${description ? `<article><h2>${free ? "Job description" : "Job preview"}</h2>${description}</article>` : ""}
 ${similar.length ? "<h2>More roles in " + esc(j.team) + "</h2>" + cards(d, similar) : ""}<section><h2>Keep searching</h2><div class="links">${j.cities.map(id => anchor("/?city=" + id, d.places.get(id)!.label)).join(" ")} ${anchor("/?q=" + encodeURIComponent(j.name), "Jobs at " + clean(j.name))}</div></section>`,
    schema,
    j.substantive !== false && (free || !!text),
  );
}
