// Which salary pages exist. Each one answers "what does this job pay here?" from the yearly pay
// employers state in their own adverts, and is published only when enough of them stand behind it.
import { familiesOf, levelOf, type Columns, type Head, type PageRow } from "./codec.ts";
import { slugOf, STAYS } from "./pages.ts";
import { currencyOf, isLand } from "./reach.ts";
import { families, familyBySlug, roleName } from "./titles.ts";

export const SALARIES = "/jobs/salaries";
/** One employer counts for at most this many adverts in a figure, so a single large one never sets it. */
export const EACH = 5;

type Kind = "country" | "countryRole" | "city" | "cityRole" | "stateRole" | "company";
const LEAST: Record<Kind, [adverts: number, employers: number]> = { country: [100, 25], countryRole: [20, 6], city: [60, 15], cityRole: [12, 5], stateRole: [15, 5], company: [8, 1] };

/** "Risk analyst salary", where the job lists say "risk jobs". */
const people: Record<string, string> = {
  "business-intelligence": "business intelligence analyst", "sap-consultant": "SAP consultant", "investment-analyst": "investment analyst", "quantitative-analyst": "quantitative analyst", actuary: "actuary", "risk-analyst": "risk analyst", auditor: "auditor", underwriter: "underwriter",
  compliance: "compliance officer", "contracts-manager": "contract manager", "seo-specialist": "SEO specialist", "social-media-manager": "social media manager", "event-manager": "event manager", "brand-manager": "brand manager", "ecommerce-manager": "ecommerce manager",
  "customer-success-manager": "customer success manager", "sales-representative": "sales representative", partnerships: "partnerships manager", "product-marketing-manager": "product marketing manager", "clinical-research": "clinical research associate",
};
export const payName = (family: number, code?: string) => people[families[family].slug] ?? roleName(family, code);
/** Whether an advert says what a qualified person earns in a year. Internships are paid by other rules. */
export const paysYearly = (i: number, c: Columns) => c.payMin[i] > 0 && levelOf(c.flags[i]) !== 1 && levelOf(c.flags[i]) !== 2;

function* addresses(i: number, c: Columns, head: Head): Generator<[path: string, kind: Kind, above: string]> {
  const roles = familiesOf(c, i).map((f) => families[f - 1].slug), company = head.companies[c.company[i]][0];
  yield [`${SALARIES}/company/${company}`, "company", SALARIES];
  for (let p = c.placeAt[i]; p < c.placeAt[i + 1]; p++) {
    const [country, city, , region] = head.places[c.place[p]], [code, land] = head.countries[country], base = `${SALARIES}/${land}`;
    if (!isLand(code) || currencyOf(code) !== c.currency[i]) continue;
    yield [base, "country", SALARIES];
    for (const r of roles) yield [`${base}/${r}`, "countryRole", base];
    if (code === "US" && region && head.regions[region]) for (const r of roles) yield [`${base}/in/${slugOf(head.regions[region])}/${r}`, "stateRole", `${base}/${r}`];
    if (!city || city === land || familyBySlug.has(city)) continue;
    yield [`${base}/${city}`, "city", base];
    for (const r of roles) yield [`${base}/${city}/${r}`, "cityRole", `${base}/${r}`];
  }
}
/** Counts every salary page once, then keeps those with enough adverts from enough employers. */
export function salaryPages(head: Head, c: Columns, published?: ReadonlySet<string>): PageRow[] {
  const found = new Map<string, { kind: Kind; above: string; adverts: number; firms: Set<number>; newest: number }>();
  for (let i = 0; i < head.roles; i++) {
    if (!paysYearly(i, c)) continue;
    const once = new Set<string>();
    for (const [path, kind, above] of addresses(i, c, head)) {
      if (once.has(path)) continue;
      once.add(path);
      const at = found.get(path);
      if (at) { at.adverts++; at.firms.add(c.company[i]); } else found.set(path, { kind, above, adverts: 1, firms: new Set([c.company[i]]), newest: c.posted[i] });
    }
  }
  const out: PageRow[] = [], kept = new Set([SALARIES]);
  for (const [path, s] of [...found].sort((a, b) => a[0].split("/").length - b[0].split("/").length)) {
    const stays = published?.has(path), [adverts, firms] = LEAST[s.kind].map((n) => (stays ? Math.ceil(n * STAYS) : n));
    // A page that repeats nearly all of the one above it would answer the same question twice.
    if (s.adverts < adverts || s.firms.size < firms || !kept.has(s.above) || (s.kind !== "company" && s.adverts >= (found.get(s.above)?.adverts ?? Infinity) * (stays ? 1 : 0.93))) continue;
    kept.add(path);
    out.push([path, s.adverts, s.firms.size, s.newest]);
  }
  return out.some(([path]) => !path.startsWith(SALARIES + "/company/")) ? out.sort((a, b) => (a[0] < b[0] ? -1 : 1)) : [];
}
