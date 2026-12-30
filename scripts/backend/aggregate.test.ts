import { afterEach, expect, it, vi } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { LIGHT_READING } from "../../server/jobLight.ts";
import { allReads, dueAt, packState, queue, readSample, unpackState, type Seen } from "./aggregate.ts";
import type { BoardJobs } from "../../server/atsAdapters.ts";
import { clean } from "../../server/sourceWorker.ts";
import { coverage, ranked, type Entry } from "./publish-boards.ts";

afterEach(() => vi.unstubAllGlobals());
const HOUR = 3600000, now = Date.parse("2026-12-21T12:00:00Z");
const seen = (more: Partial<Seen> = {}): Seen => ({ at: now, ok: true, leads: 0, lights: 0, fails: 0, v: LIGHT_READING, ...more });

it("reads hiring boards daily, quiet ones weekly and backs off from dead ones", () => {
  expect(dueAt(seen({ leads: 3 })) - now).toBe(20 * HOUR);
  expect(dueAt(seen()) - now).toBe(168 * HOUR);
  // Roles for the job index count too, and a board read before the index existed is due the next day.
  expect(dueAt(seen({ lights: 12 })) - now).toBe(20 * HOUR);
  expect(dueAt(seen({ lights: undefined })) - now).toBe(0);
  expect(dueAt(seen({ v: undefined })) - now).toBe(0);
  expect(dueAt(seen({ ok: false, fails: 1 })) - now).toBe(144 * HOUR);
  expect(dueAt(seen({ ok: false, fails: 9 })) - now).toBe(720 * HOUR);
});
it("orders due boards by likely yield and drops invalid addresses", () => {
  const state = new Map([["ashby:busy", seen({ at: now - 30 * HOUR, leads: 9 })], ["ashby:quiet", seen({ at: now - 200 * HOUR })], ["ashby:fresh", seen({ leads: 4 })]]);
  expect(queue("ashby", ["quiet", "new", "acme-london", "busy", "fresh", "BUSY", "../x"], state, now).map((s) => s.toLowerCase()))
    .toEqual(["busy", "acme-london", "new", "quiet"]);
});
it("prioritises due Workable catalogue and approved employers without adding reads or resetting backoff", () => {
  const state = new Map([
    ["workable:busy", seen({ at: now - 40 * HOUR, lights: 50 })],
    ["workable:Live", seen({ at: now - 24 * HOUR, lights: 2 })],
    ["workable:quiet", seen({ at: now - 200 * HOUR })],
    ["workable:current", seen({ lights: 6 })],
    ["workable:failed", seen({ ok: false, fails: 2, at: now - 72 * HOUR })],
  ]);
  const roots = ["busy", "new", "Live", "quiet", "current", "failed", "live", "demo"];
  const approved = new Set(["workable:quiet", "workable:current", "workable:failed", "workable:absent", "workable:demo"]);
  const normal = queue("workable", roots, state, now);
  expect(normal).toEqual(["busy", "Live", "new", "quiet"]);
  expect(queue("workable", roots, state, now, { approved })).toEqual(normal);
  expect(queue("workable", roots, state, now, { approved, registered: ["lever:other"] })).toEqual(normal);
  expect(queue("workable", roots, state, now, { approved, registered: ["workable:live"] }))
    .toEqual(["Live", "quiet", "busy", "new"]);
});

it("accepts only reviewed Teamtailor tenants missing from the directory and respects recent reads", () => {
  const approved = new Set(["teamtailor:paystack", "teamtailor:current", "teamtailor:demo", "teamtailor:nhs",
    "teamtailor:jobs.example.com", "teamtailor:../escape", "workable:elsewhere"]);
  const state = new Map([["teamtailor:current", seen({ lights: 1 })]]);
  expect(queue("teamtailor", ["original"], state, now, { approved })).toEqual(["original", "paystack"]);
  expect(queue("teamtailor", ["paystack"], state, now, { approved })).toEqual(["paystack"]);
  expect(queue("lever", [], state, now, { approved })).toEqual([]);
});

