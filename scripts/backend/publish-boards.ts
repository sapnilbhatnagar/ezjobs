import { visitorsFirst } from "./visitors-first.ts";
import { catalogueIntake } from "../../shared/catalogueIntake.ts";
// Turn sweep evidence into registered boards.
//   node scripts/backend/publish-boards.ts plan  <state dir>                 review everything, write plan.json and held.json
//   node scripts/backend/publish-boards.ts apply <state dir> --roles 3000    show the next batch
//   node scripts/backend/publish-boards.ts apply <state dir> --roles 3000 --apply   register it
// Technology employers only, unless --any-sector. Add --country GB to stay within one country.
// Operator only, through the linked Supabase project. Boards are queued for the normal collector,
// which reads each feed again itself. Nothing here writes a job.
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { setTimeout as delay } from "node:timers/promises";
import { placeInCity } from "../../server/cityMapLayout.ts";
import { regionalTenants } from "../../server/greenhouseRegions.ts";
import { companyId, distinctLeads, mirrored, mostlyService, review, type BoardRead, type Lead } from "../../server/intake.ts";
import { TARGETS, targetRank } from "../../server/placeCountry.ts";
import { clean, LISTED_DAYS, matchesLocation, type Source } from "../../server/sourceWorker.ts";
import { allReads } from "./aggregate.ts";
import { employerPage } from "./employerPage.ts";

export type City = Source["locations"][number] & { lat: number; lng: number };
type Registered = { id: string; company_id: string; enabled: boolean; technology: boolean; regions: Record<string, string>; cities: string[] };
export type Entry = {
  board: string; provider: string; slug: string; company: string; name: string; existing: boolean; technology: boolean;
  roles: number; total: number; tech: number; countries: Record<string, number>;
  locations: { city: string; lat: number; lng: number }[]; regions: Record<string, string>; sample: { title: string; label: string; url: string }[];
};

export function query<T>(sql: string): T[] {
  // Never reissue a slow read or a write with an uncertain outcome.
  const out = execFileSync("supabase", ["db", "query", "--linked", sql, "-o", "json"], {
    encoding: "utf8", timeout: 15000, maxBuffer: 1 << 28, stdio: ["ignore", "pipe", "pipe"],
  });
  return JSON.parse(out.slice(out.search(/[[{]/))).rows;
}

/** Where a board's roles go: a pinned city when EzJobs has one, otherwise the exact label and its country. */
export function coverage(leads: Lead[], cities: City[], company: string, open: Set<string>) {
  const locations = new Map<string, { city: string; lat: number; lng: number }>(), regions: Record<string, string> = {};
  const covered: Lead[] = [];
  for (const lead of leads) {
    const matches = cities.filter((c) => matchesLocation(lead.label, c));
    for (const c of matches) locations.set(c.city_id, { city: c.city_id, ...placeInCity(c.city_id + "-" + company, { id: c.city_id, lat: c.lat, lng: c.lng }) });
    if (!matches.length) {
      if (!open.has(lead.country)) continue;
      const label = clean(lead.label);
      if (!label || label.length > 500) continue;
      regions[label] = lead.country;
    }
    covered.push(lead);
  }
  return { locations: [...locations.values()], regions, covered };
}

async function resolveNames(dir: string, reads: BoardRead[]) {
  const path = dir + "/names.json";
  const names: Record<string, string> = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  const todo = reads.filter((r) => !r.employer && /^(?:lever|ashby):/.test(r.board) && names[r.board] === undefined);
  // Bounded, so a plan stays quick. Names still missing are looked up by the next plan.
  const deadline = Date.now() + 40000;
  let next = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (next < todo.length && Date.now() < deadline) {
      const { board } = todo[next++];
      const [provider, slug] = board.split(":");
      const name = await employerPage(provider, slug).catch(() => undefined);
      if (name !== undefined) names[board] = name;
      await delay(250);
    }
  }));
  writeFileSync(path, JSON.stringify(names));
  for (const r of reads) r.employer ||= names[r.board];
  return { looked: next, waiting: todo.length - next };
}

// Order of the founder's brief: UK, then western Europe and Ireland, then everywhere else open.
const wave = (e: Entry) => {
  const best = Math.min(...Object.keys(e.countries).map(targetRank));
  return (e.technology ? 0 : 3) + (best === 0 ? 0 : best <= 6 ? 1 : 2);
};
export const ranked = (entries: Entry[]) =>
  entries.sort((a, b) => Number(b.existing) - Number(a.existing) || wave(a) - wave(b) || b.tech - a.tech || b.roles - a.roles || a.board.localeCompare(b.board));

