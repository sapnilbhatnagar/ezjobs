// The weekly hiring report: what employers posted from one Monday to the next Sunday. The Worker counts a week
// when it ends, keeps the figures and never changes them afterwards, so each address can be quoted for good.
import { breadcrumbs, clean, esc, frame, origin } from "../../server/discovery.ts";
import { familiesOf, levelOf, PAID, precisionOf, PRICED, READ, VISA, workOf } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { inCountry } from "../../shared/jobIndex/pages.ts";
import { isLand } from "../../shared/jobIndex/reach.ts";
import { families } from "../../shared/jobIndex/titles.ts";
import { statisticsLinks } from "./statistics.ts";

export const REPORT = "/jobs/hiring-report", DAY = 86400, WEEK = 7 * DAY;
/** The Monday that starts the week of a moment, in UTC. */
export const monday = (s: number) => { const day = Math.floor(s / DAY); return (day - ((day + 3) % 7)) * DAY; };
const iso = (s: number) => new Date(s * 1000).toISOString().slice(0, 10);
type Line = [slug: string, name: string, jobs: number, remote: number];
export interface Week {
  from: string; at: number; jobs: number; employers: number; countries: number; work: [number, number, number, number];
  read: number; visa: number; priced: number; paid: number; junior: number; lands: Line[]; towns: Line[]; roles: Line[]; firms: Line[];
}
/** The last whole week an index covers, and whether late adverts may still join it. Employers' lists are read again within three days. */
export const lastWeek = (at: number) => { const from = monday(at) - WEEK; return { from, name: iso(from), open: at < from + WEEK + 3 * DAY }; };

/** One pass over the week. Only adverts with a posting date from the employer count: the day EzJobs first saw one says nothing about hiring. */
export function weekOf(ix: JobIndex, from: number): Week {
  const { c, head } = ix, lands = new Map<number, [number, number]>(), towns = new Map<number, [number, number]>(), roles = new Map<number, [number, number]>(), firms = new Map<number, [number, number]>();
  const out: Week = { from: iso(from), at: head.at, jobs: 0, employers: 0, countries: 0, work: [0, 0, 0, 0], read: 0, visa: 0, priced: 0, paid: 0, junior: 0, lands: [], towns: [], roles: [], firms: [] };
  for (let i = 0; i < head.roles && c.posted[i] >= from; i++) {
    const g = c.flags[i], work = workOf(g);
    if (c.posted[i] >= from + WEEK || precisionOf(g) === 2) continue;
    const add = (all: Map<number, [number, number]>, keys: Iterable<number>) => { for (const k of new Set(keys)) { let at = all.get(k); if (!at) all.set(k, (at = [0, 0])); at[0]++; if (work === 1) at[1]++; } };
    const places = [...ix.placesOf(i)];
    out.jobs++; out.work[work]++;
    if (levelOf(g)) out.junior++;
    if (g & READ) { out.read++; if (g & VISA) out.visa++; }
    if (g & PRICED) { out.priced++; if (g & PAID) out.paid++; }
    add(lands, places.map((p) => head.places[p][0]).filter((l) => isLand(head.countries[l][0]))); add(towns, places.filter((p) => head.places[p][1])); add(roles, familiesOf(c, i)); add(firms, [c.company[i]]);
  }
  const top = (all: Map<number, [number, number]>, name: (k: number) => [string, string], most = 25) => [...all].sort((a, b) => b[1][0] - a[1][0]).slice(0, most).map(([k, [n, remote]]): Line => [...name(k), n, remote]);
  out.employers = firms.size; out.countries = lands.size;
  out.lands = top(lands, (l) => [head.countries[l][1], head.countries[l][2]]);
  out.towns = top(towns, (p) => [head.countries[head.places[p][0]][1] + "/" + head.places[p][1], ix.placeName(p, false)]);
  out.roles = top(roles, (f) => [families[f - 1].slug, families[f - 1].name]);
  out.firms = top(firms, (k) => [head.companies[k][0], clean(head.companies[k][1])]);
  return out;
}

const num = (n: number) => n.toLocaleString("en-GB"), upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const date = (s: number, more: Intl.DateTimeFormatOptions = { year: "numeric" }) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", timeZone: "UTC", ...more });
const share = (part: number, whole: number) => { const p = whole ? (100 * part) / whole : 0; return (p > 0 && p < 10 ? p.toFixed(1).replace(/\.0$/, "") : String(Math.round(p))) + "%"; };
const link = (path: string, label: string) => `<a href="${esc(path)}">${esc(label)}</a>`;
const start = (w: Week) => Date.parse(w.from) / 1000;
/** "14 to 20 December 2026", "28 December 2026 to 3 January 2027". */
export function span(w: Week) {
  const a = start(w), b = a + WEEK - DAY, [from, to] = [new Date(a * 1000), new Date(b * 1000)];
  const first = from.getUTCFullYear() !== to.getUTCFullYear() ? date(a) : from.getUTCMonth() !== to.getUTCMonth() ? date(a, {}) : String(from.getUTCDate());
  return `${first} to ${date(b)}`;
}
const publisher = { "@type": "Organization", name: "EzJobs", url: origin + "/" };

