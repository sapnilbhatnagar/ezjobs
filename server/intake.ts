// Automated review of discovered boards. Pure rules, no network or database access.
// A board that fails any rule is held with the reason, never published with a warning.
import { professionalRole } from "../shared/jobScope.ts";
import type { BoardJobs, Provider, SourcedJob } from "./atsAdapters.ts";
import { boardEvidence, placeCountry, TARGETS, targetRank } from "./placeCountry.ts";
import { LISTED_DAYS } from "./sourceWorker.ts";
import { digest } from "./worldIndex.ts";

export type Lead = {
  id: string;
  title: string;
  url: string;
  label: string;
  country: string;
  posted: number;
  body: string;
  tech: boolean;
};
export type BoardRead = {
  board: string;
  at: number;
  total: number;
  /** Share of the whole board that is technical work, 0 to 1. */
  tech: number;
  employer?: string;
  etag?: string;
  leads: Lead[];
  signals: number;
  agency: boolean;
};

const techTitle =
  /\b(?:software|developers?|entwickler(?:in)?|desarrollador|développeur|devops|sre|site reliability|front[ -]?end|back[ -]?end|full[ -]?stack|cyber(?:security)?|machine learning|deep learning|artificial intelligence|llm|mlops|data (?:analyst|engineer|scientist|architect|platform)|(?:ai|ml|security|platform|systems|network|qa|test|infrastructure|cloud|it|solutions?|embedded|firmware|robotics|hardware|product|forward deployed) (?:engineer(?:ing)?|analyst|architect|specialist)|programmer|product (?:manager|owner|designer)|ux|engineering (?:lead(?:er)?|manager)|tech(?:nical)? lead|cto|scrum master)\b/i;
// How a technology employer describes itself, for boards that are only hiring commercial staff now.
const techEmployer =
  /\b(?:saas|software|platform|start-?up|scale-?up|series [a-e]\b|venture[- ]backed|fintech|healthtech|proptech|edtech|insurtech|climate tech|deep ?tech|artificial intelligence|machine learning|\bai\b|\bapi\b|cloud|cyber ?security|e-?commerce|blockchain|crypto|robotics|semiconductor)\b/gi;
const agency =
  /\b(?:recruit(?:ment|ing|ers?)|staffing|personalvermittlung|personaldienstleist\w*|zeitarbeit|headhunt\w*|talent (?:partners?|solutions?|acquisition)|executive search|interim|manpower|randstad|adecco|hays|jobagentur|employment agency|outstaff\w*|body ?leasing|staff agency|angeheuert|traumjob\w*|job ?board|job posts?|jobs in|arbetskraft|bemanning)\b/i;
const clientWork =
  /\b(?:on behalf of (?:our|a) client|our client,? (?:is|a|an)|for (?:one of )?our clients? (?:is|we)|im auftrag (?:unseres|eines) kunden|für unseren kunden|notre client,|nuestro cliente|arbeitnehmerüberlassung|für (?:einen|unseren) (?:kunden|mandanten)|onze opdrachtgever|(?:vår|våran) kund\b)/i;
