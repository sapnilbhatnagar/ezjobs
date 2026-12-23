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
  /** Remote roles somebody in this country can apply to: open to one of these regions, or based in the country. */
  open?: { reach: number; country?: number };
  /** Only roles that are not in the live catalogue, for merging the two lists. */
  wide?: boolean;
  /** Seconds. "dated" also leaves out roles without a posting date. */
  since?: number; dated?: boolean; words?: string[]; prefixes?: string[]; minPay?: number;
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
/** Titles in one piece of text, so a word in them is found with a single scan. */
const PIECE = 8192;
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
  /** Lower-case titles, built by the first search that needs them, because most pages never do. */
  #text?: { text: string; starts: Uint32Array }[];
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
  #folded() {
    if (this.#text) return this.#text;
    const count = this.c.titleAt.length - 1, pieces: { text: string; starts: Uint32Array }[] = [];
    for (let first = 0; first < count; first += PIECE) {
      const size = Math.min(PIECE, count - first), starts = new Uint32Array(size + 1), lines: string[] = [];
      let at = 0;
      for (let t = 0; t < size; t++) { const line = narrow(this.#words(first + t)) + "\n"; starts[t] = at; at += line.length; lines.push(line); }
      starts[size] = at;
      pieces.push({ text: lines.join(""), starts });
    }
    return this.#text = pieces;
  }
  #words(t: number) { return decoder.decode(this.c.title.subarray(this.c.titleAt[t], this.c.titleAt[t + 1])); }
  title(i: number) { return this.#words(this.c.titleOf[i]); }
  companyOf(i: number) { return this.head.companies[this.c.company[i]]; }
  isWide(i: number) { return !this.c.catalogue[i]; }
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

  /** Titles that hold a word starting with the term. */
  #titleHits(term: string) {
    const hits = new Uint8Array(this.c.titleAt.length - 1);
    this.#folded().forEach(({ text, starts }, n) => {
      let row = 0;
      for (let at = text.indexOf(term); at >= 0; ) {
        if (at === 0 || !letter.test(text[at - 1]) || !letter.test(term[0])) {
          while (starts[row + 1] <= at) row++;
          hits[n * PIECE + row] = 1;
          at = text.indexOf(term, starts[row + 1]);
        } else at = text.indexOf(term, at + 1);
      }
    });
    return hits;
  }
  /** Rows whose own title holds every word. A search shows them before matches on the employer or town. */
  titled(words: string[]) {
    const all = words.map((w) => this.#titleHits(w)), { titleOf } = this.c;
    return (i: number) => all.every((hits) => hits[titleOf[i]] === 1);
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
    const { posted, flags, company, family, family2, family3, placeAt, place, payMin, payMax, currency, catalogue, titleOf } = this.c, n = this.head.roles, out: number[] = [];
    this.#companyNames ??= this.head.companies.map(([, name]) => fold(name));
    this.#placeNames ??= this.head.places.map((_, i) => fold(this.placeName(i)));
    const words = (f.words ?? []).slice(0, 8).map((w) => ({ title: this.#titleHits(w), company: this.#nameHits(this.#companyNames!, w), place: this.#nameHits(this.#placeNames!, w) }));
    const prefixes = (f.prefixes ?? []).map((p) => this.#titleHits(p)), titled = f.titled?.length ? this.titled(f.titled) : undefined;
    const wanted = f.places ?? (f.country !== undefined || f.region || f.lands ? new Set(this.head.places.flatMap(([country, , , region], i) => ((f.country === undefined || country === f.country) && (!f.lands || f.lands.has(country)) && (!f.region || region === f.region) ? [i] : []))) : undefined);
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
        (f.company !== undefined && company[i] !== f.company) || (f.family && family[i] !== f.family && family2[i] !== f.family && family3[i] !== f.family) || (f.minPay && payMax[i] * 100 < f.minPay) || (f.pay && (currency[i] !== f.pay.currency || payMin[i] * 100 < f.pay.least)) || (titled && !titled(i))) continue;
      if (f.subject && !subjectsOf(fold(this.title(i)), familiesOf(this.c, i)).includes(f.subject)) continue;
      const from = placeAt[i], to = placeAt[i + 1];
      if (f.open && !(reachBits(g) & f.open.reach)) { let found = false; if (f.open.country !== undefined) for (let p = from; p < to && !found; p++) found = this.head.places[place[p]][0] === f.open.country; if (!found) continue; }
      if (wanted) { let found = false; for (let p = from; p < to && !found; p++) found = wanted.has(place[p]); if (!found) continue; }
      if (prefixes.length && !prefixes.some((p) => p[titleOf[i]])) continue;
      if (words.length && !words.every((w) => { if (w.title[titleOf[i]] || w.company[company[i]]) return true; for (let p = from; p < to; p++) if (w.place[place[p]]) return true; return false; })) continue;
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
    for (let i = 0; i < this.head.roles; i++) if (idLow[i] === low && idHigh[i] === high && !this.c.catalogue[i] && this.companyOf(i)[0] === m[1]) return i;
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
