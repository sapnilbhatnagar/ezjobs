import { expect, it } from "vitest";
import { mkdtempSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { allReads, dueAt, packState, queue, unpackState, type Seen } from "./aggregate.ts";
import { clean } from "../../server/sourceWorker.ts";
import { coverage, ranked, type Entry } from "./publish-boards.ts";

const HOUR = 3600000, now = Date.parse("2026-12-21T12:00:00Z");
const seen = (more: Partial<Seen> = {}): Seen => ({ at: now, ok: true, leads: 0, fails: 0, ...more });

it("reads hiring boards daily, quiet ones weekly and backs off from dead ones", () => {
  expect(dueAt(seen({ leads: 3 })) - now).toBe(20 * HOUR);
  expect(dueAt(seen()) - now).toBe(168 * HOUR);
  expect(dueAt(seen({ ok: false, fails: 1 })) - now).toBe(144 * HOUR);
  expect(dueAt(seen({ ok: false, fails: 9 })) - now).toBe(720 * HOUR);
});
it("orders due boards by likely yield and drops invalid addresses", () => {
  const state = new Map([["ashby:busy", seen({ at: now - 30 * HOUR, leads: 9 })], ["ashby:quiet", seen({ at: now - 200 * HOUR })], ["ashby:fresh", seen({ leads: 4 })]]);
  expect(queue("ashby", ["quiet", "new", "acme-london", "busy", "fresh", "BUSY", "../x"], state, now).map((s) => s.toLowerCase()))
    .toEqual(["busy", "acme-london", "new", "quiet"]);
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
