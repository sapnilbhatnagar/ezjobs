// Salary pages, written from the yearly pay employers state in their open adverts. Each one answers its
// question in the first sentence, shows how many adverts and employers stand behind it, and never mixes currencies.
import { breadcrumbs, clean, esc, frame, origin } from "../../server/discovery.ts";
import { familiesOf, levelOf, SENIOR, WORK, workOf } from "../../shared/jobIndex/codec.ts";
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { inCountry, slugOf } from "../../shared/jobIndex/pages.ts";
import { currencyOf, isLand } from "../../shared/jobIndex/reach.ts";
import { EACH, payName, paysYearly, SALARIES } from "../../shared/jobIndex/salaries.ts";
import { families, familyBySlug } from "../../shared/jobIndex/titles.ts";
import { DEFAULT_POSTED } from "../../shared/postingWindows.ts";
import { statisticsLink } from "./statistics.ts";

const num = (n: number) => n.toLocaleString("en-GB"), upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const some = (n: number, one: string, many = one + "s") => `${num(n)} ${n === 1 ? one : many}`;
const date = (s: number) => new Date(s * 1000).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const link = (path: string, label: string) => `<a href="${esc(path)}">${esc(label)}</a>`;
const symbols = ["", "£", "€", "$", "CHF "], codes = ["", "GBP", "EUR", "USD", "CHF"], words = ["", "pounds", "euros", "US dollars", "Swiss francs"];
const money = (n: number, currency: number) => symbols[currency] + num(Math.round(n / 500) * 500);

export interface Figures { adverts: number; employers: number; currency: number; low: number; high: number; mid: number; spread: [p10: number, p25: number, p75: number, p90: number] }
/** The typical advert: the middle starting pay, the middle top pay and the middle of all the midpoints. */
export function figures(ix: JobIndex, rows: number[], each = EACH): Figures {
  const { company, payMin, payMax, currency } = ix.c, seen = new Map<number, number>(), used: number[] = [];
  for (const i of rows) { const n = (seen.get(company[i]) ?? 0) + 1; seen.set(company[i], n); if (n <= each) used.push(i); }
  const at = (values: number[], q: number) => { const all = values.sort((a, b) => a - b), x = (all.length - 1) * q, n = Math.floor(x); return 100 * (all[n] + ((all[n + 1] ?? all[n]) - all[n]) * (x - n)); };
  const mids = used.map((i) => (payMin[i] + payMax[i]) / 2);
  return { adverts: rows.length, employers: seen.size, currency: currency[rows[0]] ?? 0, low: at(used.map((i) => payMin[i]), 0.5), high: at(used.map((i) => payMax[i]), 0.5), mid: at(mids, 0.5), spread: [at(mids, 0.1), at(mids, 0.25), at(mids, 0.75), at(mids, 0.9)] };
}
const list = (items: string[]) => (items.length < 2 ? items.join("") : items.slice(0, -1).join(", ") + " and " + items.at(-1));
const range = (f: Figures) => (f.high > f.low + 499 ? `${money(f.low, f.currency)} to ${money(f.high, f.currency)}` : money(f.mid, f.currency));

/** Rows with yearly pay in the country's own currency, optionally for one role, town or state. */
export function paid(ix: JobIndex, want: { country?: number; place?: number; region?: string; family?: number; company?: number }) {
  const { c, head } = ix, out: number[] = [], currency = want.country === undefined ? 0 : currencyOf(head.countries[want.country][0]);
  for (let i = 0; i < head.roles; i++) {
    if (!paysYearly(i, c) || (currency && c.currency[i] !== currency) || (want.company !== undefined && c.company[i] !== want.company) || (want.family && !familiesOf(c, i).includes(want.family))) continue;
    if (want.country !== undefined) { let here = false; for (const p of ix.placesOf(i)) here ||= want.place !== undefined ? p === want.place : head.places[p][0] === want.country && (!want.region || head.places[p][3] === want.region); if (!here) continue; }
    out.push(i);
  }
  return out;
}
const group = <K>(rows: number[], keys: (i: number) => Iterable<K>) => { const out = new Map<K, number[]>(); for (const i of rows) for (const k of new Set(keys(i))) { const at = out.get(k); if (at) at.push(i); else out.set(k, [i]); } return out; };
type Row = { name: string; path?: string; f: Figures };
const table = (caption: string, first: string, rows: Row[], note = "") => (rows.length < 2 ? "" : `<section class="market-comparison"><h2>${esc(caption)}</h2>${note && `<p>${esc(note)}</p>`}<table><thead><tr>${[first, "Adverts", "Typical range", "Midpoint"].map((h) => `<th scope="col">${esc(h)}</th>`).join("")}</tr></thead><tbody>${rows.map((r) => `<tr><th scope="row">${r.path ? link(r.path, r.name) : esc(r.name)}</th><td>${num(r.f.adverts)}</td><td>${esc(range(r.f))}</td><td>${esc(money(r.f.mid, r.f.currency))}</td></tr>`).join("")}</tbody></table></section>`);

