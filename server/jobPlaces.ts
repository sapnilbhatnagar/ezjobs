// Which cities and countries an employer's location label names, for the job index.
// A place is used only when the label, the feed's own country field or the rest of the employer's
// board makes it certain. A role with no certain place is left out rather than misplaced.
import { readFileSync } from "node:fs";
import { COUNTRIES } from "./countries.ts";
import { boardEvidence, placeCountry, TARGETS, type Evidence } from "./placeCountry.ts";

type City = [slug: string, name: string, region: string, people: number, lat: number, lng: number, also: string[]];
const data = JSON.parse(readFileSync(new URL("../shared/jobIndex/gazetteer.json", import.meta.url), "utf8")) as
  { regions: Record<string, string>; cities: Record<string, City[]>; elsewhere: Record<string, [people: number, country: string]> };
/** Larger towns in the rest of the world, read only when the reviewed list above finds nothing. */
const wider = JSON.parse(readFileSync(new URL("../shared/jobIndex/gazetteer-world.json", import.meta.url), "utf8")) as Record<string, City[]>;
export const cities: Record<string, City[]> = { ...wider, ...data.cities };
export const states = data.regions;
/** The countries read first and in most detail: the founder's five priority markets, then the rest of Europe. */
export const COVERED: readonly string[] = ["GB", "IE", "DE", "NL", "US", ...TARGETS.filter((c) => !["GB", "IE", "DE", "NL"].includes(c))];
const covered = new Set(COVERED);

export const fold = (text: string) => text.replace(/ß/g, "ss").replace(/[øØ]/g, "o").replace(/[łŁ]/g, "l").replace(/[æÆ]/g, "ae")
  .normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
const byName = new Map<string, [country: string, index: number][]>();
for (const country of COVERED)
  cities[country].forEach(([, name, , , , , also], i) => {
    for (const n of new Set([fold(name), ...also])) {
      const at = byName.get(n);
      if (at) at.push([country, i]); else byName.set(n, [[country, i]]);
    }
  });

const countryNames = new Map<string, string>();
const world = new Intl.DisplayNames(["en"], { type: "region", fallback: "none" });
for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  const name = world.of(a + b);
  // Retired codes share a name with their successor ("FX" is also "France"), so a code with known towns wins.
  if (name && !["EU", "UN", "ZZ", "XA", "XB", "QO", "EZ", "UK"].includes(a + b) && (cities[a + b] || !countryNames.has(fold(name)))) countryNames.set(fold(name), a + b);
}
for (const [code, names] of Object.entries({
  GB: "uk|u.k.|gb|gbr|great britain|britain|england|scotland|wales|northern ireland|united kingdom (uk)|vereinigtes konigreich|royaume-uni|verenigd koninkrijk",
  US: "us|u.s.|usa|u.s.a.|united states of america|the united states|america|vereinigte staaten|etats-unis",
  DE: "deutschland|deu|ger|allemagne|duitsland|alemania|deutschlandweit|bundesweit", IE: "irl|republic of ireland|eire|irland|irlande|ireland (republic)",
  NL: "nederland|nld|the netherlands|holland|niederlande|pays-bas", FR: "fra|frankreich|frankrijk|francia", ES: "esp|espana|spanien|spanje|espagne",
  IT: "ita|italia|italien", PT: "prt", CH: "che|schweiz|suisse|svizzera|zwitserland", AT: "aut|osterreich|oostenrijk|autriche", BE: "bel|belgie|belgique|belgien",
  PL: "pol|polska|polen|pologne", SE: "swe|sverige|schweden", DK: "dnk|danmark|danemark", NO: "nor|norge|norwegen", FI: "fin|suomi|finnland",
  CZ: "cze|czech republic|cesko|ceska republika|tschechien", RO: "rou|rumanien", HU: "hun|magyarorszag|ungarn", GR: "grc|griechenland", LU: "lux", BG: "bgr", SK: "svk", SI: "svn", HR: "hrv|kroatien", EE: "est", LV: "lva", LT: "ltu", CY: "cyp", MT: "mlt",
  IN: "ind", CA: "can", AU: "aus", AE: "uae|dubai", SG: "sgp",
})) for (const name of names.split("|")) countryNames.set(name, code);
for (const [code, names] of Object.entries({
  BR: "brasil|bra", KR: "korea|republic of korea|kor", TR: "turkey|tur", HK: "hong kong|hong kong sar|hkg", MO: "macau|macao", VN: "viet nam|vnm", MX: "mex", JP: "jpn", PH: "phl|the philippines", NZ: "nzl", ZA: "zaf|rsa", IL: "isr", CN: "chn|mainland china",
  AR: "arg", CO: "col", CL: "chl", PE: "per", CR: "cri", NG: "nga", KE: "ken", EG: "egy", PK: "pak", ID: "idn", MY: "mys", TH: "tha", TW: "twn", SA: "ksa|sau", CI: "ivory coast|cote d'ivoire", UA: "ukr", RS: "srb", AE: "united arab emirates (uae)|are",
})) for (const name of names.split("|")) countryNames.set(name, code);
const stateNames = new Map(Object.entries(data.regions).map(([code, name]) => [fold(name), code]));
stateNames.set("washington state", "WA").set("new york state", "NY").delete("georgia");

