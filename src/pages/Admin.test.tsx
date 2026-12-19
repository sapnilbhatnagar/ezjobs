import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Admin from "./Admin";

const session = vi.hoisted(() => ({ admin: true, loading: false }));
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

it.each(["growth", "reddit", "chatgpt", "google", "bing", "growth-pages", "operations", "activity", "members", "coupons"])(
  "opens only the requested section for #%s",
  (id) => {
    vi.stubGlobal("location", { hash: "#" + id });
    const html = renderToStaticMarkup(<Admin />);
    expect(html).toContain('href="#' + id + '" aria-current="page"');
    expect(html.match(/aria-current="page"/g)).toHaveLength(1);
    expect(html.includes("Search members by email")).toBe(id === "members");
    expect(html.includes("Create coupon")).toBe(id === "coupons");
    expect(html.includes("Check Stripe")).toBe(id === "members");
    expect(html.includes("Refreshes every 15 min")).toBe(!["coupons","members","activity"].includes(id));
    expect(html).not.toMatch(/Work log|Sample data|activity-feed/);
  },
);
