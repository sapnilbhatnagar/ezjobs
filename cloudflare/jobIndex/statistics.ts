// Figures about the whole market, counted from the same index as the lists. Each page answers one
// question in its first sentence, says how it was counted and offers its table as a file, so other sites
// can quote it and link to it. A page appears only when enough adverts stand behind it.
import { breadcrumbs, clean, esc, frame, origin } from "../../server/discovery.ts";
import { STAGES } from "../../server/startups.ts";
import { familiesOf, ENGLISH, levelOf, PAID, precisionOf, PRICED, READ, RELOCATION, SPONSOR, TECH, VISA, workOf } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { ENGLISH_PAGES, inCountry, ROUNDS } from "../../shared/jobIndex/pages.ts";
import { isLand } from "../../shared/jobIndex/reach.ts";
import { families, TECH_GROUPS } from "../../shared/jobIndex/titles.ts";

const HOME = "/jobs/statistics", num = (n: number) => n.toLocaleString("en-GB");
const date = (s: number, options: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) => new Date(s * 1000).toLocaleDateString("en-GB", { ...options, timeZone: "UTC" });
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1), link = (path: string, label: string) => `<a href="${esc(path)}">${esc(label)}</a>`;
const percent = (part: number, whole: number) => { const p = whole ? (100 * part) / whole : 0; return (p > 0 && p < 10 ? p.toFixed(1).replace(/\.0$/, "") : String(Math.round(p))) + "%"; };
const list = (items: string[]) => (items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items.at(-1));

interface Count { n: number; read: number; english: number; visa: number; move: number; priced: number; paid: number; work: [number, number, number, number]; junior: number;
  /** Technology jobs: all of them, those that state a work arrangement, the remote ones, and those of the last 7 days. */
  tech: [all: number, stated: number, remote: number, week: number];
  /** Jobs at startups: all of them, the remote ones, those of the last 7 days, and the startups behind them. */
  startup: [all: number, remote: number, week: number]; startups?: Set<number> }
const none = (): Count => ({ n: 0, read: 0, english: 0, visa: 0, move: 0, priced: 0, paid: 0, work: [0, 0, 0, 0], junior: 0, tech: [0, 0, 0, 0], startup: [0, 0, 0] });
interface Tally { all: Count; /** Startups and their jobs by the stage they name. */ stages: [firms: Set<number>, jobs: number][]; lands: Count[]; towns: Map<number, Count>; roles: Count[]; visaFirms: number; sponsored: number; sponsors: number }
const made = new WeakMap<JobIndex, Tally>();
/** One pass over the Directory's roles. A role in two towns of one country counts once there. */
export function tally(ix: JobIndex): Tally {
  const known = made.get(ix);
  if (known) return known;
  const all = none(), lands = ix.head.countries.map(none), towns = new Map<number, Count>(), roles = families.map(none), visa = new Set<number>(), sponsors = new Set<number>(), stages: Tally["stages"] = STAGES.map(() => [new Set(), 0]);
  let sponsored = 0;
  for (let i = 0; i < ix.head.roles && ix.c.posted[i] >= ix.fresh; i++) {
    const g = ix.c.flags[i], work = workOf(g), read = !!(g & READ), seen = new Set<Count>([all]), stage = ix.companyOf(i)[4], week = precisionOf(g) !== 2 && ix.c.posted[i] >= ix.head.at - 7 * 86400;
    if (stage) { stages[stage][0].add(ix.c.company[i]); stages[stage][1]++; }
    for (const p of ix.placesOf(i)) {
      const [land, slug] = ix.head.places[p];
      seen.add(lands[land]);
      if (slug) { let town = towns.get(p); if (!town) towns.set(p, town = none()); seen.add(town); }
    }
    for (const f of familiesOf(ix.c, i)) seen.add(roles[f - 1]);
    for (const c of seen) {
      c.n++; c.work[work]++;
      if (g & TECH) { c.tech[0]++; if (work) c.tech[1]++; if (work === 1) c.tech[2]++; if (week) c.tech[3]++; }
      if (stage) { c.startup[0]++; if (work === 1) c.startup[1]++; if (week) c.startup[2]++; (c.startups ??= new Set()).add(ix.c.company[i]); }
      if (levelOf(g)) c.junior++;
      if (read) { c.read++; if (g & ENGLISH) c.english++; if (g & VISA) c.visa++; if (g & RELOCATION) c.move++; }
      if (g & PRICED) { c.priced++; if (g & PAID) c.paid++; }
    }
    if (read && g & VISA) visa.add(ix.c.company[i]);
    if (g & SPONSOR) { sponsored++; sponsors.add(ix.c.company[i]); }
  }
  const done = { all, stages, lands, towns, roles, visaFirms: visa.size, sponsored, sponsors: sponsors.size };
  made.set(ix, done);
  return done;
}

