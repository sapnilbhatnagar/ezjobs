// Public Directory pages, written from the job index in memory. Each page answers one question in
// its first sentence, then shows the figures behind it. Every number is counted from the listings.
import { breadcrumbs, clean, esc, frame, lockedOffer, origin, searchPreview } from "../../server/discovery.ts";
import { ENGLISH, familiesOf, FREE, levelOf, LISTED, precisionOf, READ, reachBits, RELOCATION, SENIOR, SITEMAP_SIZE, SPONSOR, teamOf, TEAMS, TECH, VISA, workOf, WORK, type RecordRow } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { AREAS, ENGLISH_PAGES, inCountry, parsePage, slugOf, stateSlug, type Spec } from "../../shared/jobIndex/pages.ts";
import { HOMES, isLand, WORLD } from "../../shared/jobIndex/reach.ts";
import { STAGES } from "../../server/startups.ts";
import { payName, SALARIES } from "../../shared/jobIndex/salaries.ts";
import { subjects } from "../../shared/jobIndex/subjects.ts";
import { families, familyBySlug, roleName, TECH_GROUPS } from "../../shared/jobIndex/titles.ts";
import { everyIndustry } from "../../shared/browseMarkets.ts";
import { FRESH_DAYS } from "../../shared/postingWindows.ts";
import { internationalPages, internationalRevision, resultPages, resultRevision } from "../../shared/searchPilot.ts";
import { sharedHost } from "../../shared/hiringHosts.ts";
import { jobPosting } from "../../shared/jobPosting.ts";
import { studyPath } from "../../shared/workPatterns.ts";
import { salaries, salaryLink } from "./salaries.ts";
import { REPORT } from "./reports.ts";
import { statistics, statisticsLink, statisticsLinks, statisticsPaths } from "./statistics.ts";

const PAGE = 60, DAY = 86400;
const revisedResults = new Set(resultPages), resultDate = Date.parse(resultRevision) / 1000;
const num = (n: number) => n.toLocaleString("en-GB");
const some = (n: number, one: string, many = one + "s") => `${num(n)} ${n === 1 ? one : many}`;
const long = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const short = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const month = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" });
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const link = (path: string, label: string) => `<a href="${esc(path)}">${esc(label)}</a>`;
const list = (items: string[]) => (items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items.at(-1));
/** The text under a search result. Google and Bing cut it at about 160 characters, and Bing counts a longer one as an error.
 *  The fullest opening that leaves room for every part wins. When none does, the shortest one takes the parts that still fit. */
const SNIPPET = 160;
export function snippet(openings: string[], ...parts: (string | false)[]) {
  const rest = parts.filter((p): p is string => !!p), whole = openings.map((o) => [o, ...rest].join(" ")).find((t) => t.length <= SNIPPET), last = openings.at(-1)!;
  return whole ?? rest.reduce((text, part) => (text.length + part.length < SNIPPET ? text + " " + part : text), last.length <= SNIPPET ? last : last.slice(0, SNIPPET - 1).replace(/\s+\S*$/, "") + "…");
}
const symbols: Record<string, string> = { GBP: "£", EUR: "€", USD: "$", CHF: "CHF " };
const names: Record<string, string> = { GBP: "pounds", EUR: "euros", USD: "US dollars", CHF: "Swiss francs" };
const money = (n: number, currency: string) => symbols[currency] + num(Math.round(n / 500) * 500);

type Ranked = [key: number, count: number][];
const rank = (counts: Map<number, number>): Ranked => [...counts].sort((a, b) => b[1] - a[1] || a[0] - b[0]);
const bump = (counts: Map<number, number>, key: number) => counts.set(key, (counts.get(key) ?? 0) + 1);

export function facts(ix: JobIndex, rows: number[]) {
  const c = ix.c, now = ix.head.at, firms = new Map<number, number>(), towns = new Map<number, number>(), lands = new Map<number, number>(), kinds = new Map<number, number>();
  const work = [0, 0, 0, 0], pay = new Map<number, number[]>();
  let week = 0, today = 0, spotted = 0, free = 0, english = 0, englishFull = 0, visa = 0, move = 0;
  for (const i of rows) {
    const g = c.flags[i];
    work[workOf(g)]++;
    if (precisionOf(g) === 2) spotted++;
    else { if (c.posted[i] >= now - 7 * DAY) week++; if (c.posted[i] >= now - DAY) today++; }
    if (g & FREE) free++;
    if (g & ENGLISH) { english++; if (g & READ) englishFull++; }
    if (g & VISA) visa++;
    if (g & RELOCATION) move++;
    bump(firms, c.company[i]);
    for (const k of familiesOf(c, i)) bump(kinds, k - 1);
    const seen = new Set<number>();
    for (const p of ix.placesOf(i)) { const [land, slug] = ix.head.places[p]; if (slug) bump(towns, p); if (!seen.has(land)) { seen.add(land); bump(lands, land); } }
    if (c.payMin[i]) { const at = c.currency[i], all = pay.get(at); if (all) all.push(c.payMin[i] * 100); else pay.set(at, [c.payMin[i] * 100]); }
  }
  return { firms: rank(firms), towns: rank(towns), lands: rank(lands), kinds: rank(kinds), work, pay, week, today, spotted, free, english, englishFull, visa, move };
}

/** The address of the place a list covers: a city, a state, a country, a region or the whole world. */
const placePath = (ix: JobIndex, spec: Spec) => (spec.area ? "/jobs/" + spec.area : spec.country === undefined ? "/jobs" : "/jobs/" + ix.head.countries[spec.country][1] + (spec.place !== undefined ? "/" + ix.head.places[spec.place][1] : spec.filter.region ? "/in/" + stateSlug(ix.head.regions[spec.filter.region]) : ""));
/** The Directory path of a list inside this page's own place, when it is published. */
function within(ix: JobIndex, spec: Spec) {
  const home = placePath(ix, spec);
  return (tail: string) => { const path = home + tail; return path !== spec.path && ix.pages.has(path) ? path : null; };
}
const chip = (ix: JobIndex, path: string, label: string) => link(path, `${label} (${num(ix.pages.get(path)![0])})`);

/** The role a list is about, spelled as its country spells it. */
const roleOf = (ix: JobIndex, spec: Spec) => (spec.family === undefined ? null : { ...families[spec.family], name: roleName(spec.family, spec.country === undefined ? undefined : ix.head.countries[spec.country][0]) });
/** Lists by level, intake, subject, hours, age or pay. The rest of their address is the same in every place. */
const byKind = new Set<Spec["kind"]>(["level", "season", "subject", "part", "today", "pay", "tech", "startup"]);
/** The end of a startup list's address: "/startups", or "/startups/series-a". */
const young = (spec: Spec) => (spec.kind === "startup" ? spec.path.slice(spec.path.lastIndexOf("/startups")) : "");
/** What stays the same when a list of one role, of technology jobs or of startups is followed to another place. */
const ending = (spec: Spec, role: { slug: string } | null) => (role ? "/role/" + role.slug : spec.kind === "tech" && !spec.filter.level ? "/tech" : "") + (spec.filter.level ? "" : young(spec));

// Add the relevant next step inside the existing first-page summary.
function reading(spec: Spec) {
  const role = spec.family === undefined ? "" : families[spec.family].slug;
  if (spec.filter.english) return link("/guides/english-speaking-jobs-europe", "Compare two adverts with different language requirements");
  if (spec.filter.work === 1) return link("/guides/remote-job-checklist", "Check where you can work and when you need to travel");
  if (["data-analyst", "data-scientist", "data-engineer"].includes(role)) return link("/guides/data-analyst-engineer-scientist", "Compare analyst, engineer and scientist roles");
  if (["product-manager", "project-manager"].includes(role)) return link("/guides/product-manager-vs-project-manager", "Compare product and project managers");
  if (["frontend-engineer", "backend-engineer", "full-stack-engineer"].includes(role)) return link("/guides/frontend-backend-full-stack", "Compare frontend, backend and full stack roles");
  if (["account-executive", "account-manager", "sales-development-representative"].includes(role)) return link("/guides/tech-sales-job-titles", "Compare sales job titles");
  if (spec.filter.level === 1) return link("/guides/cv-keywords", "Show how your project experience fits a posting");
  if (["/jobs", "/jobs/tech", "/jobs/startups"].includes(spec.path)) return link("/guides/job-search-alerts", "Set up a weekly job alert");
  return "";
}

