// The lists the homepage links to, chosen from the live index when the site is built. ChatGPT's search reader and Bing's follow
// links rather than sitemaps, so a list nobody links to is a list they never see. People get the same links in folded groups.
import type { JobIndex } from "../../shared/jobIndex/engine.ts";
import { parsePage, type Kind, type Spec } from "../../shared/jobIndex/pages.ts";
import { TECH_GROUPS, families } from "../../shared/jobIndex/titles.ts";

export type Front = [title: string, links: [path: string, label: string][]][];
/** A list this small could be gone before the next release, so the homepage leaves it to its neighbours. */
const LEAST = 25;
const upper = (t: string) => t.charAt(0).toUpperCase() + t.slice(1);
const offers = new Set<Kind>(["visa", "relocation"]);

/** Which group a list belongs to, and how many of that group to keep. Nothing for lists other pages lead to well enough. */
const groups: [title: string, most: number, fits: (s: Spec, path: string) => boolean][] = [
  ["Remote jobs by where you live", 80, (s, p) => (s.kind === "open" && s.family === undefined) || (s.kind === "remote" && s.country !== undefined && p.split("/").length === 4)],
  ["Remote jobs by role", 120, (_, p) => /^\/jobs\/remote\/role\/[a-z-]+$/.test(p)],
  ["Remote jobs by role and country", 160, (s, p) => s.family !== undefined && (s.home !== undefined || (s.country !== undefined && s.filter.work === 1)) && !p.endsWith("/startups")],
  ["Tech jobs by country", 60, (s, p) => s.kind === "tech" && s.country !== undefined && s.place === undefined && p.split("/").length === 4],
  ["Tech jobs by city", 160, (s, p) => s.kind === "tech" && s.place !== undefined && p.split("/").length === 5],
  ["Jobs by role", 160, (_, p) => /^\/jobs\/role\/[a-z-]+$/.test(p)],
  ["Tech roles by country", 200, (s, p) => s.family !== undefined && techRole(s) && s.country !== undefined && s.place === undefined && /^\/jobs\/[a-z-]+\/role\/[a-z-]+$/.test(p)],
  ["Tech roles by city", 200, (s, p) => s.family !== undefined && techRole(s) && s.place !== undefined && /^\/jobs\/[a-z-]+\/[a-z-]+\/role\/[a-z-]+$/.test(p)],
  ["Jobs by country", 80, (s) => s.kind === "country"],
  ["Jobs by city", 160, (s) => s.kind === "city"],
  ["Jobs by US state", 60, (s) => s.kind === "state"],
  ["English-speaking jobs", 80, (s, p) => s.filter.english === true && !p.endsWith("/startups")],
  ["Visa sponsorship and relocation", 80, (s, p) => (offers.has(s.kind) || p.includes("/visa-sponsorship/")) && !p.endsWith("/startups")],
  ["Internships and first jobs", 120, (s) => s.kind === "level" || s.kind === "season" || s.kind === "subject"],
  ["Startup jobs", 60, (s) => s.kind === "startup"],
];
const techRole = (s: Spec) => TECH_GROUPS.has(families[s.family!].group);

export function front(ix: JobIndex): Front {
  const kept = groups.map(([title, most]) => ({ title, most, links: [] as [string, string, number][] }));
  for (const [path, [jobs]] of ix.pages) {
    if (jobs < LEAST || path.startsWith("/jobs/company/")) continue;
    const spec = parsePage(path, ix), at = spec ? groups.findIndex(([, , fits]) => fits(spec, path)) : -1;
    if (at >= 0) kept[at].links.push([path, upper(spec!.title), jobs]);
  }
  return kept.filter((g) => g.links.length).map(({ title, most, links }) => [title, links.sort((a, b) => b[2] - a[2] || (a[0] < b[0] ? -1 : 1)).slice(0, most).map(([path, label]): [string, string] => [path, label])]);
}