const excluded = /\bnhs\b/i;
// Read by name on 21 December 2026: staffing firms, talent marketplaces and boards whose title is
// not an employer. Add to this list rather than publishing something that needs an explanation.
export const reviewedOut = new Set([
  "engage-technical-solutions", "oddwork", "incluso", "gojob", "highlightta", "vertalents", "hiire", "remote-people",
  "cooper-moss-rutland", "dl-remote", "justera-group", "fieldside", "matchlab", "the-growth-foundation", "newxel",
  "poland-and-central-eastern-europe", "nordic-investin-group", "zen-educate",
  "liquid-personnel", "pulse-healthcare", "direct-medics", "gattaca", "greenlight-workforce-solutions", "systemsaccountants",
  "talentful", "amoria-group", "kanehr", "retail-insights", "presidents-summit", "setsales", "ao-garcia-agency", "destination",
  "toward", "international", "hlb90067", "failte-gh-main-company", "horace-mann-agent-opportunities", "flynn-group-of-companies",
  "the-rec-hub", "elavate", "aptura", "dash", "arc", "atlantic-vc",
  "allegis-global-solutions", "cielo", "hellokindred", "jobs-for-humanity", "korn-ferry-client-opportunities", "lifted-an-upwork-company",
  "job-mobz", "techbiz-global", "breinstein-detachering", "the-trainee-company", "job-science-and-engineering", "belmont-lavan", "forp",
  "the-part-time-finance-people",
  // Names that do not identify the employer.
  "gmbh", "raith-china-co", "hello", "campus-private",
  // Shops, building work and an events page, held after reading what they advertise.
  "life-outdoor-living-international", "reco", "hudson-river-trading", "accor", "dogs4rescue",
  "radisson-hotel-group", "motel-one", "junior-adventures-group", "the-lunch-bag", "eurospar-ireland", "mace-ireland", "cpm-ireland", "sysco-gb", "xlss", "betterhomes", "decentralized-masters", "kolner-institut-fur-managementberatung",
]);
// Shop, kitchen, care, classroom and depot work. An employer outside technology is only added when
// little of its list looks like this. The words are too broad to judge a single title on.
const serviceWork =
  /\b(?:chef|commis|cook|kitchen|barback|bar staff|restaurant|pub|hotel|host|team member|crew|juicer|nursery|early years|teaching|teacher|tutor|coach|nurse|doctor|dr|dentist|dental|optometrist|audiologist|pharmac(?:y|ist)|healthcare assistant|support worker|care (?:worker|coordinator|professional|manager)|carer|social worker|therapist|psychiatry|psychologist|practitioner|lifeguard|housekeep\w*|cleaning|cleaner|hygiene|security officer|protection officer|warehouse|operative|fitter|technician|hgv|driver|delivery|parts|sales (?:advisor|assistant|associate|negotiator|consultant)|store|shop|retail|supervisor|floor lead|merchandiser|lettings|negotiator|estate agent|maintenance|saturday|massage|piercing|welding|apprentice\w*|volunteer|sessional|invigilator|vacature|medewerker|mitarbeiter(?:in)?)\b/i;

export const mostlyService = (leads: Lead[]) => leads.filter((l) => serviceWork.test(l.title)).length * 4 >= leads.length;

/** Everything the review needs from one complete read. Only target-country roles are kept. */
export function readBoard(board: string, jobs: BoardJobs, now: number): BoardRead {
  const evidence = boardEvidence(jobs.map((j) => j.location ?? ""));
  const leads: Lead[] = [];
  let signals = 0, client = 0, technical = 0, texts = 0;
  for (const j of jobs) if (techTitle.test(j.title)) technical++;
  for (const j of jobs) {
    const country = candidateCountry(j, evidence, now);
    if (!country) continue;
    const text = j.jdText?.trim() ?? "";
    const unread = jobs.sampled && !text;
    if (text.length < 200 && !unread) continue;
    if (!unread) texts++;
    if (clientWork.test(text)) client++;
    signals = Math.max(signals, new Set(text.toLowerCase().match(techEmployer) ?? []).size);
    leads.push({
      id: j.externalId, title: j.title.trim(), url: j.url!, label: j.location!.trim(), country,
      posted: Date.parse(j.postedAt!), body: unread ? j.externalId : digest(text.replace(/\s+/g, " ")).slice(0, 24), tech: techTitle.test(j.title),
    });
  }
  return {
    board, at: now, total: jobs.length, tech: jobs.length ? Math.round((technical / jobs.length) * 100) / 100 : 0,
    employer: jobs.employer, etag: jobs.etag, leads, signals,
    agency: client >= 2 && client * 3 >= texts,
  };
}

