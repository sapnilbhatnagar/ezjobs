// Understanding what a search means before it runs (user request 20 October 2026).
// "product manager jobs", "remote bamnking roles over £80k", "senior designer at a fintech"
// become a role (matched against job titles), a sector (matched against company sector tags),
// work mode, seniority and pay, plus whatever free words remain (titles, companies, places).
// Deterministic and instant: no request leaves the browser to read a query.

export interface QueryIntent {
  /** Only inferred on a worldwide search. An explicit place stays in control. */
  city?: string;
  /** Free words left after understanding, searched in titles, companies and places. */
  keywords: string;
  /** Word-start title prefixes, for example "product manag". */
  roles: string[];
  roleLabel?: string;
  sector?: string;
  sectorLabel?: string;
  workplace?: "Remote" | "Hybrid" | "On-site";
  senior?: boolean;
  minSalary?: number;
  /** Plain-language pieces of what was understood, for the "Searching for" line. */
  understood: string[];
  /** Words that were corrected, so the UI can say so. */
  corrected: [string, string][];
}

interface Family {
  label: string;
  triggers: string[];
  titles: string[];
}

// Role families. Triggers are what people type; titles are word-start prefixes in job titles.
const roles: Family[] = [
  { label: "Product manager", triggers: ["product manager", "product managers", "product management", "pm", "pms", "product owner", "product lead", "head of product", "product director", "apm"], titles: ["product manag", "product owner", "product lead", "head of product", "director of product", "product director", "vp of product", "vp product", "group product", "associate product manag"] },
  { label: "Product designer", triggers: ["product designer", "product design", "ux designer", "ui designer", "ux", "ui", "ux ui", "interaction designer", "designer", "designers", "design"], titles: ["design", "ux", "ui ", "user experience", "user researcher"] },
  { label: "User researcher", triggers: ["user researcher", "ux researcher", "user research", "design researcher"], titles: ["user research", "ux research", "design research", "researcher"] },
  { label: "Engineering manager", triggers: ["engineering manager", "head of engineering", "vp engineering", "cto", "engineering lead"], titles: ["engineering manag", "head of engineering", "engineering lead", "vp of engineering", "vp engineering", "director of engineering", "cto"] },
  { label: "Backend engineer", triggers: ["backend", "back end", "backend engineer", "backend developer", "server side"], titles: ["backend", "back end", "back-end", "server"] },
  { label: "Frontend engineer", triggers: ["frontend", "front end", "frontend engineer", "frontend developer", "react developer", "react"], titles: ["frontend", "front end", "front-end", "react", "ui engineer", "web engineer"] },
  { label: "Full stack engineer", triggers: ["full stack", "fullstack", "full-stack"], titles: ["full stack", "fullstack", "full-stack"] },
  { label: "Mobile engineer", triggers: ["mobile", "ios", "android", "mobile developer", "mobile engineer", "react native", "swift", "kotlin"], titles: ["mobile", "ios", "android"] },
  { label: "Platform and infrastructure", triggers: ["devops", "sre", "site reliability", "platform engineer", "infrastructure", "cloud engineer", "platform"], titles: ["devops", "site reliability", "sre", "platform", "infrastructure", "cloud", "reliability"] },
  { label: "Data scientist", triggers: ["data scientist", "data science", "data scientists"], titles: ["data scien", "applied scien", "decision scien"] },
  { label: "Data engineer", triggers: ["data engineer", "data engineering", "analytics engineer", "etl"], titles: ["data engineer", "analytics engineer", "data platform"] },
  { label: "Data analyst", triggers: ["data analyst", "analyst", "analysts", "analytics", "business analyst", "bi", "business intelligence", "insights"], titles: ["analyst", "analytics", "insight", "business intelligence"] },
  { label: "Machine learning", triggers: ["machine learning", "ml", "ml engineer", "mle", "deep learning", "ai engineer", "research scientist", "research engineer", "nlp", "computer vision"], titles: ["machine learning", "ml ", "ml engineer", "ai engineer", "research scien", "research engineer", "applied scien", "deep learning", "computer vision", "nlp"] },
  { label: "Security engineer", triggers: ["security engineer", "security", "cybersecurity", "appsec", "infosec"], titles: ["security", "appsec", "infosec"] },
  { label: "QA and test", triggers: ["qa", "quality assurance", "test engineer", "tester", "sdet"], titles: ["qa", "quality", "test", "sdet"] },
  { label: "Software engineer", triggers: ["software engineer", "software engineers", "software developer", "developer", "developers", "programmer", "swe", "coder", "engineer", "engineers", "engineering", "software", "coding", "tech"], titles: ["engineer", "developer", "programmer"] },
  { label: "Marketing", triggers: ["marketing", "marketer", "growth", "brand", "content", "seo", "social media", "performance marketing", "copywriter", "comms", "communications", "pr"], titles: ["marketing", "growth", "brand", "content", "seo", "social", "communications", "copywrit", "public relations"] },
  { label: "Sales", triggers: ["sales", "account executive", "ae", "business development", "bdr", "sdr", "partnerships", "account manager", "salesperson", "commercial"], titles: ["sales", "account exec", "business develop", "partnership", "account manag", "bdr", "sdr", "commercial", "revenue"] },
  { label: "Customer success", triggers: ["customer success", "customer support", "support", "customer service", "customer experience", "cx", "customer"], titles: ["customer", "support", "client success", "client services"] },
  { label: "Finance", triggers: ["finance", "accountant", "accounting", "accounts", "fp&a", "fpa", "controller", "tax", "audit", "bookkeeper", "cfo", "treasury"], titles: ["financ", "accountant", "accounting", "accounts", "fp&a", "controller", "tax", "audit", "treasur", "cfo", "payroll"] },
  { label: "Operations", triggers: ["operations", "ops", "operation", "bizops", "business operations", "strategy and operations"], titles: ["operations", "ops", "bizops", "strategy"] },
  { label: "People and recruiting", triggers: ["hr", "human resources", "people", "recruiter", "recruiting", "recruitment", "talent", "talent acquisition", "people partner"], titles: ["people", "recruit", "talent", "hr ", "human resources"] },
  { label: "Legal and compliance", triggers: ["legal", "lawyer", "counsel", "solicitor", "paralegal", "compliance", "regulatory", "privacy"], titles: ["legal", "counsel", "lawyer", "solicitor", "paralegal", "compliance", "regulatory", "privacy"] },
  { label: "Project and programme", triggers: ["project manager", "programme manager", "program manager", "delivery manager", "scrum master", "project management", "tpm"], titles: ["project manag", "programme manag", "program manag", "delivery manag", "scrum", "technical program"] },
  { label: "Consulting", triggers: ["consultant", "consulting", "consultants", "advisory"], titles: ["consult", "advisor", "advisory"] },
  { label: "Quant and trading", triggers: ["quant", "quantitative", "trader", "trading", "quant researcher", "quant developer"], titles: ["quant", "trader", "trading"] },
  { label: "Internships and graduate roles", triggers: ["intern", "internship", "internships", "graduate", "grad", "entry level", "apprentice", "apprenticeship", "placement", "junior"], titles: ["intern", "graduate", "junior", "apprentice", "entry", "placement", "associate"] },
  { label: "Solutions and sales engineering", triggers: ["solutions engineer", "sales engineer", "solutions architect", "forward deployed", "implementation"], titles: ["solutions", "sales engineer", "forward deployed", "implementation"] },
  { label: "Executive assistant", triggers: ["executive assistant", "office manager", "ea", "pa", "personal assistant", "admin", "administrator"], titles: ["executive assistant", "office", "assistant", "administrat"] },
];