// Reuse a single inventory read when several sweep folders need review.
function inventory() {
  return [
    query<Registered>("select s.id,s.company_id,s.enabled,exists(select from ezjobs.tech_companies t where t.company_id=s.company_id) technology,s.reviewed_regions regions,coalesce((select json_agg(o.city_id) from ezjobs.source_offices so join ezjobs.offices o on o.id=so.office_id where so.source_id=s.id),'[]') cities from ezjobs.sources s"),
    query<{ id: string; name: string }>("select id,name from ezjobs.companies"),
    query<City>("select '' office_id,c.id city_id,c.name,k.name country,k.code country_code,true enabled,c.lat,c.lng from ezjobs.cities c join ezjobs.countries k on k.code=c.country_code where c.enabled and k.enabled"),
    query<{ code: string }>("select code from ezjobs.countries where enabled"),
    query<{ u: string }>("select source_url u from ezjobs.jobs where status='open' and published_at>now()-interval '45 days'"),
  ] as const;
}

async function plan(dir: string, [registry, companies, cities, countries, urls]: ReturnType<typeof inventory>) {
  const now = Date.now();
  // Evidence may be a day old, so roles that have passed the intake age since then are dropped here.
  const reads = [...(await allReads(dir)).values()].filter((r) => now - r.at < 36 * 3600000)
    .map((r) => ({ ...r, leads: r.leads.filter((l) => now - l.posted < LISTED_DAYS * 86400000) })).filter((r) => r.leads.length);
  const looked = await resolveNames(dir, reads);
  const boards = new Map(registry.map((r) => [r.id.toLowerCase(), r]));
  const known = {
    boards: new Set(boards.keys()), ids: new Set(companies.map((c) => c.id)),
    names: new Set(companies.flatMap((c) => [companyId(c.name).replace(/-/g, ""), c.id.replace(/-/g, "")])), urls: new Set(urls.map((u) => u.u)),
  };
  const open = new Set(countries.map((c) => c.code).filter((c) => (TARGETS as readonly string[]).includes(c)));
  const local = cities.filter((c) => (TARGETS as readonly string[]).includes(c.country_code));
  const mirrors = mirrored([...reads].sort((a, b) => Number(known.boards.has(b.board.toLowerCase())) - Number(known.boards.has(a.board.toLowerCase())) || b.leads.length - a.leads.length));
  const entries: Entry[] = [], held: { board: string; reason: string; roles: number }[] = [], taken = new Set<string>();
  for (const read of reads.sort((a, b) => b.leads.length - a.leads.length)) {
    const [provider, slug] = [read.board.slice(0, read.board.indexOf(":")), read.board.slice(read.board.indexOf(":") + 1)];
    const hold = (reason: string) => held.push({ board: read.board, reason, roles: read.leads.length });
    const current = boards.get(read.board.toLowerCase());
    let company: string, name = "", technology: boolean, leads: Lead[];
    if (current) {
      if (!current.enabled) { hold("board switched off"); continue; }
      company = current.company_id;
      technology = current.technology;
      const linked = local.filter((c) => current.cities.includes(c.city_id));
      leads = distinctLeads(read.leads).filter((l) => !known.urls.has(l.url) && !(clean(l.label) in (current.regions ?? {})) && !linked.some((c) => matchesLocation(l.label, c)));
      if (!leads.length) continue;
      if (mostlyService(leads)) { hold("mainly frontline, care or shop work"); continue; }
    } else {
      const verdict = review(read, known, now);
      if ("held" in verdict) { hold(verdict.held); continue; }
      if (mirrors.has(read.board)) { hold("same adverts as " + mirrors.get(read.board)); continue; }
      ({ company, name, technology, leads } = verdict);
      if (taken.has(company)) { hold("second board for the same employer"); continue; }
      taken.add(company);
    }
    const { locations, regions, covered } = // These boards are read by country and must never be linked to a city office.
      coverage(leads, provider === "greenhouse" && regionalTenants.has(slug) ? [] : local, company, open);
    if (!covered.length) { hold("country not open"); continue; }
    const by: Record<string, number> = {};
    for (const l of covered) by[l.country] = (by[l.country] ?? 0) + 1;
    entries.push({ board: read.board, provider, slug, company, name, existing: !!current, technology, roles: covered.length, total: read.total,
      tech: covered.filter((l) => l.tech).length, countries: by, locations, regions, sample: covered.slice(0, 3).map(({ title, label, url }) => ({ title, label, url })) });
  }
  ranked(entries);
  writeFileSync(dir + "/plan.json", JSON.stringify({ at: now, entries }, null, 1));
  writeFileSync(dir + "/held.json", JSON.stringify(held, null, 1));
  const reasons = new Map<string, [number, number]>();
  for (const h of held) { const k = h.reason.replace(/same adverts as .*/, "same adverts as another board"), r = reasons.get(k) ?? [0, 0]; reasons.set(k, [r[0] + 1, r[1] + h.roles]); }
  const table = (list: Entry[]) => { const t: Record<string, number> = {}; for (const e of list) for (const [c, n] of Object.entries(e.countries)) t[c] = (t[c] ?? 0) + n; return Object.fromEntries(Object.entries(t).sort((a, b) => b[1] - a[1]).slice(0, 14)); };
  const sum = (list: Entry[]) => list.reduce((n, e) => n + e.roles, 0);
  const group = (f: (e: Entry) => boolean) => { const l = entries.filter(f); return { boards: l.length, roles: sum(l), ...table(l) }; };
  console.log({ reads: reads.length, looked, existing: group((e) => e.existing), technology: group((e) => !e.existing && e.technology), other: group((e) => !e.existing && !e.technology) });
  console.table([...reasons].sort((a, b) => b[1][1] - a[1][1]).map(([reason, [n, roles]]) => ({ reason, boards: n, roles })));
}

