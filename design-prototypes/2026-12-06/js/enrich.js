// Reading a posting's own words (prototype of the enrichment the database would do, plan track B).
// Everything here is found in the employer's text, never guessed: pay only as stated, workplace,
// years of experience, tools and skills named, languages asked for, and what it says about visas.
// Anything implausible is dropped rather than shown (RemJobs showed "£312k" for part-time sales).

const CURRENCY = { "£": "GBP", $: "USD", "€": "EUR", "₹": "INR" };
const NUM = String.raw`(\d{1,3}(?:[,.]\d{3})+|\d+(?:\.\d+)?)`;
const PAY = new RegExp(
  String.raw`([£$€₹])\s?${NUM}\s?([kK])?(?:\s?(?:-|–|—|to)\s?([£$€₹])?\s?${NUM}\s?([kK])?)?`,
  "g",
);
const PERIOD = [
  [/\b(per\s+annum|p\.\s?a\.?|pa\b|a\s+year|per\s+year|annual(ly)?|\/\s?(yr|year)|base\s+salary)/i, "year"],
  [/\b(per\s+day|a\s+day|\/\s?day|day\s+rate|daily)/i, "day"],
  [/\b(per\s+hour|an\s+hour|\/\s?(hr|hour)|hourly)/i, "hour"],
];
const RANGE = { year: [12000, 600000], day: [80, 3000], hour: [8, 400] };
const NOT_PAY = /(raised|funding|series\s+[a-e]|revenue|valuation|turnover|budget|\barr\b|investment|investors|customers|users|loans|transactions|portfolio|assets|deals)/i;
const PAY_WORDS = /(salary|compensation|\bpay\b|\bote\b|base|package|per\s+annum|range|remuneration|£)/i;

function amount(raw, k) {
  const value = Number(String(raw).replace(/[,.](?=\d{3}\b)/g, ""));
  return Number.isFinite(value) ? value * (k ? 1000 : 1) : NaN;
}

/** Pay as stated: { min, max, currency, period, ote, text } or null. */
export function findPay(text) {
  if (!text) return null;
  for (const m of text.matchAll(PAY)) {
    const after = text.slice(m.index + m[0].length, m.index + m[0].length + 70);
    const before = text.slice(Math.max(0, m.index - 70), m.index);
    // "$50m", "£2bn": money about the company, not the role.
    if (/^\s?(m|mn|bn|million|billion)\b/i.test(after)) continue;
    if (NOT_PAY.test(before) && !PAY_WORDS.test(before.slice(-30))) continue;
    const k1 = !!m[3],
      k2 = !!m[6];
    let lo = amount(m[2], k1 || (!m[3] && k2 && Number(m[2]) < 1000));
    let hi = m[5] ? amount(m[5], k2 || k1) : lo;
    if (!Number.isFinite(lo) || !Number.isFinite(hi)) continue;
    if (hi < lo) [lo, hi] = [hi, lo];
    const around = `${before.slice(-30)} ${after}`;
    let period = PERIOD.find(([re]) => re.test(around))?.[1] ?? null;
    if (!period) period = lo >= 12000 ? "year" : null;
    if (!period) continue;
    // Rupee salaries are written in full and are larger numbers for the same work.
    const [min, max] = m[1] === "₹" ? (period === "year" ? [150000, 40000000] : [Infinity, 0]) : RANGE[period];
    if (lo < min || hi > max || hi > lo * 3) continue;
    if (period === "year" && !PAY_WORDS.test(around) && !PAY_WORDS.test(before)) continue;
    return {
      min: lo,
      max: hi,
      currency: CURRENCY[m[1]],
      period,
      ote: /\bote\b|on[- ]target/i.test(around),
      text: m[0].trim(),
    };
  }
  return null;
}

/** The workplace the text describes, when the board did not say. */
export function findWorkplace(text) {
  if (!text) return null;
  const days = /(\d|one|two|three|four)\s+days?\s+(a|per)\s+week\s+(in|at|from)\s+(the|our)\s+(office|studio|hq)/i.exec(text);
  if (/\bhybrid\b/i.test(text) || days) {
    const words = { one: 1, two: 2, three: 3, four: 4 };
    const d = days ? Number(words[days[1].toLowerCase()] ?? days[1]) : null;
    return { value: "Hybrid", days: d };
  }
  if (/\b(fully remote|remote[- ]first|work from anywhere|100% remote|remote role|remote position|work remotely|remote working)\b/i.test(text)) return { value: "Remote" };
  if (/\b(on[- ]site|onsite|in[- ]office|office[- ]based|five days a week in|5 days a week in)\b/i.test(text)) return { value: "On-site" };
  return null;
}

