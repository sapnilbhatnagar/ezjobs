import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { DomUtils, parseDocument } from "htmlparser2";

// Only the first column is fetched. No redirects, user inputs, linked destinations
// or URLs from a restored report are network targets. Review new sources in code.
type Reference = readonly [brand: string, href: string];
const wellfound = ["Wellfound", "https://wellfound.com/"] as const;
const remoteOk = ["Remote OK", "https://remoteok.com/"] as const;
const remoteCo = ["Remote.co", "https://remote.co/remote-jobs/"] as const;
const weWork = ["We Work Remotely", "https://weworkremotely.com/"] as const;
const flexJobs = ["FlexJobs", "https://www.flexjobs.com/"] as const;
const pages: readonly [source: string, ...references: Reference[]][] = [
  ["https://inite.ai/en/atlas/ezjobs.company"],
  ["https://glama.ai/mcp/connectors/company.ezjobs/ezjobs"],
  ["https://boternity.com/mcp-index/server?name=company.ezjobs%2Fezjobs"],
  ["https://www.scrolllaunch.com/products/ezjobs"],
  ["https://trustmrr.com/startup/ezjobs"],
  ["https://liststartup.in/business/ezjobs"],
  ["https://info.lse.ac.uk/current-students/careers/information-and-resources/employment-sectors/tech",
    wellfound],
  ["https://elevate.iit.edu/channels/remote-work-resources/", remoteOk],
  ["https://www.careers.cam.ac.uk/finding-jobs-work-experience/external-vacancy-sources",
    ["Student Circus", "https://studentcircus.com/"]],
  ["https://careerhub.umt.edu/resources/job-internship-boards-data-technology/", remoteOk],
  ["https://careerhub.students.duke.edu/global-job-search-websites/", ["Wellfound", "https://wellfound.com/jobs"], remoteOk],
  ["https://careers.ed.ac.uk/jobs-and-internships/finding-graduate-jobs",
    ["Gradcracker", "https://www.gradcracker.com/search/all-disciplines/engineering-graduate-jobs"]],
  ["https://www.humboldt.edu/career-development/students/remote-employment", remoteCo, weWork, flexJobs, wellfound, remoteOk],
  ["https://www.wcsu.edu/careersuccess/flex-jobs-and-gigs/", remoteOk, flexJobs, weWork, remoteCo],
  ["https://www.unh.edu/career/virtual", remoteCo,
    ["We Work Remotely", "https://weworkremotely.com/#job-listings"],
    ["We Work Remotely", "https://weworkremotely.com/top-remote-companies"],
    ["FlexJobs", "https://www.flexjobs.com/blog/post/100-top-companies-with-remote-jobs-2020/"]],
  ["https://www.ewu.edu/careercenter/internship-job-search/", weWork, flexJobs],
  ["https://cdo.mit.edu/job-boards-featured-job-and-internship-sites/", wellfound, weWork, ["Remote.co", "https://remote.co/remote-jobs"]],
];

type Link = { brand: string; href: string; anchor: string; kind: "brand" | "bare" | "other"; rel: string };
type Page = {
  source: string;
  reference?: string;
  state: "checked" | "gone" | "unverified";
  http: number | null;
  reason?: string;
  mentionOnly?: boolean;
  links: Link[];
  lost: Link[];
  lastVerified?: { at: string; links: Link[] };
};
type Snapshot = { version: 1; at: string; pages: Page[] };