/** The salary page beside a list, or nothing when too few adverts state pay. */
export function salaryLink(ix: JobIndex, at: { country?: number; place?: number; region?: string; family?: number; company?: number }) {
  const { head } = ix;
  if (at.company !== undefined) { const path = `${SALARIES}/company/${head.companies[at.company][0]}`; return ix.salaries.has(path) ? link(path, `See salaries at ${clean(head.companies[at.company][1])}`) : ""; }
  if (at.country === undefined) return "";
  const [code, land, name] = head.countries[at.country], base = `${SALARIES}/${land}`, role = at.family === undefined ? "" : "/" + families[at.family].slug, town = at.place === undefined ? undefined : head.places[at.place];
  for (const [path, where] of [town && [`${base}/${town[1]}${role}`, "in " + town[2]], at.region && head.regions[at.region] && [`${base}/in/${slugOf(head.regions[at.region])}${role}`, "in " + head.regions[at.region]], [base + role, inCountry(code, name)]].filter((x): x is [string, string] => !!x))
    if (ix.salaries.has(path)) return link(path, at.family === undefined ? `Compare salaries ${where} by role` : `See ${payName(at.family, code)} salaries ${where}`);
  return "";
}

export function salaries(ix: JobIndex, path: string, card: (i: number) => string): string | null {
  if (path === SALARIES) return hub(ix);
  if (!ix.salaries.has(path)) return null;
  const { head, c } = ix, parts = path.slice(SALARIES.length + 1).split("/"), now = head.at, year = new Date(now * 1000).getUTCFullYear();
  if (parts[0] === "company") return employer(ix, path, parts[1], card);
  const country = ix.byCountry.get(parts[0])!, [code, land, landName] = head.countries[country], base = `${SALARIES}/${land}`, everywhere = inCountry(code, landName);
  let place: number | undefined, region: string | undefined, where = everywhere, tail = parts.slice(1), jobs = "/jobs/" + land;
  if (tail[0] === "in") { region = Object.entries(head.regions).find(([, n]) => slugOf(n) === tail[1])?.[0]; if (!region) return null; where = "in " + head.regions[region] + (region === "NY" || region === "WA" ? " State" : ""); jobs += "/in/" + tail[1]; tail = tail.slice(2); }
  else if (tail.length && !familyBySlug.has(tail[0])) { place = ix.byPlace.get(land + "/" + tail[0]); if (place === undefined) return null; where = "in " + head.places[place][2]; jobs += "/" + tail[0]; tail = tail.slice(1); }
  const family = tail.length ? familyBySlug.get(tail[0]) : undefined;
  if (tail.length > 1 || (tail.length && family === undefined)) return null;
  const rows = paid(ix, { country, place, region, family: family === undefined ? undefined : family + 1 });
  if (!rows.length) return null;
  const f = figures(ix, rows), role = family === undefined ? null : { ...families[family], name: payName(family, code) }, trail: [string, string][] = [["/jobs", "Job directory"], [SALARIES, "Salaries"], [base, `Salaries ${everywhere}`]];
  if (role && ix.salaries.has(`${base}/${role.slug}`) && path !== `${base}/${role.slug}`) trail.push([`${base}/${role.slug}`, `${upper(role.name)} salary ${everywhere}`]);
  const heading = role ? `${upper(role.name)} salary ${where}` : `Salaries ${where} by job`;
  if (path !== base) trail.push([path, heading]);
  const counted = `${some(f.adverts, "open advert")} at ${some(f.employers, "employer")} that ${f.adverts === 1 ? "states" : "state"} yearly pay`;
  const answer = role ? `Employers typically offer ${range(f)} a year for ${role.name} roles ${where}. That is the middle of ${counted}, as of ${date(now)}.`
    : `The typical professional job ${where} offers ${range(f)} a year. That is the middle of ${counted}, as of ${date(now)}. Pay differs far more by role than by employer, so compare yours below.`;
  const wide = `The middle half of these adverts have a midpoint between ${money(f.spread[1], f.currency)} and ${money(f.spread[2], f.currency)}. One in ten goes above ${money(f.spread[3], f.currency)}.`;
  const ask: [string, string][] = [], sections: string[] = [], put = (question: string, text: string, html = `<p>${esc(text)}</p>`) => { ask.push([question, text]); return `<h2>${esc(question)}</h2>${html}`; };
  const good = role ? [put(`What is a good ${role.name} salary ${where}?`, `Above ${money(f.spread[2], f.currency)} a year puts an offer in the top quarter of these adverts, and above ${money(f.spread[3], f.currency)} in the top tenth. The midpoint of a typical advert is ${money(f.mid, f.currency)}.`)] : [];
  // Senior pay against the rest, when both have enough adverts to compare.
  const lead = rows.filter((i) => c.flags[i] & SENIOR), rest = rows.filter((i) => !(c.flags[i] & SENIOR) && !levelOf(c.flags[i])), start = rows.filter((i) => levelOf(c.flags[i]) === 3);
  const steps: Row[] = [["Senior, lead and principal", lead], ["Other experienced roles", rest], ["Graduate and entry level", start]].filter((x): x is [string, number[]] => (x[1] as number[]).length >= 5).map(([name, r]) => ({ name, f: figures(ix, r) }));
  if (role && steps.length > 1 && steps[0].name.startsWith("Senior") && steps[1].name.startsWith("Other")) {
    const more = Math.round((steps[0].f.mid / steps[1].f.mid - 1) * 100);
    if (more >= 3) good.push(put(`How much more do senior ${role.name} roles pay?`, `About ${more}% more ${where}. Senior adverts have a typical midpoint of ${money(steps[0].f.mid, f.currency)}, against ${money(steps[1].f.mid, f.currency)} for other experienced roles.`));
  }
  const work: Row[] = [...group(rows, (i) => [workOf(c.flags[i])])].filter(([w, r]) => w && r.length >= 5).sort((a, b) => b[1].length - a[1].length).map(([w, r]) => ({ name: WORK[w], f: figures(ix, r) }));
  const rank = (all: Map<number, number[]>, least: number, firms: number, row: (key: number) => { name: string; path?: string } | null, most: number, by: "mid" | "adverts" = "mid") =>
    [...all].flatMap(([key, r]): Row[] => { if (r.length < least) return []; const g = figures(ix, r), named = g.employers >= firms ? row(key) : null; return named ? [{ ...named, f: g }] : []; }).sort((a, b) => b.f[by] - a.f[by] || b.f.adverts - a.f.adverts).slice(0, most);
  const towns = place === undefined ? rank(group(rows, (i) => [...ix.placesOf(i)].filter((p) => head.places[p][0] === country && head.places[p][1] && (!region || head.places[p][3] === region))), 5, 3, (p) => { const slug = head.places[p][1], at = [`${base}/${slug}${role ? "/" + role.slug : ""}`, `${jobs.replace(/\/in\/.*/, "")}/${slug}${role ? "/role/" + role.slug : ""}`]; return { name: ix.placeName(p, false), path: at.find((x) => ix.salaries.has(x) || ix.pages.has(x)) }; }, 40, "adverts").sort((a, b) => b.f.mid - a.f.mid) : [];
  const firms = role ? rank(group(rows, (i) => [c.company[i]]), 2, 1, (k) => { const [slug, name] = head.companies[k], at = [`${SALARIES}/company/${slug}`, `/jobs/company/${slug}`]; return { name: clean(name), path: at.find((x) => ix.salaries.has(x) || ix.pages.has(x)) }; }, 15) : [];
  const all = role ? paid(ix, { country, place, region }) : rows, kinds = rank(group(all, (i) => familiesOf(c, i).filter((k) => (!role || (k - 1 !== family && families[k - 1].group === role.group)))), 8, 4, (k) => { const { slug } = families[k - 1], here = path.replace(/\/[^/]+$/, ""), at = role ? `${here}/${slug}` : `${path}/${slug}`; return { name: upper(payName(k - 1, code)), path: [at, `${base}/${slug}`].find((x) => ix.salaries.has(x)) }; }, role ? 14 : 130);
  // A table that answers a question says the answer above it, in words that can stand alone.
  const told = (question: string, first: string, all: Row[], reply: string, rule: string) => { if (all.length > 1) ask.push([question, reply]); return table(question, first, all, `${reply} ${rule}`); };
  const top3 = (all: Row[]) => list(all.slice(0, 3).map((r) => `${r.name} (${range(r.f)})`));
  sections.push(table("Pay by experience", "Level", steps), table("Remote, hybrid and on-site pay", "Work arrangement", work),
    towns.length ? told(`Which city pays ${role ? role.name + " roles " : ""}the most ${where}?`, "City", towns, `${towns[0].name} pays the most, with a typical range of ${range(towns[0].f)} a year.`, "Only cities with at least five adverts from three employers are compared.") : "",
    firms.length > 2 ? told(`Which companies pay ${role!.name} roles the most ${where}?`, "Employer", firms, `${top3(firms)} offer the most in their open adverts.`, "Only employers with at least two adverts that state pay are compared.") : "",
    kinds.length ? told(role ? `How does that compare with similar jobs ${where}?` : `Which jobs pay the most ${where}?`, "Role", kinds, role ? `${upper(role.name)} roles have a typical midpoint of ${money(f.mid, f.currency)}. The closest roles run from ${money(kinds.at(-1)!.f.mid, f.currency)} to ${money(kinds[0].f.mid, f.currency)}.` : `${top3(kinds)} pay the most.`, "Only roles with at least eight adverts from four employers are compared.") : "");
  // The same role in other places, each in its own currency.
  const abroad = role ? head.countries.flatMap(([, slug, name], i): Row[] => { const at = `${SALARIES}/${slug}/${role.slug}`; return i !== country && ix.salaries.has(at) ? [{ name, path: at, f: figures(ix, paid(ix, { country: i, family: family! + 1 })) }] : []; }) : [];
  if (abroad.length) sections.push(`<section><h2>${esc(`${upper(role!.name)} pay in other countries`)}</h2><div class="links">${abroad.map((r) => link(r.path!, `${r.name}: ${range(r.f)}`)).join(" ")}</div></section>`);
  const open = [role && `${jobs}/role/${role.slug}`, role && `/jobs/${land}/role/${role.slug}`, jobs, "/jobs/" + land].find((p) => p && ix.pages.has(p)), count = open ? ix.pages.get(open)![0] : 0;
  const title = role ? `${heading} ${year}: ${range(f)}` : `${heading} ${year}: ${num(f.adverts)} adverts compared`;
  const description = `${range(f)} a year is the typical ${role ? role.name + " " : ""}salary ${where}, from ${some(f.adverts, "open advert")} at ${some(f.employers, "employer")}. Compare pay by ${role ? "city, employer and level" : "role and city"}. Updated ${date(now)}.`;
  return frame(path, title, description, `<section>${trail.slice(0, -1).map(([p, label]) => link(p, label)).join(" ")}<h1>${esc(heading)}</h1><p>${esc(answer)}</p><p>${esc(wide)}</p>
 ${open ? `<a class="action" href="${esc(open)}">${esc(`See ${num(count)} ${role ? role.name + " " : ""}jobs`)}</a>` : ""}</section>
 ${good.length ? `<section class="hiring-summary">${good.join("")}</section>` : ""}${sections.join("")}
 ${rows.length >= 6 ? `<h2>Latest adverts that state pay</h2><ul class="cards">${rows.slice(0, 8).map(card).join("")}</ul>` : ""}
 ${method(ix, f.currency)}`,
    schema(ix, path, heading, description, trail, ask, role ? { name: upper(role.name), place: place !== undefined ? { "@type": "City", name: head.places[place][2] } : region ? { "@type": "State", name: head.regions[region] } : { "@type": "Country", name: landName }, f } : undefined));
}

