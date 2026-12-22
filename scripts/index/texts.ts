// The text behind each of the catalogue's own roles, so Cloudflare can write every role page from memory
// and a crawler never reaches the database. Each text is asked for once, in small batches, and kept with
// the index's private files. A slow or refused answer ends the reading. The next build carries on.
import { createHash } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";
import { clean, previewText } from "../../server/discovery.ts";
import { payInText, PAYS, SOUGHT, statesPay, textFlags, type Light } from "../../server/jobLight.ts";
import { boardPlaces, cities, COVERED, placesOf, states } from "../../server/jobPlaces.ts";
import { COUNTRIES } from "../../server/countries.ts";
import { hydrateRoleDetail } from "../../server/roleDetail.ts";
import type { PostingPlace } from "../../shared/jobPosting.ts";
import type { Stated } from "../../shared/jobIndex/codec.ts";
import { isOpenRole } from "../../src/lib/accessRules.ts";
import type { CatalogueRow, Feed } from "./build.ts";

/** A locked role keeps its preview and nothing else. Its advert's address is dropped as it arrives. */
export interface RoleText { at: number; text: string; flags: number; pay?: Light["pay"]; site?: string; /** Free roles only. */ url?: string; stated?: Stated }
export type Texts = Record<string, RoleText>;
export type Row = [id: string, url: string, reference: string, label: string, website: string | null, description: string];