function answers(ix: JobIndex, spec: Spec, rows: number[], f: ReturnType<typeof facts>) {
  const total = rows.length;
  const out: string[] = [], inside = within(ix, spec), role = roleOf(ix, spec), place = spec.home ? "" : spec.where, firm = spec.kind === "company" ? clean(spec.what.slice(8)) : "";
  const ask = (question: string, body: string) => out.push(`<h2>${esc(question)}</h2>${body}`);
  // The same list in a narrower place, or the nearest list above it that exists.
  const compare = (slug: string, label: string) => { const to = firm ? "" : statisticsLink(ix, slug, label); return to && `<p>${to}</p>`; };
  const own = ending(spec, role), near = (tail: string) => inside(tail + own) ?? inside(tail) ?? (spec.country !== undefined && spec.kind !== "country" ? [`/jobs/${ix.head.countries[spec.country][1]}${tail}`].find((p) => ix.pages.has(p) && p !== spec.path) ?? null : null);
  if (spec.home) {
    // Where the claim comes from, counted from the listings: nobody should have to guess whether they may apply.
    const land = spec.filter.open!.country, everyone = rows.filter((i) => reachBits(ix.c.flags[i]) & WORLD).length, based = land === undefined ? 0 : rows.filter((i) => ix.placesOf(i).some((p) => ix.head.places[p][0] === land)).length;
    const name = HOMES[spec.home]?.name, called = name && inCountry(HOMES[spec.home].code, name).slice(3), region = total - based - rows.filter((i) => reachBits(ix.c.flags[i]) & WORLD && !(land !== undefined && ix.placesOf(i).some((p) => ix.head.places[p][0] === land))).length;
    const parts = [based && `${num(based)} ${based === 1 ? "names" : "name"} ${called} as the location`, region > 0 && `${num(region)} ${region === 1 ? "is" : "are"} open to a wider region that includes ${called}`, everyone && `${num(everyone)} ${everyone === 1 ? "is" : "are"} open to people anywhere in the world`].filter(Boolean) as string[];
    ask(called ? `Can I do these remote jobs from ${called}?` : "Can I do these remote jobs from any country?", `<p>${esc(called ? `Each employer says so in its own advert. ${upper(list(parts))}.` : "Each employer says the role is open to people in any country.")} Adverts that only say “remote”, or name another country, are left out. Employers can still ask for certain working hours, so read the description before you apply.</p>`);
    // The words people type, answered where they can see them.
    if (called && !role && spec.kind === "open") ask(`Are there online or work from home jobs in ${called}?`, `<p>${esc(`Yes. EzJobs lists ${some(total, "online, work from home job")} open to people in ${called}, at ${some(f.firms.length, "employer")}, as of ${long(ix.head.at)}${f.week ? `. ${num(f.week)} ${f.week === 1 ? "was" : "were"} posted in the last 7 days` : ""}. Each comes from the employer’s own career page.`)}</p>`);
  }
  if (firm) ask(`Is ${firm} hiring?`, `<p>${esc(`Yes. ${firm} has ${some(total, "open professional role")} on EzJobs${f.week ? `, and ${num(f.week)} ${f.week === 1 ? "was" : "were"} posted in the last 7 days` : ""}. Counted on ${long(ix.head.at)}.`)}</p>`);
  // The list's own tail, so a visa list leads to visa jobs in a city and not to all of them.
  const special = spec.home ? "/remote" : byKind.has(spec.kind) ? spec.path.slice(placePath(ix, spec).length) : ["english", "visa", "relocation", "remote", "sponsors"].includes(spec.kind) ? "/" + spec.path.split("/").at(-1) : "", plural = spec.kind === "sponsors" ? "jobs" : spec.what;
  if (firm && ix.head.companies[spec.filter.company!][4]) {
    const stage = STAGES[ix.head.companies[spec.filter.company!][4]!], up = inside("/startups");
    ask(`Is ${firm} a startup?`, `<p>${esc(stage ? `Yes. Its own job adverts name ${stage === "Seed" ? "seed" : stage} funding.` : "Yes. It calls itself a startup in its own job adverts.")}${up ? ` ${link(up, "See other startups that are hiring")}.` : ""}</p>`);
  }
  if ((spec.kind === "startup" || spec.kind === "tech") && f.firms.length > 1) {
    // One row for each employer, because "which startups are hiring in London" asks for names.
    const startups = spec.kind === "startup", called = startups ? "startups" : "companies", stages = startups && !(Number(spec.filter.startup) > 1);
    const kinds = new Map<number, Map<number, number>>();
    for (const i of rows) { const k = familiesOf(ix.c, i)[0]; if (k) bump(kinds.get(ix.c.company[i]) ?? kinds.set(ix.c.company[i], new Map()).get(ix.c.company[i])!, k - 1); }
    const lines = f.firms.slice(0, 40).map(([id, n]) => { const [slug, name, , , stage] = ix.head.companies[id], path = "/jobs/company/" + slug; return `<tr><th scope="row">${ix.pages.has(path) ? link(path, clean(name)) : esc(clean(name))}</th>${stages ? `<td class="words">${STAGES[stage ?? 0] || "Not stated"}</td>` : ""}<td>${num(n)}</td><td class="words">${esc(upper(rank(kinds.get(id) ?? new Map()).slice(0, 2).map(([k]) => roleName(k, spec.country === undefined ? undefined : ix.head.countries[spec.country][0])).join(", ")) || "Other")}</td></tr>`; }).join("");
    ask(role ? `Which startups are hiring for ${role.name} roles${place ? " " + place : ""}?` : !startups ? `Which companies have the most ${spec.what}${place ? " " + place : ""}?` : `Which startups ${spec.filter.level ? `have ${spec.what.replace("startup ", "")}` : spec.filter.visa ? "offer visa sponsorship" : spec.filter.english ? "advertise jobs in English" : spec.filter.work === 1 ? "are hiring remotely" : "are hiring"}${place ? " " + place : ""}?`,
      `<p>${esc(`${num(f.firms.length)} ${called} have an open role here.${f.firms.length > 40 ? " These 40 have the most." : ""}`)}</p><div class="market-comparison"><table><thead><tr>${[startups ? "Startup" : "Company", ...(stages ? ["Funding its adverts name"] : []), startups ? "Open jobs" : "Tech jobs", "Hiring most for"].map((h) => `<th scope="col"${/^[FH]/.test(h) ? ' class="words"' : ""}>${h}</th>`).join("")}</tr></thead><tbody>${lines}</tbody></table></div>`);
  } else if (!firm && f.firms.length > 1) {
    const shown = f.firms.slice(0, 10).map(([id, n]) => { const [slug, name] = ix.head.companies[id], path = "/jobs/company/" + slug; return ix.pages.has(path) ? link(path, `${clean(name)} (${num(n)})`) : `<span>${esc(clean(name))} (${num(n)})</span>`; });
    ask(role ? `Which companies are hiring for ${role.name} roles${place ? " " + place : ""}?` : byKind.has(spec.kind) ? `Which employers have the most ${spec.what}${place ? " " + place : ""}?` : `Which employers ${spec.kind === "visa" ? "offer visa sponsorship" : spec.kind === "relocation" ? "offer relocation support" : spec.kind === "english" ? "advertise jobs in English" : spec.kind === "remote" || spec.kind === "open" ? "are hiring remotely" : place ? "are hiring" : "are hiring the most"}${place ? " " + place : ""}?`,
      `<p>${esc(`${num(f.firms.length)} employers have an open role here. The most listings come from these.`)}</p><div class="links">${shown.join(" ")}</div>`);
  }
  // A role open in several countries is counted here, but its places elsewhere do not belong on this page.
  const lands = f.lands.filter(([land]) => isLand(ix.head.countries[land][0]) && (!spec.filter.lands || spec.filter.lands.has(land)));
  if (spec.country === undefined && !firm && !spec.home && spec.kind !== "all" && spec.kind !== "firm" && lands.length > 1) {
    const base = spec.area ? "/jobs/" + spec.area : "/jobs", tail = spec.path.slice(base.length), shown = lands.slice(0, 14).map(([land, n]) => {
      const [, slug, name] = ix.head.countries[land], path = [`/jobs/${slug}${tail}`, `/jobs/${slug}`].find((p) => ix.pages.has(p));
      return path ? link(path, `${name} (${num(n)})`) : `<span>${esc(name)} (${num(n)})</span>`;
    });
    ask(`Which ${spec.area ? "European " : ""}countries have the most ${spec.what}?`, `<div class="links">${shown.join(" ")}</div>`);
  }
  const towns = f.towns.filter(([p]) => (spec.country === undefined || ix.head.places[p][0] === spec.country) && (!spec.filter.lands || spec.filter.lands.has(ix.head.places[p][0])) && (!spec.filter.region || ix.head.places[p][3] === spec.filter.region));
  if (spec.place === undefined && !spec.home && towns.length > 1) {
    const tail = role ? own : "", shown = towns.slice(0, 12).map(([p, n]) => {
      const [land, slug, name] = ix.head.places[p], base = `/jobs/${ix.head.countries[land][1]}/${slug}`, path = [base + (tail || special), base].find((x) => ix.pages.has(x));
      return path ? link(path, `${name} (${num(n)})`) : `<span>${esc(name)} (${num(n)})</span>`;
    });
    ask(firm ? `Where is ${firm} hiring?` : `Which cities have the most ${plural}?`, `<div class="links">${shown.join(" ")}</div>${spec.kind === "tech" ? compare("tech-jobs", "Compare tech jobs by country and city") : spec.kind === "startup" ? compare("startup-jobs", "Compare startup jobs by country, city and round") : ""}`);
  }
  if (!role && f.kinds.length > 1) {
    const shown = f.kinds.slice(0, 12).map(([k, n]) => { const own = "/role/" + families[k].slug, path = (spec.kind === "startup" ? inside(special.slice(0, -young(spec).length) + own + "/startups") : null) ?? (spec.home ? [spec.path + own].find((p) => ix.pages.has(p)) : undefined) ?? inside(special + "/role/" + families[k].slug) ?? inside("/role/" + families[k].slug); return path && !firm ? link(path, `${upper(families[k].name)} (${num(n)})`) : `<span>${esc(upper(families[k].name))} (${num(n)})</span>`; });
    ask(firm ? `What roles are open at ${firm}?` : `What kinds of ${plural} are open${place ? " " + place : ""}?`, `<div class="links">${shown.join(" ")}</div>`);
  }
  // Pay in one currency, from enough adverts to mean something for this list.
  const pay = [...f.pay].sort((a, b) => b[1].length - a[1].length)[0], more = spec.home || (byKind.has(spec.kind) && spec.kind !== "pay") ? "" : salaryLink(ix, { country: spec.country, place: spec.place, region: spec.filter.region, family: spec.family, company: spec.filter.company });
  if ((spec.country !== undefined || firm) && spec.kind !== "pay" && pay && pay[1].length >= (firm ? 8 : 12) && pay[1].length >= total * 0.04) {
    const currency = ["", "GBP", "EUR", "USD", "CHF"][pay[0]], all = [...pay[1]].sort((a, b) => a - b), at = (q: number) => money(all[Math.floor((all.length - 1) * q)], currency);
    ask(firm ? `What does ${firm} pay?` : role ? `What do ${role.name} jobs${place ? " " + place : ""} pay?` : "What do these jobs pay?",
      `<p>${esc(`${num(all.length)} of these adverts state an annual salary in ${names[currency]}. The middle half start between ${at(0.25)} and ${at(0.75)} a year, and the median starting point is ${at(0.5)}. Adverts that leave pay out are not counted.`)}</p>${more && `<p>${more}</p>`}`);
  } else if (more) ask(firm ? `What does ${firm} pay?` : `What do these jobs pay${place ? " " + place : ""}?`, `<p>${more}</p>`);
  const stated = total - f.work[0];
  if (stated >= 5 && !spec.filter.work) {
    const remote = firm ? null : inside("/remote" + own) ?? (role ? null : inside("/remote")), parts = [1, 2, 3].filter((w) => f.work[w]).map((w) => `<span><b>${num(f.work[w])}</b> ${WORK[w]}</span>`).join("");
    ask(firm ? `Does ${firm} offer remote or hybrid roles?` : "How many are remote or hybrid?", `<div class="work-patterns" role="group" aria-label="Jobs by work arrangement">${parts}${f.work[0] ? `<span><b>${num(f.work[0])}</b> Not stated</span>` : ""}</div>${remote ? `<p>${link(remote, "See the remote roles")}. Remote jobs can still have residency or time zone rules.</p>` : ""}${compare("remote-and-hybrid-jobs", "Compare remote work by country")}`);
  }
  const code = spec.country === undefined ? "" : ix.head.countries[spec.country][0];
  if (spec.filter.english) {
    const partial = f.english - f.englishFull;
    const evidence = partial
      ? `EzJobs read ${some(f.englishFull, "full description")} and identified English from the opening lines of ${some(partial, "other advert")}.`
      : `EzJobs read ${some(f.englishFull, "full description")} for this list.`;
    ask("Do these jobs require only English?", `<p>The language of the advert alone cannot tell you. ${evidence} Check which languages the employer requires for meetings, customer calls and written work.</p>`);
    if (spec.kind === "english" && spec.place === undefined) {
      const study = statisticsLink(ix, "english-speaking-jobs", "Compare adverts in English by country and city");
      if (study) ask("How does this list compare with the country figures?", `<p>The study uses only descriptions EzJobs read in full. The Directory also includes adverts where only the opening lines were available. ${study}.</p>`);
    }
  } else if (ENGLISH_PAGES.has(code) && f.english >= 5) {
    const path = near("/english-speaking");
    ask(`Can I work ${place} with only English?`, `<p>At least ${num(f.english)} of these ${num(total)} adverts are written in English${path ? `. ${link(path, "See the adverts in English")}` : ""}. An advert in English can still ask for the local language, so check its requirements.</p>${compare("english-speaking-jobs", "Compare English-speaking jobs across Europe")}`);
  } else if (spec.area) {
    const path = near("/english-speaking"), n = path ? ix.pages.get(path)![0] : 0;
    if (path) ask(`Can I work ${place} with only English?`, `<p>At least ${num(n)} ${role && path.includes("/role/") ? esc(role.name) + " " : ""}adverts are written in English in countries where another language is usual. ${link(path, "See the adverts in English")}. An advert in English can still ask for the local language, so check its requirements.</p>`);
  }
  if (firm && ix.head.companies[spec.filter.company!][2]) ask(`Does ${firm} sponsor work visas?`, `<p>${esc(`${firm} is on the UK register of licensed sponsors, the employers allowed to sponsor work visas.`)} A licence does not mean a particular role is sponsored${f.visa ? `. ${num(f.visa)} of its adverts offer${f.visa === 1 ? "s" : ""} visa support in ${f.visa === 1 ? "its" : "their"} own words` : ""}. Confirm with the employer before you rely on it.</p>`);
  else if (!spec.filter.visa && f.visa >= 3) {
    const path = firm ? null : near("/visa-sponsorship");
    ask(firm ? `Does ${firm} sponsor work visas?` : "Do any of these offer visa sponsorship?", `<p>At least ${num(f.visa)} adverts offer visa sponsorship or support in their own words${path ? `. ${link(path, "See those roles")}` : ""}. Most adverts say nothing either way. Confirm with the employer before you rely on it.</p>${compare("visa-sponsorship", "Compare visa sponsorship by country")}`);
  }
  if (spec.filter.visa || spec.filter.sponsor) ask("Where are the official lists of employers that sponsor visas?", `<p>Several governments publish the employers that can sponsor workers or have received permits for them. <a href="/guides/companies-that-sponsor-work-visas">See the official list for each country</a>.</p>`);
  if (!firm && !spec.filter.relocation && f.move >= 5) {
    const path = near("/relocation-support");
    ask("Do any of these help with moving?", `<p>At least ${num(f.move)} adverts offer relocation support, such as a package or help with moving${path ? `. ${link(path, "See those roles")}` : ""}.</p>`);
  }
  return out;
}