function employer(ix: JobIndex, path: string, slug: string, card: (i: number) => string) {
  const { head, c } = ix, company = ix.byCompany.get(slug);
  if (company === undefined) return null;
  const all = paid(ix, { company }), name = clean(head.companies[company][1]), now = head.at;
  // One currency, the one most of its adverts use.
  const rows = [...group(all, (i) => [c.currency[i]])].sort((a, b) => b[1].length - a[1].length)[0]?.[1] ?? [];
  if (rows.length < 5) return null;
  const f = figures(ix, rows, Infinity), open = "/jobs/company/" + slug, trail: [string, string][] = [["/jobs", "Job directory"], [SALARIES, "Salaries"], [path, `${name} salaries`]];
  const by = (keys: (i: number) => Iterable<number>, least: number, row: (k: number) => { name: string; path?: string }) => [...group(rows, keys)].filter(([, r]) => r.length >= least).map(([k, r]): Row => ({ ...row(k), f: figures(ix, r, Infinity) })).sort((a, b) => b.f.mid - a.f.mid).slice(0, 30);
  const placed = rows.find((i) => ix.placesOf(i).length), home = placed === undefined ? undefined : head.countries[head.places[ix.placesOf(placed)[0]][0]];
  const roles = by((i) => familiesOf(c, i), 2, (k) => { const at = `${SALARIES}/${home?.[1]}/${families[k - 1].slug}`; return { name: upper(payName(k - 1, home?.[0])), path: ix.salaries.has(at) ? at : undefined }; });
  const towns = by((i) => [...ix.placesOf(i)].filter((p) => head.places[p][1]), 2, (p) => ({ name: ix.placeName(p) }));
  const answer = `${name} offers ${range(f)} a year in a typical open advert. That is the middle of ${some(f.adverts, "advert")} that state yearly pay in ${words[f.currency]}, as of ${date(now)}.`;
  const wide = `Its midpoints run from ${money(f.spread[0], f.currency)} for the lowest tenth of roles to ${money(f.spread[3], f.currency)} for the highest tenth.`;
  const best = `${list(roles.slice(0, 3).map((r) => `${r.name} (${range(r.f)})`))} pay the most in its open adverts.`;
  const ask: [string, string][] = roles.length > 1 ? [[`Which roles does ${name} pay the most?`, best]] : [];
  const heading = `${name} salaries`, title = `${heading}: ${range(f)}${name.length > 30 ? "" : ` in ${some(f.adverts, "open advert")}`}`, description = `${name} offers ${range(f)} a year in a typical open advert, from ${some(f.adverts, "advert")} that state pay. Compare its pay by role and city. Updated ${date(now)}.`;
  return frame(path, title, description, `<section>${trail.slice(0, -1).map(([p, label]) => link(p, label)).join(" ")}<h1>${esc(heading)}</h1><p>${esc(answer)}</p><p>${esc(wide)}</p>
 ${ix.pages.has(open) ? `<a class="action" href="${esc(open)}">${esc(`See all ${num(ix.pages.get(open)![0])} jobs at ${name}`)}</a>` : ""}</section>
 ${table(`Which roles does ${name} pay the most?`, "Role", roles, best)}${table(`What does ${name} pay by city?`, "City", towns)}
 <h2>Latest adverts that state pay</h2><ul class="cards">${rows.slice(0, 8).map(card).join("")}</ul>${method(ix, f.currency, true)}`, schema(ix, path, heading, description, trail, ask));
}