interface Table { caption: string; head: string[]; rows: { name: string; path?: string; values: (string | number)[] }[] }
interface Study { slug: string; name: string; /** As people search for it. */ title: string; question: string; answer: string; notes: string[]; tables: Table[]; measures: string[]; where: string }
const bias = "EzJobs reads professional roles from employers’ own career pages. International employers are more likely to use those systems than small local firms, so this is not a sample of every advert in a country.";

function countries(ix: JobIndex, t: Tally, least: (c: Count) => boolean, by: (c: Count) => number, tail: string) {
  return t.lands.map((c, i) => ({ c, i })).filter(({ c, i }) => isLand(ix.head.countries[i][0]) && least(c)).sort((a, b) => by(b.c) - by(a.c) || b.c.n - a.c.n).map(({ c, i }) => {
    const [code, slug, name] = ix.head.countries[i], path = [`/jobs/${slug}${tail}`, `/jobs/${slug}`].find((p) => ix.pages.has(p));
    return { c, code, name, path };
  });
}
function rolesBy(ix: JobIndex, t: Tally, least: (c: Count) => boolean, by: (c: Count) => number, tail: string, most: number) {
  return t.roles.map((c, i) => ({ c, f: families[i] })).filter(({ c }) => least(c)).sort((a, b) => by(b.c) - by(a.c) || b.c.n - a.c.n).slice(0, most)
    .map(({ c, f }) => ({ c, name: upper(f.name), path: [`/jobs${tail}/role/${f.slug}`, `/jobs/role/${f.slug}`].find((p) => ix.pages.has(p)) }));
}

