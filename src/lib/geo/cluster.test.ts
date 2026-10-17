import { describe, expect, it } from "vitest";
import { clusterByPixel, orderForClustering, type Placed } from "./cluster";

const at = (name: string, x: number, y: number): Placed<string> => ({
  item: name,
  x,
  y,
});

describe("clusterByPixel", () => {
  it("leaves well-separated pins alone", () => {
    const out = clusterByPixel([at("a", 0, 0), at("b", 500, 500)], 40);
    expect(out).toHaveLength(2);
    expect(out.every((c) => c.members.length === 1)).toBe(true);
  });

  it("groups pins that would overlap at the size they are drawn", () => {
    const out = clusterByPixel([at("a", 100, 100), at("b", 110, 105)], 40);
    expect(out).toHaveLength(1);
    expect(out[0].members).toEqual(["a", "b"]);
  });

  it("sits a group at the mean of its members, not on its seed", () => {
    const out = clusterByPixel([at("a", 100, 100), at("b", 120, 140)], 60);
    expect(out[0].x).toBeCloseTo(110, 6);
    expect(out[0].y).toBeCloseTo(120, 6);
  });

  it("measures from the seed, so a chain does not swallow the map", () => {
    // Each pin is 30px from the last and the radius is 40. Measured against a
    // moving centroid these would daisy-chain into one cluster spanning 120px;
    // measured against the seed, only those genuinely near the seed join it.
    const out = clusterByPixel(
      [
        at("a", 0, 0),
        at("b", 30, 0),
        at("c", 60, 0),
        at("d", 90, 0),
        at("e", 120, 0),
      ],
      40,
    );
    expect(out.length).toBeGreaterThan(1);
    for (const c of out) {
      for (const m of c.members) {
        const p = [
          at("a", 0, 0),
          at("b", 30, 0),
          at("c", 60, 0),
          at("d", 90, 0),
          at("e", 120, 0),
        ].find((q) => q.item === m)!;
        // Every member really is within the radius of its own cluster's seed.
        const seed = [
          at("a", 0, 0),
          at("b", 30, 0),
          at("c", 60, 0),
          at("d", 90, 0),
          at("e", 120, 0),
        ].find((q) => q.item === c.lead)!;
        expect(Math.hypot(p.x - seed.x, p.y - seed.y)).toBeLessThanOrEqual(40);
      }
    }
  });

  it("returns every input exactly once", () => {
    const input = Array.from({ length: 40 }, (_, i) =>
      at(`c${i}`, (i % 8) * 25, Math.floor(i / 8) * 25),
    );
    const out = clusterByPixel(input, 40);
    const seen = out.flatMap((c) => c.members);
    expect(seen).toHaveLength(input.length);
    expect(new Set(seen).size).toBe(input.length);
  });

  it("is stable: the same input gives the same clusters every time", () => {
    // The map re-clusters on every frame of a drag. An unstable clusterer
    // makes labels flicker between members while the reader's hand is moving.
    const input = [at("a", 10, 10), at("b", 20, 20), at("c", 400, 400)];
    const first = JSON.stringify(clusterByPixel(input, 40));
    for (let i = 0; i < 5; i++) {
      expect(JSON.stringify(clusterByPixel(input, 40))).toBe(first);
    }
  });

  it("handles an empty map", () => {
    expect(clusterByPixel([], 40)).toEqual([]);
  });
});

describe("orderForClustering", () => {
  const co = (slug: string, openJobs: number | null) => ({ slug, openJobs });

  it("lets the company with roles name the group", () => {
    const out = orderForClustering([co("quiet", 0), co("busy", 12)]);
    expect(out[0].slug).toBe("busy");
  });

  it("puts a company with no board behind one with a read board", () => {
    // Null is "we cannot see this company's roles", which is a weaker claim on
    // the label than a board that answered zero.
    const out = orderForClustering([co("unpolled", null), co("quiet", 0)]);
    expect(out[0].slug).toBe("quiet");
  });

  it("breaks ties by slug so the database's row order cannot matter", () => {
    expect(orderForClustering([co("zeta", 5), co("alpha", 5)])[0].slug).toBe(
      "alpha",
    );
    expect(orderForClustering([co("alpha", 5), co("zeta", 5)])[0].slug).toBe(
      "alpha",
    );
  });

  it("floats the selected company to the front whatever its count", () => {
    const out = orderForClustering([co("busy", 90), co("chosen", 0)], "chosen");
    expect(out[0].slug).toBe("chosen");
  });

  it("does not mutate its input", () => {
    const input = [co("b", 1), co("a", 9)];
    const copy = [...input];
    orderForClustering(input);
    expect(input).toEqual(copy);
  });
});