function hub(ix: JobIndex) {
  const { head } = ix, now = head.at;
  if (!ix.salaries.size) return null;
  let adverts = 0;
  const firms = new Set<number>();
  for (let i = 0; i < head.roles; i++) if (paysYearly(i, ix.c)) { adverts++; firms.add(ix.c.company[i]); }
  const lands = head.countries.flatMap(([code, slug, name], i) => (isLand(code) && ix.salaries.has(`${SALARIES}/${slug}`) ? [{ i, code, slug, name, at: inCountry(code, name), n: ix.salaries.get(`${SALARIES}/${slug}`)![0] }] : [])).sort((a, b) => b.n - a.n);
  const roles = (slug: string, code: string) => families.flatMap((r, k) => { const path = `${SALARIES}/${slug}/${r.slug}`, at = ix.salaries.get(path); return at ? [[path, upper(payName(k, code)), at[0]] as const] : []; }).sort((a, b) => b[2] - a[2]);
  const towns = [...ix.salaries].flatMap(([path, [n]]) => { const p = path.slice(SALARIES.length + 1).split("/"), at = p.length === 2 && p[0] !== "company" && !familyBySlug.has(p[1]) ? ix.byPlace.get(p.join("/")) : undefined; return at === undefined ? [] : [[path, ix.placeName(at, false), n] as const]; }).sort((a, b) => b[2] - a[2]);
  const companies = [...ix.salaries].filter(([p]) => p.startsWith(SALARIES + "/company/")).sort((a, b) => b[1][0] - a[1][0]).slice(0, 150).map(([p, [n]]) => [p, clean(head.companies[ix.byCompany.get(p.slice(SALARIES.length + 9))!][1]), n] as const);
  const chips = (items: readonly (readonly [string, string, number])[]) => `<div class="links">${items.map(([p, label, n]) => link(p, `${label} (${num(n)})`)).join(" ")}</div>`;
  const heading = "Salaries by job, city and employer", answer = `EzJobs compares the yearly pay stated in ${num(adverts)} open adverts at ${num(firms.size)} employers, as of ${date(now)}. Every figure comes from an employer’s own advert, not from a survey or an estimate.`, trail: [string, string][] = [["/jobs", "Job directory"], [SALARIES, "Salaries"]];
  return frame(SALARIES, `${heading} | ${new Date(now * 1000).toLocaleDateString("en-GB", { month: "long", year: "numeric", timeZone: "UTC" })}`, answer, `<section>${link("/jobs", "Job directory")}<h1>${esc(heading)}</h1><p>${esc(answer)}</p></section>
 ${table("Typical pay by country", "Country", lands.map((l) => ({ name: l.name, path: `${SALARIES}/${l.slug}`, f: figures(ix, paid(ix, { country: l.i })) })), "Each country in its own currency.")}
 ${lands.map((l) => { const all = roles(l.slug, l.code); return all.length ? `<section><h2>${esc(`Salaries ${l.at} by role`)}</h2>${chips(all)}</section>` : ""; }).join("")}
 ${towns.length ? `<section><h2>Salaries by city</h2>${chips(towns)}</section>` : ""}${companies.length ? `<section><h2>Salaries by employer</h2>${chips(companies)}</section>` : ""}
 ${method(ix, 0)}`, schema(ix, SALARIES, heading, answer, trail, []));
}