function related(ix: JobIndex, spec: Spec, kinds: [number, number][]) {
  const groups: [string, string, [string, string, number][]][] = [], home = within(ix, { ...spec, path: "" })(""), base = home ?? "/jobs", parts = base.split("/").length;
  const role = roleOf(ix, spec), add = (id: string, title: string, items: [string, string, number][], most = 60, first = (_path: string) => 0) => { if (items.length) groups.push([id, title, items.sort((a, b) => first(b[0]) - first(a[0]) || b[2] - a[2]).slice(0, most)]); };
  const cities: [string, string, number][] = [], countries: [string, string, number][] = [], here: [string, string, number][] = [], roles: [string, string, number][] = [], elsewhere: [string, string, number][] = [], more: [string, string, number][] = [], places: [string, string, number][] = [];
  const named = (slug: string) => upper(roleName(familyBySlug.get(slug)!, spec.country === undefined ? undefined : ix.head.countries[spec.country][0]));
  const tail = ending(spec, role), area = spec.area ? AREAS[spec.area].lands : null, special = !role && spec.country === undefined && spec.kind !== "all" ? spec.path.slice(base.length) : null;
  const landOf = (slug: string) => ix.head.countries[ix.byCountry.get(slug)!];
  // One employer's lists lead to each other.
  if (spec.filter.company !== undefined) {
    const [slug, name] = ix.head.companies[spec.filter.company], own = "/jobs/company/" + slug;
    add("employer", `More jobs at ${clean(name)}`, [...ix.pages].filter(([path]) => (path === own || path.startsWith(own + "/")) && path !== spec.path).map(([path, [jobs]]) => [path, upper(parsePage(path, ix)!.title), jobs]));
    if (spec.kind === "firm") return groups;
    // Its answers already link its cities. Beyond those it leads only to the roles it hires for: the worldwide city, role
    // and browse lists were most of the text on every employer's page and made one read like the next. /jobs keeps them.
    if (spec.kind === "company") {
      add("by-role", "The same roles at other employers", kinds.slice(0, 12).flatMap(([k]): [string, string, number][] => { const path = "/jobs/role/" + families[k].slug; return ix.pages.has(path) ? [[path, named(families[k].slug), ix.pages.get(path)![0]]] : []; }));
      return groups;
    }
  }
  // A list by level, intake, subject, hours, age or pay leads to its own subjects and intakes, then to the same list elsewhere.
  if (byKind.has(spec.kind)) {
    const own = spec.path.slice(base.length), steps = own.split("/").slice(1), intake = steps.find((x) => /^(?:[a-z]+-)?20\d\d$/.test(x)), subject = spec.filter.subject ?? (spec.kind === "tech" ? "tech" : spec.kind === "startup" ? "startups" : undefined), level = steps[0], under = [...ix.pages].filter(([path]) => path.startsWith(`${base}/${level}/`));
    const label = (path: string) => upper(parsePage(path, ix)!.title), parentPath = `${base}/${level}${intake ? "/" + intake : ""}`;
    if (spec.filter.level) {
      add("subjects", "By subject", under.filter(([path]) => path !== spec.path && path.startsWith(parentPath + "/") && (subjects.has(path.slice(parentPath.length + 1)) || path === parentPath + "/tech" || path === parentPath + "/startups")).map(([path, [jobs]]) => [path, label(path), jobs]));
      add("intakes", "By intake", under.filter(([path]) => { const [when, on, ...rest] = path.slice(base.length + level.length + 2).split("/"); return path !== spec.path && /20\d\d$/.test(when) && on === subject && !rest.length; }).map(([path, [jobs]]) => [path, label(path), jobs]));
    }
    add("same", "The same list elsewhere", [...ix.pages].filter(([path]) => path !== spec.path && path.endsWith(own) && !path.startsWith("/jobs/company/") && !path.startsWith("/jobs/remote/")).flatMap(([path, [jobs]]): [string, string, number][] => { const other = parsePage(path, ix)!; return other.kind === spec.kind && path === placePath(ix, other) + own ? [[path, upper(other.where.replace(/^in /, "") || "Worldwide"), jobs]] : []; }), 80, (path) => Number(path.startsWith(base + "/")));
  }
  // "Remote jobs" leads to remote jobs in each country, and "Jobs in Europe" to each country in Europe.
  if (special !== null) for (const [code, slug, name] of ix.head.countries) { const path = `/jobs/${slug}${special}`; if (ix.pages.has(path) && (!area || area.has(code))) countries.push([path, name, ix.pages.get(path)![0]]); }
  for (const [path, [jobs]] of ix.pages) {
    if (path === spec.path || path === "/jobs" || path.startsWith("/jobs/company/")) continue;
    const p = path.split("/"), last = p.at(-1)!, isRole = p.at(-2) === "role";
    // A role at startups belongs to that role and to the startups of the place. Other pages reach it through those.
    if (p.includes("role") && last === "startups") { if (role && path === `${base}/role/${role.slug}/startups`) more.push([path, upper(parsePage(path, ix)!.title), jobs]); continue; }
    if (role && isRole && last === role.slug) {
      // The same role in every other place, near ones first.
      const other = parsePage(path, ix)!;
      if (path.startsWith(base + "/") || spec.path === "/jobs" + tail || (area && ix.byCountry.has(p[2]) && area.has(landOf(p[2])[0]) && placeKind(p) === "country")) { if (["country", "city", "state", "area"].includes(placeKind(p))) cities.push([path, upper(other.title), jobs]); else more.push([path, upper(other.title), jobs]); }
      else if (placeKind(p) === "country" || (spec.country !== undefined && path.startsWith("/jobs/" + ix.head.countries[spec.country][1] + "/") && placeKind(p) === "city")) elsewhere.push([path, upper(other.title), jobs]);
      continue;
    }
    if (role && path.startsWith(base + "/role/")) { roles.push([path, named(last), jobs]); continue; }
    if (role || (base !== "/jobs" && !path.startsWith(base + "/"))) continue;
    const kind = placeKind(p), depth = p.length - parts;
    if (base === "/jobs") {
      if (p.length === 3 && ix.byCountry.has(last)) { if (special === null) countries.push([path, landOf(last)[2], jobs]); }
      else if (p[2] === "role" && p.length === 4) roles.push([path, named(last), jobs]);
      else if (p.length === 4 && ix.byPlace.has(p[2] + "/" + last)) cities.push([path, ix.head.places[ix.byPlace.get(p[2] + "/" + last)!][2], jobs]);
      else if (!ix.byCountry.has(p[2]) && p.length <= 4) here.push([path, upper(parsePage(path, ix)!.title), jobs]);
    } else if (isRole && p.length - 2 === parts) roles.push([path, named(last), jobs]);
    else if (kind === "city" && depth === 1 && spec.place === undefined) cities.push([path, ix.head.places[ix.byPlace.get(p[2] + "/" + last)!][2], jobs]);
    else if (p[3] === "in" && p.length === 5) places.push([path, Object.values(ix.head.regions).find((n) => stateSlug(n) === last) ?? upper(last), jobs]);
    else if (depth === 1 || (depth === 2 && (p[parts] === "team" || p[parts] === "startups" || ((last === "tech" || last === "startups") && notPlaces.has(p[parts]))))) here.push([path, upper(parsePage(path, ix)!.title), jobs]);
  }
  // A country leads up to the same list for the whole of Europe.
  if (spec.country !== undefined) for (const [slug, { lands }] of Object.entries(AREAS)) {
    const own = spec.kind === "country" ? "" : spec.path.slice(("/jobs/" + ix.head.countries[spec.country][1]).length), up = [`/jobs/${slug}${spec.place === undefined ? own : tail}`, `/jobs/${slug}`].find((p) => ix.pages.has(p));
    if (up && lands.has(ix.head.countries[spec.country][0])) (role ? more : here).push([up, upper(parsePage(up, ix)!.title), ix.pages.get(up)![0]]);
  }
  // Remote work by where people live, from every remote list. It leads the page there, because it is the first question.
  if (spec.filter.work === 1 && spec.country === undefined && !spec.area) {
    const homes = ["worldwide", ...Object.keys(HOMES)].flatMap((slug): [string, string, number][] => {
      const at = [`/jobs/remote/${slug}${tail}`, ...(slug === "worldwide" ? [] : [`/jobs/${slug}/remote${tail}`])].find((p) => ix.pages.has(p) && p !== spec.path);
      return at ? [[at, slug === "worldwide" ? "Anywhere in the world" : HOMES[slug].name, ix.pages.get(at)![0]]] : [];
    });
    add("from", `Remote ${role ? role.name + " " : spec.kind === "tech" ? "tech " : spec.kind === "startup" ? "startup " : ""}jobs by where you live`, homes, homes.length, path => Number(path.startsWith("/jobs/remote/worldwide")));
  }
  // City URLs sit under the country, even when a state is a better parent
  // for a smaller city outside the national list of 400.
  if (spec.kind === "state") {
    const country = ix.head.countries[spec.country!][1];
    for (const [land, slug, name, region] of ix.head.places) {
      if (!slug || land !== spec.country || region !== spec.filter.region) continue;
      const path = "/jobs/" + country + "/" + slug, page = ix.pages.get(path);
      if (page) cities.push([path, name, page[0]]);
    }
  }
  add("role-places", role ? `${upper(role.name)} jobs by place` : "", role ? cities : []);
  add("by-country", "By country", countries, spec.path === "/jobs" ? ix.byCountry.size : 60);
  add("by-city", spec.country === undefined ? "Largest cities" : "By city", role ? [] : cities, spec.country === undefined ? 80 : 400);
  add("by-state", "By state", places);
  // "Remote jobs in Germany" leads to each remote role in Germany, and so does "Remote tech jobs in Germany".
  if (!role && ["remote", "open", "english", "sponsors", "visa", "relocation", "tech", "startup"].includes(spec.kind)) {
    const at = young(spec) && "/startups", whole = spec.path.replace(/\/(?:tech|startups(?:\/.*)?)$/, "") + "/role/", under = [...ix.pages].filter(([path]) => path.startsWith(whole) && path.endsWith(at) && (at || !path.endsWith("/startups"))).map(([path, [jobs]]) => [path, named(path.slice(whole.length).split("/")[0]), jobs] as [string, string, number]);
    const wider = under.length || !spec.home ? under : [...ix.pages].filter(([path]) => path.startsWith("/jobs/remote/role/")).map(([path, [jobs]]) => [path, "Remote " + roleName(familyBySlug.get(path.split("/").at(-1)!)!), jobs] as [string, string, number]);
    if (wider.length) roles.splice(0, roles.length, ...wider);
  }
  // Roles of the same kind lead, then technology, because the site opens on it.
  if (role && spec.path === base + "/role/" + role.slug && ix.byCountry.has(base.slice(6))) {
    for (const path of [base, "/jobs/role/" + role.slug, base + "/remote/role/" + role.slug, "/jobs/remote/role/" + role.slug])
      if (ix.pages.has(path) && !more.some(([p]) => p === path))
        more.push([path, upper(parsePage(path, ix)!.title), ix.pages.get(path)![0]]);
  }
  // Include all direct children on the global, national, regional and remote
  // hubs. Neighbour lists retain their existing size and relevance order.
  const roleLimit = spec.kind === "country" || spec.kind === "area" || spec.path === "/jobs" || spec.path === "/jobs/remote"
    ? families.length : 140;
  add("by-role", role ? `Other roles ${spec.where || "worldwide"}` : "By role", roles, roleLimit, (path) => { const { group } = families[familyBySlug.get(path.split("/role/")[1].split("/")[0])!]; return group === role?.group ? 2 : TECH_GROUPS.has(group) ? 1 : 0; });
  add("more", "More ways to browse", [...here, ...more], 160);
  add("elsewhere", role ? `${upper(role.name)} jobs elsewhere` : "", elsewhere, 40);
  // Someone who asked where they can work from needs their own list, its roles and the lists beside it.
  return spec.home ? groups.filter(([id]) => id === "from" || (id === "by-role" && !role)) : groups;
}
const notPlaces = new Set(["remote", "team", "role", "company", "companies", "english-speaking", "licensed-sponsors", "visa-sponsorship", "relocation-support", "internships", "graduate-jobs", "working-student-jobs", "part-time", "posted-today", "tech", "startups"]), payLine = /^over-\d+k$/;
function placeKind(p: string[]) { if (p.some((x) => payLine.test(x))) return "other"; const n = p.includes("role") ? p.indexOf("role") : p.length; return n === 3 && AREAS[p[2]] ? "area" : n === 3 && !notPlaces.has(p[2]) ? "country" : n === 4 && !AREAS[p[2]] && !notPlaces.has(p[2]) && !notPlaces.has(p[3]) ? "city" : n === 5 && p[3] === "in" ? "state" : "other"; }

