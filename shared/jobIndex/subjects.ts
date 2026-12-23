// The subjects people search internships and first jobs by. "Marketing Intern" names no job of its own,
// so a subject reads the title as well as the families it belongs to.
import { families } from "./titles.ts";

type Subject = { slug: string; name: string; groups?: string[]; roles?: string[]; not?: string[]; title: RegExp };
const list: Subject[] = [
  { slug: "software-engineering", name: "software engineering", roles: ["software-engineer", "full-stack-engineer", "backend-engineer", "frontend-engineer", "mobile-developer", "android-developer", "ios-developer", "web-developer", "java-developer", "python-developer", "dotnet-developer", "php-developer", "devops-engineer", "site-reliability-engineer", "cloud-engineer", "embedded-engineer", "game-developer", "qa-engineer", "cpp-developer", "javascript-developer", "golang-developer", "forward-deployed-engineer"], title: /\bsoftware|\bdevelopers?\b|\bprogrammier|\bdeveloppement (?:web|logiciel|informatique)/ },
  { slug: "data-science", name: "data science and AI", groups: ["Data and AI"], title: /\bdata\b|\bmachine learning|\bai\b|\bartificial intelligence|\banalytics\b|\bdatenanaly|\bkunstliche intelligenz/ },
  { slug: "cyber-security", name: "cyber security", roles: ["security-engineer"], title: /\bcyber/ },
  { slug: "engineering", name: "engineering", groups: ["Engineering"], roles: ["civil-engineer", "structural-engineer", "software-engineer", "electrical-engineer"], title: /\bengineer|\w*ingenieur|\bingenier|\bingegner|\bingenjor/ },
  { slug: "mechanical-engineering", name: "mechanical engineering", roles: ["mechanical-engineer"], title: /\bmechanical\b|\bmaschinenbau|\bmecani|\bwerktuigbouw/ },
  { slug: "electrical-engineering", name: "electrical engineering", roles: ["electrical-engineer", "hardware-engineer"], title: /\belectrical\b|\belektro|\belectroni/ },
  { slug: "civil-engineering", name: "civil engineering", roles: ["civil-engineer", "structural-engineer"], title: /\bcivil\b|\bbauingenieur|\bgenie civil/ },
  { slug: "construction", name: "construction", roles: ["construction-manager", "quantity-surveyor", "estimator", "surveyor"], title: /\bconstruction\b|\bbauleit/ },
  { slug: "manufacturing", name: "manufacturing", roles: ["manufacturing-engineer", "process-engineer", "quality-engineer"], title: /\bmanufactur|\bproduktion\b/ },
  { slug: "information-technology", name: "IT", roles: ["it-support", "it-manager", "systems-administrator", "network-engineer", "database-administrator", "sap-consultant", "servicenow", "erp"], title: /\binformation technology|\binformati(?:k|que|ca)\b|\bict\b/ },
  { slug: "finance", name: "finance", roles: ["investment-banking", "investment-analyst", "quantitative-analyst", "actuary", "risk-analyst", "tax", "auditor", "payroll", "accounts-payable", "financial-analyst", "financial-advisor", "finance-manager", "accountant", "underwriter", "bookkeeper", "financial-controller", "fpa", "treasury", "credit-control", "internal-audit", "investor-relations", "pricing-analyst"], title: /\bfinan[czs]|\baccounting|\bbanking\b|\binvestment|\baudit|\btax\b|\bcontrolling\b|\bcomptab/ },
  { slug: "investment-banking", name: "investment banking", roles: ["investment-banking"], title: /\binvestment bank|\bm&a\b|\bglobal markets\b|\bcapital markets\b/ },
  { slug: "accounting", name: "accounting", roles: ["accountant", "auditor", "tax", "bookkeeper", "internal-audit"], title: /\baccounting|\baudit|\btax\b|\bcomptab|\bbuchhalt/ },
  { slug: "law", name: "legal", roles: ["lawyer", "paralegal", "contracts-manager", "privacy"], title: /\blegal\b|\blaw\b|\bjuri(?:st|di)/ },
  { slug: "marketing", name: "marketing", groups: ["Marketing"], title: /\bmarketing|\bcommunications?\b|\bsocial media|\bbrand\b|\bkommunikation/ },
  { slug: "design", name: "design", roles: ["product-designer", "graphic-designer", "ux-researcher", "interior-designer", "architect"], title: /\bdesign(?:er)?\b(?! (?:engineer|verification|build))/ },
  { slug: "product-management", name: "product management", roles: ["product-manager", "product-owner"], title: /\bproduct (?:manage|intern)|\bproduktmanage/ },
  { slug: "project-management", name: "project management", roles: ["project-manager", "program-manager", "scrum-master"], title: /\bproject manage|\bprojektmanage|\bchef\S* de projet/ },
  { slug: "consulting", name: "consulting", roles: ["consultant", "strategy", "change-manager"], title: /\bconsult|\badvisory\b|\bstrateg|\bberatung|\bconseil/ },
  { slug: "human-resources", name: "human resources", roles: ["hr-manager", "recruiter", "learning-and-development", "hr-business-partner", "compensation-and-benefits"], title: /\bhuman resources|\bhr\b|\bressources humaines|\brecrui|\btalent\b|\bpersonal(?:wesen|entwicklung|abteilung|management)/ },
  { slug: "sales", name: "sales", roles: ["sales-representative", "account-executive", "business-development", "account-manager", "sales-manager", "revenue-operations", "sales-development-representative", "sales-engineer", "partnerships", "commercial-manager"], title: /\bsales\b|\bbusiness development|\bvertrieb|\bcommercial\b|\bverkoop/ },
  { slug: "customer-service", name: "customer service", roles: ["customer-service", "customer-success-manager", "support-specialist"], title: /\bcustomer (?:service|support|success|care)|\bkundenservice/ },
  { slug: "operations", name: "operations", roles: ["operations-manager", "operations-coordinator"], title: /\boperations?\b/ },
  { slug: "supply-chain", name: "supply chain", roles: ["supply-chain", "procurement", "buyer", "demand-planner"], title: /\bsupply chain|\blogisti|\bprocurement|\beinkauf|\bachats?\b|\binkoop/ },
  { slug: "research", name: "research and science", groups: ["Science and research"], title: /\bresearch|\br&d\b|\bscien|\brecherche|\bforschung|\blaborator/ },
  { slug: "sustainability", name: "sustainability", roles: ["sustainability", "renewable-energy"], title: /\bsustainab|\benvironment|\besg\b|\bclimate|\bnachhaltig|\brenewable/ },
];
const at = new Map(families.map((f, i) => [f.slug, i + 1]));
/** Families of each subject, numbered as the index numbers them, from one. */
export const covers: ReadonlyMap<string, ReadonlySet<number>> = new Map(list.map((s) => [s.slug, new Set([...(s.roles ?? []).map((r) => at.get(r)!), ...families.flatMap((f, i) => (s.groups?.includes(f.group) ? [i + 1] : []))])]));
export const subjects: ReadonlyMap<string, { slug: string; name: string }> = new Map(list.map((s) => [s.slug, s]));
/** Every subject of a title in lower case without accents. */
export const subjectsOf = (title: string, numbers: number[]) => list.filter((s) => numbers.some((n) => covers.get(s.slug)!.has(n)) || s.title.test(title)).map((s) => s.slug);
