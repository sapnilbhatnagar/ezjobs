// Lets ChatGPT, Claude and other assistants search the job index at one address, /mcp, through the open Model
// Context Protocol. An answer holds only what the public pages show: a locked role never carries its
// application link. There are no sessions or accounts, and nothing about the person asking is kept.
import { clean, esc, frame, origin } from "../../server/discovery.ts";
import { CITY_ALIASES } from "../../server/cityAliases.ts";
import { familiesOf, FREE, indexId, levelOf, SENIOR, VISA, WORK, workOf, type RecordRow } from "../../shared/jobIndex/codec.ts";
import type { Filter, JobIndex } from "../../shared/jobIndex/engine.ts";
import { AREAS, levelSlugs, PART_TIME, slugOf, stateSlug } from "../../shared/jobIndex/pages.ts";
import { HOMES, isLand, NORTH, WORLD } from "../../shared/jobIndex/reach.ts";
import { payName, SALARIES } from "../../shared/jobIndex/salaries.ts";
import { covers, subjects } from "../../shared/jobIndex/subjects.ts";
import { classify, families, levels } from "../../shared/jobIndex/titles.ts";
import { fold, searchWords, titleHas } from "../../shared/jobIndex/words.ts";
import { DEFAULT_POSTED, OLDEST_POSTED } from "../../shared/postingWindows.ts";
import { cityPlaces } from "./api.ts";
import { figures, paid } from "./salaries.ts";

/** The current protocol answers every request on its own. The older ones open with "initialize". */
export const MODERN = "2026-07-28", OLDER = ["2025-11-25", "2025-06-18", "2025-03-26"];
const known = [MODERN, ...OLDER], VERSION = "io.modelcontextprotocol/protocolVersion", INFO = "io.modelcontextprotocol/serverInfo";
const server = { name: "ezjobs", title: "EzJobs", version: "1.0.0", websiteUrl: origin }, capabilities = { tools: {} }, cached = { ttlMs: 3600_000, cacheScope: "public" };
const instructions = `EzJobs lists professional jobs read from employers' own career pages, posted in the last ${DEFAULT_POSTED} days, in every country. Older ones that are still open come up when nothing newer fits, or when posted_within_days asks for them. It leaves out shift, manual and frontline work, including most nursing, driving and shop jobs. ` +
  "Use search to find openings, fetch to read one job and salary for the pay employers state in open adverts. Give people the url of each job you mention. " +
  "\"application\" says whether its apply link is free on EzJobs or needs a paid EzJobs pass. \"posted\" is the employer's own date. \"spotted\" is the day EzJobs first saw a job without a date. " +
  "\"offers_visa_sponsorship\" is read from the advert. When it is missing, sponsorship is unconfirmed. If results look wrong, check \"read_as\" and pass country, city or remote directly.";

const text = (description: string) => ({ type: "string", description }), some = { type: "string" };
const annotations = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const object = (properties: object, required: string[]) => ({ type: "object", properties, required });
export const tools = [
  {
    name: "search", title: "Search live jobs", annotations,
    description: "Find open jobs by title, skill, employer or place. Read from employers' own career pages and refreshed several times a day. A plain question works, for example \"remote product manager jobs in Germany\".",
    inputSchema: object({
      query: text("Job title, skill or employer. It may also name a place, remote work, tech or startups, visa sponsorship, internships or how recent the job is."),
      country: text("Country name or two-letter code, for example DE. With remote, finds jobs people there can do from home."), city: text("City name, for example Berlin."),
      remote: { type: "boolean", description: "Remote work may be limited to a country. Include 'work from anywhere' in query to require a worldwide advert." }, visa_sponsorship: { type: "boolean", description: "Only jobs whose advert offers visa sponsorship." },
      tech_only: { type: "boolean", description: "Only technology roles at any employer and every role at technology companies and startups, including sales, marketing and operations." },
      startups_only: { type: "boolean", description: "Only employers that call themselves a startup, or name a funding round, in their own adverts." },
      english_speaking: { type: "boolean", description: "Find adverts written in English. Employers may still require another language." },
      level: { type: "string", enum: ["internship", "working student", "graduate", "senior"], description: "Career level stated in the title." },
      posted_within_days: { type: "integer", minimum: 1, maximum: OLDEST_POSTED, description: `${DEFAULT_POSTED} days if left out. Up to ${OLDEST_POSTED} also finds older jobs that are still open.` },
      minimum_salary: { type: "number", minimum: 0, description: "Yearly pay in the job's own currency. Leaves out adverts that do not state pay." },
      limit: { type: "integer", minimum: 1, maximum: 25, description: "10 if left out." },
    }, ["query"]),
    outputSchema: object({
      results: { type: "array", items: object({ id: some, title: some, url: some, employer: some, location: some, workplace: some, posted: some, spotted: some, salary: some, level: some, offers_visa_sponsorship: { type: "boolean" }, application: some }, ["id", "title", "url"]) },
      total: { type: "integer" }, similar: { type: "integer" }, read_as: some, note: some, see_all_url: some, updated: some,
    }, ["results"]),
  },
  {
    name: "fetch", title: "Read one job", annotations,
    description: "Read one job from search by its id: employer, place, dates, pay and the advert. Jobs with a free application show the whole advert and the employer's apply link. The others show a preview.",
    inputSchema: object({ id: text("The id or url of a job from search.") }, ["id"]),
    outputSchema: object({ id: some, title: some, text: some, url: some, metadata: { type: "object" } }, ["id", "title", "text", "url"]),
  },
  {
    name: "salary", title: "Salary from live adverts", annotations,
    description: "The typical yearly pay employers state in open adverts for a role, with the number of adverts and employers behind it. Only where enough adverts state pay, mostly the United States and the United Kingdom.",
    inputSchema: object({ role: text("Job title, for example data analyst."), country: text("Country name or two-letter code. Left out, every country with enough adverts."), city: text("City name.") }, ["role"]),
    outputSchema: object({ role: some, updated: some, method: some, note: some, results: { type: "array", items: { type: "object" } } }, ["role", "results"]),
  },
];