/** Open an application page the way a candidate would. Only an answer that says so counts as closed. */
export async function applicationOpen(address: string, read = fetch): Promise<"open" | "closed" | "unsure"> {
  try {
    const url = new URL(address);
    if (url.protocol !== "https:" || !/[a-z]$/i.test(url.hostname) || !url.hostname.includes(".")) return "closed";
    const response = await read(url, { signal: AbortSignal.timeout(10000), headers: { "User-Agent": "EzJobs/1.0 (employer catalogue)" } });
    if (response.status === 404 || response.status === 410) { await response.body?.cancel(); return "closed"; }
    if (!response.ok || !response.body) { await response.body?.cancel(); return "unsure"; }
    if (response.redirected && new URL(response.url).pathname === "/") {
      await response.body.cancel();
      return "unsure";
    }
    // Limit the decoded stream. A truncated page cannot confirm an open application.
    const reader = response.body.getReader(), decoder = new TextDecoder();
    let html = "", bytes = 0;
    for (;;) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > 1_000_000) { await reader.cancel(); return "unsure"; }
      html += decoder.decode(chunk.value, { stream: true });
    }
    html += decoder.decode();
    if (!html.trim()) return "unsure";
    return /posting has expired|no longer accepting applications|no longer available|position has been filled|job (?:is )?not found/i.test(html) ? "closed" : "open";
  } catch { return "unsure"; }
}
async function checkLinks(dir: string, batch: Entry[]) {
  const path = dir + "/links.json", now = Date.now();
  const links: Record<string, { at: number; result: string; url?: string }> = existsSync(path) ? JSON.parse(readFileSync(path, "utf8")) : {};
  // A prior open page only counts for the same role on this plan.
  const todo = batch.filter((e) => {
    const previous = links[e.board];
    return !(previous?.at > now - 24 * 3600000 && previous.result === "open"
      && e.sample.some((sample) => sample.url === previous.url));
  }), deadline = now + 60000;
  for (const e of todo) links[e.board] = { at: now, result: "unsure" };
  let next = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (next < todo.length && Date.now() < deadline) {
      const e = todo[next++];
      for (const role of e.sample.slice(0, 2)) {
        const result = await applicationOpen(role.url);
        links[e.board] = { at: Date.now(), result, url: role.url };
        if (result === "open") break;
      }
    }
  }));
  writeFileSync(path, JSON.stringify(links));
  return links;
}

/** Boards to register next, in plan order. A chosen list was read by name, so it replaces the sector rule,
 * sets the order and goes in small groups: the scheduled collector starts reading every new board at once. */