const cityState = new Set(["SG", "HK", "AE"]), widerByName = new Map<string, [country: string, index: number][]>();
for (const [country, list] of Object.entries(wider))
  list.forEach(([, name, , , , , also], i) => {
    for (const n of new Set([fold(name), ...also])) {
      // "Panama" and "Kuwait" mean the country.
      if (countryNames.has(n) && !cityState.has(country)) continue;
      const at = widerByName.get(n);
      if (at) at.push([country, i]); else widerByName.set(n, [[country, i]]);
    }
  });
/** Provinces by their short codes, several of which are also American states. */
const provinces: Record<string, string[]> = { CA: ["ON", "QC", "BC", "AB", "MB", "SK", "NS", "NB", "NL"], AU: ["NSW", "VIC", "QLD", "WA", "SA", "ACT", "TAS"] };

const NOISE = /\b(?:(?:fully |100% )?remote|hybrid|on[ -]?site|office|offices|hq|headquarters?|home ?office|home[ -]?based|work from home|wfh|vor ort|metropolitan|metro|greater|area|region|flexible|flex|full[ -]?time|based|in|within|anywhere|any|city of|nationwide|national|location|locations|campus|field|virtual|thuiswerken|mobiles arbeiten|us time ?zones?)\b/g;
const tidy = (field: string) => fold(field).replace(NOISE, " ").replace(/^[\s,.:;/–-]+|[\s,:;/–-]+$/g, "").replace(/\s+/g, " ").trim();
const VAGUE = /\b(?:excluding|except|outside|worldwide|global(?:ly)?|international|emea|apac|latam|americas|europe|european union|eu|dach|nordics|benelux|multiple (?:cities|locations)|various|cet|gmt)\b/i;
const NEGATED = /\b(?:excluding|except|outside of|not (?:in|available|open))\b/i;

export type Spot = { country: string; /** Position in that country's list, or -1 for the whole country. */ city: number; /** US state, when known. */ region: string };
const key = (s: Spot) => s.country + ":" + s.city + ":" + (s.city < 0 ? s.region : "");

/** The largest candidate, when nothing else sharing the name comes close. */
function dominant(list: [string, number][], rival = 0, times = 3): [string, number] | null {
  const sorted = [...list].sort((a, b) => cities[b[0]][b[1]][3] - cities[a[0]][a[1]][3]);
  const people = sorted.length ? cities[sorted[0][0]][sorted[0][1]][3] : 0;
  const next = Math.max(rival, sorted[1] ? cities[sorted[1][0]][sorted[1][1]][3] : 0);
  return people && people >= next * times ? sorted[0] : null;
}

