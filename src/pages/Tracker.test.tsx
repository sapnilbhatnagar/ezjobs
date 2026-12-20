import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { companies } from "../data/companies";
import { ensureApplications } from "../lib/tracker";
import Tracker from "./Tracker";

const stage = vi.hoisted(() => ({ trackerView: "list" }));
vi.mock("../lib/WorkspaceStage", () => ({ useWorkspaceStage: () => stage }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({}) }));
vi.mock("../components/ProductControls", () => ({ default: () => null }));
vi.mock("../lib/Workspace", () => ({
  useWorkspace: () => {
    const ids = ["ashby-test-city", "ashby-test-country", "ashby-test-regional"];
    const company = companies[0];
    const jurisdictions = ["city", "country", "regional"] as const;
    const jobs = jurisdictions.map((locationScope, index) => ({
      ...company.jobs[0], id: ids[index], title: locationScope, locationScope,
    }));
    return {
      applications: ensureApplications([], ids, Object.fromEntries(ids.map(id => [id, "top"]))),
      companies: [{ ...company, id: "test-city", jobs: jobs.slice(0, 2), canonicalId: "example" },
        { ...company, id: "test-regional", canonicalId: "example", lat: NaN, lng: NaN, jobs: jobs.slice(2) }],
      cloud: true, trackerOrder: ids, priorities: {},
    };
  },
}));

afterEach(() => vi.unstubAllGlobals());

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
});