export function pickBatch(entries: Entry[], { done, budget, technologyOnly, country, chosen, most = 5 }:
  { done: Set<string>; budget: number; technologyOnly: boolean; country?: string; chosen?: Set<string>; most?: number }) {
  const batch: Entry[] = [], order = chosen && [...chosen];
  let roles = 0;
  for (const e of order ? [...entries].sort((a, b) => order.indexOf(a.board) - order.indexOf(b.board)) : entries) {
    if (done.has(e.board) || (country && !e.countries[country])) continue;
    if (chosen ? !chosen.has(e.board) : technologyOnly && !e.technology) continue;
    if (batch.length >= most || roles + e.roles > budget) break;
    batch.push(e);
    roles += e.roles;
  }
  return batch;
}
// Extending a board must preserve its reviewed classification. A skipped board
// can collide with an existing company, so only tag successful new registrations.
export function newTechnologyCompanies(entries: Entry[], added: string[]) {
  return entries.filter(e => !e.existing && e.technology && added.includes(e.board)).map(e => e.company);
}
async function apply(dir: string, budget: number, technologyOnly: boolean, commit: boolean, country?: string, chosen?: Set<string>) {
  const { at, entries } = JSON.parse(readFileSync(dir + "/plan.json", "utf8")) as { at: number; entries: Entry[] };
  if (Date.now() - at > 24 * 3600000) throw Error("Plan is older than a day. Run the sweep and plan again.");
  const donePath = dir + "/applied.json", done = new Set<string>(existsSync(donePath) ? JSON.parse(readFileSync(donePath, "utf8")) : []);
  const batch = pickBatch(entries, { done, budget, technologyOnly, country, chosen });
  const roles = batch.reduce((n, e) => n + e.roles, 0);
  const [{ bytes }] = query<{ bytes: number }>("select pg_database_size(current_database()) bytes");
  // Measured on production, 21 December 2026: about 9 KB a role with its text, index entries and links.
  const projected = Number(bytes) + roles * 9000 + batch.length * 3000;
  console.log({ boards: batch.length, roles, left: entries.filter(e => !done.has(e.board) && (!chosen || chosen.has(e.board))).length - batch.length, bytes: Number(bytes), projected });
  if (catalogueIntake(projected) !== "open") throw Error("Batch needs verified capacity below the 440 MB intake limit. Check storage and --roles.");
  // Every new board shows at least one working application page first. The rest wait for a later run.
  const links = await checkLinks(dir, batch), tally: Record<string, number> = {};
  for (const e of batch) { const k = links[e.board]?.result ?? "unsure"; tally[k] = (tally[k] ?? 0) + 1; }
  console.log("application pages", tally, batch.filter((e) => links[e.board]?.result === "closed").map((e) => e.board).slice(0, 20));
  const ready = batch.filter((e) => links[e.board]?.result === "open");
  if (!commit) { for (const e of batch.slice(0, 25)) console.log(e.board, "|", e.name || e.company, "|", e.roles, JSON.stringify(e.countries), "|", e.sample[0].title, "@", e.sample[0].label); return; }
  const total = { added: 0, extended: 0, skipped: [] as { board: string; reason: string }[] };
  if (ready.length) await visitorsFirst(async () => {
    const part = ready;
    const hex = Buffer.from(JSON.stringify(part.map(({ provider, slug, company, name, locations, regions, total }) => ({ provider, slug, company, name: name || company, locations, regions, total })))).toString("hex");
    const [{ r }] = query<{ r: { added: string[]; extended: string[]; skipped: { board: string; reason: string }[] } }>(`select ezjobs.intake_boards(convert_from(decode('${hex}','hex'),'UTF8')::jsonb) r`);
    total.added += r.added.length; total.extended += r.extended.length; total.skipped.push(...r.skipped);
    for (const id of [...r.added, ...r.extended]) done.add(id);
    // The Job List and the map open on these employers.
    const technology = newTechnologyCompanies(part, r.added).map(company => "'" + company.replace(/'/g, "''") + "'");
    if (technology.length) query(`insert into ezjobs.tech_companies select id from ezjobs.companies where id in (${technology.join(",")}) on conflict do nothing returning company_id`);
    writeFileSync(donePath, JSON.stringify([...done]));
  });
  console.log(JSON.stringify(total, null, 1));
}

if (import.meta.main) {
  const [action, dir, ...args] = process.argv.slice(2);
  const i = args.indexOf("--roles");
  if (action === "plan" && dir) {
    const snapshot = inventory();
    for (const source of [dir, ...args]) await plan(source, snapshot);
  }
  else if (action === "apply" && dir && i >= 0 && Number(args[i + 1]) > 0) await apply(dir, Number(args[i + 1]), !args.includes("--any-sector"), args.includes("--apply"), args.includes("--country") ? args[args.indexOf("--country") + 1] : undefined,
    args.includes("--boards") ? new Set<string>(JSON.parse(readFileSync(args[args.indexOf("--boards") + 1], "utf8"))) : undefined);
  else throw Error("publish-boards.ts plan <dir> | apply <dir> --roles N [--any-sector] [--country GB] [--boards list.json] [--apply]");
}