const cautions: Partial<Record<Spec["kind"], string>> = {
  remote: "Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.",
  open: "Each role names this place, its region or the whole world in the employer’s own words. Check working hours and contract terms before applying.",
  remoteTeam: "Remote jobs can have residency or time zone requirements. Check the employer’s description before applying.",
  hybrid: "Hybrid schedules vary. Check the office address and number of days on site before applying.",
  english: "EzJobs detected English in the advert. The employer may require another language for the work.",
  visa: "These adverts offer visa sponsorship or support in their own words. Terms differ by role, so confirm with the employer.",
  relocation: "These adverts offer help with moving in their own words. What is covered differs by role, so confirm with the employer.",
  sponsors: "These employers appear on the UK register of licensed sponsors. A licence does not mean a particular role is sponsored.",
  season: "Each title names this intake. Closing dates differ, and many employers close early once enough people apply.",
  part: "Each title says part-time. Some of these jobs can also be done full-time, so check the hours with the employer.",
  today: "Posted in the 24 hours before the last update. The list is rebuilt several times a day.",
  pay: "The yearly pay stated in each advert starts at this figure or higher. Adverts that leave pay out are not listed.",
  tech: "Tech jobs here are roles of every kind at technology companies and startups, and technology roles such as software engineer at any other employer.",
  startup: "Startups here are employers whose own adverts call them a startup or name a funding round they raised. The round is the latest one those adverts name.",
};