/** Role types for the job list's filter: a label and the title prefixes it matches. */
export const ROLE_TYPES = roles.map(({ label, titles }) => ({ label, titles }));

const sectors: Family[] = [
  { label: "Banking and finance", triggers: ["banking", "bank", "banks", "fintech", "fintechs", "financial services", "payments", "lending", "insurtech", "insurance", "investment", "investing", "wealth", "hedge fund", "hedge funds", "neobank", "finance companies", "financial"], titles: ["finance"] },
  { label: "Health and life sciences", triggers: ["health", "healthcare", "healthtech", "medtech", "medical", "biotech", "pharma", "life sciences", "nhs", "clinical"], titles: ["health"] },
  { label: "AI and machine learning", triggers: ["ai", "artificial intelligence", "genai", "llm", "llms", "ai companies", "ai startups", "ai labs"], titles: ["ai"] },
  { label: "Climate and energy", triggers: ["climate", "climate tech", "cleantech", "energy", "renewables", "sustainability", "green", "net zero"], titles: ["climate"] },
  { label: "Crypto and web3", triggers: ["crypto", "web3", "blockchain", "defi", "bitcoin"], titles: ["crypto"] },
  { label: "Retail and ecommerce", triggers: ["ecommerce", "e-commerce", "retail", "fashion", "marketplace", "consumer"], titles: ["commerce"] },
  { label: "Games and entertainment", triggers: ["gaming", "games", "game", "video games", "esports"], titles: ["games"] },
  { label: "Cybersecurity", triggers: ["cybersecurity companies", "security companies", "cyber"], titles: ["security"] },
  { label: "Education", triggers: ["edtech", "education", "learning", "schools"], titles: ["education"] },
  { label: "Travel and mobility", triggers: ["travel", "mobility", "transport", "automotive", "travel tech"], titles: ["mobility"] },
  { label: "Food and delivery", triggers: ["food", "foodtech", "restaurants", "grocery", "delivery companies"], titles: ["food"] },
  { label: "Property", triggers: ["proptech", "property", "real estate", "housing"], titles: ["property"] },
  { label: "Legal", triggers: ["legaltech", "legal tech", "law firms"], titles: ["legal"] },
  { label: "Media and marketing", triggers: ["media", "publishing", "advertising", "agencies", "agency", "adtech"], titles: ["media"] },
];

