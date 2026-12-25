// Which cities and countries an employer's location label names, for the job index.
// A place is used only when the label, the feed's own country field or the rest of the employer's
// board makes it certain. A role with no certain place is left out rather than misplaced.
import { readFileSync } from "node:fs";
import { COUNTRIES } from "./countries.ts";
import { boardEvidence, placeCountry, SHARED, TARGETS, type Evidence } from "./placeCountry.ts";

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
/** Codes without a country of their own today: withdrawn ones, groups of countries, and islands another code includes. */
const NO_COUNTRY = new Set("AC AN BU CP CQ CS DD DG DY EA EU EZ FX HV IC NH QO RH SU TA TP UK UN VD XA XB YD YU ZR ZZ".split(" "));
export const isCountry = (code: string) => /^[A-Z]{2}$/.test(code) && !NO_COUNTRY.has(code) && !!world.of(code);
for (const a of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") for (const b of "ABCDEFGHIJKLMNOPQRSTUVWXYZ") {
  if (isCountry(a + b)) countryNames.set(fold(world.of(a + b)!), a + b);
}
for (const [code, names] of Object.entries({
  GB: "uk|u.k.|gb|gbr|great britain|britain|england|scotland|wales|northern ireland|united kingdom (uk)|vereinigtes konigreich|royaume-uni|verenigd koninkrijk",
  US: "us|u.s.|usa|u.s.a.|united states of america|the united states|america|vereinigte staaten|etats-unis",
  DE: "deutschland|deu|ger|allemagne|duitsland|alemania|deutschlandweit|bundesweit", IE: "irl|republic of ireland|eire|irland|irlande|ireland (republic)",
  NL: "nederland|nld|the netherlands|holland|niederlande|pays-bas", FR: "fra|frankreich|frankrijk|francia", ES: "esp|espana|spanien|spanje|espagne|canary islands",
  IT: "ita|italia|italien", PT: "prt", CH: "che|schweiz|suisse|svizzera|zwitserland", AT: "aut|osterreich|oostenrijk|autriche", BE: "bel|belgie|belgique|belgien",
  PL: "pol|polska|polen|pologne", SE: "swe|sverige|schweden", DK: "dnk|danmark|danemark", NO: "nor|norge|norwegen", FI: "fin|suomi|finnland",
  CZ: "cze|czech republic|cesko|ceska republika|tschechien", RO: "rou|rumanien", HU: "hun|magyarorszag|ungarn", GR: "grc|griechenland", LU: "lux", BG: "bgr", SK: "svk", SI: "svn", HR: "hrv|kroatien", EE: "est", LV: "lva", LT: "ltu", CY: "cyp", MT: "mlt",
  IN: "ind", CA: "can", AU: "aus", AE: "uae|dubai", SG: "sgp",
})) for (const name of names.split("|")) countryNames.set(name, code);
for (const [code, names] of Object.entries({
  BR: "brasil|bra", KR: "korea|republic of korea|kor", TR: "turkey|tur", HK: "hong kong|hong kong sar|hkg", MO: "macau|macao", VN: "viet nam|vnm", MX: "mex", JP: "jpn", PH: "phl|the philippines", NZ: "nzl", ZA: "zaf|rsa", IL: "isr", CN: "chn|mainland china",
  AR: "arg", CO: "col", CL: "chl", PE: "per", CR: "cri", NG: "nga", KE: "ken", EG: "egy", PK: "pak", ID: "idn", MY: "mys", TH: "tha", TW: "twn", SA: "ksa|sau", CI: "ivory coast|cote d'ivoire", UA: "ukr", RS: "srb", AE: "united arab emirates (uae)|are", SH: "saint helena|ascension island|tristan da cunha", IO: "diego garcia",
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
/** Provinces by their short codes, many of which are also American states or other countries. */
const provinces = Object.entries({
  CA: "ON QC BC AB MB SK NS NB NL PE NT NU YT", AU: "NSW VIC QLD WA SA ACT TAS", MX: "BC NL QR", ZA: "EC FS GP KZN LP MP NC NW WC",
  BR: "AC AL AM AP BA CE DF ES GO MA MG MS MT PA PB PE PI PR RJ RN RO RR RS SC SE SP TO", IN: "AP AR AS BR CG CH DL GA GJ HP HR JH JK KA KL MH ML MN MP MZ NL OD OR PB RJ TG TN TS UK UP WB",
}).map(([country, codes]) => [country, new Set(codes.split(" "))] as const);
const withProvince = (code: string) => provinces.filter(([, codes]) => codes.has(code)).map(([country]) => country);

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

/** "Austin, TX (Hybrid)" by its parts. "US-TX-Austin" and "Austin TX" use other separators than a comma. */
const fieldsOf = (text: string) => text.split(/\s*[,()|:]\s*|\s+[-–]\s+/).map((f) => f.trim()).filter(Boolean).flatMap((f) => {
  if (byName.has(tidy(f))) return [f];
  const coded = f.split(/\s*[-_]\s*/);
  if (coded.length > 1 && coded.some((c) => /^[A-Z]{2,3}$/.test(c) && (countryNames.has(c.toLowerCase()) || c in states || covered.has(c)))) return coded;
  const zip = /^([A-Z]{2})\.?\s+\d{5}(?:-\d{4})?$/.exec(f), spaced = /^(.+?)\s+([A-Z]{2})(?:\s+\d{5})?$/.exec(f);
  if (zip && zip[1] in states) return [zip[1]];
  return spaced && (spaced[2] in states || spaced[2] === "UK") && byName.has(tidy(spaced[1])) ? [spaced[1], spaced[2]] : [f];
});
const isCode = (field: string) => /^[A-Z\d]{1,3}$/.test(field);
/** The town and the codes a label ends with, leaving out a postcode. */
function ending(fields: string[]) {
  let end = fields.length;
  while (end > 1 && /\d/.test(fields[end - 1])) end--;
  let start = end;
  while (start && isCode(fields[start - 1])) start--;
  const town = start ? tidy(fields[start - 1]) : "";
  return { before: fields.slice(0, start), town, codes: fields.slice(start, end), homes: [...(byName.get(town) ?? []), ...(widerByName.get(town) ?? [])] };
}
/** Small American towns that share their name with a city in the country their state's code also stands for. */
const AMERICAN = new Set(["salem IN", "carthage TN", "granada CO", "san luis CO", "la plata CO"]);
/** The country a town's own codes name. "Stuttgart, BW, DE" and "Chennai, TN, IN, 600001" end with it, and the codes before
 *  it are regions, whatever else they stand for. "Pune, IN" is India, where "Fort Wayne, IN" stays with the American states.
 *  "Philadelphia, PA, NJ, DE" and "Berlin, DE, AT" are lists, which the town itself tells. */
function codedCountry(fields: string[]): string | null {
  const { before, town, codes, homes } = ending(fields), country = codes.at(-1) ?? "", regions = codes.slice(0, -1);
  // Codes further forward mean several places in a row, but "DE - Falkensee, DE" says one country twice.
  if (!town || !isCountry(country) || country === "US" || regions.includes("US") || before.some((f, i) => /^[A-Z]{2}$/.test(f) && (i || f !== country))) return null;
  if (countryNames.has(town)) return regions.length && countryNames.get(town) === country ? country : null;
  const lies = (c: string) => homes.some(([h]) => h === c), here = lies(country);
  if (before[0] === country || (regions.length && regions.every((r) => withProvince(r).includes(country)) && !regions.every((r) => r in states))) return country;
  if (codes.every((c) => c in states)) return here && !AMERICAN.has(town + " " + country) && !homes.some(([c, i]) => c === "US" && codes.includes(cities.US[i][2])) ? country : null;
  return here || (regions.length && !regions.some((r) => covered.has(r) || lies(r))) ? country : null;
}

function part(text: string, stated: string | null, evidence: Board): Spot[] {
  const plain = text.replace(/\bnew[ -]+(?:south[ -]+wales|england)\b/gi, "elsewhere").replace(/\bD\.\s?C\b\.?/g, "DC");
  const fields = fieldsOf(plain), countries = new Set<string>(), regions = new Set<string>(), codes = new Set<string>(), named: string[] = [], own = codedCountry(fields);
  if (own && !covered.has(own)) return [];
  if (own) countries.add(own);
  let foreign = false;
  for (const [i, f] of fields.entries()) {
    const t = tidy(f), upper = f.trim();
    // "IN" is Indiana or India here and never the word.
    if ((own && isCode(upper)) || (!t && upper !== "IN")) continue;
    // An explicit province is stronger than the most populous namesake abroad.
    if (/^(?:on|qc|ab|bc)$/.test(t) && i > 0 && widerByName.get(tidy(fields[i - 1]))?.some(([c]) => c === "CA")) {
      foreign = true;
      continue;
    }
    if (/^[A-Z]{2}$/.test(upper) && upper !== "UK" && upper !== "US") {
      // Two capitals can be a country, a US state or both. The city decides below.
      if (upper in states) regions.add(upper);
      if (covered.has(upper)) codes.add(upper);
      else if (!(upper in states) && isCountry(upper)) foreign = true;
      continue;
    }
    const country = countryNames.get(t), after = fields[i + 1] ?? "";
    // "Toronto, Ontario" is the province and "Rancho Cucamonga, Ontario, CA" the Californian city.
    if (t === "ontario" && !/^cal/i.test(after) && (i ? after !== "CA" || !byName.get(tidy(fields[i - 1]))?.some(([c, n]) => c === "US" && cities.US[n][2] === "CA") : after !== "CA" && evidence.abroad.has("CA"))) { foreign = true; continue; }
    // "Malta, NY" and "Lebanon, IN" are American towns. "India, IN" is India.
    if (country && country !== "US" && after in states && after !== country && !byName.get(t)?.some(([c, n]) => c === "US" && cities.US[n][2] === after) && (!isCountry(after) || stated === "US" || (evidence.us && !evidence.abroad.has(after) && !evidence.explicit.has(after)))) continue;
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
  if (named.length === 2 && codes.size < 2 && (countryNames.has(tidy(last)) || covered.has(last) || /^\d[\d -]{3,9}$/.test(last))) named.pop();
  const spots: Spot[] = [];
  for (const name of named) {
    const all = byName.get(name)!;
    let pick: [string, number] | null = null;
    if (countries.size) {
      const near = all.filter(([c, i]) => countries.has(c) && (c !== "US" || !regions.size || regions.has(cities[c][i][2])));
      pick = regions.size && countries.has("US") ? dominant(near, 0, 1) : dominant(near);
    } else if (regions.size || codes.size) {
      // "Richmond, CA" is in Canada when the feed says so.
      const local = stated && stated !== "US" && regions.has(stated) ? [] : all.filter(([c, i]) => c === "US" && regions.has(cities[c][i][2]));
      const coded = all.filter(([c]) => codes.has(c));
      // "Berlin, DE" is Germany and "Wilmington, DE" is Delaware.
      pick = stated && stated !== "US" && coded.length ? dominant(coded) : dominant([...local, ...coded], 0, 1);
    } else if (stated) pick = dominant(all.filter(([c]) => c === stated));
    else {
      // Countries the board names come first, then those its best known cities point to.
      const strong = all.filter(([c]) => (c === "US" ? evidence.us : evidence.explicit.has(c)));
      const near = strong.length ? strong : all.filter(([c]) => evidence.likely.has(c)), size = (list: [string, number][]) => Math.max(0, ...list.map(([c, i]) => cities[c][i][3]));
      const [people, where] = data.elsewhere[name] ?? [0, ""], american = near.every(([c]) => c === "US") ? size(near) : 0, abroad = Math.max(people, size(all.filter(([c]) => c !== "US")));
      // American offices alone do not settle "Melbourne" or "Vancouver", which more often mean Australia and Canada,
      // nor "Manchester" and "Naples", whose American namesakes are far smaller.
      const larger = american > 0 && ((["AU", "CA", "NZ"].includes(where) && people >= 3 * american) || (abroad >= 4 * american && (american < 100000 || name in SHARED)));
      // The reviewed European list knows which bare names mean one city on an employer's board. "Berlin" and "Paris" stay
      // there when every other office is in America.
      const settled = placeCountry(name), one = new Set(near.map(([c]) => c)).size === 1;
      const hinted = all.filter(([c]) => c !== "US" && evidence.likely.has(c));
      // A bare "Boston" is the American one, even on a British board.
      const dwarfed = near.length > 0 && !american && !settled && size(all.filter(([c]) => c === "US")) >= 10 * size(near);
      if (one && larger && !settled && (strong.length || hinted.length)) pick = dominant(hinted);
      else if (one && !larger && !dwarfed && !(settled && (american || settled === near[0][0]))) pick = dominant(near, evidence.abroad.has(where) || (!strong.length && evidence.likely.has(where)) ? people : 0);
      else {
        pick = settled ? dominant(all.filter(([c]) => c === settled)) : dominant(all, people);
        if (pick && cities[pick[0]][pick[1]][3] < 90000 && !settled) pick = null;
      }
    }
    if (pick) spots.push({ country: pick[0], city: pick[1], region: pick[0] === "US" ? cities.US[pick[1]][2] : "" });
  }
  if (spots.length) return spots;
  if (countries.size) return [...countries].map((country) => ({ country, city: -1, region: country === "US" && regions.size === 1 ? [...regions][0] : "" }));
  if (regions.size && (stated === "US" || (!stated && [...regions].some((r) => !codes.has(r)) && (evidence.us || fields.length > 1 || named.length === 0)))) {
    // A bare "CA" or "IN" may also be Canada or India, so it needs support from the board. "NH" and "TX" do not.
    const spelled = fields.some((f) => stateNames.has(tidy(f))) || [...regions].some((r) => !isCountry(r) && !withProvince(r).length);
    if (stated === "US" || spelled || evidence.us) return [{ country: "US", city: -1, region: regions.size === 1 ? [...regions][0] : "" }];
  }
  // "Saskatoon, SK" and "Gurugram, HR" are not in Slovakia and Croatia. The wider list knows them, or the rest of the board does.
  const { homes } = ending(fields), abroad = [...codes].flatMap(withProvince);
  if (abroad.some((c) => homes.some(([h]) => h === c) || (evidence.abroad.has(c) && ![...codes].some((x) => evidence.explicit.has(x))))) return [];
  // A small town's "DE" is Germany on a board that hires there and names no American place.
  if (codes.size === 1 && (!regions.size || (!stated && !evidence.us && evidence.explicit.has([...codes][0])))) return [{ country: [...codes][0], city: -1, region: "" }];
  return stated && covered.has(stated) && !VAGUE.test(text) ? [{ country: stated, city: -1, region: "" }] : [];
}

/** A place outside Europe and the United States. Asked only when the reviewed list has no answer. */
function partElsewhere(text: string, stated: string | null, evidence: Board): Spot[] {
  const fields = fieldsOf(text.replace(/\bnew[ -]+south[ -]+wales\b/gi, "NSW")), countries = new Set<string>(), hints = new Set<string>(), named: string[] = [], own = codedCountry(fields);
  if (own) countries.add(own);
  let american = false;
  for (const f of fields) {
    const t = tidy(f), code = f.toUpperCase();
    if ((own && isCode(f)) || (!t && f !== "IN")) continue;
    if (/^[A-Z]{2,3}$/.test(f) || /^(?:on|qc|ab|bc)$/.test(t)) {
      const lands = withProvince(code);
      for (const c of lands) hints.add(c);
      if (code.length === 2 && wider[code]) hints.add(code);
      if (code in states && !lands.length && !wider[code]) american = true;
      if (lands.length || code.length === 2) continue;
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
  // "Estevan, SK" and "Heatherton, VIC", where the board names Canada or Australia elsewhere.
  const likely = [...hints].filter((c) => evidence.abroad.has(c));
  if (!countries.size && !stated && !named.length && likely.length === 1 && !(evidence.us && fields.some((f) => f in states))) countries.add(likely[0]);
  if (countries.size) return [...countries].map((country) => ({ country, city: -1, region: "" }));
  return stated && !covered.has(stated) && !american && !named.length && !VAGUE.test(text) ? [{ country: stated, city: -1, region: "" }] : [];
}

/** "likely" are the countries a board only shows by naming their best known cities. */
export type Board = Evidence & { us: boolean; likely: Set<string> };
const PARTS = /[;\n•·]|\s*\/\s*|\s+(?:or|oder|and|und|&|ou)\s+/i;
export function boardPlaces(labels: string[]): Board {
  const clear: string[] = [], open: [code: string, text: string][] = [];
  for (const label of labels) for (const piece of label.split(PARTS)) {
    const text = piece.replace(/\bontario,\s*(?=CA\b|california)/i, "");
    // Read on their own, the codes in "Stuttgart, BW, DE" say Delaware.
    const fields = fieldsOf(text), own = codedCountry(fields), { codes, homes } = ending(fields), code = codes[0];
    if (own) clear.push(world.of(own)!);
    else if (codes.length === 1 && code in states && isCountry(code) && !homes.some(([c, i]) => c === "US" && cities.US[i][2] === code)) open.push([code, text]);
    else clear.push(text);
  }
  // "Kleinstadt, DE" is no sign of America on a board that otherwise names only Germany.
  const first = boardEvidence([...labels.filter((l) => l.search(PARTS) >= 0 && !/[A-Z]{2}/.test(l)), ...clear]);
  // "London" alone points to Britain, which settles "Manchester" beside it, and "Chicago" to America.
  const likely = new Set<string>();
  for (const text of clear) {
    const name = tidy(text), known = placeCountry(text), big = dominant([...(byName.get(name) ?? []), ...(widerByName.get(name) ?? [])], 0, 10);
    if (known) likely.add(known);
    else if (big && cities[big[0]][big[1]][3] >= 250000) likely.add(big[0]);
  }
  for (const [code, text] of open) if (first.abroad.has("US") || !(first.explicit.has(code) || first.abroad.has(code))) for (const c of boardEvidence([text]).abroad) first.abroad.add(c);
  return { ...first, us: first.abroad.has("US"), likely };
}
/** Every certain place a label names, in the employer's order. Empty when none is certain. */
export function placesOf(label: string | null | undefined, stated: string | null | undefined, board: Board): Spot[] {
  const country = stated === "UK" ? "GB" : stated && isCountry(stated) ? stated : null;
  if (!label?.trim()) return country ? [{ country, city: -1, region: "" }] : [];
  if (label.length > 500 || NEGATED.test(label)) return [];
  const found = new Map<string, Spot>();
  const parts = label.split(PARTS).map((p) => p.trim()).filter(Boolean);
  for (const [i, p] of parts.entries()) {
    const own = i === 0 || parts.length === 1 ? country : null, near = part(p, own, board);
    for (const s of near.length ? near : partElsewhere(p, own, board)) if (found.size < 12) found.set(key(s), s);
  }
  // "Reading & Leeds" and "Bosnia and Herzegovina" are both safe: an unknown half adds nothing.
  const all = [...found.values()];
  // A country beside one of its own cities adds nothing.
  return all.filter((s) => s.city >= 0 || !all.some((o) => o.city >= 0 && o.country === s.country));
}