// A role or technology subpage inherits the scope of its parent list.
function qualification(spec: Spec) {
  const f = spec.filter;
  const scope = f.english ? "english" : f.sponsor ? "sponsors" : f.visa ? "visa" : f.relocation ? "relocation"
    : spec.home ? "open" : f.work === 1 ? "remote" : undefined;
  return [...new Set([scope && cautions[scope], cautions[spec.kind]])].filter(Boolean).join(" ");
}

const marks: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'" };
/** An answer as plain text, with its links and figures separated the way a reader sees them. */
const plain = (html: string) => html.replace(/<\/(?:a|span)>\s*(?=<(?:a|span)\b)/g, ", ")
  .replace(/<\/t[dh]>\s*(?=<t[dh]\b)/g, ", ").replace(/<\/tr>/g, ". ")
  .replace(/<\/p>/g, " ").replace(/<[^>]+>/g, "").replace(/&(?:amp|lt|gt|quot|#39);/g, (m) => marks[m]).replace(/\s+/g, " ").trim();
/** Where a visitor goes from a list or salary page that has nothing to show today: the same one for the whole country, then the
 *  one above it. Null for an address this site does not know. */
export function nearest(ix: JobIndex, path: string): string | null {
  const base = path.replace(/\/page\/[1-9]\d{0,3}$/, "");
  if (base.startsWith(SALARIES + "/")) {
    const [land, ...rest] = base.slice(SALARIES.length + 1).split("/"), at = `${SALARIES}/${land}`, last = rest.at(-1);
    if (land === "company") return ix.pages.has("/jobs/company/" + last) ? "/jobs/company/" + last : null;
    return [rest.length > 1 && `${at}/${last}`, rest.length > 1 && `${at}/${rest.slice(0, -1).join("/")}`, at].find((x): x is string => !!x && ix.salaries.has(x)) ?? null;
  }
  const spec = parsePage(base, ix), has = (at: string) => at === "/jobs" || ix.pages.has(at);
  if (!spec) return null;
  if (base !== path && (has(base) || ix.recent(spec.filter).length)) return base;
  if (spec.kind === "company") return everyIndustry(spec.search);
  if (spec.country !== undefined && (spec.place !== undefined || spec.filter.region)) {
    const land = "/jobs/" + ix.head.countries[spec.country][1], own = base.slice(land.length).replace(/^(?:\/in)?\/[^/]+/, ""), wide = land + (spec.kind === "local" ? "/team" : "") + own;
    if (own && ix.pages.has(wide)) return wide;
  }
  for (let at = spec.parent; ; ) {
    if (has(at)) return at;
    const up = parsePage(at, ix);
    if (!up || up.kind === "company") return up ? everyIndustry(up.search) : "/jobs";
    at = up.parent;
  }
}
// The search result and the introduction use the same vacancies. On employer
// pages a multi-location advert can name towns outside the selected country.
function searchResult(ix: JobIndex, spec: Spec, heading: string, total: number, f: ReturnType<typeof facts>, top: string[]) {
  const firm = spec.filter.company === undefined ? "" : clean(ix.head.companies[spec.filter.company][1]);
  const remote = f.work[1];
  const globalRole = spec.kind === "role" && spec.path.startsWith("/jobs/role/");
  const topic = spec.filter.level === 1 ? "internships" : "jobs";
  const subject = spec.kind === "local" ? heading.replace(spec.what, spec.what.toLowerCase()) : heading;
  const title = firm && spec.where ? `${firm} · ${some(total, "job")} ${spec.where}`
    : firm ? `${firm} ${topic} · ${some(total, "opening")}`
    : globalRole && remote ? `${subject} · ${num(remote)} remote`
    : `${subject} · ${some(f.firms.length, "employer")}`;
  const places = firm ? f.towns.filter(([p]) => spec.country === undefined || ix.head.places[p][0] === spec.country)
    .slice(0, 3).map(([p, n]) => `${clean(ix.head.places[p][2])} (${num(n)})`) : [];
  const examples = firm ? places : top;
  const detail = (names: string[]) => !names.length ? "" : firm ? `Locations include ${list(names)}.` : `Employers include ${list(names)}.`;
  const week = f.week ? `${num(f.week)} ${f.week === 1 ? "was" : "were"} posted in the last 7 days.` : "";
  const patterns = [1, 2].filter(w => f.work[w]).map(w => `${num(f.work[w])} ${f.work[w] === 1 ? "is" : "are"} ${WORK[w].toLowerCase()}`);
  const work = patterns.length ? list(patterns) + "." : "";
  const intro = (n: number) => [week, work, detail(examples.slice(0, n))].filter(Boolean).join(" ");
  const preview = snippet([3, 2, 1, 0].map(n => `Preview ${subject}. ${intro(n)}`.trim()));
  const summary = snippet([preview], `Updated ${short(ix.head.at)}.`);
  // A small remote subset is still useful to a visitor. Leave its noindex
  // rule intact and never offer it to a crawler as a new landing page.
  const subset = globalRole && remote ? spec.path.replace("/jobs/role/", "/jobs/remote/role/") : "";
  const london = spec.path === "/jobs/united-kingdom/london/role/hr-manager" && within(ix, spec)("/visa-sponsorship");
  const action = subset ? `<a href="${esc(subset)}"${ix.pages.has(subset) ? "" : ' rel="nofollow"'}>${some(remote, "remote job")}</a>`
    : london ? link(london, "Visa sponsorship in London across all roles") : "";
  return { title, summary, intro: intro(3), action };
}

// An employer name in free text also matches other companies and job titles.
// Keep the broader name search in nearest() when a list has no vacancies.
function filterLink(ix: JobIndex, spec: Spec) {
  const { company, country, work, level, tech, startup } = spec.filter;
  if (company === undefined) return tech || startup ? spec.search : everyIndustry(spec.search);
  const search = new URLSearchParams({ employer: ix.head.companies[company][0], posted: String(FRESH_DAYS) });
  if (country !== undefined) search.set("country", ix.head.countries[country][0]);
  if (work === 1) search.set("work", "Remote");
  if (level === 1) search.set("q", "internship");
  return everyIndustry("/?" + search);
}
/** One Directory page, or null when there is nothing to show at the address. */
export function render(ix: JobIndex, path: string): string | null {
  const paged = /^(.*)\/page\/([1-9]\d{0,3})$/.exec(path), base = paged?.[1] ?? path, page = paged ? Number(paged[2]) : 1;
  if (base === "/jobs/companies" || base.startsWith("/jobs/companies/")) return paged ? null : companies(ix, base);
  if (base === "/jobs/statistics" || base.startsWith("/jobs/statistics/")) return paged ? null : statistics(ix, base);
  if (base === SALARIES || base.startsWith(SALARIES + "/")) return paged ? null : salaries(ix, base, (i) => card(ix, i));
  if (paged && page === 1) return null;
  const spec = parsePage(base, ix);
  if (!spec) return null;
  // A list too short to publish still answers whoever follows an old link to it. Search engines leave it out.
  const listed = base === "/jobs" || ix.pages.has(base), rows = ix.recent(spec.filter), total = rows.length, pages = Math.ceil(total / PAGE);
  if (!total || page > pages) return null;
  const f = facts(ix, rows), now = ix.head.at, shown = rows.slice((page - 1) * PAGE, page * PAGE);
  const firm = spec.kind === "company" ? clean(spec.what.slice(8)) : "", heading = `${num(total)} ${spec.title}`, called = firm ? `${firm} jobs: ${some(total, "open role")}` : heading, title = called + (paged ? " | Page " + page : called.length > 50 ? "" : " | " + month(now));
  const firms = f.firms.length, top = f.firms.slice(0, 3).map(([i]) => clean(ix.head.companies[i][1])).filter((n) => n.length <= 30 && !n.endsWith("."));
  const context = qualification(spec);
  const described = spec.filter.english ? heading.replace(/English-speaking (.*?)jobs\b/, "$1jobs advertised in English") : heading;
  const dated = f.spotted ? "posted or first spotted" : "posted";
  const answer = spec.kind === "company"
    ? `${firm} has ${some(total, "open professional role")} ${dated} in the last 21 days, as of ${long(now)}.`
    : spec.kind === "firm" ? `There are ${heading}, ${dated} in the last 21 days, as of ${long(now)}.`
    : `There are ${described} at ${some(firms, "company", "companies")} as of ${long(now)}.`;
  const recent = [spec.kind !== "today" && f.week && `${num(f.week)} ${f.week === 1 ? "was" : "were"} posted in the last 7 days`, !spec.filter.work && f.work[1] && `${num(f.work[1])} ${f.work[1] === 1 ? "is" : "are"} remote`].filter((x): x is string => !!x);
  const home = f.towns[0] && ix.head.places[f.towns[0][0]][2];
  const international = !paged && listed && internationalPages.includes(base);
  const result = international || !paged && listed && revisedResults.has(base) ? searchResult(ix, spec, heading, total, f, top) : null;
  const summary = result ? result.summary : firm ? snippet([`${firm} is hiring for ${some(total, "open role")}${home ? (f.towns.length > 1 ? ", most in " : " in ") + home : ""}.`], "See teams, locations and posting dates, read from its own career page.", `Updated ${long(now)}.`)
    : spec.filter.english ? snippet([`${described} at ${some(firms, "company", "companies")}.`, `${described}.`], "Other languages may be required.", `Updated ${long(now)}.`)
    : snippet([3, 2, 1, 0].map((n) => `${heading}${spec.kind === "firm" ? "" : ` at ${some(firms, "company", "companies")}${n && top.length ? ", including " + list(top.slice(0, n)) : ""}`}.`),
      f.week > 0 && spec.kind !== "today" && `${num(f.week)} new in the last 7 days.`, `Updated ${long(now)}.`, spec.home ? "Work from home and online roles." : "Direct from employers.");
  const trail: [string, string][] = [["/jobs", "Job directory"]], ancestors: Spec[] = [];
  for (let at = spec.parent; at !== "/jobs"; ) { const up = parsePage(at, ix); if (!up) break; if (ix.pages.has(at)) ancestors.unshift(up); at = up.parent; }
  for (const up of ancestors) trail.push([up.path, up.title]);
  if (base !== "/jobs") trail.push([base, spec.title]);
  if (paged) trail.push([path, "Page " + page]);
  const cards = shown.map((i) => card(ix, i)).join("");
  const at = (n: number) => (n === 1 ? base : `${base}/page/${n}`), steps = [page > 1 && link(at(page - 1), "Previous page"), page < pages && link(at(page + 1), "Next page")];
  for (let n = page + 2; n <= Math.min(pages, page + 8); n++) steps.push(link(at(n), "Page " + n));
  const pagination = pages > 1 ? `<nav class="links" aria-label="Results pages">${steps.filter(Boolean).join(" ")}</nav>` : "";
  const groups = paged ? [] : related(ix, spec, f.kinds), questions = paged ? [] : answers(ix, spec, rows, f);
  const map = !paged && spec.kind === "country" ? link(everyIndustry(`/map?market=${ix.head.countries[spec.country!][0]}&posted=21`), "Explore the area on Job Maps") : "";
  // The site opens on technology, so a list of every industry offers its technology jobs first.
  const tech = paged ? "" : ["/tech", "/startups"].map((own) => (ix.pages.has(base + own) ? chip(ix, base + own, upper(parsePage(base + own, ix)!.title)) : "")).join(" ").trim();
  const access = f.free ? `${some(f.free, "role")} ${f.free === 1 ? "includes" : "include"} a free application link. A pass opens the rest.` : "Application links need a pass.";
  const guide = reading(spec) || (international ? link("/guides/job-search-alerts", "Set up a weekly alert for this search") : "");
  const eligibility = spec.filter.work === 1
    ? "Remote roles can have residence and time zone restrictions. Check where the employer can hire you."
    : "Check the listed workplace and any office days. A location alone does not establish work permit eligibility.";
  const counted = `<details><summary>How EzJobs counts these jobs · <time datetime="${new Date(now * 1000).toISOString()}">${short(now)} UTC</time></summary><p>Each vacancy counts once, even when it names several places. Listings come from employers’ own career pages and were ${dated} in the last 21 days. ${f.spotted ? `${num(f.spotted)} had no posting date and ${f.spotted === 1 ? "is" : "are"} marked Spotted with the day we first saw them. ` : ""}Recruitment agencies and frontline roles are left out. <a href="/about">How we check listings</a></p></details>`;
  const faq = questions.flatMap((q) => { const [, ask, body] = /^<h2>(.*?)<\/h2>([\s\S]*)$/.exec(q)!, text = plain(body); return text.length > 20 ? [{ "@type": "Question", name: plain(ask), acceptedAnswer: { "@type": "Answer", text } }] : []; });
  const schema = [{
    "@context": "https://schema.org", "@type": "CollectionPage", name: heading, url: origin + path, description: summary, dateModified: new Date(now * 1000).toISOString(),
    publisher: { "@type": "Organization", name: "EzJobs", url: origin + "/" },
    mainEntity: { "@type": "ItemList", numberOfItems: total, itemListElement: shown.map((i, n) => ({ "@type": "ListItem", position: (page - 1) * PAGE + n + 1, ...(usesJobAddress(ix, i) ? { url: `${origin}/job/${ix.id(i)}` } : {}), name: `${clean(ix.title(i))} at ${clean(ix.companyOf(i)[1])}` })) },
  }, ...(trail.length > 1 ? [{ "@context": "https://schema.org", ...breadcrumbs(trail) }] : []), ...(faq.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: faq }] : [])];
  const crumbs = trail.slice(0, -1).map(([p, name]) => link(p, upper(name))).join(" ");
  return frame(path, result?.title ?? title, summary, `<section>${base === "/jobs" ? '<span class="directory-label">Job directory</span>' : crumbs}
 <h1>${esc(heading)}</h1>
 <p>${esc(answer)}${result ? " " + esc(result.intro) : recent.length ? " " + esc(upper(recent.join(" and "))) + "." : ""}</p>
 ${international ? `<p data-international>${eligibility} Preview every role for free. ${esc(access)} ${guide}.</p>` : ""}
 ${context ? `<p>${esc(context)}</p>` : ""}${base === "/jobs/united-kingdom" || base === "/jobs/united-kingdom/london/hybrid" ? `<p>${link(studyPath, "How to check UK jobs with no work pattern listed")}</p>` : ""}
 <a class="action" href="${esc(filterLink(ix, spec))}" rel="nofollow">${spec.filter.startup ? "Search tech and startup jobs" : spec.search === "/" ? "Search all roles" : "Filter these jobs"}</a> ${tech} ${map}${result?.action ?? ""}
 ${groups.length > 1 ? `<nav class="directory-jumps" aria-label="Browse job groups">${groups.map(([id, name]) => link("#" + id, name)).join("")}</nav>` : ""}</section>
 <h2>${paged ? "More roles" : "Latest roles"}</h2><ul class="cards">${cards}</ul>${pagination}
 ${paged ? "" : `<section class="hiring-summary">${questions.join("")}${international ? "" : `<p>${esc(access)}${guide ? " " + guide + "." : ""}</p>`}${counted}</section>`}
 ${groups.map(([id, name, items]) => `<section id="${id}" tabindex="-1"><h2>${esc(name)}</h2><div class="links">${items.map(([p, label]) => chip(ix, p, label)).join(" ")}</div></section>`).join("")}
 ${paged || firm ? "" : `<section><h2>Browse by employer</h2><div class="links">${link("/jobs/companies", "All employers with open roles")}</div></section>`}
 ${paged || base !== "/jobs" || !ix.salaries.size ? "" : `<section><h2>Salaries</h2><div class="links">${salaryLinks(ix)}</div></section>`}
 ${paged || base !== "/jobs" ? "" : `<section><h2>Job market statistics</h2><div class="links">${[`<a href="${REPORT}">Weekly hiring report</a>`, ...statisticsLinks(ix)].join(" ")}</div></section>`}`, schema, listed);
}

