import { expect, it, vi } from "vitest";
import { applicationOpen, newTechnologyCompanies, pickBatch, type Entry } from "./publish-boards.ts";

const entry = (board: string, roles: number, technology: boolean, countries: Record<string, number>): Entry =>
  ({ board, provider: "personio", slug: board, company: board, name: board, existing: false, technology, roles, total: roles, tech: 0, countries, locations: [], regions: {}, sample: [] });
const entries = [entry("a", 5, true, { GB: 5 }), entry("b", 5, false, { DE: 5 }), ...Array.from({ length: 7 }, (_, n) => entry("c" + n, 1, false, { NL: 1 }))];
const pick = (more: Partial<Parameters<typeof pickBatch>[1]>) =>
  pickBatch(entries, { done: new Set(), budget: 100, technologyOnly: true, ...more }).map((e) => e.board);

it("registers a chosen list in its own order, five at a time, without the sector rule", () => {
  expect(pick({})).toEqual(["a"]);
  expect(pick({ technologyOnly: false, country: "DE" })).toEqual(["b"]);
  const chosen = new Set(["c6", "c5", "b", "c4", "c3", "c2", "missing"]);
  expect(pick({ chosen })).toEqual(["c6", "c5", "b", "c4", "c3"]);
  expect(pick({ chosen, done: new Set(["c6", "c5", "b", "c4", "c3"]) })).toEqual(["c2"]);
  expect(pick({ chosen, budget: 6 })).toEqual(["c6", "c5"]);
});

it("limits even automatic plans to five employers", () => {
  expect(pick({technologyOnly:false})).toHaveLength(5);
});
it("only tags successful new technology employers, preserving extensions and name conflicts", () => {
  const batch = [entries[0], entries[1], { ...entries[2], technology: true, existing: true }, { ...entries[3], technology: true }];
  expect(newTechnologyCompanies(batch, ["a", "b"])).toEqual(["a"]);
  expect(newTechnologyCompanies(batch, [])).toEqual([]);
});
it("stops reading oversized application pages without assuming they are open", async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(999_999));
      controller.enqueue(new Uint8Array(2));
    },
    cancel,
  });
  expect(await applicationOpen("https://example.org/job", async () => new Response(body))).toBe("unsure");
  expect(cancel).toHaveBeenCalledOnce();
});
it.each([["", "unsure"], ["<p>Apply now</p>", "open"], ["Job not found", "closed"]])("checks application body %s", async (html, expected) => {
  expect(await applicationOpen("https://example.org/job", async () => new Response(html))).toBe(expected);
});
it("holds a listing redirected to a homepage", async () => {
  const response = new Response("<html>Home</html>");
  Object.defineProperties(response, {redirected:{value:true}, url:{value:"https://example.org/"}});
  expect(await applicationOpen("https://example.org/jobs/abc", async () => response)).toBe("unsure");
});