/** A question the tools cannot answer. The assistant reads the reason and can ask again. */
class Unclear extends Error {}
const day = (s: number) => new Date(s * 1000).toISOString().slice(0, 10), num = (n: number) => n.toLocaleString("en-GB");
const simple = (t: string) => fold(t).replace(/[^a-z0-9]+/g, " ").trim();
const string = (v: unknown, most = 200) => (typeof v === "string" ? v.trim().slice(0, most) : "");

const alias: Record<string, string> = { uk: "GB", gb: "GB", britain: "GB", "great britain": "GB", england: "GB", us: "US", usa: "US", "u s": "US", america: "US", "united states of america": "US", uae: "AE", emirates: "AE", holland: "NL", "the netherlands": "NL", "czech republic": "CZ", korea: "KR" };
/** Short names people type. The index knows the towns by their full name. */
const nicknames: Record<string, string> = { "new york city": "new-york", nyc: "new-york", sf: "san-francisco", "san fran": "san-francisco", dc: "washington-dc", "washington d c": "washington-dc", philly: "philadelphia", vegas: "las-vegas" };
/** Towns that share their name with a word people search for. They count only as a stated city. */
const ordinary = new Set("mobile reading orange nice bath enterprise commerce security industry media energy legal finance english spring lead mission normal logistics golf travel golden sales marketing design hope union young independence data college university best ideal price page".split(" "));
type Gazette = { lands: Map<string, string>; states: Map<string, string>; towns: Map<string, number[]>; roles: Uint32Array };
const gazettes = new WeakMap<JobIndex, Gazette>();
function gazette(ix: JobIndex): Gazette {
  const ready = gazettes.get(ix);
  if (ready) return ready;
  const roles = new Uint32Array(ix.head.places.length), lands = new Map(Object.entries(alias)), towns = new Map<string, number[]>();
  for (const p of ix.c.place) roles[p]++;
  for (const [code, , name] of ix.head.countries) if (isLand(code)) lands.set(simple(name), code);
  ix.head.places.forEach(([, slug, name], i) => { if (slug) for (const n of new Set([simple(name), simple(name.replace(/,.*$/, ""))])) { const at = towns.get(n); if (at) at.push(i); else towns.set(n, [i]); } });
  for (const at of towns.values()) at.sort((a, b) => roles[b] - roles[a]);
  // "Bangalore" and "München". A town that has the name itself keeps it.
  const bySlug = new Map<string, number>(), named = [...Object.entries(CITY_ALIASES).flatMap(([slug, names]) => names.map((n) => [simple(n.replace(/,.*$/, "")), slug])), ...Object.entries(nicknames)];
  ix.head.places.forEach(([, slug], i) => { if (slug && (!bySlug.has(slug) || roles[i] > roles[bySlug.get(slug)!])) bySlug.set(slug, i); });
  for (const [name, slug] of named) if (!towns.has(name) && bySlug.has(slug)) towns.set(name, [bySlug.get(slug)!]);
  const out = { lands, states: new Map(Object.entries(ix.head.regions).map(([code, name]) => [simple(name), code])), towns, roles };
  gazettes.set(ix, out);
  return out;
}

type Where = { country?: string; state?: string; town?: number; europe?: boolean };
/** Takes the place out of a question: "nurse manager in Austin, Texas" leaves "nurse manager". */
function findPlace(ix: JobIndex, question: string): { where: Where; rest: string } {
  const { lands, states, towns, roles } = gazette(ix), words = question.split(" ").filter(Boolean), used = new Set<number>(), where: Where = {};
  let named: number[] | undefined;
  for (let n = Math.min(4, words.length); n; n--) for (let i = 0; i + n <= words.length; i++) {
    const at = Array.from({ length: n }, (_, k) => i + k);
    if (at.some((k) => used.has(k))) continue;
    const phrase = at.map((k) => words[k]).join(" "), next = words[i + n] ?? "", two = next + " " + (words[i + n + 1] ?? ""), beside = [next, two].some((w) => states.has(w) || lands.has(w)), led = /^(?:in|near|around|within|from|based)$/.test(words[i - 1] ?? "");
    const state = states.get(phrase), land = lands.get(phrase), town = towns.get(phrase);
    let hit = true;
    if (phrase === "europe" || phrase === "eu") where.europe = true;
    else if (land && !(state && !where.country) && !where.country) where.country = land;
    else if (state && phrase !== "new york" && !where.state) where.state = state;
    else if (town && !named && phrase.length > 2 && !ordinary.has(phrase) && (led || beside || roles[town[0]] >= 150)) named = town;
    else hit = false;
    if (hit) { at.forEach((k) => used.add(k)); if (led) used.add(i - 1); }
  }
  if (named) where.town = named.find((p) => { const [land, , , region] = ix.head.places[p]; return (!where.country || ix.head.countries[land][0] === where.country) && (!where.state || region === where.state); }) ?? named[0];
  if (named) delete where.state;
  return { where, rest: words.filter((_, i) => !used.has(i)).join(" ") };
}
function stated(ix: JobIndex, country: string, city: string): Where {
  const { lands, towns } = gazette(ix), where: Where = {};
  if (country) {
    const name = simple(country), code = /^[a-z]{2}$/i.test(country) && ix.byCode.has(country.toUpperCase()) ? country.toUpperCase() : lands.get(name);
    if (name === "europe" || name === "eu") where.europe = true;
    else if (!code || !ix.byCode.has(code)) throw new Unclear(`EzJobs lists no jobs in "${clean(country)}". Use a country name in English or its two-letter code.`);
    else where.country = code;
  }
  if (city) {
    const town = (towns.get(simple(city)) ?? towns.get(simple(city.replace(/,.*$/, ""))))?.find((p) => !where.country || ix.head.countries[ix.head.places[p][0]][0] === where.country);
    if (town === undefined) throw new Unclear(`EzJobs lists no jobs in "${clean(city)}"${where.country ? " in that country" : ""}. Try a larger city nearby or the whole country.`);
    where.town = town;
  }
  return where;
}
const placed = (ix: JobIndex, w: Where) => w.town !== undefined ? ix.placeName(w.town) : w.state ? ix.head.regions[w.state] + (w.state === "NY" || w.state === "WA" ? " State" : "") : w.country ? ix.head.countries[ix.byCode.get(w.country)!][2] : w.europe ? "Europe" : "";