/** The salary pages with the most adverts behind them. */
const salaryLinks = (ix: JobIndex) => [link(SALARIES, "All salaries"), ...[...ix.salaries].filter(([p]) => !p.startsWith(SALARIES + "/company/") && p.split("/").length === 5).sort((a, b) => b[1][0] - a[1][0]).slice(0, 24).flatMap(([p]) => { const [, , , land, role] = p.split("/"), f = familyBySlug.get(role), at = ix.byCountry.get(land); return f !== undefined && at !== undefined ? [link(p, `${upper(payName(f, ix.head.countries[at][0]))} salary ${inCountry(ix.head.countries[at][0], ix.head.countries[at][2])}`)] : []; })].join(" ");

type Pay = { min: number; max: number; currency: string };
const payText = (pay: Pay | null) => (pay ? `${symbols[pay.currency]}${num(pay.min)}${pay.max > pay.min ? ` to ${symbols[pay.currency]}${num(pay.max)}` : ""} a year` : "");
/** Catalogue addresses stay stable. Only explicitly selected free previews have a crawlable wide address. */
function usesJobAddress(ix: JobIndex, i: number) {
  const required = LISTED | FREE | READ;
  return !ix.isWide(i) || ((ix.c.flags[i] & required) === required && ix.c.posted[i] >= ix.fresh && ix.c.posted[i] <= ix.head.at && precisionOf(ix.c.flags[i]) < 2);
}

