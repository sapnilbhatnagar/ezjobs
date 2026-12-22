// Which boards the job index may show. The same intent as the catalogue's review: an employer
// advertising its own work, under a name that identifies it. Everything else is held with a reason.
import { companyId, employerName, reviewedOut, shortName } from "./intake.ts";
import { CLIENT, type Light } from "./jobLight.ts";

const agencies = /\b(?:recruit\w*|staffing|personalvermittlung|personaldienstleist\w*|personalservice|zeitarbeit|headhunt\w*|talent (?:partners?|solutions?|acquisition|network|group|on demand)|executive search|search (?:partners?|group|associates)|manpower\w*|randstad|adecco|akkodis|hays|jobagentur|employment (?:agency|services|solutions|professionals)|outstaff\w*|body ?leasing|job ?board|bemanning|uitzend\w*|detachering|interim|temp(?:s|ing) (?:agency|services)|workforce (?:solutions|management group)|personnel|placement (?:services|group)|contingent|kelly services|robert half|aerotek|actalent|teksystems|insight global|kforce|apex systems|allegis|experis|spherion|peopleready|truebl?ue|cybercoders|jobot|motion recruitment|michael page|pagegroup|robert walters|sthree|nigel frank|harvey nash|gi group|synergie|tempo[- ]team|start people|youngcapital|olympia uitzend\w*|aya healthcare|amn healthcare|cross country healthcare|vaco|beacon hill|volt workforce|express employment\w*|labor ?max|labor ?finders|crossover|turing|toptal|braintrust|remote people|hire ?(?:feed|quest|art|right now)|jobs? for humanity|career ?(?:builder|center|connection)s?)\b/i;
// Names that a hiring system fills in by itself, or that describe a page rather than an employer.
const placeholder = /saasfaprod|\bfa[ -][a-z]{4}\b|^(?:home ?page|candidate (?:experience|self ?service)(?: site)?(?: - .*)?|recommended jobs|carri[eè]res?|karjera|canal empleo|la empresa|business operations and legal|career (?:site|section|page|opportunities)|external(?: careers?| site)?|internal|job search|join (?:us|our team)|work (?:with|for) us|welcome|search jobs|vacancies|opportunities|default|cx_?\d*|site \d+|careers? (?:at|site)|untitled|n\/a|none|company name)$|\b(?:stealth|confidential|undisclosed)\b/i;
const site = /\b(?:test|sandbox|demo|staging|uat|dev\d*|internal|referr\w*|alumni|rehire|contractors?|contingent)\b/i;
/** Held after the names were read on 22 December 2026: staffing firms, talent marketplaces, funds that
 * list their portfolio, trainee schemes and sites whose title is not an employer. */