const studies: Record<string, (ix: JobIndex, t: Tally) => Study | null> = {
  "tech-jobs": (ix, t) => {
    const rows = countries(ix, t, (c) => c.tech[0] >= 50, (c) => c.tech[0], "/tech"), { all } = t, remote = (c: Count) => (c.tech[1] >= 50 ? percent(c.tech[2], c.tech[1]) : "Too few to say");
    if (all.tech[0] < 1000 || rows.length < 8) return null;
    const towns = [...t.towns].filter(([, c]) => c.tech[0] >= 50).sort((a, b) => b[1].tech[0] - a[1].tech[0]).slice(0, 40), town = (p: number) => ix.head.places[p][2], kinds = new Set(families.filter((f) => TECH_GROUPS.has(f.group)).map((f) => upper(f.name)));
    return {
      slug: "tech-jobs", title: "Tech jobs by country and city: open jobs and remote share", name: "Open tech jobs by country and city", where: "Worldwide", question: "Which countries and cities have the most tech jobs?",
      answer: `Of the ${num(all.tech[0])} open tech jobs EzJobs counts, ${num(rows[0].c.tech[0])} are ${inCountry(rows[0].code, rows[0].name)}, ahead of ${list(rows.slice(1, 4).map((r) => `${inCountry(r.code, r.name).slice(3)} (${num(r.c.tech[0])})`))}, as of ${date(ix.head.at)}.${towns.length > 2 ? ` The cities with the most are ${list(towns.slice(0, 3).map(([p, c]) => `${town(p)} (${num(c.tech[0])})`))}.` : ""} ${percent(all.tech[2], all.tech[1])} of the tech jobs that state a work arrangement are remote.`,
      notes: ["Tech jobs are roles of every kind at technology companies and startups, and technology roles such as software engineer at any other employer. The employer’s own adverts and the job title decide.", "The share compares them with every professional role EzJobs lists in the same place. A job in two countries counts once in each, and once in the total.", bias],
      tables: [
        { caption: "Open tech jobs by country", head: ["Country", "Tech jobs", "New in 7 days", "Share of all roles", "Remote"], rows: rows.map(({ c, name, path }) => ({ name, path, values: [c.tech[0], c.tech[3], percent(c.tech[0], c.n), remote(c)] })) },
        { caption: "Cities with the most tech jobs", head: ["City", "Tech jobs", "New in 7 days", "Share of all roles", "Remote"], rows: towns.map(([p, c]) => { const [land, slug, name] = ix.head.places[p], base = `/jobs/${ix.head.countries[land][1]}/${slug}`; return { name: `${name}, ${ix.head.countries[land][2]}`, path: [base + "/tech", base].find((x) => ix.pages.has(x)), values: [c.tech[0], c.tech[3], percent(c.tech[0], c.n), remote(c)] }; }) },
        { caption: "Technology roles with the most open jobs", head: ["Role", "Open jobs", "Remote", "Hybrid", "On-site"], rows: rolesBy(ix, t, (c) => c.n - c.work[0] >= 50, (c) => c.n, "", families.length).filter((r) => kinds.has(r.name)).slice(0, 30).map(({ c, name, path }) => ({ name, path, values: [c.n, ...[1, 2, 3].map((w) => percent(c.work[w], c.n - c.work[0]))] })) },
      ], measures: ["Open tech jobs", "Tech jobs posted in the last 7 days", "Tech share of all open professional roles", "Share of tech jobs that are remote"],
    };
  },
  "startup-jobs": (ix, t) => {
    const { all } = t, rows = countries(ix, t, (c) => c.startup[0] >= 10 && c.startups!.size >= 4, (c) => c.startup[0], "/startups"), values = (c: Count) => [c.startup[0], c.startups!.size, c.startup[2], c.startup[1]];
    if (all.startup[0] < 500 || rows.length < 5) return null;
    const towns = [...t.towns].filter(([, c]) => c.startup[0] >= 10 && c.startups!.size >= 4).sort((a, b) => b[1].startup[0] - a[1].startup[0]).slice(0, 40), town = (p: number) => ix.head.places[p][2], total = all.startups!.size;
    const work = t.roles.map((c, i) => ({ c, f: families[i] })).filter(({ c }) => c.startup[0] >= 10).sort((a, b) => b.c.startup[0] - a.c.startup[0]).slice(0, 25), top = work.slice(0, 3).map(({ f }) => f.name);
    return {
      slug: "startup-jobs", title: "Startup jobs by country, city and funding round", name: "Open jobs at startups by country, city and funding round", where: "Worldwide", question: "Where are startups hiring the most?",
      answer: `${num(total)} startups have ${num(all.startup[0])} open jobs on EzJobs as of ${date(ix.head.at)}. ${num(rows[0].c.startup[0])} of the jobs are ${inCountry(rows[0].code, rows[0].name)}, ahead of ${list(rows.slice(1, 4).map((r) => `${inCountry(r.code, r.name).slice(3)} (${num(r.c.startup[0])})`))}.${towns.length > 2 ? ` The cities with the most are ${list(towns.slice(0, 3).map(([p, c]) => `${town(p)} (${num(c.startup[0])})`))}.` : ""}${top.length > 2 ? ` Startups hire most for ${list(top)} roles.` : ""}`,
      notes: ["A startup here is an employer whose own job adverts call it a startup or name a funding round it raised. Startups that say neither are missing, so the true number is higher.", "The round is the latest one those adverts name. A newer round that no advert mentions is not counted.", bias],
      tables: [
        { caption: "Startup jobs by country", head: ["Country", "Startup jobs", "Startups hiring", "New in 7 days", "Remote"], rows: rows.map(({ c, name, path }) => ({ name, path, values: values(c) })) },
        { caption: "Cities with the most startup jobs", head: ["City", "Startup jobs", "Startups hiring", "New in 7 days", "Remote"], rows: towns.map(([p, c]) => { const [land, slug, name] = ix.head.places[p], base = `/jobs/${ix.head.countries[land][1]}/${slug}`; return { name: `${name}, ${ix.head.countries[land][2]}`, path: [base + "/startups", base].find((x) => ix.pages.has(x)), values: values(c) }; }) },
        { caption: "Startups by the funding round they name", head: ["Round", "Startups hiring", "Open jobs", "Open jobs for each startup"], rows: t.stages.flatMap(([firms, jobs], stage) => { const round = Object.entries(ROUNDS).find(([, [n]]) => n === stage)?.[0], path = `/jobs/startups/${round}`; return firms.size ? [{ name: STAGES[stage] || "No round named", path: ix.pages.has(path) ? path : undefined, values: [firms.size, jobs, (jobs / firms.size).toFixed(1)] }] : []; }) },
        { caption: "What startups hire for", head: ["Role", "Startup jobs", "Share of all jobs in the role"], rows: work.map(({ c, f }) => ({ name: upper(f.name), path: [`/jobs/role/${f.slug}/startups`, `/jobs/role/${f.slug}`].find((x) => ix.pages.has(x)), values: [c.startup[0], percent(c.startup[0], c.n)] })) },
      ], measures: ["Open jobs at startups", "Startups with open jobs", "Startup jobs posted in the last 7 days", "Open jobs by funding round"],
    };
  },
  "english-speaking-jobs": (ix, t) => {
    const rows = countries(ix, t, (c) => c.read >= 100, (c) => c.english, "/english-speaking").filter((r) => ENGLISH_PAGES.has(r.code) && r.c.english);
    if (rows.length < 8) return null;
    const [first] = rows, high = rows.filter((r) => r.c.read >= 200).sort((a, b) => b.c.english / b.c.read - a.c.english / a.c.read), low = high.at(-1)!;
    const towns = [...t.towns].filter(([p, c]) => c.read >= 50 && ENGLISH_PAGES.has(ix.head.countries[ix.head.places[p][0]][0])).sort((a, b) => b[1].english - a[1].english).slice(0, 25);
    return {
      slug: "english-speaking-jobs", title: "English-speaking jobs in Europe: figures by country", name: "Job adverts written in English in Europe", where: "Europe", question: "Which European countries have the most job adverts in English?",
      answer: `Among the countries compared, ${first.name} leads with ${num(first.c.english)} adverts in English. That is ${percent(first.c.english, first.c.read)} of the ${num(first.c.read)} job descriptions EzJobs read in full for ${first.name} as of ${date(ix.head.at)}.${high.length > 3 ? ` By share, ${list(high.slice(0, 3).map((r) => `${r.name} (${percent(r.c.english, r.c.read)})`))} lead, and ${low.name} (${percent(low.c.english, low.c.read)}) is lowest.` : ""}`,
      notes: ["EzJobs estimates the language from words near the start of the advert. The job may still require another language.", "Only full descriptions count here. The linked job lists also include adverts where only the opening lines were available.", "Countries need at least 100 full descriptions and one advert in English. The share comparison needs 200 full descriptions and the city table requires 50. The UK and Ireland are excluded because English is the usual language there.", bias],
      tables: [
        { caption: "Adverts written in English, by country", head: ["Country", "Adverts read", "In English", "Share"], rows: rows.map(({ c, name, path }) => ({ name, path, values: [c.read, c.english, percent(c.english, c.read)] })) },
        { caption: "Cities with the most adverts in English", head: ["City", "Adverts read", "In English", "Share"], rows: towns.map(([p, c]) => { const [land, slug, name] = ix.head.places[p], base = `/jobs/${ix.head.countries[land][1]}/${slug}`; return { name: `${name}, ${ix.head.countries[land][2]}`, path: [base + "/english-speaking", base].find((x) => ix.pages.has(x)), values: [c.read, c.english, percent(c.english, c.read)] }; }) },
      ], measures: ["Adverts read", "Adverts written in English", "Share written in English"],
    };
  },
  "visa-sponsorship": (ix, t) => {
    if (t.all.read < 20000 || t.all.visa < 100) return null;
    const rows = countries(ix, t, (c) => c.read >= 300 && c.visa + c.move > 0, (c) => c.visa, "/visa-sponsorship"), gb = ix.byCode.get("GB"), uk = gb === undefined ? 0 : t.lands[gb].n;
    return {
      slug: "visa-sponsorship", title: "Visa sponsorship statistics: job adverts by country", name: "Job adverts that offer visa sponsorship", where: "Worldwide", question: "How many job adverts offer visa sponsorship?",
      answer: `About ${percent(t.all.visa, t.all.read)} of job adverts offer visa sponsorship. EzJobs read ${num(t.all.read)} open job adverts, and ${num(t.all.visa)} at ${num(t.visaFirms)} employers offered visa sponsorship or support in their own words as of ${date(ix.head.at)}. ${num(t.all.move)} (${percent(t.all.move, t.all.read)}) offered help with relocation.`,
      notes: ["An advert counts only when it plainly offers sponsorship or visa support. Adverts that refuse it, limit it or only ask about the right to work are left out. Most adverts say nothing either way, and some of those employers do sponsor.",
        ...(t.sponsored ? [`In the UK, ${num(t.sponsored)} of ${num(uk)} open roles (${percent(t.sponsored, uk)}) are at ${num(t.sponsors)} employers on the Home Office register of licensed sponsors. A licence does not mean a particular role is sponsored.`] : []), bias],
      tables: [
        { caption: "Adverts that offer visa or relocation support, by country", head: ["Country", "Adverts read", "Visa support", "Share", "Relocation support"], rows: rows.map(({ c, name, path }) => ({ name, path, values: [c.read, c.visa, percent(c.visa, c.read), c.move] })) },
        { caption: "Roles that offer visa support most often", head: ["Role", "Adverts read", "Visa support", "Share"], rows: rolesBy(ix, t, (c) => c.read >= 100 && c.visa >= 5, (c) => c.visa / c.read, "/visa-sponsorship", 20).map(({ c, name, path }) => ({ name, path, values: [c.read, c.visa, percent(c.visa, c.read)] })) },
      ], measures: ["Adverts read", "Adverts that offer visa support", "Adverts that offer relocation support"],
    };
  },
  "remote-and-hybrid-jobs": (ix, t) => {
    const stated = (c: Count) => c.n - c.work[0], rows = countries(ix, t, (c) => stated(c) >= 100, stated, "/remote"), { all } = t, s = stated(all);
    if (s < 5000 || rows.length < 8) return null;
    const values = (c: Count) => [stated(c), percent(c.work[1], stated(c)), percent(c.work[2], stated(c)), percent(c.work[3], stated(c))];
    return {
      slug: "remote-and-hybrid-jobs", title: "Remote and hybrid job statistics by country", name: "Remote, hybrid and on-site job adverts", where: "Worldwide", question: "How many jobs are remote or hybrid?",
      answer: `Of the ${num(s)} open adverts that state a work arrangement, ${percent(all.work[1], s)} are remote, ${percent(all.work[2], s)} are hybrid and ${percent(all.work[3], s)} are on-site, as of ${date(ix.head.at)}. Another ${num(all.work[0])} adverts (${percent(all.work[0], all.n)}) do not say.`,
      notes: ["The label comes from the employer’s own work arrangement field or the location it states. EzJobs does not guess from the description.", "Remote jobs often limit the countries or time zones you can work from.", bias],
      tables: [
        { caption: "Work arrangement by country, where the advert states one", head: ["Country", "Adverts", "Remote", "Hybrid", "On-site"], rows: rows.map(({ c, name, path }) => ({ name, path, values: values(c) })) },
        { caption: "Roles most often advertised as remote", head: ["Role", "Adverts", "Remote", "Hybrid", "On-site"], rows: rolesBy(ix, t, (c) => stated(c) >= 150, (c) => c.work[1] / stated(c), "/remote", 25).map(({ c, name, path }) => ({ name, path, values: values(c) })) },
      ], measures: ["Adverts that state a work arrangement", "Share remote", "Share hybrid", "Share on-site"],
    };
  },
  "pay-transparency": (ix, t) => {
    const share = (c: Count) => c.paid / c.priced, rows = countries(ix, t, (c) => c.priced >= 150, share, "");
    if (t.all.priced < 20000 || rows.length < 10) return null;
    const pick = (codes: string[]) => codes.flatMap((code) => rows.filter((r) => r.code === code)).map((r) => `${percent(r.c.paid, r.c.priced)} in ${r.name}`);
    return {
      slug: "pay-transparency", title: "Pay transparency statistics: adverts that state pay", name: "Job adverts that state pay", where: "Worldwide", question: "How many job adverts state the pay?",
      answer: `${percent(t.all.paid, t.all.priced)} of the ${num(t.all.priced)} open job adverts EzJobs checked state some form of pay, as of ${date(ix.head.at)}. The share is ${list(pick(["US", "GB", "DE", "NL", "FR"]))}.`,
      notes: ["An advert counts when it gives a salary, a range, an hourly or monthly rate, or a starting figure, in any currency. Bonuses, budgets and company figures do not count.", bias],
      tables: [
        { caption: "Adverts that state pay, by country", head: ["Country", "Adverts checked", "State pay", "Share"], rows: rows.map(({ c, name, path }) => ({ name, path, values: [c.priced, c.paid, percent(c.paid, c.priced)] })) },
        { caption: "Roles whose adverts state pay most often", head: ["Role", "Adverts checked", "State pay", "Share"], rows: rolesBy(ix, t, (c) => c.priced >= 200, share, "", 25).map(({ c, name, path }) => ({ name, path, values: [c.priced, c.paid, percent(c.paid, c.priced)] })) },
      ], measures: ["Adverts checked", "Adverts that state pay", "Share that state pay"],
    };
  },
  "entry-level-jobs": (ix, t) => {
    const rows = countries(ix, t, (c) => c.n >= 300, (c) => c.junior / c.n, "/graduate-jobs");
    if (t.all.junior < 500 || rows.length < 8) return null;
    return {
      slug: "entry-level-jobs", title: "Internship and graduate job statistics by country", name: "Internships, working student and graduate jobs", where: "Worldwide", question: "How many jobs are open to students and graduates?",
      answer: `About ${percent(t.all.junior, t.all.n)} of professional jobs are for students or graduates. ${num(t.all.junior)} of ${num(t.all.n)} open roles are internships, working student jobs, or graduate and entry level jobs by title, as of ${date(ix.head.at)}. The share is highest in ${list(rows.slice(0, 3).map((r) => `${r.name} (${percent(r.c.junior, r.c.n)})`))}.`,
      notes: ["Roles are counted by their titles. A junior role whose title does not say so is missed, so read these as the least there are.", bias],
      tables: [{ caption: "Student and graduate roles by country", head: ["Country", "Open roles", "Student and graduate", "Share"], rows: rows.map(({ c, name, path }) => ({ name, path, values: [c.n, c.junior, percent(c.junior, c.n)] })) }],
      measures: ["Open roles", "Student and graduate roles", "Share"],
    };
  },
};

