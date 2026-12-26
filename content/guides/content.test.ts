import { createHash } from "node:crypto";
import { readFileSync, readdirSync } from "node:fs";
import { DomUtils, parseDocument } from "htmlparser2";
import { expect, it } from "vitest";
import { guideContent } from "../../scripts/seo/guideContent.ts";
import { guidePaths } from "../../shared/analytics.ts";
import { studyCounts, studyDate, studyModified, studyPath, studyTitle } from "../../shared/workPatterns.ts";
import { LIFETIME, PRICING } from "../../src/lib/accessRules.ts";
import answers from "./answers.json";
import manifest from "./manifest.json";

const directory = new URL("./", import.meta.url);
const guides = [...manifest.guides, ...answers, { route: studyPath, bodyFile: "uk-job-work-patterns.html" }];
const read = (file: string) => readFileSync(new URL(file, directory), "utf8");
const prose = (html: string) => DomUtils.textContent(parseDocument(html.replace(/<[^>]*>/g, " "))).replace(/\s+/g, " ").trim();

it("publishes every guide file exactly once and resolves cross-guide links and fragments", () => {
  expect(guides.map(g => g.route).sort()).toEqual([...guidePaths].sort());
  expect(guides.map(g => g.bodyFile).sort()).toEqual(readdirSync(directory).filter(file => file.endsWith(".html")).sort());
  const bodies = new Map(guides.map(g => [g.route, guideContent(read(g.bodyFile)).body]));
  for (const [route, body] of bodies) {
    const ids = [...body.matchAll(/\bid="([^"]+)"/g)].map(match => match[1]);
    expect(new Set(ids).size, route).toBe(ids.length);
    expect(body, route).not.toMatch(/<h2[^>]*>[^<]+<\/h2>\s*<\/section>/);
    expect(prose(body), route).not.toMatch(/primary keyword|one indexed page|10X outreach|route \/guides\//i);
    for (const [, href] of body.matchAll(/href="(\/guides\/[^"]+)"/g)) {
      const [path, id] = href.split("#");
      expect(bodies.has(path), route + " links to " + href).toBe(true);
      if (id) expect(bodies.get(path)).toContain('id="' + id + '"');
    }
  }
});

it("matches the London guide digests, visible FAQ answers and copy targets before a build", () => {
  for (const guide of manifest.guides) {
    const body = read(guide.bodyFile);
    expect(createHash("sha256").update(prose(body)).digest("hex"), guide.route).toBe(guide.bodyTextSha256);
    const details = [...body.matchAll(/<details[^>]*>\s*<summary>(.*?)<\/summary>(.*?)<\/details>/gs)];
    expect(details.map(([, q, a]) => ({ question: prose(q), answer: prose(a) })), guide.route).toEqual(guide.faq);
    for (const [, id] of body.matchAll(/data-copy="([^"]+)"/g)) expect(body).toContain('<pre id="' + id + '">');
  }
});

it("gives role comparisons distinct examples, job links and source documents", () => {
  const roles = answers.filter(g => g.eyebrow === "Job titles");
  expect(roles.length).toBeGreaterThanOrEqual(4);
  const examples = new Set<string>();
  for (const guide of roles) {
    const { roles, citations, body } = guideContent(read(guide.bodyFile));
    expect(roles.size, guide.route).toBeGreaterThanOrEqual(3);
    expect(citations.length, guide.route).toBeGreaterThan(0);
    const table = body.match(/<table[\s\S]*?<\/table>/)?.[0];
    expect(table, guide.route).toBeTruthy();
    examples.add(prose(table!));
  }
  expect(examples.size).toBe(roles.length);
});

it("keeps study dates and both denominator calculations aligned with the original data", () => {
  const study = read("uk-job-work-patterns.html");
  for (const date of [studyDate, studyModified]) expect(study).toContain('datetime="' + date + '"');
  const counts = Object.fromEntries(studyCounts);
  const total = studyCounts.reduce((sum, [, count]) => sum + count, 0);
  for (const size of [total, total - counts["No label"]]) {
    expect(study).toContain(size.toLocaleString("en-GB"));
    expect(study).toContain((100 * counts.Remote / size).toFixed(1) + "%");
  }
});