export const heldByName = new Set([
  "10x-value-partners", "2026-summer-intern-program", "8vc", "academic-work-sweden", "access-holdings", "actual-talent", "agil-arbetskraft", "aim-executive", "alliance-defending-freedom-private",
  "alliance-solutions-group", "alphabe-insight", "amplhire", "andara-economy", "andara-professionals", "apprenticely", "arthur-grand-technologies", "asap-work", "ascend-partner-firms", "ash-people",
  "assist-office-support-services", "attain-talent", "auren-personas", "axiom-talent-platform", "bc-tech-pro", "bemannia", "birn-partners", "brinch-and-partners", "buzzclan",
  "capital-development-services", "capitol-view-transitional-care-center", "caraffi", "careers-in-travel-destination-planners", "centerline-drivers", "centurion-search", "chabez-tech",
  "charlotte-rannaud-recrutement", "cielo-projects", "cip-marketing", "clean-energy-jobs-program", "climate-corps", "commercial-real-estate-company", "connected-internal", "cook-systems", "cruit-as",
  "cystems-logic", "dc", "derex-technologies", "din-rekryteringspartner-i-umea", "distro", "dore-partnership", "early-talent-and-internships", "eiro-personals", "elitebrain", "embedding-vc",
  "en-online-birds", "energize-colleges", "enterprise-solutions", "epyc-clh-ca", "equip-by-job-and-talent", "esource-corp", "european-sales-group", "ewor", "fora-interview-calendar",
  "ford-model-e-u-s", "form3-via-otta", "forum-ventures", "future-people", "g2i", "gigstep", "ginas-tech", "gire-sverige", "global-partner", "goldstone-partners", "grail-talent",
  "hammer-and-hanborg-sverige", "hansson-and-partners", "harnham", "hatch-it", "hayes-locums", "headkount", "hr-campus-ag-2", "hr-dpt", "hrspecialist-italia", "hto-emp", "human-equation",
  "indie-campers-linkedin", "intelligent-employment", "iprh-conseil", "jcw-group", "job-and-talent", "job-and-talent-france", "job-and-talent-powered-by-multitempo", "jobs-by-nordics",
  "jobs-in-fitness", "kfx-hr-partner", "kohr-consulting", "latamcent", "lenmar-consulting", "lhi-group", "lincoln-property-company-through-linkedin", "linda-werner-and-associates",
  "linkedin-job-wrapping", "ljung-kompetensforsorjning", "lucid-software-extra", "lufthavnsvikar", "luminous-technology-group", "m13", "magna-tech-website", "master-search-solutions",
  "mero-rekrytering", "method-search-consultants", "mgroup-consultoria-en-rrhh", "mint-people", "myhr-llc", "network-firms", "next-step-systems", "numa-management-associates", "oc-agency",
  "oggi-lavoro-spa", "one", "opsales", "parallel-partners", "pear-vc", "phillytech-co", "phizenix", "pinterest-job-advertisements", "prime-executive-office", "private", "private-destinations",
  "pro-spectus", "prosidian-consulting", "ps-partner", "qureos", "rbanw", "rebel-talent", "reclut", "red-clover-hr", "rede-consulting-services", "rede-people-as", "referrals-only",
  "res-consultant-group", "rithum-linkedin-board", "rubino-rekrytering", "ryz-labs", "s-conley", "saas", "sales", "sanmar-internal", "sbt-global", "sd-worx-jobs-and-professionals", "search-leaders",
  "search4s-dustgoat", "seniorstyrken", "sententia-rekrytering-and-konsult", "set-up", "skagerak-consulting", "skill-kompetenspartner", "smartsheet-job-ads", "sns-one", "source-multiplier",
  "space-programs", "sperton-global-as", "staffmatch", "staples-canada", "startekk", "steinhem-direct-search", "stella-rekrytering-and-ledarskap", "strategic-hr-client-job-openings", "sway-sourcing",
  "syncreon-consulting", "talent-connection", "talent-factor", "talent-matchmakers", "talentin", "talentx", "techno", "techtrueup", "teklysium", "temporing", "teneo-external-feed-for-linkedin",
  "the-global-talent-co", "the-inside-job", "the-jungle", "the-panaro-group", "the-people-brand", "third-party-job-posts", "track-management", "trainee-i-molderegionen-tim", "trainee-trondelag",
  "travoom", "trekki", "trinity-park-talent-opportunities", "umt-internal", "uniq-competence", "us-internships-public", "wayout-consulting", "we-are-rosie", "westaff-sweden", "will-rh", "wippii-work",
  "workster", "workyn-recrutement", "world-wide-professional-solutions", "xamera", "xceedsearch-com", "xyant-technology", "zrg-partners",
]);
/** Boards that borrow a well-known company's name, or use one that others share. */
const heldByAddress = new Set(["smartrecruiters:meta1", "smartrecruiters:walmart30", "smartrecruiters:tmsllc"]);

