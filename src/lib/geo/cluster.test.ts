import { describe, expect, it } from "vitest";
import { clusterByPixel, orderForClustering, spreadSmallClusters, type Placed } from "./cluster";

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

describe("indexed cluster compatibility", () => {
  // Independent reference for the original seed-order contract.
  function reference(points: Placed<string>[], radius: number) {
    const seen = new Set<number>();
    return points.flatMap((seed, i) => {
      if (seen.has(i)) return [];
      seen.add(i);
      const group = [seed];
      points.forEach((point, j) => {
        if (j <= i || seen.has(j)) return;
        if ((point.x - seed.x) ** 2 + (point.y - seed.y) ** 2 <= radius ** 2) {
          seen.add(j);
          group.push(point);
        }
      });
      return [
        {
          x: group.reduce((sum, p) => sum + p.x, 0) / group.length,
          y: group.reduce((sum, p) => sum + p.y, 0) / group.length,
          members: group.map((p) => p.item),
          lead: seed.item,
        },
      ];
    });
  }
  it("handles extreme coordinates without an unbounded neighbour loop", () => {
    const points = [
      at("edge", Number.MAX_SAFE_INTEGER, 0),
      at("adjacent", Number.MAX_SAFE_INTEGER + 1, 0),
      at("huge", 1e30, 0),
      at("origin", 0, 0),
      at("infinite", Infinity, 0),
    ];
    expect(clusterByPixel(points, 1)).toEqual(reference(points, 1));
  });
  it("preserves seeds, members and centroids across cell seams and negative coordinates", () => {
    let state = 719;
    const random = () => {
      state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
      return state / 2 ** 32;
    };
    for (let run = 0; run < 20; run++) {
      const points = Array.from({ length: 200 }, (_, i) =>
        at(
          String(i),
          Math.round(random() * 1800) - 900,
          Math.round(random() * 1200) - 600,
        ),
      );
      points.push(
        at("duplicate", points[0].x, points[0].y),
        at("seam-left", 39.99, 0),
        at("seam-right", 40.01, 0),
      );
      for (const radius of [0, 1, 40, -40, 120, Infinity, NaN]) {
        expect(clusterByPixel(points, radius)).toEqual(
          reference(points, radius),
        );
      }
    }
  });
});

describe("small groups stay as individual pins", () => {
  const at = (x: number, y: number) => ({ x, y });
  it("keeps a group of more than three as one cluster", () => {
    const group = { x: 0, y: 0, members: ["a", "b", "c", "d"], lead: "a" };
    expect(spreadSmallClusters([group], () => at(0, 0))).toEqual([group]);
  });
  it("shows two or three companies as pins, fanned out only when they would overlap", () => {
    const pos: Record<string, { x: number; y: number }> = { a: at(100, 100), b: at(200, 100), c: at(102, 101), d: at(98, 99), e: at(100, 102) };
    const apart = spreadSmallClusters([{ x: 150, y: 100, members: ["a", "b"], lead: "a" }], (i) => pos[i]);
    expect(apart.map((c) => [c.lead, c.x, c.y])).toEqual([["a", 100, 100], ["b", 200, 100]]);
    const tight = spreadSmallClusters([{ x: 100, y: 100, members: ["c", "d", "e"], lead: "c" }], (i) => pos[i]);
    expect(tight.map((c) => c.members.length)).toEqual([1, 1, 1]);
    const xs = tight.map((c) => [c.x, c.y]);
    for (let i = 0; i < xs.length; i++)
      for (let j = i + 1; j < xs.length; j++)
        expect(Math.hypot(xs[i][0] - xs[j][0], xs[i][1] - xs[j][1])).toBeGreaterThanOrEqual(50);
  });
});