function part(text: string, stated: string | null, evidence: Evidence & { us: boolean }): Spot[] {
  const plain = text.replace(/\bnew[ -]+(?:south[ -]+wales|england)\b/gi, "elsewhere").replace(/\bD\.\s?C\b\.?/g, "DC");
  // "US-TX-Austin" and "Austin TX" use other separators than a comma.
  let fields = plain.split(/\s*[,()|:]\s*|\s+[-–]\s+/).map((f) => f.trim()).filter(Boolean);
  fields = fields.flatMap((f) => {
    if (byName.has(tidy(f))) return [f];
    const coded = f.split(/\s*[-_]\s*/);
    if (coded.length > 1 && coded.some((c) => /^[A-Z]{2,3}$/.test(c) && (countryNames.has(c.toLowerCase()) || c in states || covered.has(c)))) return coded;
    const spaced = /^(.+?)\s+([A-Z]{2})(?:\s+\d{5})?$/.exec(f);
    return spaced && (spaced[2] in states || spaced[2] === "UK") && byName.has(tidy(spaced[1])) ? [spaced[1], spaced[2]] : [f];
  });
  const countries = new Set<string>(), regions = new Set<string>(), codes = new Set<string>(), named: string[] = [];
  let foreign = false;
  for (const f of fields) {
    const t = tidy(f), upper = f.trim();
    if (!t) continue;
    if (/^[A-Z]{2}$/.test(upper) && upper !== "UK" && upper !== "US") {
      // Two capitals can be a country, a US state or both. The city decides below.
      if (upper in states) regions.add(upper);
      if (covered.has(upper)) codes.add(upper);
      else if (!(upper in states) && world.of(upper)) foreign = true;
      continue;
    }
    const country = countryNames.get(t);
    if (country && !(byName.has(t) && country !== "LU")) {
      if (covered.has(country)) countries.add(country); else if (!(t === "georgia" && (stated === "US" || evidence.us))) foreign = true;
      if (country === "LU") named.push(t);
      continue;
    }
    const state = stateNames.get(t);
    if (state && !(t === "new york" || t === "washington")) { regions.add(state); continue; }
    if (byName.has(t)) { named.push(t); continue; }
    if (state) { regions.add(state); continue; }
    // "London UK", "Remote Germany": the country sits inside the field.
    const inside = Object.entries(COUNTRIES).filter(([, c]) => c.words.test(f)).map(([code]) => code);
    for (const code of inside) if (covered.has(code)) countries.add(code); else foreign = true;
    if (inside.length === 1 && covered.has(inside[0])) {
      const rest = tidy(f.replace(COUNTRIES[inside[0]].words, " "));
      if (byName.has(rest)) named.push(rest);
    }
  }
  if (!countries.size && foreign) return [];
  // "Winterthur, Zurich, CH" is a town in its region. Three or more names are a list.
  const last = fields.at(-1)?.trim() ?? "";
  if (named.length === 2 && (countryNames.has(tidy(last)) || covered.has(last) || /^\d[\d -]{3,9}$/.test(last))) named.pop();
  const spots: Spot[] = [];
  for (const name of named) {
    const all = byName.get(name)!;
    let pick: [string, number] | null = null;
    if (countries.size) {
      const near = all.filter(([c, i]) => countries.has(c) && (c !== "US" || !regions.size || regions.has(cities[c][i][2])));
      pick = regions.size && countries.has("US") ? dominant(near, 0, 1) : dominant(near);
    } else if (regions.size || codes.size) {
      const local = all.filter(([c, i]) => c === "US" && regions.has(cities[c][i][2]));
      const coded = all.filter(([c]) => codes.has(c));
      // "Berlin, DE" is Germany and "Wilmington, DE" is Delaware.
      pick = stated && stated !== "US" && coded.length ? dominant(coded) : dominant([...local, ...coded], 0, 1);
    } else if (stated) pick = dominant(all.filter(([c]) => c === stated));
    else {
      const near = all.filter(([c]) => (c === "US" ? evidence.us : evidence.explicit.has(c)));
      const [people, where] = data.elsewhere[name] ?? [0, ""];
      // American offices alone do not settle "Melbourne" or "Vancouver", which more often mean Australia and Canada.
      const larger = near[0]?.[0] === "US" && ["AU", "CA", "NZ"].includes(where) && people >= 3 * Math.max(...near.map(([c, i]) => cities[c][i][3]));
      if (near.length && new Set(near.map(([c]) => c)).size === 1) pick = dominant(near, larger || evidence.abroad.has(where) ? people : 0);
      else {
        // The reviewed European list knows which bare names mean one city on an employer's board.
        const settled = placeCountry(name);
        pick = settled ? dominant(all.filter(([c]) => c === settled)) : dominant(all, people);
        if (pick && cities[pick[0]][pick[1]][3] < 90000 && !settled) pick = null;
      }
    }
    if (pick) spots.push({ country: pick[0], city: pick[1], region: pick[0] === "US" ? cities.US[pick[1]][2] : "" });
  }
  if (spots.length) return spots;
  if (countries.size) return [...countries].map((country) => ({ country, city: -1, region: country === "US" && regions.size === 1 ? [...regions][0] : "" }));
  if (regions.size && (stated === "US" || (!stated && [...regions].some((r) => !codes.has(r)) && (evidence.us || fields.length > 1 || named.length === 0)))) {
    // A bare "CA" or "IN" may also be Canada or India, so it needs support from the board.
    const spelled = fields.some((f) => stateNames.has(tidy(f)));
    if (stated === "US" || spelled || evidence.us) return [{ country: "US", city: -1, region: regions.size === 1 ? [...regions][0] : "" }];
  }
  if (codes.size === 1 && !regions.size) return [{ country: [...codes][0], city: -1, region: "" }];
  return stated && covered.has(stated) && !VAGUE.test(text) ? [{ country: stated, city: -1, region: "" }] : [];
}