/** Shops, restaurants and fuel stops, read on 22 December 2026. Their branches use titles that are office jobs elsewhere. */
const chains = new Set([
  "academy-sports-outdoors", "advance-auto-parts", "at-home", "aubuchon-company", "birkenstock", "crocs", "cvs-health", "din-tai-fung", "dutch-bros-coffee",
  "five-below", "five-guys", "fleet-farm", "floor-and-decor", "giant-eagle", "h-and-m-group", "hertz", "hugo-boss", "kwik-trip", "lowe-s", "maurices", "michaels", "national-vision", "new-balance",
  "p-f-chang-s", "petco", "purpose-financial", "raising-cane-s", "rally-house", "sally-beauty-holdings", "samsonite", "sendik-s-food-market", "sephora", "skechers",
  "spencer-s-and-spirit-halloween", "texas-roadhouse", "the-tile-shop", "warby-parker", "whataburger",
]);
const branch = new RegExp([
  String.raw`\b(?:full|part)[- ]?time\b|\b[fp]t\b|\bin[- ]training\b|\b(?:interim|bilingual)? ?support lead\b|\bmerchandising service|\bservice associate|\bpro ?services|\bconnected customer|\bfreight\b`,
  String.raw`\b(?:animal|aquatics|clinic (?:advis[eo]r|lead)|playcare|vetco|vet assistant|grooming|framing|car wash|key carrier|beauty|optical|tile|front[- ]end|back[- ]end (?:clerk|dep)|department|dept)\b`,
  String.raw`^(?:(?:senior|sr\.?|night|weekend|overnight|interim)\s+)*(?:(?:assistant|asst\.?|general|store|sales|merchandis(?:e|ing)|customer (?:experience|service)|food|kitchen|shift|floor|front of house|restaurant|operations|branch|center|market delivery|team|frame)\s+)+(?:manager|supervisor|lead|specialist|associate|assistant|coworker)s?(?:$|\s*[-–,/(|:]|\s+\d)|^(?:manager|assistant|associate)$|^customer service(?:$|\s*- )`,
].join("|"), "i");
export const branchJob = (company: string, title: string) => chains.has(company) && branch.test(title.trim());

const tidy = (name: string | undefined) => name
  ?.replace(/\s+(?:job opportunities|career (?:site|section|page|opportunities|centre|center)|careers? (?:portal|website|home)|candidate experience(?: site)?|external career site|- recommended jobs|recommended jobs|vacancies)$/i, "")
  .replace(/^(?:careers? (?:at|with)|jobs? (?:at|with)|work(?:ing)? (?:at|for)|join|welcome to)\s+/i, "").replace(/\s+[-|–]\s*$/, "").trim();
/** The first candidate that names an employer. */
export function boardEmployer(...names: (string | undefined)[]) {
  for (const raw of names) {
    const name = employerName(tidy(raw));
    // Text decoded twice ("â€“") and page-length titles are not names.
    if (name && name.length <= 60 && !/â€|Ã.|\uFFFD/.test(name) && !placeholder.test(name) && !placeholder.test(raw!.trim()) && (!/^https?:|\.(?:com|co\.uk|de|nl|io)$/i.test(name) || /^[A-Z][A-Za-z0-9-]+\.(?:com|io)$/.test(name))) return shortName(name);
  }
  return null;
}
export type Verdict = { name: string; company: string } | { held: string };
/** "confirmed" is the name a person gave the board after reading who is behind it. */
export function reviewBoard(board: string, names: (string | undefined)[], lights: Light[], confirmed?: string): Verdict {
  const slug = board.slice(board.indexOf(":") + 1);
  // Oracle addresses start with a code. A directory that only knew the code is not a name.
  const code = slug.split(/[./]/)[0].replace(/-(?:saasfaprod\d*|dev|test)$/, "").replace(/^fa-/, "");
  const name = confirmed ?? boardEmployer(...names.filter((n) => !board.startsWith("oracle:") || companyId(n ?? "").replace(/^fa-|-saasfaprod\d*$/g, "") !== code));
  if (!name) return { held: "employer name missing" };
  const company = companyId(name);
  if (company.length < 2) return { held: "employer name missing" };
  if (site.test(slug.replace(/[-_/.]/g, " ")) || /\b(?:referrals?|employees?)$/i.test(name)) return { held: "not a public employer board" };
  if (/\bnhs\b/i.test(name + " " + slug)) return { held: "excluded employer" };
  if (heldByName.has(company) || reviewedOut.has(company) || heldByAddress.has(board.toLowerCase())) return { held: "held by name" };
  if (agencies.test(name) || agencies.test(slug.replace(/^(?:recruit\w*|talent)\./, "").replace(/[-_]/g, " "))) return { held: "recruiter or client work" };
  const read = lights.filter((l) => l.text), client = read.filter((l) => l.flags & CLIENT).length;
  if (client >= 2 && client * 3 >= read.length) return { held: "recruiter or client work" };
  if (lights.length >= 12 && !confirmed && !board.startsWith("oracle:")) {
    // One advert under many titles, or one title in endless towns, is a lead generator.
    const bodies = new Set(read.map((l) => l.body));
    if (read.length >= 12 && bodies.size * 4 < read.length) return { held: "repeated advert text" };
    if (new Set(lights.map((l) => l.title.toLowerCase())).size * 8 < lights.length) return { held: "repeated advert titles" };
  }
  return { name, company };
}