/** Addresses of the figures pages this index can support. */
export function statisticsPaths(ix: JobIndex) {
  const t = tally(ix), out = Object.keys(studies).filter((slug) => studies[slug](ix, t)).map((slug) => `${HOME}/${slug}`);
  return out.length ? [HOME, ...out] : [];
}
/** Short links for pages that touch the same question. */
export const statisticsLink = (ix: JobIndex, slug: string, label: string) => (studies[slug](ix, tally(ix)) ? link(`${HOME}/${slug}`, label) : "");
export const statisticsLinks = (ix: JobIndex) => Object.values(studies).flatMap((s) => { const study = s(ix, tally(ix)); return study ? [link(`${HOME}/${study.slug}`, study.question)] : []; });

const cell = (v: string | number) => (typeof v === "number" ? num(v) : v);
const table = ({ caption, head, rows }: Table) => (rows.length ? `<section class="market-comparison"><h2>${esc(caption)}</h2><table><thead><tr>${head.map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${r.path ? link(r.path, r.name) : esc(r.name)}</th>${r.values.map((v) => `<td>${esc(cell(v))}</td>`).join("")}</tr>`).join("")}</tbody></table></section>` : "");
const quoted = (v: string | number) => (/[",\n]/.test(String(v)) ? `"${String(v).replaceAll('"', '""')}"` : String(v));