/** The report's list of weeks, or one week. Links go only to lists that exist today, so an old week never points at an empty page. */
export function reports(ix: JobIndex, weeks: Week[], path: string): string | null {
  const all = [...weeks].sort((a, b) => (a.from < b.from ? 1 : -1)), latest = all[0];
  if (!latest) return null;
  const at = (path: string, label: string) => (ix.pages.has(path) ? link(path, label) : esc(label)), others = (not?: Week) => all.filter((w) => w !== not).map((w) => link(`${REPORT}/${w.from}`, `${span(w)}: ${num(w.jobs)} new jobs`));
  if (path === REPORT) {
    const title = "Weekly hiring report: new jobs by country, role and employer", summary = `EzJobs counted ${num(latest.jobs)} new professional jobs on employers’ career pages from ${span(latest)}. See which countries, roles and employers hired most, week by week.`;
    return frame(path, title, summary, `<section>${link("/jobs", "Job directory")}<h1>Weekly hiring report</h1><p>${esc(summary)}</p><p>EzJobs counts the jobs employers post on their own career pages from Monday to Sunday. A report is final three days after its week ends, so you can compare weeks and quote them.</p>
 <a class="action" href="${REPORT}/${latest.from}">Read the latest report</a></section><section><h2>Reports by week</h2><div class="links">${others().join(" ")}</div></section>${figuresBlock(ix)}`,
      [{ "@context": "https://schema.org", "@type": "CollectionPage", name: "Weekly hiring report", url: origin + path, description: summary, dateModified: new Date(latest.at * 1000).toISOString(), publisher, hasPart: all.map((w) => ({ "@type": "Report", name: `Hiring report, ${span(w)}`, url: `${origin}${REPORT}/${w.from}` })) }, { "@context": "https://schema.org", ...breadcrumbs([["/jobs", "Job directory"], [path, "Weekly hiring report"]]) }]);
  }
  const w = all.find((x) => `${REPORT}/${x.from}` === path);
  if (!w) return null;
  const when = span(w), stated = w.jobs - w.work[0], [a, b, c] = w.lands, land = (l?: Line) => { const code = l && ix.head.countries.find(([, slug]) => slug === l[0])?.[0]; return l ? inCountry(code ?? "", l[1]).replace(/^in /, "") : ""; };
  const lead = `EzJobs counted ${num(w.jobs)} new professional jobs on employers’ own career pages from ${when}. They came from ${num(w.employers)} employers in ${num(w.countries)} countries.`;
  const asked: [question: string, answer: string, table?: string][] = [];
  const table = (first: string, rows: Line[], to: (l: Line) => string, remote = false) => `<table><thead><tr>${[first, "New jobs", ...(remote ? ["Of them remote"] : [])].map((h) => `<th scope="col">${h}</th>`).join("")}</tr></thead><tbody>${rows.map((l) => `<tr><th scope="row">${to(l)}</th><td>${num(l[2])}</td>${remote ? `<td>${num(l[3])}</td>` : ""}</tr>`).join("")}</tbody></table>`;
  if (a && b && c) asked.push(["Which countries had the most new jobs?", `${upper(land(a))} had the most, with ${num(a[2])}. Then came ${land(b)} with ${num(b[2])} and ${land(c)} with ${num(c[2])}.`, table("Country", w.lands, (l) => at("/jobs/" + l[0], l[1]), true)]);
  if (w.roles.length > 2) asked.push(["Which jobs were most in demand?", `${upper(w.roles[0][1])} led with ${num(w.roles[0][2])} new jobs, followed by ${w.roles[1][1]} (${num(w.roles[1][2])}) and ${w.roles[2][1]} (${num(w.roles[2][2])}).`, table("Role", w.roles, (l) => at("/jobs/role/" + l[0], upper(l[1])), true)]);
  if (w.firms.length > 2) asked.push(["Which companies posted the most jobs?", `${w.firms[0][1]} posted ${num(w.firms[0][2])} new jobs, ${w.firms[1][1]} ${num(w.firms[1][2])} and ${w.firms[2][1]} ${num(w.firms[2][2])}.`, table("Employer", w.firms, (l) => at("/jobs/company/" + l[0], l[1]))]);
  if (w.towns.length > 2) asked.push(["Which cities had the most new jobs?", `${w.towns[0][1]} had ${num(w.towns[0][2])} new jobs, ${w.towns[1][1]} ${num(w.towns[1][2])} and ${w.towns[2][1]} ${num(w.towns[2][2])}.`, table("City", w.towns, (l) => at("/jobs/" + l[0], l[1]))]);
  if (stated > 500) asked.push(["How many new jobs were remote?", `${num(w.work[1])} were remote. That is ${share(w.work[1], stated)} of the ${num(stated)} new jobs that state a work arrangement. ${share(w.work[2], stated)} were hybrid and ${share(w.work[3], stated)} on-site.`]);
  const also = [w.read > 1000 && `${num(w.visa)} new adverts offered visa sponsorship or support, ${share(w.visa, w.read)} of the ${num(w.read)} EzJobs read in full.`, w.priced > 1000 && `${share(w.paid, w.priced)} of the adverts EzJobs checked stated pay.`, w.junior > 50 && `${num(w.junior)} jobs were internships, working student jobs or graduate jobs.`].filter(Boolean).join(" ");
  if (also) asked.push(["How many offered visa sponsorship, stated pay or suited graduates?", also]);
  const day = new Date(w.at * 1000).toISOString(), fresh = ["/jobs/posted-this-week", "/jobs/posted-today", "/jobs"].find((p) => p === "/jobs" || ix.pages.has(p))!;
  return frame(path, `Hiring report, ${when}: ${num(w.jobs)} new jobs`, `${lead} ${asked[0]?.[1] ?? ""}`.trim(), `<section>${link("/jobs", "Job directory")} ${link(REPORT, "Weekly hiring report")}<h1>${esc(`Hiring report, ${when}`)}</h1><p>${esc(lead)}</p>${asked[0] ? `<p>${esc(asked[0][1])}</p>` : ""}
 <a class="action" href="${fresh}">See the newest jobs</a></section>
 ${asked.map(([q, answer, rows = ""]) => `<section class="market-comparison"><h2>${esc(q)}</h2><p>${esc(answer)}</p>${rows}</section>`).join("")}
 <section><h2>How this is counted</h2><p>${esc(`EzJobs reads professional roles from employers’ own career pages. This report counts adverts whose employer dated them from ${when}, and that were still open when EzJobs counted them on ${date(w.at)}. Each vacancy counts once in the total, and once in each country, city or role it names.`)}</p>
 <p>It leaves out adverts without a posting date from the employer, and jobs posted only elsewhere. EzJobs adds employers all the time, so compare shares and rankings between weeks, not totals.${ix.head.at < start(w) + WEEK + 3 * DAY ? esc(` Late adverts can still join until ${date(start(w) + WEEK + 2 * DAY)}. After that this page does not change.`) : ""} <a href="/about">How EzJobs checks listings</a></p>
 <h2>Use these figures</h2><p>${esc(`You are welcome to quote them. Please link to this page as the source: EzJobs hiring report, ${when}.`)}</p></section>
 ${all.length > 1 ? `<section><h2>Other weeks</h2><div class="links">${others(w).slice(0, 12).join(" ")}</div></section>` : ""}${figuresBlock(ix)}`,
    [{ "@context": "https://schema.org", "@type": "Dataset", name: `New professional jobs, ${when}`, description: `${lead} Counted by country, city, role and employer from employers’ own career pages.`, url: origin + path, creator: publisher, publisher, datePublished: day, dateModified: day, temporalCoverage: `${w.from}/${iso(start(w) + WEEK - DAY)}`, spatialCoverage: "Worldwide", variableMeasured: ["New job adverts", "Share remote"], isAccessibleForFree: true },
      { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: asked.map(([name, text]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text } })) },
      { "@context": "https://schema.org", ...breadcrumbs([["/jobs", "Job directory"], [REPORT, "Weekly hiring report"], [path, when]]) }]);
}
const figuresBlock = (ix: JobIndex) => { const links = statisticsLinks(ix); return links.length ? `<section><h2>More job market figures</h2><div class="links">${links.join(" ")}</div></section>` : ""; };
/** For the sitemap and the notices to search engines. */
export const reportPaths = (weeks: Week[]): [string, number][] => (weeks.length ? [[REPORT, Math.max(...weeks.map((w) => w.at))], ...weeks.map((w): [string, number] => [`${REPORT}/${w.from}`, w.at])] : []);
