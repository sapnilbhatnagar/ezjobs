// One role as the job index keeps it between reads: enough to list, date and place it, with a short
// preview. The full advert stays with the employer and is read again only when someone opens it.
import { createHash } from "node:crypto";
import { classify } from "../shared/jobIndex/titles.ts";
import type { SourcedJob } from "./atsAdapters.ts";
import { previewText } from "./discovery.ts";
import { placesOf, type Board } from "./jobPlaces.ts";
import { reachOf, roams } from "./remoteReach.ts";
import { startupSays, type Said } from "./startups.ts";
import { techWords } from "./techEmployer.ts";
import { WORLD } from "../shared/jobIndex/reach.ts";
import { OLDEST_POSTED } from "../shared/postingWindows.ts";

export type Light = {
  id: string; title: string; label: string; url: string;
  /** The country the feed states in its own field. */
  country?: string;
  /** Employer posting time in seconds, and whether only the day is known. */
  posted: number; day?: 1;
  work?: 1 | 2 | 3;
  /** Regions a remote role is open to, in the employer's own words (shared/jobIndex/reach.ts). */
  open?: number;
  text: string;
  long?: string;
  flags: number;
  /** A fingerprint of the whole advert, to spot one advert repeated under many titles. */
  body: string;
  pay?: [min: number, max: number, currency: string];
};
export const ENGLISH = 1, VISA = 2, RELOCATION = 4, CLIENT = 8, /** States pay in any form. */ PAYS = 16, /** Somebody looked for pay. */ SOUGHT = 32, /** Only the advert's opening lines were read. */ PART = 64;
/** From here on, one more than the number of technology words in the whole advert, six at most. Nothing means nobody counted. */
export const TOLD_SHIFT = 7;
export const toldOf = (flags: number) => { const n = (flags >> TOLD_SHIFT) & 7; return n ? n - 1 : undefined; };
/** Three bits further on, one more than what the whole advert says about the employer being a startup. Nothing means nobody looked. */
export const SAID_SHIFT = 10;
export const saidOf = (flags: number) => { const n = (flags >> SAID_SHIFT) & 7; return n ? ((n - 1) as Said) : undefined; };
/** The oldest advert worth reading. The Job List and the map show DEFAULT_POSTED days of these unless asked for more. */
export const LIGHT_DAYS = OLDEST_POSTED;
/** Raise this when more adverts qualify than before. A site last read under an older number is read again in full. */
export const LIGHT_READING = 4;
const workOf = (j: Pick<SourcedJob, "location" | "workplace" | "remote">) => {
  const place = `${j.workplace ?? ""} ${j.location ?? ""}`;
  return /\bhybrid\b/i.test(place) ? 2 : j.remote === true || /\bremote\b/i.test(place) ? 1 : /on[ -]?site/i.test(place) ? 3 : undefined;
};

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
// Only an advert that offers it in so many words, for this role, and never takes it back anywhere else.
const offersVisa = /\b(?:visa|work permit|immigration)(?:\s?(?:and|&|\/)\s?(?:relocation|work permit|immigration))?\s+(?:sponsorship|support|assistance)\b|\bsponsor(?:s|ing)? (?:a |your |the |work |skilled worker |employment |qualified |eligible |candidates |for )*(?:work )?visas?\b|\b(?:able|happy|willing) to sponsor\b|\bvisum(?:unterstützung|sponsoring|support)\b|\bunterstützung bei (?:der |dem |deinem |ihrem )?visum/i;
const refusesVisa = /\b(?:no|not|unable|cannot|can['’]t|won['’]t|without|unfortunately|don['’]t|doesn['’]t|isn['’]t|aren['’]t|neither|nor|never|ineligible|unavailable|will not|require|requiring|need(?:ing)?|kein\w*|nicht|leider|geen|niet)\b[^.\n]{0,90}\b(?:sponsor\w*|visas?|visum\w*|work permit)\b|\b(?:sponsor\w*|visas?|visum\w*)\b[^.\n]{0,60}\b(?:not|unavailable|cannot|required|case[- ]by[- ]case|exceptional|limited|nicht|niet)\b/i;
// "Visa Sponsorship Available: No", with the answer beside its label or on the next line.
const answersNo = (label: string) => new RegExp(String.raw`\b${label}\b[^.\n:?]{0,40}(?:[:?]\s*|\s*\n\s*|\s+[-–]\s+)(?:no|none|n\/a|false|nein|nee)\b(?!\s+(?:matter|problem|worries))`, "i");
const visaNo = answersNo(String.raw`(?:visa|visas|sponsorship|work permit)`), moveNo = answersNo("relocation");
const offersMove = /\brelocation (?:support|assistance|package|allowance|bonus|budget|help|services?|benefits?|stipend)\b|\b(?:help|support|assist)\w* (?:you |with )?(?:to |with )?(?:your )?relocat(?:e|ion|ing)\b|\bumzugs(?:hilfe|unterstützung|kosten)|\brelocation (?:eligible|offered|provided|available)\s*[:?]\s*yes\b/i;
const refusesMove = /\b(?:no|not|without|cannot|unable|kein\w*|nicht|geen)\b[^.\n]{0,50}\b(?:relocation|umzugs\w*)\b|\brelocation\b[^.\n]{0,40}\b(?:not|unavailable)\b/i;
// "Certain positions may be eligible" promises nothing here. In HR and assistant roles, visas can be the work itself.
const hedges = /\b(?:may|might|could|whether|(?:certain|some|select(?:ed)?|specific) (?:positions?|roles?|jobs?|candidates?))\b/i;
const duties = /\b(?:manag(?:e|es|ing|ement)|administer\w*|administration|coordinat\w*|oversee\w*|handl(?:e|es|ing)|partner(?:ing)? with|liais\w+|experience|knowledge|understanding|expertise|compliance|paperwork|payroll|onboarding|pre-boarding|arrang\w+|transportation|itinerar\w+|meetings|programs?|programmes?|initiatives|policies|vendors?|agencies|consular|documentation|own|owns|lead|leads|leading|run|runs|running|direct(?:s|ing)|advis\w+|responsib\w+|employment law|share options)\b/i;
// Where an offer names the country it is for. "US" only in capitals, because "join us" is not a country.
const named: [string, RegExp][] = [["DE", /\b(?:germany|berlin|munich)\b/i], ["GB", /\b(?:uk|united kingdom|britain|london)\b/i], ["NL", /\b(?:netherlands|amsterdam)\b/i], ["IE", /\b(?:ireland|dublin)\b/i], ["ES", /\b(?:spain|barcelona|madrid)\b/i], ["FR", /\b(?:france|paris)\b/i], ["PT", /\b(?:portugal|lisbon)\b/i], ["CH", /\b(?:switzerland|zurich)\b/i], ["SE", /\b(?:sweden|stockholm)\b/i], ["DK", /\b(?:denmark|copenhagen)\b/i], ["PL", /\bpoland\b/i], ["US", /\b(?:US|USA|U\.S\.|United States|San Francisco|New York)(?!\w)/]];
const elsewhere = (sentence: string, countries: string[]) => { const there = named.filter(([, p]) => p.test(sentence)).map(([c]) => c); return !!there.length && !!countries.length && !there.some((c) => countries.includes(c)); };
/** Whether one sentence offers something plainly, to this role. */
const offered = (sentences: string[], offer: RegExp, countries: string[]) => sentences.some((s) => offer.test(s) && !hedges.test(s) && !duties.test(s) && !elsewhere(s, countries));
const clientWork = /\b(?:on behalf of (?:our|a) client|our client,? (?:is|a|an)|for (?:one of )?our clients? (?:is|we)|im auftrag (?:unseres|eines) kunden|für unseren kunden|arbeitnehmerüberlassung|für (?:einen|unseren) (?:kunden|mandanten)|onze opdrachtgever)/i;
export function textFlags(advert: string, countries: string[] = []) {
  // Some feeds break a line in the middle of a sentence, which would part "not able to offer" from "sponsorship".
  const text = advert.replace(/([\p{Ll},])[ \t]*\n[ \t]*(?=\p{Ll})/gu, "$1 "), sentences = text.split(/\n|\s[*•·]\s?|(?<=[.!?;])\s+/);
  return (isEnglish(text) ? ENGLISH : 0) | (offered(sentences, offersVisa, countries) && !refusesVisa.test(text) && !visaNo.test(text) ? VISA : 0) |
    (offered(sentences, offersMove, []) && !refusesMove.test(text) && !moveNo.test(text) ? RELOCATION : 0) | (clientWork.test(text) ? CLIENT : 0);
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
const notBase = /\b(?:ote|on[- ]target|bonus(?:es)?|commissions?|total (?:cash|comp\w*|target|earnings)|first[- ]year|equity|sign[- ]?on|stipend|reimburse\w*|allowance|401\(?k|revenue|funding|raised|budget|customers?|employees|users|portfolio|hour(?:ly)?|hr|per day|daily|month(?:ly)?|week(?:ly)?|monat|stunde)\b/i;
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

// Whether an advert states pay at all, for counting only: any currency, any period, base or on-target.
// "€3.500 brutto pro Monat", "18,50 € pro Stunde", "Pay Range: 18 573 zł", "up to £60,000 DOE". The sum must
// suit its period, and the nearest words must not make it a perk, a bonus, a budget or a company figure.
const codes = "USD|EUR|GBP|CHF|CAD|AUD|SGD|HKD|NZD|SEK|NOK|DKK|PLN|CZK|HUF|RON|INR|JPY|AED|SAR|BRL|MXN|ZAR|ILS", digits = String.raw`\d[\d.,'’\u00a0\u202f ]*\d(?:\s?k\b)?`;
const sums = new RegExp(String.raw`(?:[£€₹¥₪$]|\bkr\.?|\b(?:${codes})\s?\$?)\s?${digits}|(?<![\d.,])${digits}\s?(?:[£€₹¥₪$]|(?:${codes}|zł|kr|Euro)(?!\p{L}))`, "giu");
const saysPay = /(?<!\p{L})(?:salar(?:y|ies|is|ies|io|ios|isindicatie|isschaal)|(?:base|hourly|annual|starting|gross) pay|pay (?:range|rate|band|scale|transparency|is|for)|compensation|wages?|remuneration|ote|on[- ]target earnings|earnings|(?:day|hourly|daily) rate|package|gross|\p{L}*gehalt\p{L}*|\p{L}*vergütung|\p{L}*lohn|\p{L}*entgelt|verdien\p{L}*|bezahlung|brutto\p{L}*|bruto|(?:maand|jaar|uur|bruto)?loon|stagevergoeding|salaire|rémunération|gratification|bruts?|(?:månads)?lön|lønn?|vederlag|retribu\p{L}+|compenso|ral|stipendio|lord[aio]|sueldo|salário|wynagrodzeni\p{L}+|mzda|doe|depending on (?:your |the )?(?:\p{L}+ )?(?:experience|skills|qualifications)|je nach (?:erfahrung|qualifikation)|afhankelijk van|selon (?:profil|expérience))(?!\p{L})/giu;
const otherMoney = /(?<!\p{L})(?:revenue|turnover|arr|funding|raised|series|valuation|valued|\p{L}*budgets?|spend|media|pipeline|customers?|clients?|portfolio|assets|transactions?|processed|grants?|equity|prize|donat\p{L}*|invest\p{L}*|sign[- ]?on|signing|referral|refer|allowance|reimburs\p{L}*|vouchers?|credits?|\p{L}*gutschein\p{L}*|\p{L}*guthaben|\p{L}*zuschuss|sachbezug|learning|training|weiterbildung\p{L}*|kurse|equipment|home[- ]?office|wellness|wellbeing|benefits?|gym|travel|lunch|meals?|food|relocation|insurance|401\(?k|match\p{L}*|(?:bonus|prämie|tantieme)\p{L}*|commission|deals?|quota|umsatz\p{L}*|reiskosten\p{L}*)(?!\p{L})/iu;
const periods: [RegExp, number, number][] = [
  [/^.{0,24}?(?:(?:per|an?|pro|par|p\.?|\/|die) ?(?:h(?:ou)?r|h|uur|stunde|std|heure)|hourly|stündlich)(?!\p{L})/iu, 8, 600],
  [/^.{0,24}?(?:(?:per|an?|pro|par|\/) ?(?:day|dag|tag|jour)|daily|täglich)(?!\p{L})/iu, 60, 4000],
  [/^.{0,24}?(?:(?:per|an?|pro|par|\/) ?(?:week|woche|semaine)|weekly)(?!\p{L})/iu, 200, 15000],
  [/^.{0,24}?(?:(?:per|an?|pro|par|al|im|\/) ?(?:month|mo|monat|maand|mois|mese|mån(?:ad)?|måned|mies\p{L}*)|monthly|monatlich|mensuels?|mensili|miesięcznie)(?!\p{L})/iu, 400, 900000],
  [/^.{0,24}?(?:(?:per|an?|pro|par|im|\/) ?(?:year|yr|annum|jahr|jaar|an|år)|p\.?a\.?|annual(?:ly)?|yearly|jährlich|annuels?|annui)(?!\p{L})/iu, 9000, 90000000],
];
export function statesPay(text: string) {
  for (const m of text.matchAll(sums)) {
    const tail = text.slice(m.index + m[0].length, m.index + m[0].length + 70).split(/[\n;•]|(?<!\d)[.!?]\s/)[0];
    // "$500M" and "€2 billion" are never one person's pay.
    if (/^\s?(?:m|mn|mil|bn|b|tn|million\w*|billion\w*|mio|mrd|milliard\w*)\b/i.test(tail)) continue;
    const value = Number(m[0].replace(/[.,]\d{1,2}(?=\D*$)/, "").replace(/\D/g, "")) * (/\d\s?k\b/i.test(m[0]) || /^\s?(?:-|–|—|to|bis)\s?[£€$]?\s?\d{2,3}\s?k\b/i.test(tail) ? 1000 : 1);
    const lines = text.slice(Math.max(0, m.index - 160), m.index).split("\n"), line = lines.at(-1)!;
    // A sum on its own line belongs to the heading above it.
    const head = line.trim().length < 6 ? (lines.slice(0, -1).filter((l) => l.trim()).at(-1) ?? "").slice(-80) + " " + line : line;
    const before = head.split(/[;•]|(?<!\d)[.!?]\s/).at(-1)!.slice(-100), named = [...before.matchAll(saysPay)].at(-1);
    const after = tail.split(/\s\+|\bplus\b|\band\b|\bin addition\b|[,(]/i)[0], period = periods.find(([p]) => p.test(tail)) ?? (/\bhour|\bstunde/i.test(before) ? periods[0] : undefined);
    if (period ? value < period[1] || value > period[2] : value < 1000 || value > 90000000) continue;
    if (otherMoney.test((named ? before.slice(named.index + named[0].length) : before.slice(-45)) + " | " + after)) continue;
    if (named || period || tail.slice(0, 45).match(saysPay)) return true;
  }
  return false;
}

/** The cheap checks, before any description is read. */
export function inScope(j: Pick<SourcedJob, "title" | "location" | "postedAt" | "postedPrecision" | "country" | "workplace" | "remote">, board: Board, now: number) {
  const posted = Date.parse(j.postedAt ?? "");
  // A day without a time may read as slightly ahead in an earlier time zone.
  if (j.postedPrecision === "unknown" || !(posted <= now + (j.postedPrecision === "day" ? 14 * 3600000 : 60000)) || posted < now - LIGHT_DAYS * 86400000) return false;
  const title = j.title.trim();
  return title.length > 2 && title.length <= 240 && classify(title) !== null && (placesOf(j.location, j.country, board).length > 0 || (workOf(j) === 1 && roams(j.location)));
}

/** "long" also keeps the preview the site shows for its own roles, which is twice the length. */
export function lightRole(j: SourcedJob, provider: string, board: Board, now: number, long = false): Light | null {
  if (!inScope(j, board, now) || !j.externalId || /:(?:null|undefined)?$/.test(j.externalId)) return null;
  let url: URL;
  try { url = new URL(j.url ?? ""); } catch { return null; }
  if (url.protocol !== "https:" || url.username || url.password || url.port || !/[a-z0-9-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(local|internal|localhost)$/i.test(url.hostname) || url.href.length > 700) return null;
  const text = (j.jdText ?? "").trim(), whole = text + "\n" + (j.moreText ?? ""), work = workOf(j);
  // A country in the feed's own field is narrower than any words about the whole world.
  const open = work === 1 ? reachOf(j.location, (part) => placesOf(part, null, board).length > 0, whole, j.title) & (j.country ? ~WORLD : ~0) : 0;
  const countries = [...new Set(placesOf(j.location, j.country, board).map((s) => s.country))];
  // Ashby states pay as "£92K – £126K • Offers Equity". Each part stands on its own line.
  const salary = pay(j) ?? payInText((j.salaryText ?? "").replace(/•/g, "\n"), countries) ?? payInText(whole, countries);
  return {
    id: j.externalId.startsWith(provider + ":") ? j.externalId.slice(provider.length + 1) : j.externalId,
    title: j.title.replace(/\s+/g, " ").trim(), label: (j.location ?? "").replace(/\s+/g, " ").trim().slice(0, 300), url: url.href,
    ...(j.country && /^[A-Z]{2}$/.test(j.country) ? { country: j.country } : {}),
    posted: Math.floor(Math.min(Date.parse(j.postedAt!), now) / 1000), ...(j.postedPrecision === "day" ? { day: 1 as const } : {}),
    ...(work ? { work: work as 1 | 2 | 3 } : {}), ...(open ? { open } : {}), text: text ? shortPreview(text) : "", ...(long && text ? { long: previewText(text) } : {}),
    flags: text ? textFlags(whole, countries) | (j.partial ? PART : SOUGHT) | (salary || j.salaryMin || statesPay("Salary: " + (j.salaryText ?? "")) || statesPay(whole) ? PAYS : 0) | ((Math.min(6, techWords(whole)) + 1) << TOLD_SHIFT) | ((startupSays(whole) + 1) << SAID_SHIFT) : 0,
    body: text ? createHash("sha256").update(text.replace(/\s+/g, " ")).digest("hex").slice(0, 12) : "", ...(salary ? { pay: salary } : {}),
  };
}
