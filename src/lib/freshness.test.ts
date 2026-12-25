import { describe, expect, it } from "vitest";
import type { Job } from "../data/companies";
import { ago, isNew, postedAge, postedLabel } from "./freshness";

const now = Date.parse("2026-10-21T12:00:00Z");
const job = (patch: Partial<Job>): Job => ({
  id: "r",
  title: "Engineer",
  team: "Engineering",
  workplace: "Hybrid",
  salary: 0,
  seniority: "",
  days: 0,
  ...patch,
});

describe("freshness", () => {
  it("speaks in minutes, hours and days", () => {
    expect(ago("2026-10-21T11:58:00Z", now)).toBe("just now");
    expect(ago("2026-10-21T11:30:00Z", now)).toBe("30 min ago");
    expect(ago("2026-10-21T11:00:00Z", now)).toBe("1 hour ago");
    expect(ago("2026-10-21T02:00:00Z", now)).toBe("10 hours ago");
    expect(ago("2026-10-20T10:00:00Z", now)).toBe("yesterday");
    expect(ago("2026-10-16T12:00:00Z", now)).toBe("5 days ago");
    expect(ago(null, now)).toBeNull();
  });
  it("labels exact, undated and example roles honestly", () => {
    expect(postedLabel(job({ postedAt: "2026-10-21T09:00:00Z" }), now)).toBe("Posted 3 hours ago");
    expect(postedLabel(job({ postedKnown: false, firstSeenAt: "2026-10-19T12:00:00Z" }), now)).toBe("Spotted 2 days ago");
    expect(postedLabel(job({ postedKnown: false }), now)).toBe("Date not listed");
    expect(postedLabel(job({ days: 4 }), now)).toBe("Posted 4 days ago");
    expect(postedLabel(job({ days: NaN }), now)).toBe("Date not listed");
    expect(postedLabel(job({ postedAt: "unknown", firstSeenAt: "2026-10-19T12:00:00Z" }), now)).toBe("Spotted 2 days ago");
    expect(postedLabel(job({ postedKnown: false, firstSeenAt: "bad" }), now)).toBe("Date not listed");
    expect(isNew(job({ postedAt: "unknown" }), now)).toBe(false);
  });
  it("calls a role new only inside its first day", () => {
    expect(isNew(job({ postedAt: "2026-10-21T01:00:00Z" }), now)).toBe(true);
    expect(isNew(job({ postedAt: "2026-10-20T11:00:00Z" }), now)).toBe(false);
    expect(isNew(job({ postedKnown: false, days: Number.MAX_SAFE_INTEGER }), now)).toBe(false);
    expect(postedAge(job({ postedKnown: false, days: Number.MAX_SAFE_INTEGER }), now)).toBeNull();
  });
});