export function indexableRole(ix: JobIndex, i: number, [url, text]: RecordRow) {
  return !!(ix.c.flags[i] & LISTED) && !!text && (!ix.isWide(i) || (usesJobAddress(ix, i) && searchPreview(url, text)));
}

function card(ix: JobIndex, i: number) {
  const r = ix.listed(i), pay = payText(r.pay), job = usesJobAddress(ix, i);
  return `<li><a${job ? "" : ' rel="nofollow"'} href="${job ? "/job/" : "/role/"}${r.id}"><strong>${esc(clean(r.title))}</strong>\n <span>${esc(clean(r.name))}</span><small>${r.free ? "Free to apply" : "Preview"} · ${esc(clean(r.place))}${r.work !== "Not stated" ? " · " + r.work : ""}${pay ? " · " + esc(pay) : ""} · ${r.precision === "unknown" ? "Spotted" : "Posted"} ${short(r.posted)}</small></a></li>`;
}

/** What the index knows around one role: the employer's other openings, and the same work in the same country. */
function around(ix: JobIndex, i: number) {
  const out: string[] = [], c = ix.c, now = ix.head.at, [slug, name, sponsor] = ix.companyOf(i), firm = clean(name), home = ix.placesOf(i)[0], land = ix.head.places[home][0], [code, landSlug, landName] = ix.head.countries[land], where = inCountry(code, landName);
  const others = ix.recent({ company: c.company[i] }).filter((n) => n !== i), family = c.family[i] ? families[c.family[i] - 1] : undefined;
  if (others.length) {
    const f = facts(ix, [i, ...others]), page = "/jobs/company/" + slug, towns = f.towns.slice(0, 3).map(([p, n]) => `${num(n)} in ${ix.head.places[p][2]}`);
    out.push(`<section><h2>${esc(`Is ${firm} hiring for other roles?`)}</h2><p>${esc(`Yes. ${firm} has ${some(others.length, "other open role")} on EzJobs.${f.towns.length > 1 ? ` The most are ${list(towns)}.` : ""}`)}${ix.pages.has(page) ? ` ${link(page, `See all ${num(others.length + 1)} jobs at ${firm}`)}.` : ""}</p>
 <ul class="cards">${others.slice(0, 4).map((n) => card(ix, n)).join("")}</ul></section>`);
  }
  if (sponsor && code === "GB") out.push(`<section><h2>${esc(`Does ${firm} sponsor work visas?`)}</h2><p>${esc(`${firm} is on the UK register of licensed sponsors, the employers allowed to sponsor work visas.`)} A licence does not mean this role is sponsored. ${ix.pages.has("/jobs/united-kingdom/licensed-sponsors") ? link("/jobs/united-kingdom/licensed-sponsors", "See jobs at licensed sponsors") + "." : ""}</p></section>`);
  // A role that names no country has no local market to compare with.
  if (!family || !isLand(code)) return out;
  const market = ix.recent({ family: c.family[i], country: land }), f = facts(ix, market), page = `/jobs/${landSlug}/role/${family.slug}`, currency = ({ GB: 1, US: 3, CH: 4 } as Record<string, number>)[code] ?? 2, pay = [...(f.pay.get(currency) ?? [])].sort((x, y) => x - y), wages = salaryLink(ix, { country: land, place: ix.head.places[home][1] ? home : undefined, family: c.family[i] - 1 });
  if (market.length > 4) out.push(`<section><h2>${esc(`How many ${family.name} jobs are there ${where}?`)}</h2><p>${esc(`EzJobs lists ${num(market.length)} at ${some(f.firms.length, "company", "companies")}, posted in the last 21 days, as of ${long(now)}.`)}${pay.length >= 12 ? " " + esc(`${num(pay.length)} of them state an annual salary, and the median starting point is ${money(pay[Math.floor((pay.length - 1) / 2)], ["", "GBP", "EUR", "USD", "CHF"][currency])}.`) : ""}${ix.pages.has(page) ? ` ${link(page, `See ${family.name} jobs ${where}`)}.` : ""}${wages && ` ${wages}.`}</p></section>`);
  return out;
}

/** Only full catalogue adverts can carry JobPosting data. Wider free previews are ordinary web pages. */
export function rolePage(ix: JobIndex, i: number, record: RecordRow) {
  const [url, text, , stated] = record, index = indexableRole(ix, i, record);
  const wide = ix.isWide(i), r = ix.listed(i), g = ix.c.flags[i], path = (wide && !index ? "/role/" : "/job/") + r.id, firm = clean(r.name), role = clean(r.title), place = clean(r.place), when = `${r.precision === "unknown" ? "Spotted" : "Posted"} ${long(r.posted)}`;
  const places = [...ix.placesOf(i)], town = places.length === 1 && !r.place.includes(";") ? ix.head.places[places[0]][2] : "", name = `${role} at ${firm}`;
  // The index rounds pay for its lists. A free role carries the employer's exact figures.
  const pay: Pay | null = stated?.pay ? { min: stated.pay[0], max: stated.pay[1], currency: stated.pay[2] } : r.pay, site = ix.companyOf(i)[3];
  // The town belongs in the title people see in search results, when it fits and is not there already.
  const title = town && !name.toLowerCase().includes(town.toLowerCase()) && name.length + town.length <= 68 ? `${name}, ${town}` : name;
  const facts = [TEAMS[teamOf(g)], r.work !== "Not stated" && r.work, g & SENIOR ? "Senior" : ["", "Internship", "Internship", "Graduate"][levelOf(g)], payText(pay)].filter(Boolean) as string[];
  const browse = new Map<string, string>(), add = (at: string) => { const spec = ix.pages.has(at) && parsePage(at, ix); if (spec) browse.set(at, upper(spec.title)); };
  const family = ix.c.family[i] ? families[ix.c.family[i] - 1] : undefined;
  add("/jobs/company/" + r.company);
  if (family) {
    add("/jobs/role/" + family.slug);
    if (workOf(g) === 1) add("/jobs/remote/role/" + family.slug);
  }
  if (workOf(g) === 1 && reachBits(g) & WORLD) add("/jobs/remote/worldwide");
  for (const p of places.slice(0, 3)) {
    const [land, slug] = ix.head.places[p], base = "/jobs/" + ix.head.countries[land][1];
    if (slug) { if (family) add(`${base}/${slug}/role/${family.slug}`); if (g & TECH) add(`${base}/${slug}/tech`); if (ix.companyOf(i)[4]) add(`${base}/${slug}/startups`); add(`${base}/${slug}`); }
    if (family) add(`${base}/role/${family.slug}`);
    if (g & TECH) add(base + "/tech");
    if (g & ENGLISH && ENGLISH_PAGES.has(ix.head.countries[land][0])) add(base + "/english-speaking");
    if (g & VISA) add(base + "/visa-sponsorship");
    add(base);
  }
  const here = new Set(places), seen = new Set([ix.c.company[i]]), similar: number[] = [];
  if (family) for (const at of [here, undefined]) for (const n of ix.recent({ family: ix.c.family[i], places: at, ...(at ? {} : { country: ix.head.places[places[0]][0] }), ...(isLand(ix.head.countries[ix.head.places[places[0]][0]][0]) ? {} : { places: undefined, country: undefined, work: 1 }) })) {
    if (similar.length >= 6) break;
    if (!seen.has(ix.c.company[n])) { seen.add(ix.c.company[n]); similar.push(n); }
  }
  const description = text.split(/\n+/).filter(Boolean).map((l) => `<p>${esc(l)}</p>`).join("");
  const summary = snippet([`${name}${place ? ", " + place : ""}.`], r.work !== "Not stated" && r.work + ".", when + ".", r.free ? (wide ? "Preview the role and apply free on the employer’s site." : "Read the full description and apply on the employer’s own site.") : "Read a free preview and see similar roles.");
  // Lists above this role, as a search result can show them.
  const [land, slug] = ix.head.places[places[0]], up = "/jobs/" + ix.head.countries[land][1], trail: [string, string][] = [["/jobs", "Job directory"]];
  if (ix.pages.has(up)) { trail.push([up, ix.head.countries[land][2]]); if (slug && places.length === 1 && ix.pages.has(`${up}/${slug}`)) trail.push([`${up}/${slug}`, ix.head.places[places[0]][2]]); }
  const crumbs = { "@context": "https://schema.org", ...breadcrumbs([...trail, [path, role]]) };
  const posting = !wide && index && r.free && stated && r.precision !== "unknown" ? jobPosting({
    title: role, employer: firm, site: site && !sharedHost.test(new URL(site).hostname) ? site : undefined, url: origin + path, description, length: text.length, places: stated.places, remote: stated.remote, reference: stated.reference, pay, intern: levelOf(g) === 1,
    posted: r.precision === "exact" ? new Date(r.posted * 1000).toISOString() : new Date(r.posted * 1000).toISOString().slice(0, 10),
  }) : null;
  return frame(path, title, summary, `<section>${trail.map(([at, label]) => link(at, label)).join(" ")}<h1>${esc(role)}</h1>
 <strong>${esc(firm)}</strong><p>${esc(place)} · ${when}</p>
 <p>${esc(facts.join(" · "))}</p>
 ${r.free ? `<div class="links"><a class="action" href="${esc(url)}" rel="noopener noreferrer" target="_blank">Apply on employer site</a>
 <a href="/?job=${r.id}">Save or prioritise</a></div>` : lockedOffer(r.id)}</section>
 ${text ? `<article><h2>${stated ? "Job description" : "Job preview"}</h2><div data-role-preview>${description}</div>${wide ? "<p>The full description is on the employer’s own page.</p>" : ""}</article>` : ""}
 ${around(ix, i).join("\n")}
 ${similar.length ? `<h2>${esc(upper(family!.name))} jobs at other companies</h2><ul class="cards">${similar.map((n) => card(ix, n)).join("")}</ul>` : ""}<section><h2>Keep searching</h2><div class="links">${[...browse].map(([at, label]) => link(at, label)).join(" ")} ${link("/", "Search all roles")}</div></section>`,
    posting ? [posting, crumbs] : [{ "@context": "https://schema.org", "@type": "WebPage", name: title, description: summary, url: origin + path }, crumbs], index);
}

