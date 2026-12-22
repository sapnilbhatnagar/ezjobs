import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Admin from "./Admin";

const session = vi.hoisted(() => ({ admin: true, loading: false }));
vi.mock("../lib/Workspace", () => ({ useWorkspace: () => ({ applications: [] }) }));
vi.mock("../lib/Auth", () => ({ useAuth: () => ({ user: { id: "fixture" }, loading: false }) }));
vi.mock("../lib/Access", () => ({ useAccess: () => session }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({ enabled: false }) }));

afterEach(() => {
  vi.unstubAllGlobals();
  session.admin = true;
  session.loading = false;
});

it("gates the workspace during verification and after a denial", () => {
  session.loading = true;
  expect(renderToStaticMarkup(<Admin />)).not.toContain("Admin sections");
  session.loading = false;
  session.admin = false;
  const html = renderToStaticMarkup(<Admin />);
  expect(html).toContain("Administrator access only");
  expect(html).not.toContain("Admin sections");
});

it.each(["growth", "marketing", "launches", "reddit", "chatgpt", "claude", "google", "bing", "growth-pages", "operations", "activity", "members", "payments", "coupons", "cities", "job-sources"])(
  "opens only the requested section for #%s",
  (id) => {
    vi.stubGlobal("location", { hash: "#" + id });
    const html = renderToStaticMarkup(<Admin />);
    expect(html).toContain('href="#' + id + '" aria-current="page"');
    expect(html).toContain("ezjobs-mark.svg");
    expect(html).toContain("Product navigation");
    expect(html).toContain('data-paper="false"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.includes("Search members by email")).toBe(id === "members");
    expect(html.includes("Create coupon")).toBe(id === "coupons");
    expect(html.includes("Check Stripe")).toBe(["members","payments"].includes(id));
    expect(html.includes("Refreshes every 15 min")).toBe(!["marketing","launches","coupons","members","activity","payments","cities","job-sources"].includes(id));
    expect(html).not.toMatch(/Work log|Sample data|activity-feed/);
  },
);

it("opens the daily review queue first and keeps older local drafts available", () => {
  vi.stubGlobal("location", { hash: "#marketing" });
  const html = renderToStaticMarkup(<Admin />);
  expect(html).toContain("https://www.reddit.com/login/");
  expect(html).toContain("Loading suggestions");
  expect(html).toContain("previous browser drafts");
  expect(html).not.toContain("I’m the founder of EzJobs");
  expect(html).not.toContain('type="password"');
  session.admin = false;
  expect(renderToStaticMarkup(<Admin />)).not.toContain("Open Reddit composer");
});

it.each(["google", "bing"])("offers inspection without implying index coverage on %s", id => {
  vi.stubGlobal("location", { hash: "#" + id });
  const html = renderToStaticMarkup(<Admin />);
  expect(html).toContain("/guides/uk-job-work-patterns");
  expect(html).toContain("URL inspection");
  expect(html.includes("Notify IndexNow")).toBe(id === "bing");
});