/** The fewest years of experience the posting asks for. */
export function findYears(text) {
  if (!text) return null;
  const re = /(\d{1,2})\s*\+?\s*(?:(?:-|–|to)\s*(\d{1,2})\s*\+?\s*)?years?['’]?\s*(?:of\s+)?(?:relevant\s+|professional\s+|hands[- ]on\s+|commercial\s+|industry\s+|proven\s+)?(?:experience|exp\b)/gi;
  let low = null;
  for (const m of text.matchAll(re)) {
    const v = Number(m[1]);
    if (v >= 0 && v <= 20) low = low === null ? v : Math.min(low, v);
  }
  return low;
}

// Tools are named exactly; skills are the work. Short or ambiguous words (Go, R, C) are left out.
const TOOLS = [
  "SQL", "Python", "Excel", "Salesforce", "HubSpot", "Figma", "Jira", "Confluence", "TypeScript", "JavaScript",
  "React", "Node.js", "AWS", "GCP", "Azure", "Kubernetes", "Docker", "Terraform", "Java", "Kotlin", "Swift",
  "Scala", "Rust", "C\\+\\+", "C#", ".NET", "Ruby", "Rails", "PHP", "Golang", "PostgreSQL", "MySQL", "MongoDB",
  "Kafka", "Spark", "Airflow", "dbt", "Snowflake", "BigQuery", "Databricks", "Tableau", "Power BI", "Looker",
  "Amplitude", "Mixpanel", "Google Analytics", "GraphQL", "Zendesk", "Intercom",
  "Sales Navigator", "PyTorch", "TensorFlow", "Xero", "NetSuite", "SAP",
  "Adobe Creative Suite", "Photoshop", "Illustrator", "Webflow", "Marketo", "Datadog",
];
// Left out on purpose: names that are also ordinary words or applicant-system footers
// (Outreach, Segment, Notion, Sketch, Gong, Greenhouse, Workday).
const SKILLS = [
  "stakeholder management", "product discovery", "roadmap", "A/B testing", "experimentation", "user research",
  "data analysis", "financial modelling", "forecasting", "budgeting", "negotiation", "prospecting",
  "pipeline", "account management", "customer success", "onboarding", "copywriting", "SEO", "content strategy",
  "brand", "performance marketing", "machine learning", "LLMs", "statistics", "data modelling", "ETL",
  "CI/CD", "system design", "microservices", "API design", "accessibility", "design systems", "prototyping",
  "recruiting", "employee relations", "compliance", "risk management", "contract negotiation", "project management",
  "agile", "scrum", "people management", "mentoring",
];
const escape = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, (c) => (c === "\\" ? c : `\\${c}`));
const toolRe = TOOLS.map((t) => [t.replace(/\\/g, ""), new RegExp(`(^|[^A-Za-z0-9])${t.includes("\\") ? t : escape(t)}(?![A-Za-z0-9])`, /^[A-Z.#]+$/.test(t) ? "" : "i")]);
// Whole words only (an optional plural is allowed): "SEO" must not match "Seoul".
const skillRe = SKILLS.map((s) => [s, new RegExp(`(^|[^a-z])${escape(s)}s?(?![a-z])`, "i")]);

export function findNamed(text) {
  if (!text) return { tools: [], skills: [] };
  return {
    tools: toolRe.filter(([, re]) => re.test(text)).map(([name]) => name),
    skills: skillRe.filter(([, re]) => re.test(text)).map(([name]) => name),
  };
}

const LANGS = "German|French|Spanish|Italian|Dutch|Portuguese|Mandarin|Cantonese|Japanese|Arabic|Polish|Swedish|Danish|Norwegian|Finnish|Hebrew|Hindi|Korean|Turkish|Russian|Greek|Czech|Romanian|Hungarian";
const LANG_RE = new RegExp(`(?:fluen(?:t|cy)|native|business[- ]level|professional[- ]level|proficien(?:t|cy))\\s+(?:in\\s+)?(?:written\\s+and\\s+spoken\\s+)?(${LANGS})|(${LANGS})[- ](?:speaking|speaker)`, "gi");
export function findLanguages(text) {
  if (!text) return [];
  const out = new Set();
  for (const m of text.matchAll(LANG_RE)) out.add((m[1] || m[2])[0].toUpperCase() + (m[1] || m[2]).slice(1).toLowerCase());
  return [...out];
}

/** What the posting itself says about visas, if anything. */
export function findVisa(text) {
  if (!text) return null;
  if (/(unable to|cannot|can't|can not|do not|don't|does not|doesn't|not able to)\s+(offer\s+|provide\s+)?(visa\s+)?sponsor/i.test(text) || /sponsorship\s+(is\s+)?not\s+(available|offered|provided)|no\s+visa\s+sponsorship/i.test(text))
    return "not offered";
  if (/(visa\s+sponsorship\s+(is\s+)?(available|offered|provided)|(we|can)\s+(will\s+)?sponsor\s+(your\s+)?visa|offer\s+visa\s+sponsorship)/i.test(text)) return "offered";
  return null;
}

function plain(html) {
  return String(html ?? "")
    .replace(/<\s*(br|\/p|\/li|\/h\d)\s*\/?>/gi, "\n")
    .replace(/<li[^>]*>/gi, "\n• ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;|&rsquo;/g, "’")
    .replace(/[ \t]+/g, " ")
    .replace(/\n\s*\n\s*\n+/g, "\n\n")
    .trim();
}

/** Everything the prototype reads from one open posting. */
export function readPosting(detail, role) {
  const text = plain(detail.description || detail.excerpt || "");
  const named = findNamed(text);
  const statedPay =
    detail.salary_min != null || detail.salary_max != null
      ? { min: detail.salary_min ?? detail.salary_max, max: detail.salary_max ?? detail.salary_min, currency: detail.currency ?? "GBP", period: "year", ote: false, text: "" }
      : null;
  return {
    text,
    hasText: text.length > 80,
    pay: statedPay ?? findPay(text),
    workplace: role?.wp === "Not stated" ? findWorkplace(text) : null,
    years: findYears(text),
    tools: named.tools,
    skills: named.skills,
    languages: findLanguages(text),
    visa: findVisa(text),
  };
}
