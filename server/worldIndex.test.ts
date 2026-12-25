import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import {
  worldCountries,
  worldRole,
  summarise,
  digest,
  type WorldFeed,
} from "./worldIndex.ts";
import { pack, unpack, validateSnapshot, commitIndex } from "./worldStorage.ts";
import type { SourcedJob } from "./atsAdapters.ts";
import handler, { workflowVersion } from "../api/world.ts";
const now = Date.parse("2026-12-19T15:00:00Z");
const post = {
  externalId: "ashby:1",
  postedAt: new Date(now).toISOString(),
  title: "Software engineer",
  location: "Warsaw, Poland",
  url: "https://example.org/role",
  jdText: "Role details ".repeat(20),
} as SourcedJob;
const board: WorldFeed = {
  id: "a",
  slug: "a",
  company: "a",
  provider: "ashby",
  name: "Company",
  at: now,
  roles: [worldRole(post, now)!],
  total: 1,
  dated: 1,
};
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
it("retains a dated opportunity outside enabled cities without inferring global eligibility", () => {
  expect(board.roles[0]).toMatchObject({
    team: "Engineering",
    countries: ["PL"],
    remote: false,
  });
  expect(
    worldRole({ ...post, location: "Remote", remote: true }, now),
  ).toMatchObject({ remote: true, countries: [] });
  expect(
    worldRole({ ...post, location: "Austin, TX" }, now)?.countries,
  ).toEqual(["US"]);
});
it("rejects noise, abbreviated descriptions, unsafe URLs and unknown or aged dates", () => {
  for (const patch of [
    { postedAt: null },
    { postedPrecision: "unknown" as const },
    { title: "Join our talent pool" },
    { url: "https://invalid.local/foo" },
    { jdText: "Short" },
    { location: null },
  ])
    expect(worldRole({ ...post, ...patch }, now)).toBeNull();
  expect(worldRole(post, now + 21 * 86400000 + 1)).toBeNull();
});
it("keeps one candidate across repeated location postings and expires stale feeds", () => {
  const r = board.roles[0];
  expect(
    summarise(
      [
        {
          ...board,
          roles: [
            r,
            { ...r, id: "ashby:2", url: r.url + "?utm_medium=job" },
            { ...r, id: "ashby:3", url: r.url + "2", location: "Paris" },
          ],
        },
      ],
      now,
    ).stats,
  ).toMatchObject({ repeats: 2, candidates: 1 });
  expect(summarise([board], now + 4 * 86400000).stats.candidates).toBe(0);
});
it("distributes and restores a single copy and rejects a partial refresh", () => {
  const parts = pack([board]);
  expect(parts.flatMap(unpack)).toEqual([board]);
  expect(() =>
    validateSnapshot([board, { ...board, id: "b" }], [board], null, now),
  ).toThrow();
  expect(() => validateSnapshot([board], [board, board], null, now)).toThrow();
  expect(() =>
    validateSnapshot([board], [{ ...board, company: "other" }], null, now),
  ).toThrow();
});
it("retains the pointer on corrupt readback", async () => {
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic");
  const get = vi
    .fn()
    .mockResolvedValueOnce(Response.json({ version: "old" }))
    .mockResolvedValueOnce(new Response("corrupt"));
  vi.stubGlobal("fetch", get);
  await expect(
    commitIndex("new", pack([board]).map(digest), "old"),
  ).rejects.toThrow("Unverified shard");
  expect(get.mock.calls.every(([, opts]) => opts.method === "GET")).toBe(true);
});
it("refuses unsigned registry reads and writes before contacting storage", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  for (const method of ["GET", "POST"]) {
    const res = { statusCode: 0, setHeader: vi.fn(), end: vi.fn() };
    await handler(
      { headers: {}, url: "/api/world", method } as IncomingMessage,
      res as unknown as ServerResponse,
    );
    expect(res.statusCode).toBe(401);
  }
  expect(fetch).not.toHaveBeenCalled();
});

