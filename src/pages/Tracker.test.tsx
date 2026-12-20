import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { companies } from "../data/companies";
import { ensureApplications } from "../lib/tracker";
import Tracker from "./Tracker";

const stage = vi.hoisted(() => ({ trackerView: "list", extra: 0, loading: false }));
vi.mock("../lib/WorkspaceStage", () => ({ useWorkspaceStage: () => stage }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({}) }));
vi.mock("../components/ProductControls", () => ({ default: () => null }));
vi.mock("../lib/Workspace", () => ({
  useWorkspace: () => {
    const ids = ["ashby-test-city", "ashby-test-country", "ashby-test-regional"];
    for (let i = 0; i < stage.extra; i++) ids.push("ashby-test-extra-" + i);
    const company = companies[0];
    const jurisdictions = ["city", "country", "regional"] as const;
    const jobs = ids.map((id, index) => ({
      ...company.jobs[0], id, title: jurisdictions[index] ?? id, locationScope: jurisdictions[index] ?? "city",
    }));
    return {
      applications: ensureApplications([], ids, Object.fromEntries(ids.map(id => [id, "top"]))),
      companies: stage.loading ? [] : [{ ...company, id: "test-city", jobs: jobs.slice(0, 2), canonicalId: "example" },
        { ...company, id: "test-regional", canonicalId: "example", lat: NaN, lng: NaN, jobs: jobs.slice(2) }],
      cloud: true, loading: stage.loading, trackerOrder: ids, priorities: {},
    };
  },
}));

afterEach(() => {
  stage.extra = 0;
  stage.loading = false;
  vi.unstubAllGlobals();
});

function view(name: string) {
  stage.trackerView = name;
  vi.stubGlobal("location", { search: "", pathname: "/tracker" });
  return renderToStaticMarkup(<Tracker />);
}

it("keeps unpinned plans accessible without offering an invalid map action", () => {
  const html = view("map");
  expect(html).toContain("3 roles at 1 employer");
  expect(html.match(/on the map"/g)).toHaveLength(1);
  expect(html.match(/No city pin/g)).toHaveLength(2);
  expect(html.match(/Open plan for/g)).toHaveLength(3);
});

it.each(["list", "board"])("renders the standalone %s workspace", (mode) => {
  const html = view(mode);
  expect(html).toContain("Application tracker");
  expect(html).toContain("3 of 3 applications");
  expect(html).not.toContain("tracker-map-panel");
  expect(html.includes("Application stage overview")).toBe(mode === "list");
  expect(html).not.toContain("Since today");
});

it.each(["list", "board", "map"])("keeps the complete total while bounding the initial %s render", (mode) => {
  stage.extra = 297;
  const html = view(mode);
  expect(html).toContain(mode === "map" ? "300 roles at 1 employer" : "300 of 300 applications");
  expect(html).toContain(mode === "board" ? "Show 10 more in Prioritised" : "Show 40 more");
  expect(html.match(mode === "map" ? /Open plan for/g : /Stage for/g)).toHaveLength(mode === "board" ? 10 : 40);
});

it.each(["list", "board", "map"])("avoids a false empty state while loading %s", (mode) => {
  stage.loading = true;
  const html = view(mode);
  expect(html).toContain("Loading your applications");
  expect(html).not.toMatch(/Nothing tracked yet|Track your first application/);
});
