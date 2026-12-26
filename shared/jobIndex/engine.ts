// Search over the job index in memory. A pass over every role takes a few milliseconds, so there
// is no second structure to keep in step.
import { CURRENCIES, ENGLISH, familiesOf, FREE, hexId, indexId, levelOf, PRECISION, precisionOf, reachBits, RELOCATION, SENIOR, SPONSOR, TEAMS, teamOf, TECH, VISA, WORK, workOf, type Columns, type Head, type Opened } from "./codec.ts";
import { subjectsOf } from "./subjects.ts";
import { families } from "./titles.ts";
import { FRESH_DAYS } from "../postingWindows.ts";
import { fold } from "./words.ts";

export interface Filter {
  country?: number; /** Any of several countries. */ lands?: Set<number>; places?: Set<number>; region?: string; family?: number; team?: number; work?: number; level?: number; company?: number;
  english?: boolean; visa?: boolean; relocation?: boolean; sponsor?: boolean; senior?: boolean; tech?: boolean;
  /** Employers that call themselves a startup, or only those at one stage. */
  startup?: true | number;
  /** Remote roles somebody in this country can apply to: open to one of these regions, or based in the country. */
  open?: { reach: number; country?: number };
  /** Only roles that are not in the live catalogue, for merging the two lists. */
  wide?: boolean;
  /** Also the open roles posted more than 45 days ago. */
  older?: boolean;
  /** Seconds. "dated" also leaves out roles without a posting date. */
  since?: number; dated?: boolean; words?: string[]; excluded?: string[]; prefixes?: string[]; minPay?: number;
  /** Words the title itself has to hold. */
  titled?: string[];
  /** A subject of internships and first jobs (subjects.ts). */
  subject?: string;
  /** Yearly pay that starts at this much or more, in one currency. */
  pay?: { currency: number; least: number };
}
const letter = /[a-z0-9]/;
/** Lower case without accents, one byte for each character. A search never looks for a letter outside this range,
 *  and one longer character would double what every title takes in memory. */
const narrow = (text: string) => (/^[\x00-\x7f]*$/.test(text) ? text.toLowerCase() : String.fromCharCode(...Array.from(fold(text), (c) => (c < "\x80" ? c.charCodeAt(0) : 183))));
const LOWER = Uint8Array.from({ length: 256 }, (_, c) => (c > 64 && c < 91 ? c + 32 : c)), LETTER = Uint8Array.from({ length: 256 }, (_, c) => Number(letter.test(String.fromCharCode(c))));
const has = (bits: Uint8Array, n: number) => (bits[n >> 3] >> (n & 7)) & 1;
type Term = { bytes: Uint8Array; hits: Uint8Array };
/** Marks each title that holds a word starting with one of the terms, in one pass over the text as it is stored. */
function scan(text: Uint8Array, starts: Uint32Array, terms: Term[], skip?: Uint8Array, rows?: Uint32Array) {
  const first = new Array<Term[] | undefined>(256).fill(undefined);
  for (const term of terms) (first[term.bytes[0]] ??= []).push(term);
  for (let n = 0; n + 1 < starts.length; n++) {
    if (skip && has(skip, n)) continue;
    const end = starts[n + 1];
    let inWord = 0;
    for (let i = starts[n]; i < end; i++) {
      const c = LOWER[text[i]], here = first[c];
      if (here !== undefined && (inWord === 0 || LETTER[c] === 0)) for (const { bytes, hits } of here) {
        let k = i + bytes.length > end ? -1 : 1;
        while (k > 0 && k < bytes.length) k = LOWER[text[i + k]] === bytes[k] ? k + 1 : -1;
        if (k > 0) { const t = rows ? rows[n] : n; hits[t >> 3] |= 1 << (t & 7); }
      }
      inWord = LETTER[c];
    }
  }
}
const decoder = new TextDecoder();