function anchorKind(text: string, brand: string, url: URL): Link["kind"] {
  const label = text.toLowerCase().replace(/[↗→»\s]+$/u, "");
  if (label === brand.toLowerCase()) return "brand";
  const plain = label.replace(/^https?:\/\//, "").replace(/^www\./, "");
  const domain = url.hostname.replace(/^www\./, "");
  return plain === domain || (plain.startsWith(domain + "/") && !/\s/.test(plain)) ? "bare" : "other";
}

function inspect(html: string, references: Map<string, string>) {
  const { children } = parseDocument(html);
  const title = DomUtils.getElementsByTagName("title", children)[0];
  const heading = title ? DomUtils.textContent(title) : "";
  if (/just a moment|access denied|captcha|verify you are human|request blocked|attention required/i.test(heading))
    throw Error("Challenge page");
  const body = DomUtils.getElementsByTagName("body", children)[0];
  if (body) for (const hidden of DomUtils.findAll(node => node.name === "template" || "hidden" in node.attribs, body.children))
    DomUtils.removeElement(hidden);
  if (!body || !DomUtils.innerText(body).trim()) throw Error("Empty document");
  const unique = new Map<string, Link>();
  for (const node of DomUtils.getElementsByTagName("a", body.children)) {
    const href = node.attribs.href?.trim();
    if (!href || !URL.canParse(href)) continue;
    const url = new URL(href);
    if (url.protocol !== "https:" || url.username || url.password || url.port) continue;
    const brand = ["ezjobs.company", "www.ezjobs.company"].includes(url.hostname) ? "EzJobs" :
      references.get(url.href);
    if (!brand) continue;
    const alt = DomUtils.getElementsByTagName("img", node.children)[0]?.attribs.alt;
    const anchor = (DomUtils.innerText(node).trim() || node.attribs["aria-label"] || alt || "")
      .replace(/\s+/g, " ").slice(0, 200);
    const rel = (node.attribs.rel ?? "").trim().slice(0, 160);
    unique.set(JSON.stringify([href, anchor, rel]), { brand, href, anchor, kind: anchorKind(anchor, brand, url), rel });
  }
  const links = [...unique.values()];
  // Adjacent blocks can otherwise collapse to one word, e.g. "FlexJobsEzJobs".
  const mentions = (nodes: typeof children): boolean => nodes.some(node =>
    node.type === "text" ? /\bezjobs\b/i.test(node.data) : node.type === "tag" && mentions(node.children));
  const mentionOnly = !links.some(link => link.brand === "EzJobs")
    && (/\bezjobs\b/i.test(heading + " " + DomUtils.innerText(body)) || mentions(body.children));
  return { links, mentionOnly };
}

async function readHtml(response: Response) {
  if (response.headers.get("cf-mitigated") === "challenge" ||
      !/^(text\/html|application\/xhtml\+xml)\b/i.test(response.headers.get("content-type") ?? "") || !response.body)
    throw Error("Unavailable HTML");
  const decoder = new TextDecoder(), reader = response.body.getReader();
  let html = "", bytes = 0;
  for (;;) {
    const chunk = await reader.read();
    if (chunk.done) return html + decoder.decode();
    bytes += chunk.value.byteLength;
    if (bytes > 2_000_000) {
      await reader.cancel();
      throw Error("Large document");
    }
    html += decoder.decode(chunk.value, { stream: true });
  }
}

// Failed or unavailable pages never erase the last observed link set. Count a
// lost destination only after a subsequent successful read of the same page.
export async function checkBacklinks(previous?: Snapshot, request = fetch): Promise<Snapshot> {
  const report: Snapshot = { version: 1, at: new Date().toISOString(), pages: [] };
  for (const [source, ...targets] of pages) {
    const references = new Map(targets.map(([brand, href]) => [href, brand]));
    const prior = previous?.pages.find(item => item.source === source);
    const baseline = prior?.state === "checked" ? { at: previous!.at, links: prior.links } : prior?.lastVerified;
    const row: Page = { source, reference: targets[0]?.[1], state: "unverified", http: null, links: [], lost: [] };
    report.pages.push(row);
    try {
      const response = await request(source, {
        signal: AbortSignal.timeout(9000), redirect: "manual", credentials: "omit",
        headers: { Accept: "text/html", "User-Agent": "EzJobs-LinkCheck/1.0 (+https://www.ezjobs.company/about)" },
      });
      row.http = response.status;
      if (response.status === 200) {
        const result = inspect(await readHtml(response), references);
        row.state = "checked";
        row.links = result.links;
        row.mentionOnly = result.mentionOnly;
        const current = new Set(row.links.map(link => new URL(link.href).href));
        row.lost = (baseline?.links ?? []).filter(link => {
          if (!URL.canParse(link.href)) return false;
          const key = new URL(link.href).href;
          return (link.brand === "EzJobs" || references.get(key) === link.brand) && !current.has(key);
        });
        continue;
      }
      if (response.status === 404 || response.status === 410) row.state = "gone";
      else row.reason = "HTTP response not verified";
      await response.body?.cancel();
    } catch {
      row.reason = row.http === null ? "Request failed" : "Could not verify page content";
    }
    row.lastVerified = baseline;
  }
  return report;
}

const cell = (value: string) => "`" + value.replace(/[`|\r\n\u0000-\u001f]/g, " ") + "`";
export function backlinkSummary(report: Snapshot) {
  const { pages, at } = report;
  const earned = (link: Link) => link.brand === "EzJobs";
  const live = pages.flatMap(p => p.links.filter(earned));
  const sites = new Set(pages.filter(p => p.links.some(earned)).map(p => new URL(p.source).hostname)).size;
  const lost = pages.flatMap(p => p.lost.filter(earned));
  const references = pages.filter(p => p.reference);
  const prospects = references.filter(p => p.state === "checked" && !p.mentionOnly && !p.links.some(earned)
    && new Set(p.links.map(link => link.brand)).size >= 2);
  const guideLinks = live.filter(link => new URL(link.href).pathname.startsWith("/guides/"));
  const lines = [
    "## EzJobs public link review",
    "",
    `Checked ${pages.length} pages on ${at.slice(0, 10)} UTC. Found ${sites} sites linking directly to EzJobs and ${lost.length} lost EzJobs link entries.`,
    `${pages.filter(p => p.state === "gone").length} pages returned 404 or 410. ${pages.filter(p => p.state === "unverified").length} could not be verified.`,
    `Found ${guideLinks.length} direct link${guideLinks.length === 1 ? "" : "s"} to EzJobs guides. ${references.filter(p => p.links.some(l => !earned(l))).length} of ${references.length} careers pages cite a tracked competitor.`,
    `Found ${prospects.length} page${prospects.length === 1 ? "" : "s"} citing at least two distinct boards with no direct EzJobs link or mention.`,
    ...prospects.map(p => `- [${new URL(p.source).hostname}](${p.source}) lists ${[...new Set(p.links.map(l => l.brand))].join(", ")}`),
    "",
    `EzJobs anchors include ${live.filter(l => l.kind === "brand").length} branded, ${live.filter(l => l.kind === "bare").length} bare addresses and ${live.filter(l => l.kind === "other").length} other labels.`,
    "One row per distinct destination, anchor and rel on each page. This check reads public HTML only. It does not establish search indexing or ranking value.",
    "",
    "| Source | HTTP | Observation | Destination | Anchor | Kind | Rel |",
    "| --- | --- | --- | --- | --- | --- | --- |",
  ];
  for (const page of pages) {
    const source = `[${new URL(page.source).hostname}](${page.source})`;
    const row = (state: string, link?: Link) => lines.push(
      `| ${source} | ${page.http ?? "N/A"} | ${state} | ${cell(link?.href ?? page.reference ?? "-")} | ${cell(link?.anchor || "-")} | ${link?.kind ?? "-"} | ${cell(link?.rel || "-")} |`);
    if (page.state !== "checked") row(page.state === "gone" ? "Page gone" : "Unverified");
    else {
      for (const link of page.links) row(earned(link) ? "EzJobs" : "Reference to " + link.brand, link);
      for (const link of page.lost) row(earned(link) ? "Lost EzJobs link" : "Lost competitor reference", link);
      if (page.mentionOnly) row("EzJobs mention only");
      if (page.reference && ![...page.links, ...page.lost].some(l => !earned(l))) row("Reference absent");
      if (!page.reference && !page.mentionOnly && !page.links.length && !page.lost.length) row("No direct link");
    }
  }
  return lines.join("\n") + "\n";
}

export async function runBacklinks(directory: string, request = fetch) {
  await mkdir(directory, { recursive: true });
  const file = join(directory, "backlinks.json");
  let previous: Snapshot | undefined;
  try {
    previous = JSON.parse(await readFile(file, "utf8"));
    if (previous?.version !== 1 || !Array.isArray(previous.pages)) throw Error("Invalid backlink snapshot");
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== "ENOENT") throw error;
  }
  const report = await checkBacklinks(previous, request);
  const summary = backlinkSummary(report);
  if (previous) await writeFile(join(directory, "backlinks.previous.json"), JSON.stringify(previous, null, 2) + "\n");
  await writeFile(join(directory, "backlinks.md"), summary);
  await writeFile(file + ".tmp", JSON.stringify(report, null, 2) + "\n");
  await rename(file + ".tmp", file);
  return summary;
}

if (import.meta.main) {
  if (process.argv.length !== 2) throw Error("This command takes no arguments. Review public source URLs in code.");
  console.log(await runBacklinks("test-results/seo"));
}