/** The cheap checks, before any description is converted from HTML. */
export function candidateCountry(j: SourcedJob, evidence: ReturnType<typeof boardEvidence>, now: number) {
  const posted = Date.parse(j.postedAt ?? "");
  if (!Number.isFinite(posted) || posted > now || posted < now - LISTED_DAYS * 86400000) return null;
  if (j.postedPrecision === "unknown" || !j.url?.startsWith("https://") || /:(?:null|undefined)?$/.test(j.externalId)) return null;
  const title = j.title.trim();
  if (!title || title.length > 240 || !professionalRole(title) || excluded.test(title)) return null;
  // A country stated by the feed settles the label: "München, de" could otherwise mean Delaware.
  if (j.country) return j.location && targetRank(j.country) < TARGETS.length ? j.country : null;
  return placeCountry(j.location, evidence);
}

const generic = /^(?:careers?|jobs?|unknown|test|demo|company|home|my company|untitled)$/i;
export function employerName(name: string | undefined): string | null {
  const clean = (name ?? "")
    .replace(/[\u2013\u2014]/g, "-")
    .replace(/^(?:student )?(?:jobs|careers|karriere|stellenangebote|vacatures|current openings) (?:at|bei|bij|@)\s+/i, "")
    .replace(/\s*(?:[-|:]\s*)?(?:jobs|careers?(?: page| site)?|karriere(?:seite)?|current openings|job board|open positions|vacatures|we(?:'|’)re hiring)\s*$/i, "")
    .replace(/[\u2190-\u21ff\u2700-\u27bf]|\p{Extended_Pictographic}/gu, "")
    // Labels employers add for themselves: "Acme_Global", "Acme - NL", "Acme (Production)".
    .replace(/_(?:global|external|public)$/i, "")
    .replace(/^[A-Z]{2,4}_/, "")
    .replace(/^(?:GER|UK|NL|FRA|ESP) - /, "")
    .replace(/\s+attorney opportunities$/i, "")
    .replace(/^\S+ Group Sector\s+/, "")
    .replace(/\s*\((?:production|external|public|web)\)$/i, "")
    .replace(/\s*\((?:AT|BE|CH|DE|ES|FR|IE|NL|PT|UK)\)$/, "")
    .replace(/_/g, " ")
    .replace(/(?:, an? [^,]{2,40} company)?\s+-\s+(?:nl|uk|de|united kingdom|germany|netherlands|external.*|graduate.*)$/i, "")
    .replace(/\s+/g, " ")
    .trim();
  return clean.length >= 2 && clean.length <= 120 && /[\p{L}\p{N}]/u.test(clean) && !generic.test(clean) ? clean : null;
}

// Legal forms add nothing to a public employer name and hide duplicates ("Acme GmbH", "Acme").
export const shortName = (name: string) =>
  name.replace(/[,\s]+(?:g?gmbh(?: & co\.? kg(?:aa)?)?|ag|se|ug(?: \(haftungsbeschränkt\))?|kg|e\.? ?v\.?|ltd\.?|limited|llc|inc\.?|plc|b\.?v\.?|n\.?v\.?|s\.?l\.?u?\.?|s\.?a\.?s?\.?|s\.?r\.?l\.?|s\.?a\.?r\.?l\.?|s\.r\.o\.|(?:gesellschaft )?m\.b\.h\.?|uab|sp\. z o\.?o\.?|oy|ab|a\/s|aps)$/i, "").trim() || name;
export const companyId = (name: string) =>
  name.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/ø/gi, "o").replace(/æ/gi, "ae").replace(/ł/gi, "l")
    .toLowerCase().replace(/&/g, " and ").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60);

export type Verdict = { read: BoardRead; name: string; company: string; technology: boolean; leads: Lead[]; countries: Record<string, number> } | { read: BoardRead; held: string };

/** One role per requisition: the same title and text advertised in several towns counts once. */
export function distinctLeads(leads: Lead[]) {
  const seen = new Set<string>(), urls = new Set<string>();
  return [...leads].sort((a, b) => targetRank(a.country) - targetRank(b.country) || a.id.localeCompare(b.id)).filter((l) => {
    const key = l.title.toLowerCase().replace(/\s+/g, " ") + "|" + l.body;
    if (seen.has(key) || urls.has(l.url)) return false;
    seen.add(key);
    urls.add(l.url);
    return true;
  });
}

export function review(read: BoardRead, known: { boards: Set<string>; names: Set<string>; ids: Set<string>; urls: Set<string> }, now: number): Verdict {
  const hold = (held: string): Verdict => ({ read, held });
  const [provider, slug] = read.board.split(":") as [Provider, string];
  if (now - read.at > 36 * 3600000) return hold("stale read");
  if (known.boards.has(read.board.toLowerCase())) return hold("already registered");
  if (/internal|sandbox|test|demo|nhs|talentpool|referr|example/i.test(slug)) return hold("not a public employer board");
  if (!read.leads.length) return hold("no current target-country roles");
  const named = employerName(read.employer);
  if (!named) return hold("employer name missing");
  const name = shortName(named), company = companyId(name);
  if (excluded.test(name) || excluded.test(slug)) return hold("excluded employer");
  if (agency.test(name) || agency.test(slug.replace(/[-_]/g, " ")) || read.agency || reviewedOut.has(company)) return hold("recruiter or client work");
  if (!company || company.length < 2) return hold("employer name missing");
  const key = company.replace(/-/g, "");
  if (known.names.has(key) || known.ids.has(company)) return hold("employer already listed");
  const leads = distinctLeads(read.leads.filter((l) => professionalRole(l.title)));
  if (!leads.length) return hold("frontline roles only");
  if (leads.some((l) => known.urls.has(l.url))) return hold("role already listed");
  // One advert repeated under many titles or towns is a lead generator, not a vacancy list.
  if (leads.length >= 6 && new Set(leads.map((l) => l.body)).size * 2 < leads.length) return hold("repeated advert text");
  if (leads.length >= 10 && new Set(leads.map((l) => l.title.toLowerCase())).size * 3 < leads.length) return hold("repeated advert titles");
  // Founder programmes and fellowships are not vacancies.
  if (leads.filter((l) => /\bco-?founders?\b|founder in residence/i.test(l.title)).length * 2 > leads.length) return hold("founder programme");
  if (leads.length > 400) return hold("unusually large board");
  // The founder's scope: technology companies, including their sales and marketing teams.
  // One IT vacancy does not make a car dealer a technology company, so it needs a fair share of
  // technical roles, or an advert that describes a technology business in several words.
  const technical = leads.filter((l) => l.tech).length;
  const words = provider === "ashby" ? 2 : provider === "greenhouse" || provider === "lever" ? 3 : 4;
  const technology = technical >= 10 || technical >= leads.length * 0.2 || read.tech >= 0.2 || read.signals >= words;
  if (!technology && mostlyService(leads)) return hold("mainly frontline, care or shop work");
  const countries: Record<string, number> = {};
  for (const l of leads) countries[l.country] = (countries[l.country] ?? 0) + 1;
  return { read, name, company, technology, leads, countries };
}

/** Boards that carry each other's adverts: syndicators, mirrors and renamed duplicates. */
export function mirrored(reads: BoardRead[]) {
  const owners = new Map<string, BoardRead[]>(), held = new Map<string, string>();
  for (const read of reads) {
    const shared = new Map<BoardRead, number>();
    const bodies = new Set(read.leads.map((l) => l.title.toLowerCase() + "|" + l.body));
    for (const body of bodies) {
      const others = owners.get(body) ?? [];
      for (const other of others) shared.set(other, (shared.get(other) ?? 0) + 1);
      owners.set(body, [...others, read]);
    }
    // The first (larger) board stays. The copy is held.
    for (const [other, n] of shared) if (n * 2 >= bodies.size) held.set(read.board, other.board);
  }
  return held;
}