/** A place outside Europe and the United States. Asked only when the reviewed list has no answer. */
function partElsewhere(text: string, stated: string | null, evidence: Evidence): Spot[] {
  const fields = text.replace(/\bnew[ -]+south[ -]+wales\b/gi, "NSW").split(/\s*[,()|:]\s*|\s+[-–]\s+/).map((f) => f.trim()).filter(Boolean), countries = new Set<string>(), hints = new Set<string>(), named: string[] = [];
  let american = false;
  for (const f of fields) {
    const t = tidy(f), code = f.toUpperCase();
    if (!t) continue;
    if (/^[A-Z]{2,3}$/.test(f)) {
      const own = Object.entries(provinces).filter(([, list]) => list.includes(code)).map(([c]) => c);
      for (const c of own) hints.add(c);
      if (code.length === 2 && wider[code]) hints.add(code);
      if (code in states && !own.length && !wider[code]) american = true;
      if (own.length || code.length === 2) continue;
    }
    // Georgia is far more often the American state.
    const country = t === "georgia" ? undefined : countryNames.get(t) ?? Object.entries(COUNTRIES).find(([c, x]) => c !== "GE" && !/\bnew mexico\b/i.test(f) && x.words.test(f) && !widerByName.has(t))?.[0];
    if (country) { if (covered.has(country)) return []; countries.add(country); if (widerByName.has(t)) named.push(t); else { const rest = tidy(f.replace(COUNTRIES[country]?.words ?? /$^/, " ")); if (rest !== t && widerByName.has(rest)) named.push(rest); } continue; }
    if (stateNames.has(t) && !widerByName.has(t)) return [];
    if (widerByName.has(t)) named.push(t);
  }
  const spots: Spot[] = [];
  // "Montréal, Québec" is one city in its province.
  for (const name of named.some((n) => n !== "quebec") ? named.filter((n) => n !== "quebec") : named) {
    const all = widerByName.get(name)!, sure = (list: [string, number][]) => dominant(list, 0, 2);
    let pick: [string, number] | null = null;
    if (countries.size) pick = sure(all.filter(([c]) => countries.has(c)));
    else if (stated) pick = sure(all.filter(([c]) => c === stated));
    else if (all.some(([c]) => hints.has(c))) pick = sure(all.filter(([c]) => hints.has(c)));
    else if (!american) {
      // On its own, only a city known everywhere: "Toronto", "Bangalore", "Melbourne". Florida has a Melbourne too.
      const rival = Math.max(0, ...(byName.get(name) ?? []).map(([c, i]) => cities[c][i][3]));
      pick = (rival ? null : sure(all.filter(([c]) => evidence.abroad.has(c)))) ?? dominant(all);
      if (pick && !(rival === 0 && evidence.abroad.has(pick[0])) && cities[pick[0]][pick[1]][3] < Math.max(400000, rival * 20)) pick = null;
    }
    if (pick) spots.push({ country: pick[0], city: pick[1], region: "" });
  }
  // "Bangalore, Karnataka" and "Mexico City, Mexico" name one place. Three or more names are a list.
  if (spots.length) return spots.length === 2 && fields.length <= 3 && spots[0].country === spots[1].country ? spots.slice(0, 1) : spots;
  if (countries.size) return [...countries].map((country) => ({ country, city: -1, region: "" }));
  return stated && !covered.has(stated) && world.of(stated) && !american && !named.length && !VAGUE.test(text) ? [{ country: stated, city: -1, region: "" }] : [];
}

export type Board = Evidence & { us: boolean };
export function boardPlaces(labels: string[]): Board {
  const e = boardEvidence(labels);
  return { ...e, us: e.abroad.has("US") };
}
/** Every certain place a label names, in the employer's order. Empty when none is certain. */
export function placesOf(label: string | null | undefined, stated: string | null | undefined, board: Board): Spot[] {
  const country = stated && /^[A-Z]{2}$/.test(stated) ? stated : null;
  if (!label?.trim()) return country && world.of(country) ? [{ country, city: -1, region: "" }] : [];
  if (label.length > 500 || NEGATED.test(label)) return [];
  const found = new Map<string, Spot>();
  const parts = label.split(/[;\n•·]|\s*\/\s*|\s+(?:or|oder|and|und|&|ou)\s+/i).map((p) => p.trim()).filter(Boolean);
  for (const [i, p] of parts.entries()) {
    const own = i === 0 || parts.length === 1 ? country : null, near = part(p, own, board);
    for (const s of near.length ? near : partElsewhere(p, own, board)) if (found.size < 12) found.set(key(s), s);
  }
  // "Reading & Leeds" and "Bosnia and Herzegovina" are both safe: an unknown half adds nothing.
  const all = [...found.values()];
  // A country beside one of its own cities adds nothing.
  return all.filter((s) => s.city >= 0 || !all.some((o) => o.city >= 0 && o.country === s.country));
}