it("pins a role to an open city and files the rest under the exact label and country", () => {
  const city = { office_id: "", city_id: "london", name: "London", country: "United Kingdom", country_code: "GB", enabled: true, lat: 51.5072, lng: -0.1276 } as never;
  const lead = (label: string, country: string) => ({ id: label, title: "Engineer", url: "https://example.org/" + label, label, country, posted: now, body: label, tech: true });
  const c = coverage([lead("London", "GB"), lead("Leeds – UK", "GB"), lead("Zagreb", "HR")], [city], "acme", new Set(["GB"]));
  expect(c.locations.map((l) => l.city)).toEqual(["london"]);
  expect(Math.abs(c.locations[0].lat - 51.5072)).toBeLessThan(0.25);
  // The key must equal the label the collector will compare it with.
  expect(c.regions).toEqual({ [clean("Leeds – UK")]: "GB" });
  expect(c.covered).toHaveLength(2);
});
it("follows the founder's order: registered, UK technology, western Europe, then the rest", () => {
  const e = (board: string, countries: Record<string, number>, more: Partial<Entry> = {}) => ({ board, countries, technology: true, existing: false, roles: 1, tech: 1, ...more }) as Entry;
  expect(ranked([e("other", { GB: 1 }, { technology: false }), e("poland", { PL: 9 }, { tech: 9 }), e("berlin", { DE: 1 }), e("london", { GB: 1 }), e("known", { PL: 1 }, { existing: true })]).map((x) => x.board))
    .toEqual(["known", "london", "berlin", "poland", "other"]);
});
it("carries one lane's evidence between runs and counts an unchanged board as read again", async () => {
  const from = mkdtempSync(tmpdir() + "/sweep-"), to = mkdtempSync(tmpdir() + "/sweep-");
  const board = (name: string, leads: number) => JSON.stringify({ board: "ashby:" + name, at: now - 90 * HOUR, total: 4, tech: 0, leads: Array.from({ length: leads }, (_, id) => ({ id })), signals: 0, agency: false }) + "\n";
  writeFileSync(from + "/reads.jsonl", board("a", 1) + board("a", 3) + board("gone", 2) + '{"board":"ashby:cut');
  writeFileSync(from + "/seen.json", JSON.stringify({ "ashby:a": seen({ leads: 3 }), "ashby:gone": seen({ ok: false }) }));
  unpackState(to + "/ashby", await packState(from));
  const reads = await allReads(to);
  expect([...reads.keys()]).toEqual(["ashby:a"]);
  expect(reads.get("ashby:a")).toMatchObject({ at: now, leads: [{ id: 0 }, { id: 1 }, { id: 2 }] });
});

it("reads at most eight adverts from a long list and gives up when asked to slow down", async () => {
  const postedAt = new Date(Date.now() - HOUR).toISOString();
  const list = () => Array.from({ length: 30 }, (_, i) => ({ externalId: "smartrecruiters:" + i, title: "Engineer " + i, location: "London, gb", country: i % 2 ? "GB" : "US", url: "https://jobs.smartrecruiters.com/Acme/" + i, jdText: null, postedAt })) as unknown as BoardJobs;
  const fetcher = vi.fn(async (url: string) => {
    const id = url.split("/").pop()!;
    return Response.json({ id, name: "Engineer " + id, releasedDate: postedAt, company: { identifier: "acme" }, jobAd: { sections: { jobDescription: { title: "Role", text: "<p>Build software</p>" } } } });
  });
  vi.stubGlobal("fetch", fetcher);
  const jobs = await readSample("Acme", list(), () => {}, 0);
  expect(fetcher.mock.calls.length).toBe(8);
  expect(jobs).toMatchObject({ sampled: true });
  expect(jobs!.filter((j) => j.jdText).every((j) => j.country === "GB")).toBe(true);
  const limited = vi.fn();
  vi.stubGlobal("fetch", async () => new Response(null, { status: 429 }));
  expect(await readSample("Acme", list(), limited, 0)).toBeNull();
  expect(limited).toHaveBeenCalledOnce();
});