const method = (ix: JobIndex, currency: number, own = false) => `<section><h2>How these figures are counted</h2><p>${esc(`EzJobs reads the yearly pay employers state in open adverts posted in the last ${DEFAULT_POSTED} days${currency ? `, in ${words[currency]}` : ""}. Hourly pay, bonuses, on-target earnings and internships are left out.${own ? "" : ` An employer counts for at most ${EACH} adverts in each figure, so one large employer never sets it.`} The typical range runs from the middle starting salary to the middle top salary.`)}</p>
 <p>These are offers in adverts, not what people are paid, and many adverts leave pay out. Confirm the figure with the employer. ${statisticsLink(ix, "pay-transparency", "How many adverts state pay")}</p>
 <p>${esc(`You are welcome to quote these figures. Please link to this page as the source: EzJobs, ${date(ix.head.at)}.`)}</p></section>`;

function schema(ix: JobIndex, path: string, name: string, description: string, trail: [string, string][], ask: [string, string][], job?: { name: string; place: object; f: Figures }) {
  const day = new Date(ix.head.at * 1000).toISOString();
  return [
    { "@context": "https://schema.org", "@type": "WebPage", name, url: origin + path, description, dateModified: day, publisher: { "@type": "Organization", name: "EzJobs", url: origin + "/" } },
    { "@context": "https://schema.org", ...breadcrumbs(trail) },
    ...(ask.length ? [{ "@context": "https://schema.org", "@type": "FAQPage", mainEntity: ask.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })) }] : []),
    ...(job ? [{ "@context": "https://schema.org", "@type": "Occupation", name: job.name, occupationLocation: job.place, mainEntityOfPage: origin + path, estimatedSalary: [{ "@type": "MonetaryAmountDistribution", name: "Yearly base pay stated in job adverts", currency: codes[job.f.currency], duration: "P1Y", percentile10: Math.round(job.f.spread[0]), percentile25: Math.round(job.f.spread[1]), median: Math.round(job.f.mid), percentile75: Math.round(job.f.spread[2]), percentile90: Math.round(job.f.spread[3]) }] }] : []),
  ];
}