it("binds worker access to the immutable main branch identity", () => {
  const claims = {
    repository_id: "1423663525",
    repository: "sapnilbhatnagar/ezjobs",
    ref: "refs/heads/main",
    workflow_ref:
      "sapnilbhatnagar/ezjobs/.github/workflows/world-index.yml@refs/heads/main",
    sub: "repo:sapnilbhatnagar@197299592/ezjobs@1423663525:ref:refs/heads/main",
    event_name: "workflow_dispatch",
    run_id: "1",
    run_attempt: "2",
  };
  expect(workflowVersion(claims)).toBe("1-2");
  expect(workflowVersion({ ...claims, workflow_ref: claims.workflow_ref.replace("world-index", "job-index") })).toBe("1-2");
  for (const patch of [
    { sub: "repo:sapnilbhatnagar/ezjobs:ref:refs/heads/main" },
    { event_name: "pull_request" },
    { repository_id: "9" },
    { workflow_ref: "another-workflow" },
    { ref: "refs/heads/dev" },
  ])
    expect(() => workflowVersion({ ...claims, ...patch })).toThrow();
});

it("keeps employer leads separate from the public index and refuses malformed input", async () => {
  const { saveDiscovery } = await import("./worldStorage.ts");
  const report = {
    created: now,
    available: 212,
    scheduled: 100,
    checked: 89,
    matches: [{ board: "ashby:example", count: 5, sample: "Product Designer" }],
    last: ["ca12e65f1234"],
  };
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic");
  const send = vi.fn(async (_url: string) => new Response("{}"));
  vi.stubGlobal("fetch", send);
  await expect(saveDiscovery({ ...report, checked: 0 })).rejects.toThrow();
  await expect(saveDiscovery({ ...report, checked: 181 })).rejects.toThrow();
  await expect(
    saveDiscovery({ ...report, matches: [{ ...report.matches[0], count: 1 }] }),
  ).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  await expect(saveDiscovery({ ...report, matches: [{ ...report.matches[0], count: 1, uk: 2 }] })).rejects.toThrow();
  await saveDiscovery(report);
  expect(send).toHaveBeenCalledTimes(2);
  expect(send.mock.calls[0][0]).toContain("/reviews/");
  expect(send.mock.calls[1][0]).toBe(
    "https://example.test/storage/v1/object/world-index-private/discovery.json",
  );
});

it("stores sweep evidence privately under its own lane and refuses anything else", async () => {
  const { gzipSync } = await import("node:zlib");
  const { saveSweepState, sweepState } = await import("./worldStorage.ts");
  vi.stubEnv("SUPABASE_URL", "https://example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY", "synthetic");
  const send = vi.fn(async (_url: string) => new Response("{}"));
  vi.stubGlobal("fetch", send);
  const state = (board: string) => gzipSync(JSON.stringify({ reads: [{ board }], seen: { [board]: { at: 1 } } }));
  await expect(saveSweepState("../current", state("ashby:a"))).rejects.toThrow();
  await expect(saveSweepState("ashby", state("lever:a"))).rejects.toThrow();
  await expect(saveSweepState("ashby", Buffer.from("text"))).rejects.toThrow();
  await expect(sweepState("nope")).rejects.toThrow();
  expect(send).not.toHaveBeenCalled();
  await saveSweepState("ashby", state("ashby:a"));
  expect(send.mock.calls[0][0]).toBe("https://example.test/storage/v1/object/world-index-private/sweep/ashby.gz");
});

it("reads explicit international regions without turning remote labels into countries", () => {
  expect(worldCountries("Seoul, South Korea")).toEqual(["KR"]);
  expect(worldCountries("Prague, Czech Republic")).toEqual(["CZ"]);
  expect(worldCountries("Paris, France")).toEqual(["FR"]);
  expect(worldCountries("CAN: Vancouver; NZ: Wellington")).toEqual([
    "CA",
    "NZ",
  ]);
  expect(worldCountries("EU / Remote")).toEqual([]);
  expect(worldCountries("Cardiff, United Kingdom")).toEqual(["GB"]);
  expect(worldCountries("Northern Ireland")).toEqual(["GB"]);
  expect(worldCountries("Remote, U.K.")).toEqual(["GB"]);
  expect(worldCountries("Remote, U.S.")).toEqual(["US"]);
  expect(worldCountries("Dubai, U.A.E.")).toEqual(["AE"]);
  expect(worldCountries("Santa Fe, New Mexico")).toEqual(["US"]);
  expect(worldCountries("Mexico City, Mexico")).toEqual(["MX"]);
  expect(worldCountries("London, on-site")).toEqual([]);
});

it("skips expensive HTML conversion for expired roles", () => {
  expect(worldRole({
    ...post,
    get jdText(): string { throw Error("Unneeded conversion"); },
  }, now + 22 * 86400000)).toBeNull();
});