export class JobIndex {
  head: Head;
  c: Columns;
  readonly byCompany = new Map<string, number>();
  readonly byPlace = new Map<string, number>();
  readonly byCountry = new Map<string, number>();
  readonly byCode = new Map<string, number>();
  readonly pages = new Map<string, [jobs: number, employers: number, newest: number]>();
  readonly salaries = new Map<string, [adverts: number, employers: number, newest: number]>();
  /** The start of the days the Directory counts, in seconds. The Job List and the map go back further. */
  readonly fresh: number;
  /** Titles with other letters than plain English ones, written without accents. The first search makes this copy. */
  #accented?: { rows: Uint32Array; starts: Uint32Array; text: Uint8Array; among: Uint8Array };
  /** What the last searches found, one bit for each title. A list asks for the same words several times. */
  readonly #found = new Map<string, Uint8Array>();
  constructor({ head, columns }: Opened) {
    // Families only join at the end of the list, so an index built before the latest ones still reads correctly.
    if (head.families > families.length) throw Error("Index and title list disagree");
    this.head = head;
    this.c = columns;
    this.fresh = head.at - FRESH_DAYS * 86400;
    head.companies.forEach(([slug], i) => this.byCompany.set(slug, i));
    head.countries.forEach(([code, slug], i) => { this.byCountry.set(slug, i); this.byCode.set(code, i); });
    head.places.forEach(([country, slug], i) => { if (slug) this.byPlace.set(head.countries[country][1] + "/" + slug, i); });
    for (const [path, ...counts] of head.pages) this.pages.set(path, counts);
    for (const [path, ...counts] of head.salaries ?? []) this.salaries.set(path, counts);
    // The same figures again, which nothing reads from here on.
    head.pages = []; head.salaries = [];
  }
  #others() {
    if (this.#accented) return this.#accented;
    const { title, titleAt } = this.c, count = titleAt.length - 1, rows: number[] = [], among = new Uint8Array((count + 7) >> 3);
    let size = 0;
    for (let t = 0; t < count; t++) for (let i = titleAt[t]; i < titleAt[t + 1]; i++) if (title[i] > 127) { rows.push(t); among[t >> 3] |= 1 << (t & 7); size += titleAt[t + 1] - titleAt[t]; break; }
    // Without its accents a title is hardly ever longer than before.
    let text = new Uint8Array(size + 64), at = 0;
    const starts = new Uint32Array(rows.length + 1);
    rows.forEach((t, n) => {
      const line = narrow(this.#words(t));
      if (at + line.length > text.length) { const more = new Uint8Array(text.length * 2 + line.length); more.set(text); text = more; }
      for (let i = 0; i < line.length; i++) text[at++] = line.charCodeAt(i);
      starts[n + 1] = at;
    });
    return this.#accented = { rows: Uint32Array.from(rows), starts, text, among };
  }
  #words(t: number) { return decoder.decode(this.c.title.subarray(this.c.titleAt[t], this.c.titleAt[t + 1])); }
  title(i: number) { return this.#words(this.c.titleOf[i]); }
  companyOf(i: number) { return this.head.companies[this.c.company[i]]; }
  isWide(i: number) { return !this.c.catalogue[i]; }
  /** Employers with a role posted in the last 45 days. */
  get employers() { return this.head.hiring ?? this.head.companies.length; }
  // Count both Directory figures over the same newest-first rows. Keep only
  // the two numbers once per immutable index, even on repeated status reads.
  #directoryTotals?: { fresh: number; freshEmployers: number };
  get directoryTotals() {
    if (this.#directoryTotals) return this.#directoryTotals;
    const seen = new Uint8Array(this.head.companies.length);
    let fresh = 0, freshEmployers = 0;
    while (fresh < this.head.roles && this.c.posted[fresh] >= this.fresh) {
      const firm = this.c.company[fresh++];
      if (!seen[firm]) { seen[firm] = 1; freshEmployers++; }
    }
    return this.#directoryTotals = { fresh, freshEmployers };
  }
  id(i: number) { return this.c.catalogue[i] ? this.head.catalogue[this.c.catalogue[i] - 1] : `${this.companyOf(i)[0]}-x${hexId(this.c.idHigh[i], this.c.idLow[i])}`; }
  placesOf(i: number) { return this.c.place.subarray(this.c.placeAt[i], this.c.placeAt[i + 1]); }
  placeName(p: number, withCountry = true) {
    const [country, , name, region] = this.head.places[p], land = this.head.countries[country][2];
    if (!name || name === land) return region && withCountry ? `${this.head.regions[region] ?? region}, ${land}` : land;
    return name + (region && this.head.countries[country][0] === "US" && name !== "Washington, DC" ? ", " + region : "") + (withCountry ? ", " + land : "");
  }
  /** The employer's wording when a town could not be confirmed, otherwise the confirmed towns. */
  label(i: number) {
    if (this.c.label[i]) return this.head.labels[this.c.label[i] - 1];
    const all = [...this.placesOf(i)], shown = all.slice(0, 3).map((p) => this.placeName(p));
    return shown.join("; ") + (all.length > 3 ? ` and ${all.length - 3} more` : "");
  }
  pay(i: number) { return this.c.payMin[i] ? { min: this.c.payMin[i] * 100, max: this.c.payMax[i] * 100, currency: CURRENCIES[this.c.currency[i]] } : null; }

  /** For each term, one bit for every title that holds a word starting with it. */
  #titleHits(terms: string[]) {
    const { title, titleAt } = this.c, asked = [...new Set(terms)], fresh = () => asked.filter((term) => !this.#found.has(term));
    let missing = fresh();
    if (missing.length) {
      // Emptied as a whole when it grows, so every word of this question is looked up again.
      if (this.#found.size + missing.length > 48) { this.#found.clear(); missing = fresh(); }
      const looked: Term[] = [];
      for (const term of missing) {
        const hits = new Uint8Array((titleAt.length + 6) >> 3);
        this.#found.set(term, hits);
        // No stored title is searched for letters outside plain English.
        if (/^[\x00-\x7f]+$/.test(term)) looked.push({ bytes: Uint8Array.from(term, (c) => c.charCodeAt(0)), hits });
      }
      const { rows, starts, text, among } = this.#others();
      scan(title, titleAt, looked, among);
      scan(text, starts, looked, undefined, rows);
    }
    return terms.map((term) => this.#found.get(term)!);
  }
  /** Rows whose own title holds every word. A search shows them before matches on the employer or town. */
  titled(words: string[]) {
    const all = this.#titleHits(words), { titleOf } = this.c;
    return (i: number) => all.every((hits) => has(hits, titleOf[i]) === 1);
  }
  /** Roles the live catalogue does not hold, counted for each town and country. */
  #wideCounts?: Record<"places" | "countries" | "techPlaces" | "techCountries", Uint32Array>;
  wideCounts() {
    if (this.#wideCounts) return this.#wideCounts;
    const size = [this.head.places.length, this.head.countries.length], places = new Uint32Array(size[0]), countries = new Uint32Array(size[1]), techPlaces = new Uint32Array(size[0]), techCountries = new Uint32Array(size[1]);
    for (let i = 0; i < this.head.roles; i++) {
      if (!this.isWide(i)) continue;
      const tech = this.c.flags[i] & TECH ? 1 : 0;
      const lands = new Set<number>();
      for (const p of this.placesOf(i)) { places[p]++; techPlaces[p] += tech; lands.add(this.head.places[p][0]); }
      for (const land of lands) { countries[land]++; techCountries[land] += tech; }
    }
    return this.#wideCounts = { places, countries, techPlaces, techCountries };
  }
  /** One flag for each company or place whose name has a word starting with the term. */
  #nameHits(names: string[], term: string) {
    const hits = new Uint8Array(names.length);
    names.forEach((n, i) => { for (let at = n.indexOf(term); at >= 0; at = n.indexOf(term, at + 1)) if (at === 0 || !letter.test(n[at - 1])) { hits[i] = 1; break; } });
    return hits;
  }
  #companyNames?: string[];
  #placeNames?: string[];
  select(f: Filter): number[] {
    const { posted, flags, company, family, family2, family3, placeAt, place, payMin, payMax, currency, catalogue, titleOf } = this.c, n = f.older ? posted.length : this.head.roles, out: number[] = [];
    if (f.words?.length || f.excluded?.length) {
      this.#companyNames ??= this.head.companies.map(([, name]) => fold(name));
      this.#placeNames ??= this.head.places.map((_, i) => fold(this.placeName(i)));
    }
    const included = (f.words ?? []).slice(0, 8);
    const asked = included.concat((f.excluded ?? []).slice(0, 8)), hits = this.#titleHits([...asked, ...(f.prefixes ?? []), ...(f.titled ?? [])]);
    const words = asked.map((w, n) => ({ include: n < included.length, title: hits[n], company: this.#nameHits(this.#companyNames!, w), place: this.#nameHits(this.#placeNames!, w) }));
    const prefixes = hits.slice(asked.length, asked.length + (f.prefixes?.length ?? 0)), titled = f.titled?.length ? this.titled(f.titled) : undefined;
    const wanted = f.places ?? (f.country !== undefined || f.region || f.lands ? new Set(this.head.places.flatMap(([country, , , region], i) => ((f.country === undefined || country === f.country) && (!f.lands || f.lands.has(country)) && (!f.region || region === f.region) ? [i] : []))) : undefined);
    const young = f.startup === undefined ? undefined : Uint8Array.from(this.head.companies, ([, , , , stage]) => Number(f.startup === true ? !!stage : stage === f.startup));
    let mask = 0;
    if (f.english) mask |= ENGLISH;
    if (f.visa) mask |= VISA;
    if (f.relocation) mask |= RELOCATION;
    if (f.sponsor) mask |= SPONSOR;
    if (f.senior) mask |= SENIOR;
    if (f.tech) mask |= TECH;
    for (let i = 0; i < n; i++) {
      if (f.since && posted[i] < f.since) break;
      const g = flags[i];
      if ((g & mask) !== mask || (f.wide && catalogue[i]) || (f.dated && precisionOf(g) === 2) || (f.team && teamOf(g) !== f.team) || (f.work !== undefined && workOf(g) !== f.work) || (f.level && levelOf(g) !== f.level) ||
        (f.company !== undefined && company[i] !== f.company) || (young && !young[company[i]]) || (f.family && family[i] !== f.family && family2[i] !== f.family && family3[i] !== f.family) || (f.minPay && payMax[i] * 100 < f.minPay) || (f.pay && (currency[i] !== f.pay.currency || payMin[i] * 100 < f.pay.least)) || (titled && !titled(i))) continue;
      if (f.subject && !subjectsOf(fold(this.title(i)), familiesOf(this.c, i)).includes(f.subject)) continue;
      const from = placeAt[i], to = placeAt[i + 1];
      if (f.open && !(reachBits(g) & f.open.reach)) { let found = false; if (f.open.country !== undefined) for (let p = from; p < to && !found; p++) found = this.head.places[place[p]][0] === f.open.country; if (!found) continue; }
      if (wanted) { let found = false; for (let p = from; p < to && !found; p++) found = wanted.has(place[p]); if (!found) continue; }
      if (prefixes.length && !prefixes.some((p) => has(p, titleOf[i]))) continue;
      if (words.length && !words.every((w) => {
        if (has(w.title, titleOf[i]) || w.company[company[i]]) return w.include;
        for (let p = from; p < to; p++) if (w.place[place[p]]) return w.include;
        return !w.include;
      })) continue;
      out.push(i);
    }
    return out;
  }
  /** What the Directory counts and shows. */
  recent(f: Filter) { return this.select({ ...f, since: Math.max(f.since ?? 0, this.fresh) }); }
  /** The row of a wide role's public id, or null when it is no longer listed. */
  find(id: string) {
    const m = indexId.exec(id);
    if (!m) return null;
    const high = parseInt(m[2].slice(0, 4), 16), low = parseInt(m[2].slice(4), 16), { idHigh, idLow } = this.c;
    for (let i = 0; i < idLow.length; i++) if (idLow[i] === low && idHigh[i] === high && !this.c.catalogue[i] && this.companyOf(i)[0] === m[1]) return i;
    return null;
  }
  /** The row of a live catalogue role, for its public page. */
  findLive(id: string) {
    const at = this.head.catalogue.indexOf(id), i = at < 0 ? -1 : this.c.catalogue.indexOf(at + 1);
    return i < 0 ? null : i;
  }
  /** What a public list shows. The advert's address is never part of it. */
  listed(i: number) {
    const g = this.c.flags[i], [slug, name] = this.companyOf(i), pay = this.pay(i);
    return {
      id: this.id(i), title: this.title(i), company: slug, name, place: this.label(i), posted: this.c.posted[i], precision: PRECISION[precisionOf(g)], work: WORK[workOf(g)],
      team: TEAMS[teamOf(g)], senior: !!(g & SENIOR), free: !!(g & FREE), sponsor: !!(g & SPONSOR), pay,
    };
  }
}
