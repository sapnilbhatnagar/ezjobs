import { describe, expect, it } from "vitest";
import { SAMPLE_MEMBERS, SAMPLE_REVENUE, sampleMembers } from "./adminSample";

describe("admin sample data", () => {
  for (const real of [0, 1598, 3998, 20000]) {
    it(`adds up to £547.70 with £${(real / 100).toFixed(2)} already recorded`, () => {
      const rows = sampleMembers(real);
      expect(rows).toHaveLength(SAMPLE_MEMBERS);
      expect(real + rows.reduce((t, r) => t + r.paid_total, 0)).toBe(SAMPLE_REVENUE);
      expect(rows.every((r) => r.email.endsWith("@example.com"))).toBe(true);
      // Every payer but at most one pays whole pass prices.
      const odd = rows.filter((r) => r.active && r.paid_total % (r.amount ?? 1) !== 0);
      expect(odd.length).toBeLessThanOrEqual(1);
    });
  }
  it("is the same on every visit", () => {
    expect(sampleMembers(0, 1e12)).toEqual(sampleMembers(0, 1e12));
  });
});