const alone = boardPlaces([]), world = new Intl.DisplayNames(["en"], { type: "region" });
const country = (code: string) => COUNTRIES[code]?.name ?? world.of(code) ?? code;
const vague = /\b(?:remote|hybrid|region|area|county|north|south|east|west|central|greater|various|multiple|nationwide|national|offices?|home|field|any|all|other|sites?|campus|state|province|metro)\b/i;
/** "Betton, fr": the employer's own town, which is too small for the list of known places. */
function town(part: string) {
  const [first, ...rest] = part.split(",").map((p) => p.trim());
  if (!rest.length || rest.length > 2 || !/^\p{L}[\p{L}'’. -]{1,50}$/u.test(first) || vague.test(first)) return "";
  return first === first.toUpperCase() ? first.toLowerCase().replace(/(^|[\s'’-])\p{L}/gu, (c) => c.toUpperCase()) : first;
}
// Georgia is far more often the American state, so its name alone never means the country.
const nations = new Map(Object.entries(COUNTRIES).filter(([code]) => code !== "GE").flatMap(([code, c]) => [[c.name.toLowerCase(), code], [country(code).toLowerCase(), code], [(world.of(code) ?? code).toLowerCase(), code]]));
/** "Sydney, Australia" or "Pune, Maharashtra, India": a town and its country in the employer's own words. */
function written(part: string): PostingPlace | null {
  const all = part.split(",").map((p) => p.trim()), last = all.at(-1)!, short = /^[a-z]{2}$/.test(last) ? last.toUpperCase() : "";
  // Some systems write the country as a small code: "Tokyo, jp". One that is also an American state stays unclear.
  const code = nations.get(last.toLowerCase()) ?? (COUNTRIES[short] && !Object.values(states).includes(short) && !(short in states) ? short : undefined);
  if (!code || all.length > 3) return null;
  if (all.length === 1) return ["", "", code];
  if (all.length === 2 && nations.get(all[0].toLowerCase()) === code) return ["", "", code];
  const name = town(part), region = all.length === 3 ? all[1] : "";
  return name && !nations.has(name.toLowerCase()) && !vague.test(region) ? [name, region, code] : null;
}
/** The offices an advert names, or the countries it opens a remote role to. Nothing when either is unclear. */
export function statedPlaces(label: string, listed: string | null | undefined, workplace: string, text: string): Pick<Stated, "places" | "remote"> {
  const spots = placesOf(label, listed, alone), parts = label.split(/[;\n•·]/).map((p) => p.trim()).filter(Boolean), nowhere = { places: [] as PostingPlace[] };
  const known = (s: (typeof spots)[number], own = ""): PostingPlace => (s.city >= 0 ? [cities[s.country][s.city][1], s.region, s.country] : [own, s.region, s.country]);
  const inside = (s: (typeof spots)[number]) => COVERED.includes(s.country);
  if (!spots.length || spots.length > 10 || spots.length < parts.length || (workplace !== "Remote" && !spots.every(inside))) {
    // Europe and the United States have a reviewed list of places. Elsewhere each office must name its own country.
    if (workplace === "Remote" || !parts.length || label.length > 500) return nowhere;
    const offices = label.split(/[;\n•·]|\s\/\s/).map((p) => p.trim()).filter(Boolean).map((p) => { const at = placesOf(p, null, alone); return at.length === 1 && inside(at[0]) ? known(at[0]) : written(p); });
    return offices.length <= 10 && offices.every((p) => p !== null) ? { places: [...new Map(offices.map((p) => [p!.join("|"), p!])).values()] } : nowhere;
  }
  if (workplace === "Remote") {
    // A remote role with an office in its label may still expect people there, so only whole countries count.
    const sure = spots.every((s) => s.city < 0 && !s.region) && /\bremote\b/i.test(label + " " + text) && !/\bhybrid\b/i.test(label + " " + text);
    return sure ? { ...nowhere, remote: spots.map((s) => country(s.country)) } : nowhere;
  }
  return { places: spots.map((s) => known(s, spots.length === 1 && !s.region ? town(parts[0]) : "")) };
}

export function roleText([id, url, reference, label, website, description]: Row, row: CatalogueRow, now: number): RoleText | null {
  // The database sends at most this much. A cut advert is left to the site, which has all of it.
  if (!/^https:\/\//.test(url) || description.length >= 30000) return null;
  const full = clean(description).trim(), free = isOpenRole(id, row[2]), text = free ? full : previewText(full);
  if (!text) return null;
  const countries = [...new Set(placesOf(label, row[14], alone).map((p) => p.country))], pay = payInText(full, countries);
  return {
    at: Math.floor(now / 1000), text, flags: textFlags(full, countries) | SOUGHT | (pay || statesPay(full) ? PAYS : 0), ...(pay ? { pay } : {}), ...(website && /^https:\/\//.test(website) ? { site: website } : {}),
    ...(free ? { url, stated: { ...statedPlaces(label, row[14], row[5], full), ...(reference ? { reference } : {}) } } : {}),
  };
}

/** A catalogue id ends with this, made from the board as the catalogue spells it and the employer's own number. */
export const fingerprint = (board: string, advert: string) => createHash("sha256").update(board + ":" + advert).digest("hex").slice(0, 24);
export const ending = (id: string) => /-([0-9a-f]{24})$/.exec(id)?.[1];
/** Catalogue roles whose text the daily read of their own board already brought. */
export function coveredBy(feeds: Map<string, Feed>, registered: Set<string>, rows: CatalogueRow[]) {
  const boards = new Map([...registered].map((b) => [b.toLowerCase(), b])), ids = new Map(rows.map((r) => [ending(r[0]), r[0]])), out = new Set<string>();
  for (const [board, feed] of feeds) {
    const source = boards.get(board.toLowerCase());
    if (source) for (const l of feed.lights) { const id = l.long ? ids.get(fingerprint(source, l.id)) : undefined; if (id) out.add(id); }
  }
  return out;
}

const REREAD = 7 * 86400;
/** The roles whose text is missing or old: free ones first, because their whole advert is on the page. A role that
 *  became free still has only the preview kept while it was locked, so it is read again. */
export function wanted(kept: Texts, rows: CatalogueRow[], covered: Set<string>, now: number) {
  const due = rows.filter((r) => { const have = kept[r[0]], free = isOpenRole(r[0], r[2]); return have ? free && (!have.url || have.at < now / 1000 - REREAD) : free || !covered.has(r[0]); });
  const turn = (r: CatalogueRow) => { const have = kept[r[0]]; return isOpenRole(r[0], r[2]) ? (!have ? 0 : have.url ? 3 : 1) : 2; };
  return due.sort((a, b) => turn(a) - turn(b) || Date.parse(b[6]) - Date.parse(a[6]));
}

/** SmartRecruiters lists jobs without their text, and the database has no room for all of it. Read the advert from
 *  the employer's own feed, only when its number, title and date still match. Null means the feed asked for a rest. */
export async function employerText([, url, reference]: Row, row: CatalogueRow): Promise<string | null> {
  let limited = false;
  const role = await hydrateRoleDetail({ title: row[1], published_at: row[6], source_url: url, source_job_id: reference, source_board: url.split("/")[3] }, { onRateLimit: () => { limited = true; } });
  return limited ? null : typeof role?.description === "string" ? role.description : "";
}

export async function readTexts(kept: Texts, rows: CatalogueRow[], covered: Set<string>, ask: (ids: string[]) => Promise<Row[]>, { batches = 60, size = 100, pause = 1500, slow = 3500, now = Date.now(), fill = employerText, minutes = 10, together = 4 } = {}) {
  const byId = new Map(rows.map((r) => [r[0], r])), texts: Texts = Object.fromEntries(Object.entries(kept).filter(([id]) => byId.has(id))), due = wanted(texts, rows, covered, now);
  const blank: [Row, CatalogueRow][] = [];
  let read = 0, stopped = "", filled = 0, rest = false;
  for (let n = 0; n < batches && n * size < due.length && !stopped; n++) {
    if (n) await delay(pause);
    const started = Date.now();
    try {
      for (const row of await ask(due.slice(n * size, (n + 1) * size).map((r) => r[0]))) {
        const known = byId.get(row[0]);
        if (known && !row[5]?.trim() && row[1].startsWith("https://jobs.smartrecruiters.com/")) { blank.push([row, known]); continue; }
        const text = known && roleText(row, known, now);
        if (text) { texts[row[0]] = text; read++; }
        // The site writes a free role it cannot copy whole, so an old preview must not stand in for it.
        else if (known && isOpenRole(known[0], known[2])) delete texts[row[0]];
      }
      if (Date.now() - started > slow) stopped = "slow answer";
    } catch (error) { stopped = (error as Error).message.slice(0, 80); }
  }
  const until = Date.now() + minutes * 60000;
  for (let n = 0; n < blank.length && !rest && Date.now() < until; n += together) {
    if (n) await delay(Math.min(pause, 1000));
    await Promise.all(blank.slice(n, n + together).map(async ([row, known]) => {
      const found = await fill(row, known);
      if (found === null) rest = true;
      const text = found && found.trim().length >= 200 ? roleText([row[0], row[1], row[2], row[3], row[4], found], known, now) : null;
      if (text) { texts[row[0]] = text; read++; filled++; }
      else if (isOpenRole(known[0], known[2]) && !texts[row[0]]?.url) delete texts[row[0]];
    }));
  }
  return { texts, read, filled, left: due.length - read, stopped: stopped || (rest ? "employer feed asked for a rest" : "") };
}
