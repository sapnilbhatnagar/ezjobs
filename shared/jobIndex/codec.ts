// The job index as one compact file: a short JSON header, then plain number columns with one entry
// per role, newest first. The builder writes it on GitHub, Cloudflare keeps it in memory.
import type { PostingPlace } from "../jobPosting.ts";
import { REACH_SHIFT } from "./reach.ts";

export const COLUMNS = {
  posted: Uint32Array, idHigh: Uint16Array, idLow: Uint32Array, catalogue: Uint32Array, company: Uint32Array, label: Uint32Array,
  family: Uint8Array, family2: Uint8Array, flags: Uint32Array, payMin: Uint16Array, payMax: Uint16Array, currency: Uint8Array,
  placeAt: Uint32Array, place: Uint16Array, titleAt: Uint32Array, title: Uint8Array,
} as const;
export type Columns = { [K in keyof typeof COLUMNS]: InstanceType<(typeof COLUMNS)[K]> };
export type Company = [slug: string, name: string, /** 1 when on the UK register of licensed sponsors. */ sponsor: 0 | 1, /** Where its mark is found: its own site, or the board that shows its logo. */ site?: string];
/** City -1 rows stand for a whole country. */
export type Place = [country: number, slug: string, name: string, region: string, lat: number, lng: number];
export type Country = [code: string, slug: string, name: string];
export type PageRow = [path: string, jobs: number, employers: number, newest: number];
export interface Head {
  version: string; at: number; roles: number;
  /** Guards against a reader and a builder that disagree about the title families. */
  families: number;
  companies: Company[]; places: Place[]; countries: Country[]; regions: Record<string, string>; labels: string[]; catalogue: string[]; pages: PageRow[];
}
export const FORMAT = 1;
export const BUCKETS = 4096;
export const bucketOf = (idLow: number) => idLow % BUCKETS;

/** Flag bits: precision 0-1, work 2-3, team 4-6, level 7-8, then single bits. */
export const PRECISION = ["exact", "day", "unknown"] as const;
export const WORK = ["Not stated", "Remote", "Hybrid", "On-site"] as const;
export const TEAMS = ["", "Engineering", "Design", "Product", "Marketing", "Operations"] as const;
export const SENIOR = 1 << 9, ENGLISH = 1 << 10, VISA = 1 << 11, RELOCATION = 1 << 12, SPONSOR = 1 << 13, FREE = 1 << 14, LISTED = 1 << 15;
/** READ: the advert's text was read, so a missing language or visa flag means it says nothing.
 *  PAID and PRICED do the same for pay in any form: it states some, and somebody looked. */
export const READ = 1 << 16, PAID = 1 << 17, PRICED = 1 << 18;
/** Bits 19 to 25: the regions a remote role is open to (reach.ts). */
export const reachBits = (f: number) => (f >>> REACH_SHIFT) & 127;
export const precisionOf = (f: number) => f & 3;
export const workOf = (f: number) => (f >> 2) & 3;
export const teamOf = (f: number) => (f >> 4) & 7;
export const levelOf = (f: number) => (f >> 7) & 3;
export const flagsOf = (precision: number, work: number, team: number, level: number) => precision | (work << 2) | (team << 4) | (level << 7);
export const CURRENCIES = ["", "GBP", "EUR", "USD", "CHF"] as const;

const pad = (n: number) => (n + 7) & ~7;
export function encode(head: Head, columns: Columns) {
  const names = Object.keys(COLUMNS) as (keyof Columns)[];
  const json = new TextEncoder().encode(JSON.stringify({ format: FORMAT, sizes: names.map((n) => columns[n].length), head }));
  let at = pad(8 + json.length);
  const out = new Uint8Array(names.reduce((sum, n) => sum + pad(columns[n].byteLength), at));
  new DataView(out.buffer).setUint32(0, json.length, true);
  out.set(json, 8);
  for (const n of names) { const c = columns[n]; out.set(new Uint8Array(c.buffer, c.byteOffset, c.byteLength), at); at += pad(c.byteLength); }
  return out;
}
export function decode(file: Uint8Array): { head: Head; columns: Columns } {
  // Number columns need an aligned start, which a slice of a larger buffer may not have.
  const bytes = file.byteOffset % 8 ? file.slice() : file, length = new DataView(bytes.buffer, bytes.byteOffset).getUint32(0, true);
  const { format, sizes, head } = JSON.parse(new TextDecoder().decode(bytes.subarray(8, 8 + length))) as { format: number; sizes: number[]; head: Head };
  if (format !== FORMAT) throw Error("Unknown index format");
  let at = pad(8 + length);
  const columns = Object.fromEntries((Object.keys(COLUMNS) as (keyof Columns)[]).map((n, i) => {
    const Type = COLUMNS[n], size = sizes[i] * Type.BYTES_PER_ELEMENT, column = new Type(bytes.buffer as ArrayBuffer, bytes.byteOffset + at, sizes[i]);
    at += pad(size);
    return [n, column];
  })) as unknown as Columns;
  if (at > bytes.byteLength || columns.posted.length !== head.roles) throw Error("Incomplete index");
  return { head, columns };
}
export const hexId = (high: number, low: number) => high.toString(16).padStart(4, "0") + low.toString(16).padStart(8, "0");
/** "acme-x0123456789ab": the employer, then this advert. Catalogue ids never end this way. */
export const indexId = /^([a-z0-9][a-z0-9-]{0,79})-x([0-9a-f]{12})$/;
/** What only a free role of the live catalogue carries: its whole advert is the text, and these are the
 *  offices, countries for remote work, reference and exact pay the employer states. */
export interface Stated { places: PostingPlace[]; remote?: string[]; reference?: string; pay?: [min: number, max: number, currency: string] }
/** The role's full record: advert address, preview and the employer's own location wording. */
export type RecordRow = [url: string, text: string, label: string, stated?: Stated];
