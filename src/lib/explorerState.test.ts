import { describe, expect, it } from "vitest";
import { readExplorerState, writeExplorerState } from "./explorerState";
import { emptyFilters } from "./discovery";
import { LAST_HOUR, POSTED_WINDOWS } from "../../shared/postingWindows";
describe("discovery context in the URL", () => {
  it("preserves the selected date range and city without fractional URL values", () => {
    for (const { days } of POSTED_WINDOWS.filter((o) => o.days <= 45)) {
      const state = readExplorerState("?city=berlin");
      state.filters.posted = days;
      const url = writeExplorerState(state, "?posted=7&recent=1");
      expect(readExplorerState(url)).toEqual(state);
      expect(new URLSearchParams(url).get("posted")).toBe(
        days === 45 ? null : days === LAST_HOUR ? "hour" : String(days),
      );
    }
  });
  it("opens a six-month link on the 45 days that pins go back", () => {
    const state = readExplorerState("?city=berlin&posted=180");
    expect(state.filters.posted).toBe(45);
    expect(writeExplorerState(state, "?posted=180")).not.toContain("posted");
  });
  it("supports legacy weekly links and rejects unsupported date windows", () => {
    expect(readExplorerState("?recent=1").filters.posted).toBe(7);
    expect(readExplorerState("?posted=30&recent=1").filters.posted).toBe(30);
    expect(readExplorerState("?posted=999").filters.posted).toBe(45);
    expect(readExplorerState("?posted=hour").filters.posted).toBe(LAST_HOUR);
  });
  it("uses a usable default for a fresh visit", () =>
    expect(readExplorerState("")).toEqual({
      city: "london",
      query: "",
      filters: emptyFilters,
      mode: "companies",
      savedOnly: false,
      sort: "newest",
    }));
  it("restores an entire filtered jobs view after refresh", () => {
    const state = {
      city: "berlin" as const,
      query: "product & design",
      filters: {
        ...emptyFilters,
        team: "Design" as const,
        workplace: "Hybrid" as const,
        stage: "Series B",
        salary: 80,
        seniorOnly: true,
        allIndustries: true,
        posted: 3 as const,
      },
      mode: "jobs" as const,
      savedOnly: true,
      sort: "salary" as const,
    };
    expect(readExplorerState(writeExplorerState(state))).toEqual(state);
  });
  it("rejects invalid enum values and unreasonable salary values", () => {
    const state = readExplorerState(
      "?city=unknown&team=not-a-team&work=unknown&stage=untrusted&salary=Infinity",
    );
    // A well-formed id is kept for the live city list to judge; a malformed one is London.
    expect(state.city).toBe("unknown");
    expect(readExplorerState("?city=../admin").city).toBe("london");
    expect(readExplorerState("?city=manchester").city).toBe("manchester");
    expect(state.filters).toEqual(emptyFilters);
    expect(readExplorerState("?city=bangalore&salary=999").filters.salary).toBe(
      60,
    );
    expect(readExplorerState("?salary=-10").filters.salary).toBe(0);
  });
  it("preserves unrelated query parameters while replacing discovery values", () => {
    const search = writeExplorerState(
      {
        city: "new-york",
        query: "engineer",
        filters: emptyFilters,
        mode: "companies",
        savedOnly: false,
        sort: "recommended",
      },
      "?campaign=launch&city=berlin&q=old&senior=1",
    );
    expect(new URLSearchParams(search).get("campaign")).toBe("launch");
    expect(search).not.toContain("old");
    expect(search).not.toContain("senior");
    expect(readExplorerState(search).city).toBe("new-york");
  });
  it("clears owned parameters when filters are reset", () =>
    expect(
      writeExplorerState(
        readExplorerState(""),
        "?team=Engineering&saved=1&view=jobs",
      ),
    ).toBe(""));
});
