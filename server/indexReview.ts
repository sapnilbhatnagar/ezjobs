// Which boards the job index may show. The same intent as the catalogue's review: an employer
// advertising its own work, under a name that identifies it. Everything else is held with a reason.
import { companyId, employerName, shortName } from "./intake.ts";
import { CLIENT, type Light } from "./jobLight.ts";

const agencies = /\b(?:recruit\w*|staffing|personalvermittlung|personaldienstleist\w*|personalservice|zeitarbeit|headhunt\w*|talent (?:partners?|solutions?|acquisition|network|group|on demand)|executive search|search (?:partners?|group|associates)|manpower\w*|randstad|adecco|akkodis|hays|jobagentur|employment (?:agency|services|solutions|professionals)|outstaff\w*|body ?leasing|job ?board|bemanning|uitzend\w*|detachering|interim|temp(?:s|ing) (?:agency|services)|workforce (?:solutions|management group)|personnel|placement (?:services|group)|contingent|kelly services|robert half|aerotek|actalent|teksystems|insight global|kforce|apex systems|allegis|experis|spherion|peopleready|truebl?ue|cybercoders|jobot|motion recruitment|michael page|pagegroup|robert walters|sthree|nigel frank|harvey nash|gi group|synergie|tempo[- ]team|start people|youngcapital|olympia uitzend\w*|aya healthcare|amn healthcare|cross country healthcare|vaco|beacon hill|volt workforce|express employment\w*|labor ?max|labor ?finders|crossover|turing|toptal|braintrust|remote people|hire ?(?:feed|quest|art|right now)|jobs? for humanity|career ?(?:builder|center|connection)s?)\b/i;
// Names that a hiring system fills in by itself, or that describe a page rather than an employer.
const placeholder = /saasfaprod|\bfa[ -][a-z]{4}\b|^(?:home ?page|candidate (?:experience|self ?service)|recommended jobs|career (?:site|section|page|opportunities)|external(?: careers?| site)?|internal|job search|join (?:us|our team)|work (?:with|for) us|welcome|search jobs|vacancies|opportunities|default|cx_?\d*|site \d+|careers? (?:at|site)|untitled|n\/a|none|company name)$/i;
const site = /\b(?:test|sandbox|demo|staging|uat|dev\d*|internal|referr\w*|alumni|rehire|contractors?|contingent)\b/i;
/** Held after a person read the name: job boards, staffing and resold vacancies. */
export const heldByName = new Set<string>([]);

const tidy = (name: string | undefined) => name
  ?.replace(/\s+(?:job opportunities|career (?:site|section|page|opportunities|centre|center)|careers? (?:portal|website|home)|candidate experience(?: site)?|external career site|- recommended jobs|recommended jobs|vacancies)$/i, "")
  .replace(/^(?:careers? (?:at|with)|jobs? (?:at|with)|work(?:ing)? (?:at|for)|join|welcome to)\s+/i, "").replace(/\s+[-|–]\s*$/, "").trim();
/** The first candidate that names an employer. */
export function boardEmployer(...names: (string | undefined)[]) {
  for (const raw of names) {
    const name = employerName(tidy(raw));
    // Text decoded twice ("â€“") and page-length titles are not names.
    if (name && name.length <= 60 && !/â€|Ã.|\uFFFD/.test(name) && !placeholder.test(name) && !placeholder.test(raw!.trim()) && !/^https?:|\.(?:com|co\.uk|de|nl|io)$/i.test(name)) return shortName(name);
  }
  return null;
}
export type Verdict = { name: string; company: string } | { held: string };
export function reviewBoard(board: string, names: (string | undefined)[], lights: Light[]): Verdict {
  const slug = board.slice(board.indexOf(":") + 1);
  // Oracle addresses start with a code. A directory that only knew the code is not a name.
  const code = slug.split(/[./]/)[0].replace(/-(?:saasfaprod\d*|dev|test)$/, "").replace(/^fa-/, "");
  const name = boardEmployer(...names.filter((n) => !board.startsWith("oracle:") || companyId(n ?? "").replace(/^fa-|-saasfaprod\d*$/g, "") !== code));
  if (!name) return { held: "employer name missing" };
  const company = companyId(name);
  if (company.length < 2) return { held: "employer name missing" };
  if (site.test(slug.replace(/[-_/.]/g, " "))) return { held: "not a public employer board" };
  if (/\bnhs\b/i.test(name + " " + slug)) return { held: "excluded employer" };
  if (heldByName.has(company)) return { held: "held by name" };
  if (agencies.test(name) || agencies.test(slug.replace(/[-_]/g, " "))) return { held: "recruiter or client work" };
  const read = lights.filter((l) => l.text), client = read.filter((l) => l.flags & CLIENT).length;
  if (client >= 2 && client * 3 >= read.length) return { held: "recruiter or client work" };
  if (lights.length >= 12 && !board.startsWith("oracle:")) {
    // One advert under many titles, or one title in endless towns, is a lead generator.
    const bodies = new Set(read.map((l) => l.body));
    if (read.length >= 12 && bodies.size * 4 < read.length) return { held: "repeated advert text" };
    if (new Set(lights.map((l) => l.title.toLowerCase())).size * 8 < lights.length) return { held: "repeated advert titles" };
  }
  return { name, company };
}