/** Every employer with a page, by first letter, so each one is two links from the Directory. */
function companies(ix: JobIndex, path: string) {
  const letter = path.slice("/jobs/companies/".length), groups = new Map<string, [string, string, number][]>();
  for (const [p, [jobs]] of ix.pages) {
    const name = employerAt(ix, p), first = name && initial(name);
    if (!name || !first) continue;
    const at = groups.get(first); if (at) at.push([p, name, jobs]); else groups.set(first, [[p, name, jobs]]);
  }
  if (letter && !groups.has(letter)) return null;
  const all = [...groups.values()].flat(), shown = letter ? groups.get(letter)!.sort((a, b) => a[1].localeCompare(b[1])) : all.sort((a, b) => b[2] - a[2]).slice(0, 120);
  if (!shown.length) return null;
  const heading = letter ? `${num(shown.length)} employers with open roles: ${letter.toUpperCase()}` : `${num(all.length)} employers with open roles`, answer = `EzJobs lists ${num(all.length)} employers with professional roles posted in the last 21 days, as of ${long(ix.head.at)}. Every role comes from the employer’s own career page.`;
  const letters = [...groups.keys()].sort().map((l) => link("/jobs/companies/" + l, `${l.toUpperCase()} (${groups.get(l)!.length})`)).join(" ");
  const trail: [string, string][] = [["/jobs", "Job directory"], ["/jobs/companies", "Employers"], ...(letter ? [[path, letter.toUpperCase()] as [string, string]] : [])];
  return frame(path, `${heading} | ${month(ix.head.at)}`, answer, `<section>${link("/jobs", "Job directory")}${letter ? link("/jobs/companies", "Employers") : ""}<h1>${esc(heading)}</h1><p>${esc(answer)}</p></section>
 <section><h2>${letter ? "Employers" : "Most open roles"}</h2><div class="links">${shown.map(([p, name]) => chip(ix, p, name)).join(" ")}</div></section><section><h2>Employers A to Z</h2><div class="links">${letters}</div></section>`,
    { "@context": "https://schema.org", "@type": "CollectionPage", name: heading, url: origin + path, description: answer, breadcrumb: breadcrumbs(trail) });
}

const letters = (ix: JobIndex) => [...new Set([...ix.pages.keys()].flatMap((p) => { const name = employerAt(ix, p); return name ? [initial(name)] : []; }))].sort();
/** The employer whose own page this is, or nothing for its remote jobs, internships and countries. */
const employerAt = (ix: JobIndex, path: string) => { const at = path.startsWith("/jobs/company/") ? ix.byCompany.get(path.slice(14)) : undefined; return at === undefined ? "" : clean(ix.head.companies[at][1]); };
const initial = (name: string) => /^[a-z]/.exec(slugOf(name))?.[0] ?? "0-9";
const xml = '<?xml version="1.0" encoding="UTF-8"?>\n', ns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
/** Every job page gained its employer and market sections on this day, so search engines should read them again. */
const REWRITTEN = Date.UTC(2026, 11, 22) / 1000;
// The language lists gained a breakdown of full descriptions and previews.
// A later listing wins. Ordinary builds must not advance this date.
const LANGUAGE_REVISION = Date.UTC(2026, 11, 26) / 1000;
/** Every public address with the day it last changed, grouped for separate coverage reports. */
export function addresses(ix: JobIndex, more: [string, number][] = []) {
  const lists: [string, number][] = [];
  for (const [path, [, , newest]] of ix.pages) {
    const language = path.includes("/english-speaking") && parsePage(path, ix)?.filter.english;
    lists.push([path, Math.max(newest, language ? LANGUAGE_REVISION : 0, internationalPages.includes(path) ? Date.parse(internationalRevision) / 1000 : revisedResults.has(path) ? resultDate : 0)]);
  }
  lists.push(...more);
  if (!ix.pages.has("/jobs")) lists.unshift(["/jobs", ix.head.at]);
  lists.push(...statisticsPaths(ix).map((p) => [p, ix.head.at] as [string, number]), ["/jobs/companies", ix.head.at], ...letters(ix).map((l) => ["/jobs/companies/" + l, ix.head.at] as [string, number]));
  const whole: [string, number][] = [], previews: [string, number][] = [], widePreviews: [string, number][] = [];
  for (let i = 0; i < ix.head.roles; i++) if (ix.c.flags[i] & LISTED && usesJobAddress(ix, i)) {
    const group = ix.isWide(i) ? widePreviews : ix.c.flags[i] & FREE ? whole : previews;
    group.push(["/job/" + ix.id(i), Math.max(ix.c.posted[i], REWRITTEN)]);
  }
  const wages = [...ix.salaries].map(([path, [, , newest]]) => [path, newest] as [string, number]);
  if (wages.length) wages.push([SALARIES, ix.head.at]);
  return { lists, whole, previews, wages, widePreviews };
}
/** Append the free preview trial after all existing partitions so their contents stay unchanged. */
export function sitemap(ix: JobIndex, file?: number, more: [string, number][] = []): string | null {
  const { lists, whole, previews, wages, widePreviews } = addresses(ix, more);
  // The index needs only the partition sizes. Sort the requested family
  // once, without copying every other file for each crawler request.
  const groups = [lists, whole, previews, wages, widePreviews];
  if (file === undefined) {
    const count = groups.reduce((n, group) => n + Math.ceil(group.length / SITEMAP_SIZE), 0);
    const at = new Date(ix.head.at * 1000).toISOString();
    return xml + `<sitemapindex ${ns}>` + Array.from({ length: count }, (_, n) =>
      `<sitemap><loc>${origin}/jobs-sitemap-${n}.xml</loc><lastmod>${at}</lastmod></sitemap>`).join("\n") + "</sitemapindex>";
  }
  if (!Number.isSafeInteger(file) || file < 0) return null;
  for (const group of groups) {
    const parts = Math.ceil(group.length / SITEMAP_SIZE);
    if (file >= parts) { file -= parts; continue; }
    group.sort((a, b) => a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0);
    return xml + `<urlset ${ns}>` + group.slice(file * SITEMAP_SIZE, (file + 1) * SITEMAP_SIZE).map(([path, at]) =>
      `<url><loc>${origin + path}</loc><lastmod>${new Date(at * 1000).toISOString().slice(0, 10)}</lastmod></url>`).join("\n") + "</urlset>";
  }
  return null;
}