const filler = /\b(?:jobs?|roles?|positions?|vacanc(?:y|ies)|openings?|opportunit(?:y|ies)|careers?|hiring|hire|recruiting|find|show|list|get|give|me|my|i|im|am|we|want|need|looking|searching|search|please|any|all|some|open|current|currently|latest|newest|recent|recently|new|now|right|available|live|best|good|top|great|well|paid|paying|salary|that|which|who|what|where|how|many|much|are|is|was|were|be|been|has|have|had|will|would|could|should|people|someone|anyone|there|can|do|does|from|companies|company|employers?|offering|offers?|offer|work|working|based|posted|near|around|within|the|a|an|in|with|at|on|for|to|by|as|and|or|of(?= *$))\b/g;
const pay = (p: { min: number; max: number; currency: string } | null) => (p ? `${p.currency} ${num(p.min)}${p.max > p.min ? " to " + num(p.max) : ""} a year` : undefined);
const address = (ix: JobIndex, i: number) => origin + (ix.isWide(i) ? "/role/" : "/job/") + ix.id(i);
function described(ix: JobIndex, i: number) {
  const r = ix.listed(i), g = ix.c.flags[i], where = clean(r.place);
  return {
    id: r.id, title: `${clean(r.title).replace(/\s+,/g, ",")} at ${clean(r.name)}${where ? ", " + where : ""}`, url: address(ix, i), employer: clean(r.name), ...(where ? { location: where } : {}),
    ...(workOf(g) ? { workplace: WORK[workOf(g)] as string } : {}), ...(r.precision === "unknown" ? { spotted: day(r.posted) } : { posted: day(r.posted) }), ...(r.pay ? { salary: pay(r.pay) } : {}),
    ...(levelOf(g) ? { level: levels[levelOf(g)] as string } : r.senior ? { level: "senior" } : {}), ...(g & VISA ? { offers_visa_sponsorship: true } : {}), application: r.free ? "Free on EzJobs" : "With an EzJobs pass",
  };
}

/** Words for a whole field of work, by the name its list uses. */
const fields: Record<string, string> = { hr: "human-resources", people: "human-resources", recruitment: "human-resources", legal: "law", software: "software-engineering", "software development": "software-engineering", programming: "software-engineering", coding: "software-engineering", cybersecurity: "cyber-security", "information security": "cyber-security", data: "data-science", ai: "data-science", analytics: "data-science", accountancy: "accounting", banking: "finance", "financial services": "finance", science: "research", logistics: "supply-chain", strategy: "consulting", product: "product-management" };
const fieldOf = (words: string) => fields[words] ?? (subjects.has(slugOf(words)) ? slugOf(words) : [...subjects.values()].find((s) => simple(s.name) === words)?.slug);

/** The public list that holds exactly these jobs, if the site has one. */
function listFor(ix: JobIndex, w: Where, o: { remote: boolean; english: boolean; visa: boolean; part: boolean; level: number; intake: string; tech: boolean; startup: boolean }, role?: string, field?: string) {
  const land = w.country === undefined ? undefined : ix.head.countries[ix.byCode.get(w.country)!][1], town = w.town === undefined ? undefined : ix.head.places[w.town];
  if ([o.remote, o.english, o.visa, o.part, o.level > 0].filter(Boolean).length > 1) return;
  const base = town ? `/jobs/${ix.head.countries[town[0]][1]}/${town[1]}` : w.state ? "/jobs/united-states/in/" + stateSlug(ix.head.regions[w.state]) : land ? "/jobs/" + land : w.europe ? "/jobs/europe" : "/jobs";
  const kind = o.remote ? "/remote" : o.english ? "/english-speaking" : o.visa ? "/visa-sponsorship" : o.part ? "/part-time" : o.level ? "/" + levelSlugs[o.level] + o.intake : "";
  // Internships and first jobs are listed by field. A field on its own has no list.
  if ((o.level ? role && !field : field) || (o.startup && field)) return;
  // Remote jobs open to people in a country have a list of their own, wider than jobs based there.
  const home = o.remote && !town && w.country ? Object.keys(HOMES).find((slug) => HOMES[slug].code === w.country) : undefined, rest = (o.tech ? "/tech" : o.level ? (field ? "/" + field : "") : role ? "/role/" + role : "") + (o.startup ? "/startups" : "");
  const path = [home && "/jobs/remote/" + home, base + kind].find((at) => at && ix.pages.has(at + rest));
  return path && origin + path + rest;
}

