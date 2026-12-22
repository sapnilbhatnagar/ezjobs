// One role as the job index keeps it between reads: enough to list, date and place it, with a short
// preview. The full advert stays with the employer and is read again only when someone opens it.
import { createHash } from "node:crypto";
import { classify } from "../shared/jobIndex/titles.ts";
import type { SourcedJob } from "./atsAdapters.ts";
import { previewText } from "./discovery.ts";
import { placesOf, type Board } from "./jobPlaces.ts";

export type Light = {
  id: string; title: string; label: string; url: string;
  /** The country the feed states in its own field. */
  country?: string;
  /** Employer posting time in seconds, and whether only the day is known. */
  posted: number; day?: 1;
  work?: 1 | 2 | 3;
  text: string;
  long?: string;
  flags: number;
  /** A fingerprint of the whole advert, to spot one advert repeated under many titles. */
  body: string;
  pay?: [min: number, max: number, currency: string];
};
export const ENGLISH = 1, VISA = 2, RELOCATION = 4, CLIENT = 8;
export const LIGHT_DAYS = 21;

const words: Record<string, RegExp> = {
  en: /\b(?:the|and|of|to|for|with|you|our|we|will|your|are|this|that|from|have|as)\b/g,
  de: /\b(?:und|der|die|das|mit|für|von|zu|den|wir|sie|ist|bei|auf|ein|eine|dein|deine|ihre|im|oder|als)\b/g,
  nl: /\b(?:het|een|van|voor|met|wij|jij|je|zijn|naar|ons|onze|aan|dat|ook|jouw|binnen)\b/g,
  fr: /\b(?:le|la|les|des|et|une|vous|nous|dans|pour|avec|sur|est|votre|notre|du|au)\b/g,
  es: /\b(?:el|los|las|una|para|con|por|del|que|nuestro|en|como|tu|se)\b/g,
  it: /\b(?:il|gli|di|che|per|una|con|del|della|nel|sono|nostro|alla)\b/g,
  other: /\b(?:och|att|för|som|jag|og|til|med|på|ja|on|oraz|się|dla|jest|na|para|uma|você|nós|são|em)\b/g,
};
/** True only when the advert itself is plainly written in English. */
export function isEnglish(text: string) {
  const sample = text.slice(0, 2500).toLowerCase();
  const count = (l: string) => (sample.match(words[l]) ?? []).length;
  const en = count("en");
  return en >= 5 && Object.keys(words).every((l) => l === "en" || count(l) * 2 < en);
}
// Only an advert that offers it in so many words, and never qualifies it anywhere else.
const offersVisa = /\b(?:visa|work permit|immigration)(?:\s+(?:and|&|\/)\s*(?:relocation|work permit))?\s+(?:sponsorship|support|assistance)\b|\bsponsor(?:ing)? (?:a |your |the )?(?:work |skilled worker |employment )?visas?\b|\b(?:able|happy|willing) to sponsor\b|\bvisum(?:unterstützung|sponsoring)\b|\bunterstützung bei (?:der )?visum/i;
const refusesVisa = /\b(?:no|not|unable|cannot|can['’]t|won['’]t|without|unfortunately|don['’]t|doesn['’]t|isn['’]t|aren['’]t|neither|nor|never|ineligible|unavailable|will not|require|requiring|need(?:ing)?)\b[^.\n]{0,90}\b(?:sponsor\w*|visas?|work permit)\b|\b(?:sponsor\w*|visas?)\b[^.\n]{0,60}\b(?:not|unavailable|cannot|required|case[- ]by[- ]case|exceptional|limited)\b/i;
const offersMove = /\brelocation (?:support|assistance|package|allowance|bonus|budget|help|services?|benefits?)\b|\b(?:help|support|assist)\w* (?:you |with )?(?:with )?(?:your )?relocat(?:ion|ing)\b|\bumzugs(?:hilfe|unterstützung|kosten)/i;
const refusesMove = /\b(?:no|not|without|cannot|unable)\b[^.\n]{0,50}\brelocation\b|\brelocation\b[^.\n]{0,40}\b(?:not|unavailable)\b/i;
const clientWork = /\b(?:on behalf of (?:our|a) client|our client,? (?:is|a|an)|for (?:one of )?our clients? (?:is|we)|im auftrag (?:unseres|eines) kunden|für unseren kunden|arbeitnehmerüberlassung|für (?:einen|unseren) (?:kunden|mandanten)|onze opdrachtgever)/i;
export function textFlags(text: string) {
  return (isEnglish(text) ? ENGLISH : 0) | (offersVisa.test(text) && !refusesVisa.test(text) ? VISA : 0) |
    (offersMove.test(text) && !refusesMove.test(text) ? RELOCATION : 0) | (clientWork.test(text) ? CLIENT : 0);
}

