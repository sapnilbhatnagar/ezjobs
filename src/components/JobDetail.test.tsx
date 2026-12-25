import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import { companies, type Job } from "../data/companies";
import { ensureApplications } from "../lib/tracker";
import JobDetail from "./JobDetail";

const state = vi.hoisted(() => ({ locked: false }));
vi.mock("@mui/material", async (load) => ({
  ...await load<typeof import("@mui/material")>(),
  Dialog: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock("../lib/Access", () => ({ useAccess: () => ({ canOpen: () => !state.locked }) }));
vi.mock("../lib/Workspace", () => ({
  useWorkspace: () => ({
    saved: ["ashby-test-role"], priorities: {},
    applications: ensureApplications([], ["ashby-test-role"], { "ashby-test-role": "top" }),
  }),
}));

function view(locked: boolean, status: Job["status"] = "open") {
  state.locked = locked;
  const company = companies[0];
  const job: Job = {
    ...company.jobs[0], live: true, status, id: "ashby-test-role",
    postedAt: undefined, postedKnown: false, firstSeenAt: new Date().toISOString(),
    posting: {
      title: "Engineer", team: "Engineering", location: "London",
      checkedAt: "2026-12-18", url: "https://example.org/apply", summary: "",
      fullDescription: "Private description", responsibilities: [], requirements: [],
    },
  };
  return renderToStaticMarkup(<JobDetail company={company} job={job} open onClose={() => {}} workspace />);
}

it("shows a supplied description without a perpetual loading message", () => {
  const html = view(false);
  expect(html).toContain("Spotted just now");
  expect(html).toContain("Private description");
  expect(html).toContain("https://example.org/apply");
  expect(html).not.toContain("Loading the full description");
});

it("keeps the plan and public preview accessible without leaking a locked posting", () => {
  const html = view(true);
  expect(html).toContain("Application plan");
  expect(html).toContain("https://www.ezjobs.company/job/ashby-test-role");
  expect(html).not.toMatch(/Private description|example.org\/apply/);
});

it("keeps a closed plan accessible without offering an upgrade or a new application", () => {
  const html = view(true, "closed");
  expect(html).toContain("Application plan");
  expect(html).toContain("Closed role");
  expect(html).not.toMatch(/View passes|Apply on employer portal|Read the free preview/);
});

it("keeps CV preparation on accessible, open roles", () => {
  expect(view(false)).toContain("Prepare with CV");
  expect(view(true)).not.toContain("Prepare with CV");
  expect(view(false, "closed")).not.toContain("Prepare with CV");
});