it("publishes just four aggregate rows, with the sample date and source on every row", () => {
  const study = read("uk-job-work-patterns.html");
  const csv = "/guide-assets/uk-work-patterns.csv";
  const source = "https://www.ezjobs.company" + studyPath;
  const [header, ...records] = read("../../public" + csv).trimEnd().split(/\r?\n/);
  expect(header).toBe("work_pattern,jobs,share_percent,country_code,window_days,captured_utc,sample_jobs,sample_employers,source_url");
  expect(records).toEqual(studyCounts.map(([label, count]) =>
    [label, count, (100 * count / 1448).toFixed(1), "GB", 7, studyDate + "T14:54Z", 1448, 620, source].join(",")));
  const nodes = parseDocument(study).children;
  const downloads = DomUtils.getElementsByTagName("a", nodes).filter(node => "download" in node.attribs);
  expect(downloads.map(node => node.attribs.href).sort()).toEqual([csv, "/guide-assets/uk-work-patterns.png"]);
  const button = DomUtils.getElementsByTagName("button", nodes).find(node => node.attribs["data-copy"]);
  const citation = DomUtils.getElementById(button!.attribs["data-copy"], nodes);
  expect(DomUtils.textContent(citation!)).toBe("EzJobs. (21 December 2026). " + studyTitle + ". " + source);
});

it("keeps pass amounts and the end of the lifetime offer consistent with checkout", () => {
  const guide = answers.find(g => g.route === "/guides/is-ezjobs-legit")!;
  for (const plan of PRICING) expect(guide.values.prices).toContain("£" + plan.price.toFixed(2));
  const body = read(guide.bodyFile);
  expect(body).toContain("£" + LIFETIME.price);
  expect(body).toContain("first " + LIFETIME.seats);
  expect(body).toContain(new Date(Date.parse(LIFETIME.closes) - 1).toLocaleDateString("en-GB", { dateStyle: "long", timeZone: "UTC" }));
});

it("uses full descriptions as the denominator and reconciles the language study to each public list", () => {
  const guide = answers.find(g => g.route === "/guides/english-speaking-jobs-europe")!;
  const body = read(guide.bodyFile), study = guide.dataset!;
  const rows = read("../../public" + study.csv).trim().split(/\r?\n/).slice(1).map(line => line.split(","));
  expect(rows).toHaveLength(23);
  expect(new Set(rows.map(row => row[0])).size).toBe(rows.length);
  const shown = DomUtils.getElementById("dataset", parseDocument(body).children)!;
  const examples = DomUtils.getElementsByTagName("tr", shown.children).slice(1);
  expect(examples).toHaveLength(3);
  for (const [name, days, at, read, full, pct, partial, total, list, url] of rows) {
    expect(days).toBe("21");
    expect(new Date(at).toISOString()).toBe("2026-12-26T15:41:22.000Z");
    expect(Number(read)).toBeGreaterThanOrEqual(100);
    expect(Number(pct)).toBe(Math.round(100 * Number(full) / Number(read)));
    expect(Number(total)).toBe(Number(full) + Number(partial));
    expect(Number(partial)).toBeGreaterThanOrEqual(0);
    expect(list).toBe("https://www.ezjobs.company/jobs/" + name.toLowerCase() + "/english-speaking");
    expect(url).toBe("https://www.ezjobs.company" + guide.route + "#counts");
  }
  for (const row of examples) {
    const anchor = DomUtils.getElementsByTagName("a", row.children)[0];
    const source = rows.find(([name]) => name === DomUtils.textContent(anchor))!;
    expect(source[8]).toBe("https://www.ezjobs.company" + anchor.attribs.href);
    expect(DomUtils.getElementsByTagName("td", row.children).map(c => DomUtils.textContent(c).replace(/[,%]/g, "")))
      .toEqual([source[3], source[4], source[5], source[7]]);
  }
});