const workplaces: [string[], QueryIntent["workplace"]][] = [
  [["remote", "remotely", "wfh", "work from home", "from home", "fully remote", "anywhere"], "Remote"],
  [["hybrid", "flexible"], "Hybrid"],
  [["on site", "onsite", "on-site", "in office", "in-office", "office based", "office-based", "in person"], "On-site"],
];
const seniorWords = ["senior", "sr", "lead", "staff", "principal", "head of", "experienced"];
const filler = new Set(
  "a an the and or of for to in at on with near me my i im i'm want looking look find show get give any some all latest best good great top job jobs role roles position positions vacancy vacancies opening openings opportunity opportunities career careers hiring hire work working company companies startup startups based around nearby close please".split(" "),
);

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/[’']/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\bu\.(k|s)\b/g, "u$1")
    .replace(/\.+(?=\s|$)/g, "")
    .replace(/£/g, " £")
    .replace(/\b(\d{2,3}),000\b/g, "$1k")
    .replace(/[^\p{L}0-9£&+'#".\s-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

function distance(a: string, b: string) {
  if (Math.abs(a.length - b.length) > 2) return 3;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++) {
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d[i][j] = Math.min(d[i][j], d[i - 2][j - 2] + 1);
    }
  return d[a.length][b.length];
}

const vocabulary = new Set<string>();
for (const f of [...roles, ...sectors]) for (const t of f.triggers) for (const w of t.split(" ")) if (w.length >= 4) vocabulary.add(w);
for (const [ws] of workplaces) for (const t of ws) for (const w of t.split(" ")) if (w.length >= 4) vocabulary.add(w);
for (const w of [...seniorWords, ...filler]) if (w.length >= 4) vocabulary.add(w);

/** Fixes a likely typo against the search vocabulary: one edit for short words, two for long. */
function correct(word: string): string {
  // One edit for ordinary words, two only for long ones, so names like Deliveroo stay intact.
  if (word.length < 5 || vocabulary.has(word) || /[^a-z]/.test(word)) return word;
  let best = word,
    bestScore = word.length >= 10 ? 3 : 2;
  for (const candidate of vocabulary) {
    if (candidate[0] !== word[0] && word.length < 7) continue;
    if (candidate.length < 5 || Math.abs(word.length - candidate.length) >= bestScore) continue;
    const score = distance(word, candidate);
    if (score < bestScore) {
      best = candidate;
      bestScore = score;
    }
  }
  return best;
}

function take(tokens: string[], phrases: string[]): number {
  // Longest phrase first; returns how many tokens matched at the start, or 0.
  let longest = 0;
  for (const phrase of phrases) {
    const words = phrase.split(" ");
    if (words.length > longest && words.every((w, i) => tokens[i] === w)) longest = words.length;
  }
  return longest;
}

const places = new Map([
  ["london", "london"], ["new york", "new-york"], ["new york city", "new-york"],
  ["uk", "country:GB"], ["united kingdom", "country:GB"],
  ["us", "country:US"], ["usa", "country:US"], ["united states", "country:US"],
]);

export function interpretQuery(raw: string, scope = "world"): QueryIntent {
  const intent: QueryIntent = { keywords: "", roles: [], understood: [], corrected: [] };
  const original = norm(raw.slice(0, 160));
  if (!original) return intent;
  // Salary such as "£80k", "80k+", "over 70k", "100,000".
  const text = original.replace(/-?"[^"]+"|(?:^|\s)(?:over|above|from|min(?:imum)?|at least|\+)?\s*£?\s*(\d{2,3})k\b\+?/g, (part, n) => {
    if (!n) return part;
    intent.minSalary = Number(n) * 1000;
    return " ";
  });
  // Keep quoted phrases and exclusions intact for both catalogue engines.
  const tokens = (text.match(/-?"[^"]+"|\S+/g) ?? []).map((w) => {
    const fixed = correct(w);
    if (fixed !== w) intent.corrected.push([w, fixed]);
    return fixed;
  });
  // A place can introduce the search or follow the title. Keep an explicit selection in control.
  for (let size = Math.min(3, tokens.length); size && !intent.city; size--) {
    for (const start of [tokens.length - size, 0]) {
      const name = tokens.slice(start, start + size).join(" "), city = places.get(name);
      if (!city || (scope !== "world" && scope !== city)) continue;
      if (name === "us" && !/\bU\.?S\b/.test(raw) && !["in", "the"].includes(tokens[start - 1] ?? "")) continue;
      intent.city = city;
      intent.understood.push(name.replace(/\b\w+/g, w => w.length <= 3 && city.startsWith("country:") ? w.toUpperCase() : w[0].toUpperCase() + w.slice(1)));
      tokens.splice(start, size);
      break;
    }
  }
  const rest: string[] = [];
  let level = "";
  let role: Family | undefined, sector: Family | undefined;
  for (let i = 0; i < tokens.length; ) {
    const tail = tokens.slice(i);
    if (/^(internships?|intern|graduate|junior)$/.test(tokens[i])) {
      level = tokens[i++].replace(/^intern(ship)?s?$/, "internship");
      continue;
    }
    const wp = workplaces.map(([p, v]) => [take(tail, p), v] as const).find(([n]) => n > 0);
    if (wp) {
      intent.workplace = wp[1];
      i += wp[0];
      continue;
    }
    const sen = take(tail, seniorWords);
    if (sen && !take(tail, ["head of product", "head of engineering", "lead engineer", "product lead", "engineering lead"])) {
      intent.senior = true;
      i += sen;
      continue;
    }
    // Prefer the longest match among roles and sectors at this position.
    const r = roles.map((f) => [take(tail, f.triggers), f] as const).sort((a, b) => b[0] - a[0])[0];
    const s = sectors.map((f) => [take(tail, f.triggers), f] as const).sort((a, b) => b[0] - a[0])[0];
    if (r[0] && r[0] >= s[0] && !role) {
      role = r[1];
      i += r[0];
      continue;
    }
    if (s[0] && !sector) {
      sector = s[1];
      i += s[0];
      continue;
    }
    if (r[0] && role) {
      i += r[0];
      continue;
    }
    if (!filler.has(tokens[i]) && !(tokens[i] === "new" && i === 0 && /^(jobs?|roles?|openings?|vacancies)$/.test(tokens[i + 1]))) rest.push(tokens[i]);
    i++;
  }
  // "finance" alone is a job function; "finance" next to a role means the sector.
  if (role?.label === "Finance" && rest.length === 0 && /\b(bank|fintech)/.test(original) && !sector) {
    sector = sectors[0];
  }
  if (role) {
    intent.roles = role.titles.map((t) => t.trim()).filter((t) => /^[a-z0-9][a-z0-9 &-]{0,40}$/.test(t));
    intent.roleLabel = role.label;
    intent.understood.push(role.label);
  }
  if (level) {
    if (role) rest.push(level);
    else {
      intent.roles = [level === "internship" ? "intern" : level];
      intent.understood.push(level);
    }
  }
  if (sector) {
    intent.sector = sector.titles[0];
    intent.sectorLabel = sector.label;
    intent.understood.push(sector.label);
  }
  if (intent.workplace) intent.understood.push(intent.workplace);
  if (intent.senior) intent.understood.push("Senior");
  if (intent.minSalary) intent.understood.push(`${/[$€]/.exec(raw)?.[0] ?? "£"}${intent.minSalary / 1000}k+`);
  intent.keywords = rest.join(" ").slice(0, 160);
  if (intent.keywords && intent.understood.length) intent.understood.push(`“${intent.keywords}”`);
  // Nothing understood: search the words as typed, across whole postings, as before.
  if (!intent.understood.length) intent.keywords = original.slice(0, 160);
  return intent;
}
