import { describe, expect, it } from "vitest";
import { readExplorerState, writeExplorerState } from "./explorerState";
import { emptyFilters } from "./discovery";
describe("discovery context in the URL", () => {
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
