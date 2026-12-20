import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Admin from "../pages/Admin";
import AdminSources from "./AdminSources";
import { Suggestions, VisaSponsors } from "./AdminSponsors";

const session = vi.hoisted(() => ({ reports: new Map<string, unknown>() }));
vi.mock("../lib/Workspace", () => ({ useWorkspace: () => ({ applications: [] }) }));
vi.mock("../lib/Auth", () => ({ useAuth: () => ({ user: { id: "fixture" }, loading: false }) }));
vi.mock("../lib/Access", () => ({ useAccess: () => ({ admin: true, loading: false }) }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({ enabled: false }) }));
vi.mock("./AdminData", async (original) => ({
  ...await original<typeof import("./AdminData")>(),
  useAdminRead: (name: string) => session.reports.get(name) || { loading: true },
}));

afterEach(() => {
  vi.unstubAllGlobals();
  session.reports.clear();
});

it("renders a single page while retaining the member result count", () => {
  vi.stubGlobal("location", { hash: "#members" });
  session.reports.set("ezjobs_admin_overview", {
    data: {
      rows: Array.from({ length: 500 }, (_, i) => ({
        id: String(i), email: "member-" + i + "@example.invalid", paid_total: 0,
      })),
      totals: { users: 500, active: 0, by_plan: {}, revenue: 0 },
    },
  });
  const html = renderToStaticMarkup(<Admin />);
  expect(html.match(/@example.invalid/g)).toHaveLength(25);
  expect(html).toContain("1 to 25 of 500");
  expect(html).toContain('aria-label="Member pages"');
});

it("distinguishes source, sponsor and suggestion failures from an empty or pending read", () => {
  const change = vi.fn();
  for (const [name, view] of [
    ["companies", <AdminSources />],
    ["sponsors", <VisaSponsors status={null} onChanged={change} />],
    ["suggestions", <Suggestions status={null} onChanged={change} onReview={change} />],
  ] as const) {
    session.reports.set("ezjobs_admin_" + name, { error: "Unavailable", loading: false, reload: change });
    const html = renderToStaticMarkup(view);
    expect(html).toContain('role="alert"');
    expect(html).toContain("Retry");
    expect(html).not.toMatch(/Loading (employers|suggestions|matches)|No employers match|Nothing waiting for review/);
  }
});
