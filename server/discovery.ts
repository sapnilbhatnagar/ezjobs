import { isOpenRole } from "../src/lib/accessRules.ts";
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
  workplace: string;
  published_at: string;
  posted_precision: string;
  location_scope: string;
}
type Listing = { title: string; jobs: Entry[]; link: string; kind: string };
const slug = (value: string) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
const fresh = (time: string) =>
  Date.parse(time) >= Date.now() - 21 * 86400000 &&
  Date.parse(time) <= Date.now();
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
const date = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC",
  });
const jobUrl = (job: Entry) => "/job/" + job.id;

export function directory(rows: Entry[], cities: City[]) {
  const places = new Map(cities.map((c) => [c.id, c]));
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
      !isOpenRole(row.id, row.company_id) ||
      !fresh(row.published_at) ||
      roles.has(row.id)
    )
      continue;
    const job = { ...row, cities: row.cities.filter((id) => places.has(id)) };
    if (!job.cities.length) continue;
    roles.set(job.id, job);
    add("/jobs", "startup and tech jobs", job, "all");
    const team = slug(job.team);
    if (team) add("/jobs/team/" + team, job.team + " jobs", job, "team");
    const countries = new Set<string>();
    if (job.workplace === "Remote")
      add("/jobs/remote", "remote jobs", job, "remote", "/?work=Remote");
    for (const id of job.cities) {
      const c = places.get(id)!;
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
      if (job.location_scope === "country" || slug(c.country) === id) continue;
      const path = country + "/" + id;
      add(path, "jobs in " + c.label, job, "city", "/?city=" + id);
      if (team)
        add(
          path + "/" + team,
          job.team + " jobs in " + c.label,
          job,
          "local",
          "/?city=" + id,
        );
    }
  }
  // Avoid empty or near-duplicate long-tail collections. Never publish filter combinations blindly.
  for (const [path, page] of pages) {
    const min =
      (
        { country: 3, city: 3, remote: 5, team: 10, local: 15 } as Record<
          string,
          number
        >
      )[page.kind] ?? 1;
    const parent = pages.get(path.slice(0, path.lastIndexOf("/")));
    if (
      page.jobs.length < min ||
      (page.kind !== "all" &&
        new Set(page.jobs.map((j) => j.company_id)).size < 2) ||
      (parent && page.jobs.length === parent.jobs.length)
    )
      pages.delete(path);
  }
  return { places, pages, roles };
}
type Directory = ReturnType<typeof directory>;
export function sitemap(d: Directory) {
  return (
    '<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
    [...d.pages.keys(), ...Array.from(d.roles.values(), jobUrl)]
      .map((path) => `<url><loc>${origin + path}</loc></url>`)
      .join("\n") +
    "</urlset>"
  );
}
function frame(
  path: string,
  title: string,
  summary: string,
  body: string,
  schema?: object,
) {
  const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
  return `<!doctype html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
 <title>${esc(title)} | EzJobs</title><meta name="description" content="${esc(summary)}"><link rel="canonical" href="${origin + path}">
 <meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(summary)}"><meta property="og:url" content="${origin + path}">
 <link rel="icon" href="/favicon-eyes.svg"><link rel="stylesheet" href="/directory.css"><script type="module" src="/directory-analytics.js"></script>
 <script type="application/ld+json">${json}</script></head><body>
 <header><nav><a href="/"><img alt="" src="/ezjobs-mark.svg" width="26" height="26">ezjobs.</a><a href="/jobs">Browse jobs</a><a href="/map">Job Map</a><a href="/pricing">Pricing</a></nav></header>
 <main>${body}</main><footer><a href="/">Search all roles</a> <a href="/guides">Guides</a> <a href="/privacy">Privacy</a></footer></body></html>`;
}
function location(d: Directory, j: Entry) {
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
function cards(d: Directory, jobs: Entry[]) {
  return `<ul class="cards">${jobs
    .map(
      (j) => `<li><a href="${jobUrl(j)}"><strong>${esc(clean(j.title))}</strong>
 <span>${esc(clean(j.name))}</span><small>${esc(location(d, j))} · ${j.posted_precision === "unknown" ? "Spotted" : "Posted"} ${date(j.published_at)}</small></a></li>`,
    )
    .join("")}</ul>`;
}
function links(d: Directory, path: string, job?: Entry) {
  const groups = new Map<string, string[]>();
  for (const [url, p] of d.pages) {
    if (url === path || url === "/jobs" || (job && !p.jobs.includes(job)))
      continue;
    if (
      !job &&
      path !== "/jobs" &&
      !url.startsWith(path + "/") &&
      !p.jobs.some((j) => d.pages.get(path)?.jobs.includes(j))
    )
      continue;
    const label = (
      {
        country: "By country",
        city: "By city",
        local: "Teams by city",
        team: "By team",
        remote: "Remote work",
      } as Record<string, string>
    )[p.kind];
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
  return Array.from(
    groups,
    ([label, items]) =>
      `<section><h2>${label}</h2><div class="links">${items.sort().join(" ")}</div></section>`,
  ).join("");
}
export function collection(d: Directory, path: string) {
  const parts = path.match(/^(.*)\/page\/([1-9]\d*)$/);
  const base = parts?.[1] ?? path;
  const page = parts ? Number(parts[2]) : 1;
  const size = 60;
  const p = d.pages.get(base);
  if (!p || (parts && page === 1) || (page - 1) * size >= p.jobs.length)
    return null;
  const title =
    p.jobs.length + " " + p.title + (parts ? " · Page " + page : "");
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
  const pagination =
    earlier || more ? '<div class="links">' + earlier + more + "</div>" : "";
  const summary = `${title} at ${new Set(p.jobs.map((j) => j.company_id)).size} companies. These roles are open on the free plan and come directly from employer job boards. EzJobs lists the last 21 days.`;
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
    `<section><a href="/jobs">Job directory</a><h1>${esc(title)}</h1><p>${esc(summary)}</p>
 ${p.kind === "remote" ? "<p>Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.</p>" : ""}
 <a class="action" href="${esc(p.link)}">Search the full catalogue</a></section>
 ${path === "/jobs" ? links(d, path) : ""}<h2>Latest roles</h2>${cards(d, stream)}${pagination}${base === "/jobs" ? "" : links(d, base)}`,
    schema,
  );
}
export function detail(d: Directory, j: Entry, r: CatalogueRole) {
  if (
    !r ||
    r.id !== j.id ||
    r.company.id !== j.company_id ||
    !isOpenRole(r.id, r.company.id) ||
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
  const text = clean(r.description ?? "").trim();
  const description = text
    .split(/\n+/)
    .map((line) => "<p>" + esc(line) + "</p>")
    .join("");
  const city = d.places.get(j.cities[0])!;
  const path = jobUrl(j);
  // JobPosting applies only to complete, freely readable individual postings. Never infer
  // remote eligibility, an employer deadline, or an exact address from a map marker.
  const schema =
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
  const similar = Array.from(d.roles.values())
    .filter((a) => a.id !== j.id && a.team === j.team)
    .slice(0, 6);
  return frame(
    path,
    title,
    summary,
    `<section><a href="/jobs">Job directory</a><h1>${esc(clean(r.title))}</h1>
 <strong>${esc(clean(r.company.name))}</strong><p>${esc(place)} · ${r.posted_precision === "unknown" ? "Spotted" : "Posted"} ${date(r.published_at)}</p>
 <div class="links"><a class="action" href="${esc(r.source_url)}" rel="noopener noreferrer" target="_blank">Apply on employer site</a>
 <a href="/?job=${r.id}">Save or prioritise</a></div></section>
 <article>${description || "<p>Read the full description on the employer’s careers page.</p>"}</article>
 ${similar.length ? "<h2>More roles in " + esc(j.team) + "</h2>" + cards(d, similar) : ""}${links(d, path, j)}`,
    schema,
  );
}
