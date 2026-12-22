// Public Directory pages, written from the job index in memory. Each page answers one question in
// its first sentence, then shows the figures behind it. Every number is counted from the listings.
import { breadcrumbs, clean, esc, frame, origin } from "../../server/discovery.ts";
import { ENGLISH, FREE, levelOf, LISTED, precisionOf, SENIOR, SPONSOR, teamOf, TEAMS, VISA, workOf, WORK, type RecordRow } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { ENGLISH_PAGES, parsePage, slugOf, stateSlug, type Spec } from "../../shared/jobIndex/pages.ts";
import { families } from "../../shared/jobIndex/titles.ts";
import { studyPath } from "../../shared/workPatterns.ts";
import { PRICING } from "../../src/lib/accessRules.ts";

const PAGE = 60, DAY = 86400;
const num = (n: number) => n.toLocaleString("en-GB");
const some = (n: number, one: string, many = one + "s") => `${num(n)} ${n === 1 ? one : many}`;
const long = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const short = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const link = (path: string, label: string) => `<a href="${esc(path)}">${esc(label)}</a>`;
const list = (items: string[]) => (items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items.at(-1));
const symbols: Record<string, string> = { GBP: "£", EUR: "€", USD: "$", CHF: "CHF " };
const names: Record<string, string> = { GBP: "pounds", EUR: "euros", USD: "US dollars", CHF: "Swiss francs" };
const money = (n: number, currency: string) => symbols[currency] + num(Math.round(n / 500) * 500);