/** The figures behind one page as a spreadsheet file. */
function sheet(ix: JobIndex, s: Study) {
  const day = new Date(ix.head.at * 1000).toISOString().slice(0, 10);
  return s.tables.map(({ caption, head, rows }) => [[caption, `EzJobs, ${day}, ${origin}${HOME}/${s.slug}`], head, ...rows.map((r) => [r.name, ...r.values])].map((row) => row.map(quoted).join(",")).join("\n")).join("\n\n") + "\n";
}

export function statistics(ix: JobIndex, path: string): string | null {
  const [slug, file, ...rest] = path.slice(HOME.length + 1).split("/"), t = tally(ix), now = ix.head.at, day = new Date(now * 1000).toISOString();
  const publisher = { "@type": "Organization", name: "EzJobs", url: origin + "/" };
  if (path === HOME) {
    const all = Object.values(studies).flatMap((s) => s(ix, t) ?? []);
    if (!all.length) return null;
    const employers = num(ix.directoryTotals.freshEmployers);
    const title = `Job market statistics from ${employers} employers’ career pages`, summary = `Compare ${num(t.all.n)} jobs at ${employers} employers by country, work pattern and pay disclosure. Updated ${date(now)}.`;
    return frame(path, `${title} | ${date(now, { month: "long", year: "numeric" })}`, summary, `<section>${link("/jobs", "Job directory")}<h1>${esc(title)}</h1><p>${esc(`EzJobs counts ${num(t.all.n)} open professional roles at ${employers} employers in ${num(t.lands.filter((c, i) => c.n && isLand(ix.head.countries[i][0])).length)} countries as of ${date(now)}. The figures cover roles posted or first spotted in the last 21 days.`)}</p></section>
 ${all.map((s) => `<section class="hiring-summary-block"><h2>${esc(s.question)}</h2><p>${esc(s.answer)}</p><p>${link(`${HOME}/${s.slug}`, "See the full table")}</p></section>`).join("")}`,
      [{ "@context": "https://schema.org", "@type": "CollectionPage", name: title, url: origin + path, description: summary, dateModified: day, publisher, hasPart: all.map((s) => ({ "@type": "WebPage", name: s.question, url: `${origin}${HOME}/${s.slug}` })) }, { "@context": "https://schema.org", ...breadcrumbs([["/jobs", "Job directory"], [path, "Statistics"]]) }]);
  }
  const s = Object.hasOwn(studies, slug) && !rest.length ? studies[slug](ix, t) : null;
  if (!s || (file !== undefined && file !== "csv")) return null;
  if (file) return sheet(ix, s);
  const others = Object.values(studies).flatMap((o) => { const other = o(ix, t); return other && other.slug !== slug ? [link(`${HOME}/${other.slug}`, other.question)] : []; });
  return frame(path, `${s.title} | ${date(now, { month: "long", year: "numeric" })}`, s.answer.length > 300 ? s.answer.slice(0, s.answer.lastIndexOf(". ", 300) + 1) || s.answer : s.answer, `<section>${link("/jobs", "Job directory")} ${link(HOME, "Statistics")}<h1>${esc(s.question)}</h1><p>${esc(s.answer)}</p>
 <div class="links"><a class="action" href="${path}/csv" target="_blank" rel="noopener" download="ezjobs-${s.slug}.csv">Download the table</a></div></section>
 ${s.tables.map(table).join("")}
 <section><h2>How this is counted</h2>${s.notes.map((n) => `<p>${esc(n)}</p>`).join("")}${s.slug === "english-speaking-jobs" ? '<p><a href="/guides/english-speaking-jobs-europe">When is English enough? Compare two employer adverts and check the calculation.</a></p>' : ""}<p>Each vacancy counts once, even when it names several places. The Directory covers jobs posted or first spotted in the last 21 days. <a href="/about">How EzJobs checks listings</a></p>
 <h2>Use these figures</h2><p>${esc(`You are welcome to quote them. Please link to this page as the source: EzJobs, “${s.question}”, ${date(now)}.`)}</p></section>
 <section><h2>More figures</h2><div class="links">${others.join(" ")}</div></section>`,
    [{ "@context": "https://schema.org", "@type": "Dataset", name: clean(s.name), description: s.answer + " " + s.notes[0], url: origin + path, creator: publisher, publisher, dateModified: day, temporalCoverage: `${new Date((now - 21 * 86400) * 1000).toISOString().slice(0, 10)}/${day.slice(0, 10)}`, spatialCoverage: s.where, variableMeasured: s.measures, isAccessibleForFree: true, distribution: [{ "@type": "DataDownload", encodingFormat: "text/csv", contentUrl: `${origin}${path}/csv` }] },
      { "@context": "https://schema.org", ...breadcrumbs([["/jobs", "Job directory"], [HOME, "Statistics"], [path, s.question]]) }]);
}