/** A preview of at most 420 characters that ends where a sentence does. */
export function shortPreview(text: string) {
  const full = previewText(text).replace(/\s+/g, " ").trim();
  if (full.length <= 420) return full;
  const cut = full.slice(0, 420), end = cut.lastIndexOf(". ");
  return end > 180 ? cut.slice(0, end + 1) : cut.replace(/\s+\S*$/, "") + "…";
}

const annual: Record<string, [number, number]> = { GBP: [12000, 900000], EUR: [12000, 900000], USD: [18000, 1500000], CHF: [25000, 900000] };
function pay(j: SourcedJob): Light["pay"] {
  if (!j.salaryMin || !["per-year", "year", "annual", "annually", "yearly"].includes(String(j.salaryInterval ?? "").toLowerCase())) return undefined;
  const range = annual[j.salaryCurrency ?? ""];
  const min = Math.round(j.salaryMin), max = Math.round(j.salaryMax && j.salaryMax >= j.salaryMin ? j.salaryMax : j.salaryMin);
  return range && min >= range[0] && max <= range[1] && max <= min * 4 ? [min, max, j.salaryCurrency!] : undefined;
}

// "$120,000 - $150,000", "£45k to £55k", "60.000 € bis 80.000 €". Only an annual base salary: hourly
// rates, bonuses, on-target earnings and company figures are left out, and so is an advert whose
// ranges are too far apart to describe one job.
const amount = String.raw`(\d{2,3}[.,]\d{3}(?!\d)|\d{2,3}(?:\.\d)?\s?k\b)`;
const ranges = new RegExp(String.raw`(?:([£€$]|\b(?:USD|EUR|GBP|CHF))\s?)?${amount}(?:[.,]\d{2}(?!\d))?\s?([£€$]|(?:USD|EUR|GBP|CHF)\b)?\s*(?:-|–|—|to|and|bis|tot)\s*(?:[£€$]|\b(?:USD|EUR|GBP|CHF))?\s?${amount}(?:[.,]\d{2}(?!\d))?\s?([£€$]|(?:USD|EUR|GBP|CHF)\b)?`, "gi");
const notBase = /\b(?:ote|on[- ]target|bonus|commission|equity|sign[- ]?on|stipend|reimburse\w*|allowance|401\(?k|revenue|funding|raised|budget|customers?|employees|users|portfolio|hour(?:ly)?|hr|per day|daily|month(?:ly)?|week(?:ly)?|monat|stunde)\b/i;
const unit: Record<string, string> = { "£": "GBP", "€": "EUR", $: "USD" };
const home: Record<string, (country: string) => boolean> = { GBP: (c) => c === "GB", USD: (c) => c === "US", CHF: (c) => c === "CH", EUR: (c) => !["GB", "US", "CH"].includes(c) };
export function payInText(text: string, countries: string[]): Light["pay"] {
  const found: [number, number, string][] = [];
  for (const m of text.matchAll(ranges)) {
    const mark = (m[1] ?? m[3] ?? m[5] ?? "").toUpperCase(), currency = unit[mark] ?? mark, limits = annual[currency];
    if (!limits || !countries.length || !countries.every(home[currency])) continue;
    const near = text.slice(Math.max(0, m.index - 60), m.index).split(/[\n.;]/).at(-1)! + " " + text.slice(m.index + m[0].length, m.index + m[0].length + 32).split(/[\n.;(]/)[0];
    if (notBase.test(near)) continue;
    const value = (raw: string) => (/k$/i.test(raw) ? parseFloat(raw) * 1000 : Number(raw.replace(/[.,]/g, "")));
    const low = value(m[2]), high = value(m[4]);
    if (low >= limits[0] && high <= limits[1] && high >= low && high <= low * 3) found.push([low, high, currency]);
  }
  const low = Math.min(...found.map((r) => r[0])), high = Math.max(...found.map((r) => r[1]));
  return found.length && found.length <= 8 && new Set(found.map((r) => r[2])).size === 1 && high <= low * 3 ? [low, high, found[0][2]] : undefined;
}

/** The cheap checks, before any description is read. */
export function inScope(j: Pick<SourcedJob, "title" | "location" | "postedAt" | "postedPrecision" | "country">, board: Board, now: number) {
  const posted = Date.parse(j.postedAt ?? "");
  // A day without a time may read as slightly ahead in an earlier time zone.
  if (j.postedPrecision === "unknown" || !(posted <= now + (j.postedPrecision === "day" ? 14 * 3600000 : 60000)) || posted < now - LIGHT_DAYS * 86400000) return false;
  const title = j.title.trim();
  return title.length > 2 && title.length <= 240 && classify(title) !== null && placesOf(j.location, j.country, board).length > 0;
}

/** "long" also keeps the preview the site shows for its own roles, which is twice the length. */
export function lightRole(j: SourcedJob, provider: string, board: Board, now: number, long = false): Light | null {
  if (!inScope(j, board, now) || !j.externalId || /:(?:null|undefined)?$/.test(j.externalId)) return null;
  let url: URL;
  try { url = new URL(j.url ?? ""); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.port || !/[a-z0-9-]+\.[a-z]{2,}$/i.test(url.hostname) || url.href.length > 700) return null;
  const text = (j.jdText ?? "").trim(), whole = text + "\n" + (j.moreText ?? ""), place = `${j.workplace ?? ""} ${j.location ?? ""}`;
  const work = /\bhybrid\b/i.test(place) ? 2 : j.remote === true || /\bremote\b/i.test(place) ? 1 : /on[ -]?site/i.test(place) ? 3 : undefined;
  const countries = [...new Set(placesOf(j.location, j.country, board).map((s) => s.country))];
  // Ashby states pay as "£92K – £126K • Offers Equity". Each part stands on its own line.
  const salary = pay(j) ?? payInText((j.salaryText ?? "").replace(/•/g, "\n"), countries) ?? payInText(whole, countries);
  return {
    id: j.externalId.startsWith(provider + ":") ? j.externalId.slice(provider.length + 1) : j.externalId,
    title: j.title.replace(/\s+/g, " ").trim(), label: (j.location ?? "").replace(/\s+/g, " ").trim().slice(0, 300), url: url.href,
    ...(j.country && /^[A-Z]{2}$/.test(j.country) ? { country: j.country } : {}),
    posted: Math.floor(Math.min(Date.parse(j.postedAt!), now) / 1000), ...(j.postedPrecision === "day" ? { day: 1 as const } : {}),
    ...(work ? { work: work as 1 | 2 | 3 } : {}), text: text ? shortPreview(text) : "", ...(long && text ? { long: previewText(text) } : {}), flags: text ? textFlags(whole) : 0,
    body: text ? createHash("sha256").update(text.replace(/\s+/g, " ")).digest("hex").slice(0, 12) : "", ...(salary ? { pay: salary } : {}),
  };
}