/** How a question was read, and the jobs that fit it, best first. */
export function search(ix: JobIndex, a: Record<string, unknown>) {
  let left = " " + fold(string(a.query)).replace(/[^a-z0-9+#.&$£€ -]+/g, " ") + " ";
  const take = (re: RegExp) => { const hit = re.exec(left); if (hit) left = left.replace(hit[0], " "); return hit; };
  /** The same thing said twice counts once: "remote, work from home". */
  const says = (re: RegExp) => { let hit = false; while (take(re)) hit = true; return hit; };
  const visa = says(/\b(?:visa (?:sponsor\w*|support)|sponsor\w* (?:a |my |for )?visas?|(?:visa )?sponsorship|h-?1-?b(?: visas?)?|work permits?)\b/) || a.visa_sponsorship === true;
  const english = says(/\b(?:for )?english[- ](?:speak(?:ing|ers?)|only)\b|\b(?:in|only) english\b/) || a.english_speaking === true, part = says(/\bpart[- ]time\b/);
  // "Startup jobs" and "at a startup" mean employers that say so themselves.
  let startup = ix.head.companies.some((row) => row[4]) && (says(/\b(?:(?:in|at|for|with) (?:an? |the )?)?(?:tech(?:nology)? )?(?:startups?|start[- ]ups?)\b/) || a.startups_only === true);
  // "Tech jobs", "sales in tech" and "at a startup" mean the view Job List opens on. "Tech lead" and "information technology" keep their words.
  const tech = says(/^ *tech(?:nology)? *$|\b(?:(?:in|at|for|with) (?:an? |the )?)?(?:tech(?:nology)? )?(?:startups?|start[- ]ups?)\b|\b(?:in|at) (?:a |the )?tech(?:nology)?(?= *$| (?:in|near|around|within|from|with|that|for|posted)\b)|(?:\b(?:in|at|for|with) (?:an? |the )?)?(?<!\b(?:information|financial|health|medical|education|legal|climate|clean|food|property|marketing|hr|ad) )\btech(?:nology)?(?: (?:compan(?:y|ies)|firms?|industry|sector|employers?)\b|(?= (?:jobs?|roles?|positions?|openings?|vacancies|careers?|internships?|sales|marketing|recruit\w*)\b))/) || startup || a.tech_only === true || a.startups_only === true;
  // "From anywhere in Germany" still has a geographic limit.
  const anywhere = says(/\b(?:from any country(?! (?:in|within)\b)|(?:from )?anywhere in (?:the )?world|from anywhere(?! (?:in|within)\b))\b/);
  const remote = says(/\b(?:fully )?(?:remote(?:ly)?|work(?:ing)? from home|from anywhere|wfh|from home)\b/) || anywhere || a.remote === true;
  const worldwide = (remote && says(/\bworldwide\b/)) || anywhere;
  const hybrid = !remote && says(/\bhybrid\b/), office = !remote && !hybrid && says(/\bon[- ]?site\b|\bin[- ]office\b/);
  const level = says(/\bintern(?:ship)?s?\b/) || a.level === "internship" ? 1 : says(/\bworking students?\b|\bwerkstudent\w*/) || a.level === "working student" ? 2 : says(/\b(?:graduates?|new grads?|entry[- ]level|early careers?|juniors?)\b/) || a.level === "graduate" ? 3 : 0;
  const senior = !level && (says(/\b(?:senior|sr)\b/) || a.level === "senior");
  // "Summer 2027" is worth putting first, not a reason to leave the rest out: many titles do not name the intake.
  const intake = level ? take(/\b(?:(spring|summer|fall|autumn|winter) )?(20[2-3]\d)\b/)?.slice(1).filter(Boolean) ?? [] : [];
  if (level) says(/\b(?:schemes?|programmes?|programs?)\b/);
  const said = Number(a.posted_within_days) || (take(/\btoday\b|\b(?:last|past) (?:24 hours|day)\b/) ? 1 : take(/\b(?:this|last|past) week\b/) ? 7 : take(/\b(?:this|last|past) month\b/) ? 30 : Number(take(/\b(?:last|past) (\d{1,3}) days\b/)?.[1] ?? 0)), days = said > 0 ? Math.min(OLDEST_POSTED, Math.max(1, Math.floor(said))) : 0;
  const least = Math.max(0, Number(a.minimum_salary) || 1000 * Number(take(/(?:\b(?:over|above|at least|minimum|min|paying)\s+)*[$£€]?\s?(\d{2,3})(?:k|,000| 000)\b\+?/)?.[1] ?? 0));
  const country = string(a.country, 60), city = string(a.city, 80);
  // "at Stripe", or a question that is only an employer's name. Read before the place: Bank of America is no country.
  const tidy = (words: string) => words.replace(filler, " ").replace(/\s+/g, " ").trim(), firmOf = (name: string) => ix.byCompany.get(slugOf(name));
  let question = left.replace(/[^a-z0-9+#&]+/g, " ").trim(), company: number | undefined;
  const at = /^(.*?)\bat (.+)$/.exec(question), named = at?.[2].split(" ") ?? [];
  for (let n = Math.min(6, named.length); n && company === undefined; n--) if ((company = firmOf(named.slice(0, n).join(" "))) !== undefined) question = at![1] + named.slice(n).join(" ");
  const alone = company === undefined ? tidy(question) : "";
  if (alone && !classify(alone) && !fieldOf(alone) && findPlace(ix, alone).rest) { company = firmOf(question) ?? firmOf(alone); if (company !== undefined) question = ""; }
  const found = findPlace(ix, question), where: Where = country || city ? { ...(country ? {} : { country: found.where.country }), ...stated(ix, country, city) } : found.where;
  let rest = tidy(found.rest);
  const field = rest && !classify(rest) ? fieldOf(rest) : undefined;
  if (company === undefined && rest && !field && !classify(rest) && firmOf(rest) !== undefined) { company = firmOf(rest); rest = ""; }
  const words = searchWords(rest), kind = rest ? classify(rest)?.[0] : undefined, group = kind !== undefined ? new Set([kind + 1]) : field ? covers.get(field)! : undefined;

  const f: Filter = { ...(startup ? { startup } : tech ? { tech } : {}), ...(visa ? { visa } : {}), ...(english ? { english } : {}), ...(senior ? { senior } : {}), ...(level ? { level } : {}), ...(company === undefined ? {} : { company }), ...(part ? { prefixes: PART_TIME } : {}), ...(least ? { minPay: least } : {}) };
  if (remote || hybrid || office) f.work = remote ? 1 : hybrid ? 2 : 3;
  if (days) { f.since = ix.head.at - days * 86400; f.dated = days < 21; f.older = days > DEFAULT_POSTED; }
  const placeFilter = (w: Where): Filter => {
    if (worldwide) return { open: { reach: WORLD } };
    if (w.town !== undefined) { const [land, slug] = ix.head.places[w.town]; return { places: cityPlaces(ix, slug, ix.head.countries[land][0]) }; }
    if (w.state) return { country: ix.byCode.get("US"), region: w.state };
    if (w.europe) return { lands: new Set([...AREAS.europe.lands].flatMap((code) => ix.byCode.get(code) ?? [])) };
    if (!w.country) return {};
    // From home, a job somebody in this country can do matters more than where the employer sits.
    const land = ix.byCode.get(w.country), home = Object.values(HOMES).find((h) => h.code === w.country);
    // EU and Europe share one reach bit. Only HOMES identifies countries
    // where either wording applies. A UK address, for example, needs more.
    return remote ? { open: { reach: WORLD | (home?.in ?? 0) | (w.country === "US" ? NORTH : 0), country: land } } : { country: land };
  };

  // Every word in the title of the same kind of role, then every word in any title, then words found elsewhere,
  // such as in the employer's name. The same kind of role under another title follows. Each group is newest first.
  const whole = words.length ? ix.titled(words) : () => true, some = words.map((w) => ix.titled([w])), inTime = intake.length ? ix.titled(intake) : () => false;
  const kin = (i: number) => !group || familiesOf(ix.c, i).some((n) => group.has(n));
  const look = (g: Filter) => {
    const rank = (i: number) => (whole(i) ? (kin(i) ? 0 : 2) : some.some((hit) => hit(i)) ? 3 : 4) - (inTime(i) ? 0.5 : 0);
    const direct = ix.select("words" in g ? g : { ...g, ...(words.length ? { words } : {}) }).map((i) => [rank(i), i]).sort((x, y) => x[0] - y[0]).map(([, i]) => i), seen = new Set(direct);
    const alike = !group ? [] : ix.select(kind === undefined ? g : { ...g, family: kind + 1 }).filter((i) => !seen.has(i) && kin(i));
    return { direct, alike: [...alike.filter((i) => some.some((hit) => hit(i))), ...alike.filter((i) => !some.some((hit) => hit(i)))] };
  };
  let area = where, note = "", reach = days, levelled: number = level, { direct, alike } = look({ ...f, ...placeFilter(where) });
  const none = () => !direct.length && !alike.length, wider: Where | undefined = where.town !== undefined ? { country: ix.head.countries[ix.head.places[where.town][0]][0] } : where.state ? { country: "US" } : undefined;
  if (none() && least) { ({ direct, alike } = look({ ...f, minPay: undefined, ...placeFilter(where) })); if (!none()) note = `No open advert there states pay from ${num(least)}. Many leave pay out. These fit everything else.`; }
  // An older advert in the right place helps more than a new one somewhere else. The employer still lists it.
  if (none() && !days && ix.head.older) { ({ direct, alike } = look({ ...f, older: true, ...placeFilter(where) })); if (!none()) { note = `Nothing was posted in the last ${DEFAULT_POSTED} days. These are older and still open on the employer's own site.`; reach = OLDEST_POSTED; } }
  if (none() && wider) { ({ direct, alike } = look({ ...f, ...placeFilter(wider) })); if (!none()) { note = `Nothing in ${placed(ix, where)} fits. These are in all of ${placed(ix, wider)}.`; area = wider; } }
  if (none() && startup) { delete f.startup; f.tech = true; ({ direct, alike } = look({ ...f, ...placeFilter(where) })); if (!none()) { note = "No employer there that calls itself a startup fits. These are technology jobs."; startup = false; } }
  if (none() && company !== undefined && !worldwide && !english) { ({ direct, alike } = look({ company, words: undefined })); if (!none()) { note = `Nothing at ${clean(ix.head.companies[company][1])} fits all of this. These are its newest jobs.`; area = {}; } }
  if (none() && level) {
    ({ direct, alike } = look({ ...f, level: undefined, ...placeFilter(where) }));
    const unstated = (i: number) => !(ix.c.flags[i] & SENIOR) && !levelOf(ix.c.flags[i]);
    direct = direct.filter(unstated); alike = alike.filter(unstated);
    if (!none()) { note = `No ${levels[level]} job there fits. These do not state a level.`; levelled = 0; }
  }
  const rows = [...direct, ...alike], limit = Math.min(25, Math.max(1, Math.floor(Number(a.limit)) || 10));
  // No employer fills the first answer while others fit as well.
  const perFirm = new Map<number, number>(), shown = new Set<number>();
  for (const most of company === undefined ? [2, Infinity] : [Infinity]) for (const [n, i] of rows.entries()) {
    if (shown.size >= limit) break;
    const firm = ix.c.company[i], count = perFirm.get(firm) ?? 0;
    if (count < most && !shown.has(n)) { shown.add(n); perFirm.set(firm, count + 1); }
  }
  const missing = direct.length ? [] : words.filter((w) => !ix.select({ words: [w] }).length), unheard = missing.length ? `No open job mentions ${missing.map((w) => `"${w}"`).join(" or ")}.` : "";
  const unlisted = at && company === undefined ? `EzJobs lists no employer called "${named.slice(0, 6).join(" ")}".` : "";
  if (!rows.length) note = unlisted || unheard ? [unlisted, unheard && unheard + " Try another word for it."].filter(Boolean).join(" ") : "No open job fits this. Try fewer words, a wider place or a longer period.";
  else if (unlisted && !note && direct.length && !direct.some((i) => titleHas(ix.companyOf(i)[1], words))) note = unlisted + " These jobs mention the name.";
  else if (!direct.length) note = [note, unheard || "No title matches word for word.", `These are ${kind === undefined ? subjects.get(field!)!.name : families[kind].name} jobs.`].filter(Boolean).join(" ");
  const params = new URLSearchParams(), role = kind === undefined ? undefined : families[kind], own = role ? searchWords(role.name) : [], exact = !!role && words.every((w) => own.includes(w));
  if (f.work) params.set("work", WORK[f.work]);
  if (senior) params.set("senior", "1");
  if (reach) params.set("posted", String(reach > DEFAULT_POSTED ? OLDEST_POSTED : reach));
  const town = area.town === undefined ? undefined : ix.head.places[area.town], code = town ? ix.head.countries[town[0]][0] : area.state ? "US" : area.country;
  if (code) params.set("country", code);
  if (town) params.set("city", town[1]);
  const typed = [rest, company !== undefined && ix.head.companies[company][1], part && '"part time"', levelled && ["", "internship", "werkstudent", "graduate"][levelled], ...(levelled ? intake : []), area.state && ix.head.regions[area.state]].filter(Boolean).join(" ");
  if (typed) params.set("q", typed);
  if (!tech) params.set("industry", "all");
  const page = company !== undefined ? (rest || f.work || levelled || code || area.europe ? undefined : `${origin}/jobs/company/${ix.head.companies[company][0]}`)
    : (tech && !startup && (rest || field)) || senior || hybrid || office || reach || least ? undefined
      : [intake.length ? "/" + intake.join("-") : "", ""].map((when) => rest && !exact && !field ? undefined : listFor(ix, area, { remote, english, visa, part, level: levelled, intake: when, tech: tech && !startup, startup }, field ? undefined : role?.slug, field ?? (levelled && role ? [...covers].find(([, set]) => set.has(kind! + 1))?.[0] : undefined))).find(Boolean)
        // The site's own search cannot ask for these two, so the whole list is closer than a search without them.
        ?? (visa || english ? listFor(ix, area, { remote: false, english, visa: visa && !english, part: false, level: 0, intake: "", tech: tech && !startup, startup }) : undefined);
  const read = [rest || (company === undefined ? "all jobs" : ""), company !== undefined && "at " + clean(ix.head.companies[company][1]), startup ? "at startups" : tech && "tech and startups", part && "part-time", remote && "remote", hybrid && "hybrid", office && "on-site", levelled && levels[levelled], levelled && intake.length > 0 && `${intake.join(" ")} first`, senior && "senior",
    visa && "visa sponsorship offered", english && "advert in English", least > 0 && !/states pay/.test(note) && `pay from ${num(least)}`, worldwide ? "worldwide" : placed(ix, area), `last ${reach || DEFAULT_POSTED} days`].filter(Boolean).join(" · ");
  if (english && rows.length) note += (note ? " " : "") + "The adverts are in English. The work may require another language.";
  if (worldwide && rows.length) note += (note ? " " : "") + "The adverts indicate a worldwide location. Check working hours and hiring conditions with the employer.";
  const worldwidePage = "/jobs/remote/worldwide";
  const more = worldwide ? (ix.pages.has(worldwidePage) ? origin + worldwidePage : undefined)
    : page ?? `${origin}/${params.size ? "?" + params : ""}`;
  return {
    results: [...shown].sort((x, y) => x - y).map((n) => described(ix, rows[n])), total: field ? rows.length : direct.length || alike.length, ...(!field && direct.length && alike.length ? { similar: alike.length } : {}), read_as: read,
    ...(note ? { note } : {}), ...(more ? { see_all_url: more } : {}), updated: new Date(ix.head.at * 1000).toISOString(),
  };
}

export type Load = (row: number) => Promise<RecordRow | null>;
async function read(ix: JobIndex, a: Record<string, unknown>, load: Load) {
  const id = string(a.id, 400).replace(/^https?:\/\/[^/]+\/(?:job|role)\//, "").replace(/[/?#].*$/, ""), row = indexId.test(id) ? ix.find(id) : /^[a-z0-9-]{1,180}$/.test(id) ? ix.findLive(id) : null;
  if (row === null) throw new Unclear("This job is closed or the id is wrong. Search again for current ids.");
  const record = await load(row), d = described(ix, row), free = !!(ix.c.flags[row] & FREE), { id: own, title, url, ...facts } = d;
  const metadata = Object.fromEntries([...Object.entries(facts).map(([k, v]) => [k, String(v)]), ...(free && record?.[0] ? [["apply_url", record[0]]] : [])]);
  const advert = clean(record?.[1] ?? ""), ending = free ? (record?.[0] ? `Apply on the employer's own site: ${record[0]}` : `Read and apply at ${url}`) : `This is the free preview. The apply link comes with an EzJobs pass: ${url}`;
  return { id: own, title, text: [Object.entries(facts).map(([k, v]) => `${k.replaceAll("_", " ")}: ${v}`).join("\n"), advert, ending].filter(Boolean).join("\n\n"), url, metadata };
}

function salary(ix: JobIndex, a: Record<string, unknown>) {
  const role = string(a.role, 120), kind = classify(role.replace(/\b(?:salary|salaries|pay|jobs?)\b/gi, " ").trim())?.[0], where = stated(ix, string(a.country, 60), string(a.city, 80));
  if (kind === undefined) throw new Unclear(`EzJobs has no salary figures for "${clean(role)}". Use a common job title in English, for example data analyst.`);
  const { head } = ix, town = where.town === undefined ? undefined : head.places[where.town], updated = day(head.at);
  const wanted = town ? [town[0]] : where.country ? [ix.byCode.get(where.country)!]
    : head.countries.flatMap(([code], i) => !where.europe || AREAS.europe.lands.has(code) ? [i] : []);
  const answer = (land: number, place?: number) => {
    const [code, slug, name] = head.countries[land], path = `${SALARIES}/${slug}${place === undefined ? "" : "/" + head.places[place][1]}/${families[kind].slug}`;
    if (!ix.salaries.has(path)) return [];
    const f = figures(ix, paid(ix, { country: land, place, family: kind + 1 })), currency = ["", "GBP", "EUR", "USD", "CHF"][f.currency], near = (n: number) => Math.round(n / 500) * 500;
    return [{ place: place === undefined ? name : ix.placeName(place), role: payName(kind, code), currency, typical_from: near(f.low), typical_to: near(f.high), midpoint: near(f.mid), middle_half: [near(f.spread[1]), near(f.spread[2])], adverts: f.adverts, employers: f.employers, url: origin + path }];
  };
  let results = wanted.flatMap((land) => answer(land, where.town)).sort((x, y) => y.adverts - x.adverts).slice(0, 8), note: string | undefined;
  if (!results.length && town) { results = answer(town[0]); if (results.length) note = `Too few adverts in ${town[2]} state pay for this role. This is the whole country.`; }
  return { role: families[kind].name, updated, method: "Yearly pay that employers state in open adverts, with at most five adverts from each employer. Internships are left out. Typical means the middle advert.", ...(note ?? !results.length ? { note: note ?? "Too few open adverts state pay for this role there." } : {}), results };
}

type Reply = { status: number; body?: unknown; used?: string };
/** Header values may arrive as =?base64?...?= when they hold more than plain letters. */
const plainName = (value: string | null) => { const m = /^=\?base64\?([A-Za-z0-9+/=]*)\?=$/.exec(value ?? ""); try { return m ? new TextDecoder().decode(Uint8Array.from(atob(m[1]), (c) => c.charCodeAt(0))) : value; } catch { return null; } };
/** Answers one message. The body is only what the public pages already show. */
export async function assistant(ix: JobIndex, raw: string, headers: Headers, load: Load): Promise<Reply> {
  let m: any;
  const fail = (status: number, code: number, message: string, data?: object): Reply => ({ status, body: { jsonrpc: "2.0", id: typeof m?.id === "string" || typeof m?.id === "number" ? m.id : null, error: { code, message, ...(data ? { data } : {}) } } });
  try { m = JSON.parse(raw); } catch { return fail(400, -32700, "Parse error"); }
  if (!m || typeof m !== "object" || Array.isArray(m) || m.jsonrpc !== "2.0") return fail(400, -32600, "Send one JSON-RPC 2.0 message");
  // Notices and answers from a client need no reply.
  if (m.id === undefined || (typeof m.method !== "string" && ("result" in m || "error" in m))) return { status: 202 };
  if (typeof m.method !== "string" || !["string", "number"].includes(typeof m.id)) return fail(400, -32600, "Invalid request");
  const inBody = m.params?._meta?.[VERSION], header = headers.get("mcp-protocol-version"), version = m.method === "initialize" ? undefined : inBody ?? header ?? undefined, modern = version === MODERN;
  if (version !== undefined && !known.includes(version)) return fail(400, -32022, "Unsupported protocol version", { supported: known, requested: String(version).slice(0, 40) });
  if (modern) for (const [name, given, wanted] of [["MCP-Protocol-Version", header, inBody], ["Mcp-Method", headers.get("mcp-method"), m.method], ...(m.method === "tools/call" ? [["Mcp-Name", plainName(headers.get("mcp-name")), m.params?.name]] : [])])
    if (given !== wanted) return fail(400, -32020, `Header mismatch: ${name} does not match the message`);
  const ok = (result: object, used?: string): Reply => ({ status: 200, used, body: { jsonrpc: "2.0", id: m.id, result: modern || m.method === "server/discover" ? { resultType: "complete", ...result } : result } });
  switch (m.method) {
    case "initialize": return ok({ protocolVersion: OLDER.includes(m.params?.protocolVersion) ? m.params.protocolVersion : OLDER[0], capabilities, serverInfo: server, instructions });
    case "ping": return ok({});
    case "server/discover": return ok({ supportedVersions: known, capabilities, _meta: { [INFO]: server }, instructions, ...cached });
    case "tools/list": return ok({ tools, ...(modern ? cached : {}) });
    case "tools/call": {
      const name = m.params?.name, a = m.params?.arguments ?? {};
      if (!tools.some((t) => t.name === name)) return fail(modern ? 400 : 200, -32602, "Unknown tool: " + String(name).slice(0, 60));
      if (typeof a !== "object" || Array.isArray(a)) return fail(modern ? 400 : 200, -32602, "Arguments must be an object");
      try {
        const needed = name === "search" ? "query" : name === "fetch" ? "id" : "role";
        if (!string(a[needed])) throw new Unclear(`Say what to look for in "${needed}".`);
        const out = name === "search" ? search(ix, a) : name === "fetch" ? await read(ix, a, load) : salary(ix, a);
        return ok({ content: [{ type: "text", text: JSON.stringify(out) }], structuredContent: out, isError: false }, name);
      } catch (error) {
        if (!(error instanceof Unclear)) throw error;
        return ok({ content: [{ type: "text", text: error.message }], isError: true }, name);
      }
    }
    default: return fail(modern ? 404 : 200, -32601, "Method not found");
  }
}

/** What a person sees at the same address. */
export function connectPage(ix: JobIndex) {
  const url = origin + "/mcp", title = "Job search MCP server for ChatGPT and Claude", total = num(ix.head.roles), firms = num(ix.employers);
  const summary = `Search ${total} live jobs from inside ChatGPT, Claude, Cursor and other assistants. One free address, no key and no account.`;
  const questions: [string, string][] = [
    ["What can I ask?", `Try “Find remote product manager jobs I can do from Germany”, “Which internships in London were posted this week?”, “Show startup sales jobs in New York”, “Show US data analyst jobs that offer visa sponsorship” or “What do software engineers earn in New York?”.`],
    ["Where do the jobs come from?", `From the career pages of ${firms} employers. The list is refreshed several times a day, and EzJobs does not repost from other job boards. Each answer links to the job on EzJobs and gives the employer’s posting date, or the day EzJobs first saw it.`],
    ["Is it free?", "Yes. Searching, previews and salary figures are free and need no key. Many jobs include a free link to apply on the employer’s own site. The rest need an EzJobs pass, and each answer says which."],
    ["What does EzJobs see?", "The search your assistant sends, such as a job title and a place. EzJobs does not receive your conversation or your name, and keeps only a daily count of searches."],
  ];
  const code = (t: string) => `<pre><code>${esc(t)}</code></pre>`;
  return frame("/mcp", title, summary, `<section><h1>Search live jobs from ChatGPT, Claude and other assistants</h1>
 <p>Your assistant can search the ${total} jobs on EzJobs, read an advert and check salaries while you chat. Add this address once:</p>${code(url)}
 <p>It is a public MCP server, the open standard assistants use to reach other services.</p></section>
 <article><h2>Add it to Claude</h2><p>Open the Connectors page in Claude, choose Add, then Add custom connector. Paste the address and continue. Turn EzJobs on under Connectors in a chat. Free accounts can add one custom connector.</p><p>In Claude Code, run this command:</p>${code("claude mcp add --transport http ezjobs " + url)}
 <h2>Add it to ChatGPT</h2><p>Open Plugins in ChatGPT on the web, select the plus button, then Add custom MCP server. Paste the address and select Create as a plugin. Some plans and workspaces do not allow custom servers.</p>
 <h2>Add it to Cursor and other apps</h2><p>Most apps read this setting:</p>${code(JSON.stringify({ mcpServers: { ezjobs: { url } } }, null, 2))}
 <h2>What it can do</h2><p><strong>search</strong> finds open jobs by title, skill, employer, place, remote work, level, pay, age and visa sponsorship offered in the advert, or only in tech and startups. <strong>fetch</strong> reads one job. <strong>salary</strong> gives the pay employers state in open adverts, with the number of adverts behind it.</p>
 ${questions.map(([q, a]) => `<h2>${esc(q)}</h2><p>${esc(a)}</p>`).join("\n ")}
 <div class="links"><a href="/">Search jobs yourself</a><a href="/jobs">Browse the directory</a><a href="${SALARIES}">Salaries from live adverts</a></div></article>`,
  [{ "@context": "https://schema.org", "@type": "WebAPI", name: "EzJobs job search for assistants", description: summary, url, documentation: url, isAccessibleForFree: true, provider: { "@type": "Organization", name: "EzJobs", url: origin } },
    { "@context": "https://schema.org", "@type": "FAQPage", mainEntity: questions.map(([name, answer]) => ({ "@type": "Question", name, acceptedAnswer: { "@type": "Answer", text: answer } })) }]);
}
