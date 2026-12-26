import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { expect, it } from "vitest";
import { backlinkSummary, checkBacklinks, runBacklinks } from "./backlinks.ts";

const html = (body: string, title = "Careers") => new Response(
  `<!doctype html><title>${title}</title><body><main>Listings</main>${body}</body>`,
  { headers: { "Content-Type": "text/html; charset=utf-8" } },
);
const link = '<a href="https://www.ezjobs.company/">EzJobs</a>';
const source = "https://inite.ai/en/atlas/ezjobs.company";
const justOne = (read: () => Response): typeof fetch => async input => String(input) === source ? read() : html("");

it("counts direct links only, preserves exact anchors and rel, and separates mentions and named references", async () => {
  const report = await checkBacklinks(undefined, async input => {
    if (String(input) === source) return html(`
      ${link}${link}
      <a href="https://ezjobs.company/jobs?x=1&amp;y=2" rel="nofollow ugc">ezjobs.company ↗</a>
      <a href="https://ezjobs.company/privacy" rel="sponsored"><img alt="Site policy"></a>
      <a href="https://ezjobs.company.invalid">EzJobs</a>
      <a href="https://user@ezjobs.company/">EzJobs</a>
      <a href="/proxy?url=https://www.ezjobs.company/">Redirect</a>
      <a href="https://www.ezjobs.company/hidden" hidden>Hidden</a>
      <template><a href="https://www.ezjobs.company/draft">Draft</a></template>`);
    if (String(input).includes("glama.ai")) return html('<a href="/inspect?url=https://ezjobs.company">Try</a>', "EzJobs listing");
    return html('<a href="https://wellfound.com/jobs">Wellfound</a>');
  });
  expect(report.pages[0].links).toEqual([
    { brand: "EzJobs", href: "https://www.ezjobs.company/", anchor: "EzJobs", kind: "brand", rel: "" },
    { brand: "EzJobs", href: "https://ezjobs.company/jobs?x=1&y=2", anchor: "ezjobs.company ↗", kind: "bare", rel: "nofollow ugc" },
    { brand: "EzJobs", href: "https://ezjobs.company/privacy", anchor: "Site policy", kind: "other", rel: "sponsored" },
  ]);
  expect(report.pages.find(page => page.source.includes("glama.ai"))).toMatchObject({ mentionOnly: true, links: [] });
  expect(report.pages.filter(page => page.links.length)).toHaveLength(2);
  expect(report.pages.find(page => page.source.includes("duke.edu"))?.links[0].brand).toBe("Wellfound");
  expect(backlinkSummary(report)).toContain("1 of 11 careers pages cite a tracked competitor");
});

it("counts distinct boards on each reviewed page and excludes mentions, blocked pages and existing placements", async () => {
  const one = '<a href="https://weworkremotely.com/">WWR</a>';
  const two = one + '<a href="https://www.flexjobs.com/">FlexJobs</a>';
  const guide = '<a href="https://www.ezjobs.company/guides/remote-job-checklist">Compare jobs</a>';
  const before = await checkBacklinks(undefined, async input => {
    const host = new URL(String(input)).hostname;
    if (host === "www.humboldt.edu") return html(two + one);
    if (host === "www.wcsu.edu") return html(two + guide);
    if (host === "www.ewu.edu") return html(two + "EzJobs");
    if (host === "www.unh.edu") return html(
      '<a href="https://weworkremotely.com/#job-listings">Jobs</a>' +
      '<a href="https://weworkremotely.com/top-remote-companies">Employers</a>' +
      '<a href="https://remote.co/remote-jobs/unreviewed">Other</a>');
    return html("");
  });
  const summary = backlinkSummary(before);
  expect(summary).toContain("1 page citing at least two distinct boards");
  expect(summary).toContain("- [www.humboldt.edu]");
  expect(summary).toContain("1 direct link to EzJobs guides");
  const blocked = await checkBacklinks(before, async () => new Response(null, { status: 403 }));
  expect(backlinkSummary(blocked)).toContain("0 pages citing at least two distinct boards");
  const after = await checkBacklinks(blocked, async () => html(one));
  expect(after.pages.find(p => p.source.includes("humboldt.edu"))?.lost.map(l => l.brand)).toEqual(["FlexJobs"]);
  expect(after.pages.find(p => p.source.includes("wcsu.edu"))?.lost.map(l => l.brand)).toEqual(["FlexJobs", "EzJobs"]);
});

it("keeps evidence through blocked, missing and failed pages, then detects a lost link only on a readable page", async () => {
  let report = await checkBacklinks(undefined, justOne(() => html(link)));
  const first = { at: report.at, links: report.pages[0].links };
  for (const read of [
    () => new Response(null, { status: 403 }), () => new Response(null, { status: 429 }),
    () => new Response(null, { status: 504 }), () => html("Please wait", "Just a moment..."),
    () => new Response("{}"), () => html("x".repeat(2_000_001)), () => { throw Error("timeout"); },
  ]) {
    report = await checkBacklinks(report, justOne(read));
    expect(report.pages[0]).toMatchObject({ state: "unverified", links: [], lost: [], lastVerified: first });
  }
  report = await checkBacklinks(report, justOne(() => new Response(null, { status: 410 })));
  expect(report.pages[0]).toMatchObject({ state: "gone", links: [], lost: [], lastVerified: first });
  report = await checkBacklinks(report, justOne(() => html("No listing")));
  expect(report.pages[0]).toMatchObject({ state: "checked", links: [], lost: first.links });
  const later = await checkBacklinks(report, justOne(() => html("No listing")));
  expect(later.pages[0].lost).toEqual([]);
});

it("never follows a redirect, extracted href or source from a restored report", async () => {
  const previous = await checkBacklinks(undefined, justOne(() => html(link)));
  previous.pages[0].source = "https://outside.example/";
  const visited: string[] = [];
  const report = await checkBacklinks(previous, async (url, options) => {
    expect(options?.redirect).toBe("manual");
    expect(options?.credentials).toBe("omit");
    visited.push(String(url));
    return Response.redirect("https://outside.example/");
  });
  expect(visited).toEqual(report.pages.map(page => page.source));
  expect(visited.every(url => url.startsWith("https://") && !url.includes("outside.example"))).toBe(true);
  expect(report.pages.every(page => page.state === "unverified" && page.http === 302)).toBe(true);
});

it("preserves the prior snapshot and refuses to overwrite a malformed baseline", async () => {
  const directory = await mkdtemp(join(tmpdir(), "ezjobs-links-"));
  try {
    const current = join(directory, "backlinks.json");
    await runBacklinks(directory, justOne(() => html(link)));
    const before = await readFile(current, "utf8");
    const result = await runBacklinks(directory, justOne(() => html("Removed")));
    expect(await readFile(join(directory, "backlinks.previous.json"), "utf8")).toEqual(before);
    expect(await readFile(join(directory, "backlinks.md"), "utf8")).toEqual(result);
    expect(result).toContain("Lost EzJobs link");
    await writeFile(current, "{}");
    await expect(runBacklinks(directory, justOne(() => html(link)))).rejects.toThrow("Invalid backlink snapshot");
    expect(await readFile(current, "utf8")).toEqual("{}");
  } finally {
    await rm(directory, { recursive: true });
  }
});