type Ranked = [key: number, count: number][];
const rank = (counts: Map<number, number>): Ranked => [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
const bump = (counts: Map<number, number>, key: number) => counts.set(key, (counts.get(key) ?? 0) + 1);

export function facts(ix: JobIndex, rows: number[]) {
  const c = ix.c, now = ix.head.at, firms = new Map<number, number>(), towns = new Map<number, number>(), lands = new Map<number, number>(), kinds = new Map<number, number>();
  const work = [0, 0, 0, 0], pay = new Map<number, number[]>();
  let week = 0, today = 0, spotted = 0, free = 0, english = 0, visa = 0;
  for (const i of rows) {
    const g = c.flags[i];
    work[workOf(g)]++;
    if (precisionOf(g) === 2) spotted++;
    else { if (c.posted[i] >= now - 7 * DAY) week++; if (c.posted[i] >= now - DAY) today++; }
    if (g & FREE) free++;
    if (g & ENGLISH) english++;
    if (g & VISA) visa++;
    bump(firms, c.company[i]);
    if (c.family[i]) bump(kinds, c.family[i] - 1);
    if (c.family2[i]) bump(kinds, c.family2[i] - 1);
    const seen = new Set<number>();
    for (const p of ix.placesOf(i)) { const [land, slug] = ix.head.places[p]; if (slug) bump(towns, p); if (!seen.has(land)) { seen.add(land); bump(lands, land); } }
    if (c.payMin[i]) { const at = c.currency[i], all = pay.get(at); if (all) all.push(c.payMin[i] * 100); else pay.set(at, [c.payMin[i] * 100]); }
  }
  return { firms: rank(firms), towns: rank(towns), lands: rank(lands), kinds: rank(kinds), work, pay, week, today, spotted, free, english, visa };
}

/** The Directory path of a list inside this page's own place, when it is published. */
function within(ix: JobIndex, spec: Spec) {
  const home = spec.country === undefined ? "/jobs" : "/jobs/" + ix.head.countries[spec.country][1] + (spec.place !== undefined ? "/" + ix.head.places[spec.place][1] : spec.filter.region ? "/in/" + stateSlug(ix.head.regions[spec.filter.region]) : "");
  return (tail: string) => { const path = home + tail; return path !== spec.path && ix.pages.has(path) ? path : null; };
}
const chip = (ix: JobIndex, path: string, label: string) => link(path, `${label} (${num(ix.pages.get(path)![0])})`);

function answers(ix: JobIndex, spec: Spec, total: number, f: ReturnType<typeof facts>) {
  const out: string[] = [], inside = within(ix, spec), role = spec.family === undefined ? null : families[spec.family], place = spec.where;
  const ask = (question: string, body: string) => out.push(`<h2>${esc(question)}</h2>${body}`);
  if (spec.kind !== "company" && f.firms.length > 1) {
    const shown = f.firms.slice(0, 10).map(([firm, n]) => { const [slug, name] = ix.head.companies[firm], path = "/jobs/company/" + slug; return ix.pages.has(path) ? link(path, `${clean(name)} (${num(n)})`) : `<span>${esc(clean(name))} (${num(n)})</span>`; });
    ask(role ? `Which companies are hiring for ${role.name} roles${place ? " " + place : ""}?` : `Which employers are hiring${place ? " " + place : " the most"}?`,
      `<p>${esc(`${num(f.firms.length)} employers have an open role here. The most listings come from these.`)}</p><div class="links">${shown.join(" ")}</div>`);
  }
  // A role open in several countries is counted here, but its towns abroad do not belong on this page.
  const towns = f.towns.filter(([p]) => (spec.country === undefined || ix.head.places[p][0] === spec.country) && (!spec.filter.region || ix.head.places[p][3] === spec.filter.region));
  if (spec.place === undefined && towns.length > 1) {
    const tail = spec.path.slice(spec.path.indexOf("/role/")), shown = towns.slice(0, 12).flatMap(([p, n]) => {
      const [land, slug, name] = ix.head.places[p], base = `/jobs/${ix.head.countries[land][1]}/${slug}`, path = role && ix.pages.has(base + tail) ? base + tail : ix.pages.has(base) ? base : null;
      return path ? [link(path, `${name} (${num(n)})`)] : [`<span>${esc(name)} (${num(n)})</span>`];
    });
    ask(spec.kind === "company" ? `Where is ${spec.what.slice(8)} hiring?` : role ? `Which cities have the most ${role.name} jobs?` : "Which cities have the most jobs?", `<div class="links">${shown.join(" ")}</div>`);
  }
  if (!role && f.kinds.length > 1) {
    const shown = f.kinds.slice(0, 12).map(([k, n]) => { const path = inside("/role/" + families[k].slug); return path && spec.kind !== "company" ? link(path, `${upper(families[k].name)} (${num(n)})`) : `<span>${esc(upper(families[k].name))} (${num(n)})</span>`; });
    ask(spec.kind === "company" ? "What roles are open?" : `What kinds of roles are open${place ? " " + place : ""}?`, `<div class="links">${shown.join(" ")}</div>`);
  }
  // Pay in one currency, from enough adverts to mean something for this list.
  const pay = [...f.pay].sort((a, b) => b[1].length - a[1].length)[0];
  if (spec.country !== undefined && pay && pay[1].length >= 12 && pay[1].length >= total * 0.04) {
    const currency = ["", "GBP", "EUR", "USD", "CHF"][pay[0]], all = [...pay[1]].sort((a, b) => a - b), at = (q: number) => money(all[Math.floor((all.length - 1) * q)], currency);
    ask(role ? `What do ${role.name} jobs${place ? " " + place : ""} pay?` : "What do these jobs pay?",
      `<p>${esc(`${num(all.length)} of these adverts state an annual salary in ${names[currency]}. The middle half start between ${at(0.25)} and ${at(0.75)} a year, and the median starting point is ${at(0.5)}. Adverts that leave pay out are not counted.`)}</p>`);
  }
  const stated = total - f.work[0];
  if (stated >= 5 && !spec.filter.work) {
    const remote = inside(role ? "/remote/role/" + role.slug : "/remote"), parts = [1, 2, 3].filter((w) => f.work[w]).map((w) => `<span><b>${num(f.work[w])}</b> ${WORK[w]}</span>`).join("");
    ask("How many are remote or hybrid?", `<div class="work-patterns" role="group" aria-label="Jobs by work arrangement">${parts}${f.work[0] ? `<span><b>${num(f.work[0])}</b> Not stated</span>` : ""}</div>${remote ? `<p>${link(remote, "See the remote roles")}. Remote jobs can still have residency or time zone rules.</p>` : ""}`);
  }
  const code = spec.country === undefined ? "" : ix.head.countries[spec.country][0];
  if (ENGLISH_PAGES.has(code) && !spec.filter.english && f.english >= 5) {
    const path = inside("/english-speaking" + (role ? "/role/" + role.slug : "")) ?? inside("/english-speaking");
    ask(`Can I work ${place} with only English?`, `<p>At least ${num(f.english)} of these ${num(total)} adverts are written in English${path ? `. ${link(path, "See the adverts in English")}` : ""}. An advert in English can still ask for the local language, so check its requirements.</p>`);
  }
  if (code && !spec.filter.visa && f.visa >= 3) {
    const path = inside("/visa-sponsorship");
    ask("Do any of these offer visa sponsorship?", `<p>At least ${num(f.visa)} adverts offer visa sponsorship or support in their own words${path ? `. ${link(path, "See those roles")}` : ""}. Most adverts say nothing either way. Confirm with the employer before you rely on it.</p>`);
  }
  return out;
}

function related(ix: JobIndex, spec: Spec) {
  const groups: [string, string, [string, string, number][]][] = [], home = within(ix, { ...spec, path: "" })(""), base = home ?? "/jobs", parts = base.split("/").length;
  const role = spec.family === undefined ? null : families[spec.family], add = (id: string, title: string, items: [string, string, number][], most = 60) => { if (items.length) groups.push([id, title, items.sort((a, b) => b[2] - a[2]).slice(0, most)]); };
  const cities: [string, string, number][] = [], countries: [string, string, number][] = [], here: [string, string, number][] = [], roles: [string, string, number][] = [], elsewhere: [string, string, number][] = [], more: [string, string, number][] = [], places: [string, string, number][] = [];
  const tail = role ? "/role/" + role.slug : "";
  for (const [path, [jobs]] of ix.pages) {
    if (path === spec.path || path === "/jobs" || path.startsWith("/jobs/company/")) continue;
    const p = path.split("/"), last = p.at(-1)!, isRole = p.at(-2) === "role";
    if (role && isRole && last === role.slug) {
      // The same role in every other place, near ones first.
      const other = parsePage(path, ix)!;
      if (path.startsWith(base + "/") || spec.path === "/jobs" + tail) { if (["country", "city", "state"].includes(placeKind(p))) cities.push([path, upper(other.title), jobs]); else more.push([path, upper(other.title), jobs]); }
      else if (placeKind(p) === "country" || (spec.country !== undefined && path.startsWith("/jobs/" + ix.head.countries[spec.country][1] + "/") && placeKind(p) === "city")) elsewhere.push([path, upper(other.title), jobs]);
      continue;
    }
    if (role && path.startsWith(base + "/role/")) { roles.push([path, upper(families.find((x) => x.slug === last)!.name), jobs]); continue; }
    if (role || (base !== "/jobs" && !path.startsWith(base + "/"))) continue;
    const kind = placeKind(p), depth = p.length - parts;
    if (base === "/jobs") {
      if (p.length === 3 && ix.byCountry.has(last)) countries.push([path, ix.head.countries[ix.byCountry.get(last)!][2], jobs]);
      else if (p[2] === "role" && p.length === 4) roles.push([path, upper(families.find((x) => x.slug === last)!.name), jobs]);
      else if (p.length === 4 && ix.byPlace.has(p[2] + "/" + last)) cities.push([path, ix.head.places[ix.byPlace.get(p[2] + "/" + last)!][2], jobs]);
      else if (!ix.byCountry.has(p[2]) && p.length <= 4) here.push([path, upper(parsePage(path, ix)!.title), jobs]);
    } else if (isRole && p.length - 2 === parts) roles.push([path, upper(families.find((x) => x.slug === last)!.name), jobs]);
    else if (kind === "city" && depth === 1 && spec.place === undefined) cities.push([path, ix.head.places[ix.byPlace.get(p[2] + "/" + last)!][2], jobs]);
    else if (p[3] === "in" && p.length === 5) places.push([path, upper(last.replaceAll("-", " ")), jobs]);
    else if (depth === 1 || (depth === 2 && p[parts] === "team")) here.push([path, upper(parsePage(path, ix)!.title), jobs]);
  }
  add("role-places", role ? `${upper(role.name)} jobs by place` : "", role ? cities : []);
  add("by-country", "By country", countries);
  add("by-city", spec.country === undefined ? "Largest cities" : "By city", role ? [] : cities, spec.country === undefined ? 80 : 400);
  add("by-state", "By state", places);
  // "Remote jobs in Germany" leads to each remote role in Germany.
  if (!role && ["remote", "english", "sponsors"].includes(spec.kind)) {
    const under = [...ix.pages].filter(([path]) => path.startsWith(spec.path + "/role/")).map(([path, [jobs]]) => [path, upper(families.find((x) => path.endsWith("/" + x.slug))!.name), jobs] as [string, string, number]);
    if (under.length) roles.splice(0, roles.length, ...under);
  }
  add("by-role", role ? `Other roles ${spec.where || "worldwide"}` : "By role", roles, 140);
  add("more", "More ways to browse", [...here, ...more], 160);
  add("elsewhere", role ? `${upper(role.name)} jobs elsewhere` : "", elsewhere, 40);
  return groups;
}
function placeKind(p: string[]) { const n = p.includes("role") ? p.indexOf("role") : p.length; return n === 3 && !["remote", "team", "role", "company"].includes(p[2]) ? "country" : n === 4 && !["remote", "team", "english-speaking", "licensed-sponsors", "visa-sponsorship", "internships", "graduate-jobs", "working-student-jobs"].includes(p[3]) ? "city" : n === 5 && p[3] === "in" ? "state" : "other"; }

const cautions: Partial<Record<Spec["kind"], string>> = {
  remote: "Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.",
  remoteTeam: "Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.",
  hybrid: "Hybrid schedules vary. Check the office address and number of days on site before applying.",
  english: "These adverts are written in English. Some still ask for the local language, so check the requirements.",
  visa: "These adverts offer visa sponsorship or support in their own words. Terms differ by role, so confirm with the employer.",
  sponsors: "These employers appear on the UK register of licensed sponsors. A licence does not mean a particular role is sponsored.",
};

/** One Directory page, or null when the address is not a published list. */
export function render(ix: JobIndex, path: string): string | null {
  const paged = /^(.*)\/page\/([1-9]\d{0,3})$/.exec(path), base = paged?.[1] ?? path, page = paged ? Number(paged[2]) : 1;
  if (base === "/jobs/companies" || base.startsWith("/jobs/companies/")) return paged ? null : companies(ix, base);
  if ((paged && page === 1) || (base !== "/jobs" && !ix.pages.has(base))) return null;
  const spec = parsePage(base, ix);
  if (!spec) return null;
  const rows = ix.select(spec.filter), total = rows.length, pages = Math.ceil(total / PAGE);
  if (!total || page > pages) return null;
  const f = facts(ix, rows), now = ix.head.at, shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const heading = `${num(total)} ${spec.title}`, title = `${heading} | ${paged ? "Page " + page : month(now)}`;
  const firms = f.firms.length, top = f.firms.slice(0, 3).map(([i]) => clean(ix.head.companies[i][1])).filter((n) => n.length <= 30 && !n.endsWith("."));
  const answer = spec.kind === "company"
    ? `${spec.what.slice(8)} has ${some(total, "open professional role")} posted in the last 21 days, as of ${long(now)}.`
    : `There are ${heading} at ${some(firms, "company", "companies")} as of ${long(now)}.`;
  const recent = [f.week && `${num(f.week)} ${f.week === 1 ? "was" : "were"} posted in the last 7 days`, !spec.filter.work && f.work[1] && `${num(f.work[1])} ${f.work[1] === 1 ? "is" : "are"} remote`].filter((x): x is string => !!x);
  const summary = `${answer.replace(/\.$/, "")}${top.length && spec.kind !== "company" && answer.length < 95 ? ", including " + list(top) : ""}. From employers’ own career pages. Preview every role for free.`;
  const trail: [string, string][] = [["/jobs", "Job directory"]], ancestors: Spec[] = [];
  for (let at = spec.parent; at !== "/jobs"; ) { const up = parsePage(at, ix); if (!up) break; if (ix.pages.has(at)) ancestors.unshift(up); at = up.parent; }
  for (const up of ancestors) trail.push([up.path, up.title]);
  if (base !== "/jobs") trail.push([base, spec.title]);
  if (paged) trail.push([path, "Page " + page]);
  const cards = shown.map((i) => card(ix, i)).join("");
  const at = (n: number) => (n === 1 ? base : `${base}/page/${n}`), steps = [page > 1 && link(at(page - 1), "Previous page"), page < pages && link(at(page + 1), "Next page")];
  for (let n = page + 2; n <= Math.min(pages, page + 8); n++) steps.push(link(at(n), "Page " + n));
  const pagination = pages > 1 ? `<nav class="links" aria-label="Results pages">${steps.filter(Boolean).join(" ")}</nav>` : "";
  const groups = paged ? [] : related(ix, spec), questions = paged ? [] : answers(ix, spec, total, f);
  const map = !paged && spec.kind === "country" ? link(`/map?market=${ix.head.countries[spec.country!][0]}&posted=21`, "Explore the area on Job Maps") : "";
  const access = f.free ? `${some(f.free, "role")} ${f.free === 1 ? "includes" : "include"} a free application link. A pass opens the rest.` : "Application links need a pass.";
  const counted = `<details><summary>How EzJobs counts these jobs · <time datetime="${new Date(now * 1000).toISOString()}">${short(now)} UTC</time></summary><p>Each vacancy counts once, even when it names several places. Listings come from employers’ own career pages and were posted in the last 21 days. ${f.spotted ? `${num(f.spotted)} had no posting date and ${f.spotted === 1 ? "is" : "are"} marked Spotted with the day we first saw them. ` : ""}Recruitment agencies and frontline roles are left out. <a href="/about">How we check listings</a></p></details>`;
  const schema = {
    "@context": "https://schema.org", "@type": "CollectionPage", name: heading, url: origin + path, description: summary, dateModified: new Date(now * 1000).toISOString(),
    publisher: { "@type": "Organization", name: "EzJobs", url: origin + "/" }, ...(trail.length > 1 && { breadcrumb: breadcrumbs(trail) }),
    mainEntity: { "@type": "ItemList", numberOfItems: total, itemListElement: shown.map((i, n) => ({ "@type": "ListItem", position: (page - 1) * PAGE + n + 1, ...(ix.isWide(i) ? {} : { url: `${origin}/job/${ix.id(i)}` }), name: `${clean(ix.title(i))} at ${clean(ix.companyOf(i)[1])}` })) },
  };
  const crumbs = trail.slice(0, -1).map(([p, name]) => link(p, upper(name))).join(" ");
  return frame(path, title, summary, `<section>${base === "/jobs" ? '<span class="directory-label">Job directory</span>' : crumbs}
 <h1>${esc(heading)}</h1>
 <p>${esc(answer)}${recent.length ? " " + esc(upper(recent.join(" and "))) + "." : ""}</p>
 ${cautions[spec.kind] ? `<p>${cautions[spec.kind]}</p>` : ""}${base === "/jobs/united-kingdom" || base === "/jobs/united-kingdom/london/hybrid" ? `<p>${link(studyPath, "How to check UK jobs with no work pattern listed")}</p>` : ""}
 <a class="action" href="${esc(spec.search)}">${spec.search === "/" ? "Search all roles" : "Filter these jobs"}</a> ${map}
 ${groups.length > 1 ? `<nav class="directory-jumps" aria-label="Browse job groups">${groups.map(([id, name]) => link("#" + id, name)).join("")}</nav>` : ""}</section>
 <h2>${paged ? "More roles" : "Latest roles"}</h2><ul class="cards">${cards}</ul>${pagination}
 ${paged ? "" : `<section class="hiring-summary">${questions.join("")}<p>${esc(access)}</p>${counted}</section>`}
 ${groups.map(([id, name, items]) => `<section id="${id}" tabindex="-1"><h2>${esc(name)}</h2><div class="links">${items.map(([p, label]) => chip(ix, p, label)).join(" ")}</div></section>`).join("")}
 ${paged || spec.kind === "company" ? "" : `<section><h2>Browse by employer</h2><div class="links">${link("/jobs/companies", "All employers with open roles")}</div></section>`}`, schema);
}

const payText = (pay: ReturnType<JobIndex["pay"]>) => (pay ? `${symbols[pay.currency]}${num(pay.min)}${pay.max > pay.min ? ` to ${symbols[pay.currency]}${num(pay.max)}` : ""} a year` : "");
function card(ix: JobIndex, i: number) {
  const r = ix.listed(i), pay = payText(r.pay);
  // Search engines are pointed at lists. The page of a role from the wider index is for people.
  return `<li><a${ix.isWide(i) ? ' rel="nofollow"' : ""} href="${ix.isWide(i) ? "/role/" : "/job/"}${r.id}"><strong>${esc(clean(r.title))}</strong>\n <span>${esc(clean(r.name))}</span><small>${r.free ? "Free to apply" : "Preview"} · ${esc(clean(r.place))}${r.work !== "Not stated" ? " · " + r.work : ""}${pay ? " · " + esc(pay) : ""} · ${r.precision === "unknown" ? "Spotted" : "Posted"} ${short(r.posted)}</small></a></li>`;
}

/** The free preview of one role. A live catalogue role stays in search engines. A role from the wider index is for
 *  people only, and its advert's address is shown when it is free. */
export function rolePage(ix: JobIndex, i: number, [url, text]: RecordRow) {
  const wide = ix.isWide(i), r = ix.listed(i), g = ix.c.flags[i], path = (wide ? "/role/" : "/job/") + r.id, title = clean(`${r.title} at ${r.name}`), place = clean(r.place), when = `${r.precision === "unknown" ? "Spotted" : "Posted"} ${long(r.posted)}`;
  const facts = [TEAMS[teamOf(g)], r.work !== "Not stated" && r.work, g & SENIOR ? "Senior" : ["", "Internship", "Internship", "Graduate"][levelOf(g)], payText(r.pay)].filter(Boolean) as string[];
  const browse = new Map<string, string>(), add = (at: string) => { const spec = ix.pages.has(at) && parsePage(at, ix); if (spec) browse.set(at, upper(spec.title)); };
  const family = ix.c.family[i] ? families[ix.c.family[i] - 1] : undefined;
  add("/jobs/company/" + r.company);
  for (const p of [...ix.placesOf(i)].slice(0, 3)) {
    const [land, slug] = ix.head.places[p], base = "/jobs/" + ix.head.countries[land][1];
    if (slug) { if (family) add(`${base}/${slug}/role/${family.slug}`); add(`${base}/${slug}`); }
    if (family) add(`${base}/role/${family.slug}`);
    add(base);
  }
  const here = new Set(ix.placesOf(i)), seen = new Set([ix.c.company[i]]), similar: number[] = [];
  if (family) for (const places of [here, undefined]) for (const n of ix.select({ family: ix.c.family[i], places, ...(places ? {} : { country: ix.head.places[ix.placesOf(i)[0]][0] }) })) {
    if (similar.length >= 6) break;
    if (!seen.has(ix.c.company[n])) { seen.add(ix.c.company[n]); similar.push(n); }
  }
  const summary = [title, place, when, r.free ? "Free application on the employer site" : "Free preview. A pass opens the application link"].join(" · ");
  return frame(path, title, summary, `<section><a href="/jobs">Job directory</a><h1>${esc(clean(r.title))}</h1>
 <strong>${esc(clean(r.name))}</strong><p>${esc(place)} · ${when}</p>
 <p>${esc(facts.join(" · "))}</p>${g & SPONSOR ? "<p>This employer is on the UK register of licensed sponsors. A licence does not mean this role is sponsored.</p>" : ""}
 ${r.free ? `<div class="links"><a class="action" href="${esc(url)}" rel="noopener noreferrer" target="_blank">Apply on employer site</a>
 <a href="/?job=${r.id}">Save or prioritise</a></div>` : `<p>Free preview · A pass includes the ${wide ? "" : "full description and "}apply link${wide ? " and every other role" : ""}.</p>
 <div class="links"><a class="action" href="/?job=${r.id}">Unlock with a pass</a><a href="/pricing">From £${PRICING[0].price.toFixed(2)} a week</a></div>`}</section>
 ${text ? `<article><h2>Job preview</h2><div data-role-preview>${text.split(/\n+/).filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join("")}</div>${wide ? "<p>The full description is on the employer’s own page.</p>" : ""}</article>` : ""}
 ${similar.length ? `<h2>More ${esc(family!.name)} jobs</h2><ul class="cards">${similar.map((n) => card(ix, n)).join("")}</ul>` : ""}<section><h2>Keep searching</h2><div class="links">${[...browse].map(([at, name]) => link(at, name)).join(" ")} ${link("/", "Search all roles")}</div></section>`,
    { "@context": "https://schema.org", "@type": "WebPage", name: title, description: summary, breadcrumb: breadcrumbs([["/jobs", "Job directory"], [path, title]]), url: origin + path }, !wide && !!(g & LISTED) && !!text);
}

/** Every employer with a page, by first letter, so each one is two links from the Directory. */
function companies(ix: JobIndex, path: string) {
  const letter = path.slice("/jobs/companies/".length), groups = new Map<string, [string, string, number][]>();
  for (const [p, [jobs]] of ix.pages) {
    if (!p.startsWith("/jobs/company/")) continue;
    const name = clean(ix.head.companies[ix.byCompany.get(p.slice(14))!][1]), first = initial(name);
    const at = groups.get(first); if (at) at.push([p, name, jobs]); else groups.set(first, [[p, name, jobs]]);
  }
  if (letter && !groups.has(letter)) return null;
  const all = [...groups.values()].flat(), shown = letter ? groups.get(letter)!.sort((a, b) => a[1].localeCompare(b[1])) : all.sort((a, b) => b[2] - a[2]).slice(0, 120);
  if (!shown.length) return null;
  const heading = letter ? `${num(shown.length)} employers with open roles: ${letter.toUpperCase()}` : `${num(all.length)} employers with open roles`, answer = `EzJobs lists ${num(all.length)} employers with at least five professional roles posted in the last 21 days, as of ${long(ix.head.at)}. Every role comes from the employer’s own career page.`;
  const letters = [...groups.keys()].sort().map((l) => link("/jobs/companies/" + l, `${l.toUpperCase()} (${groups.get(l)!.length})`)).join(" ");
  const trail: [string, string][] = [["/jobs", "Job directory"], ["/jobs/companies", "Employers"], ...(letter ? [[path, letter.toUpperCase()] as [string, string]] : [])];
  return frame(path, `${heading} | ${month(ix.head.at)}`, answer, `<section>${link("/jobs", "Job directory")}${letter ? link("/jobs/companies", "Employers") : ""}<h1>${esc(heading)}</h1><p>${esc(answer)}</p></section>
 <section><h2>${letter ? "Employers" : "Most open roles"}</h2><div class="links">${shown.map(([p, name]) => chip(ix, p, name)).join(" ")}</div></section><section><h2>Employers A to Z</h2><div class="links">${letters}</div></section>`,
    { "@context": "https://schema.org", "@type": "CollectionPage", name: heading, url: origin + path, description: answer, breadcrumb: breadcrumbs(trail) });
}

const letters = (ix: JobIndex) => [...new Set([...ix.pages.keys()].flatMap((p) => (p.startsWith("/jobs/company/") ? [initial(clean(ix.head.companies[ix.byCompany.get(p.slice(14))!][1]))] : [])))].sort();
const initial = (name: string) => /^[a-z]/.exec(slugOf(name))?.[0] ?? "0-9";
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n', ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"', FILE = 5000;
/** The sitemap index, or one file of it: lists first, then the catalogue's own job pages. */
export function sitemap(ix: JobIndex, file?: number): string | null {
  const lists = [...ix.pages].map(([path, [, , newest]]) => [path, newest] as [string, number]);
  if (!ix.pages.has("/jobs")) lists.unshift(["/jobs", ix.head.at]);
  lists.push(["/jobs/companies", ix.head.at], ...letters(ix).map((l) => ["/jobs/companies/" + l, ix.head.at] as [string, number]));
  const jobs: [string, number][] = [];
  for (let i = 0; i < ix.head.roles; i++) if (!ix.isWide(i) && ix.c.flags[i] & LISTED) jobs.push(["/job/" + ix.id(i), ix.c.posted[i]]);
  jobs.sort((a, b) => (a[0] < b[0] ? -1 : 1));
  const files = [...Array.from({ length: Math.ceil(lists.length / FILE) }, (_, n) => lists.slice(n * FILE, (n + 1) * FILE)), ...Array.from({ length: Math.ceil(jobs.length / FILE) }, (_, n) => jobs.slice(n * FILE, (n + 1) * FILE))];
  if (file === undefined) return xml + `<sitemapindex ${ns}>` + files.map((_, n) => `<sitemap><loc>${origin}/jobs-sitemap-${n}.xml</loc><lastmod>${new Date(ix.head.at * 1000).toISOString()}</lastmod></sitemap>`).join("\n") + "</sitemapindex>";
  return files[file] ? xml + `<urlset ${ns}>` + files[file].map(([path, at]) => `<url><loc>${origin + path}</loc><lastmod>${new Date(at * 1000).toISOString().slice(0, 10)}</lastmod></url>`).join("\n") + "</urlset>" : null;
}
