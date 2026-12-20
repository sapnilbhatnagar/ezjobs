import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import Login from "./Login";
import ResetPassword from "./ResetPassword";

const state = vi.hoisted(() => ({ live: false }));
vi.mock("../lib/Auth", () => ({ useAuth: () => ({ configured: true, user: null }) }));
vi.mock("../lib/Access", () => ({ useAccess: () => ({}), pendingPlan: () => null }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({}) }));
vi.mock("../components/SoundToggle", () => ({ default: () => null }));
vi.mock("../lib/livePlaces", () => ({
  useLiveCities: () => [
    { id: "london", label: "London", companies: 12, roles: 30 },
    { id: "dublin", label: "Dublin", companies: 8, roles: 20 },
  ],
  useLiveCity: () => ({
    live: state.live, id: "london", label: "London", companies: 12, roles: 30,
    places: state.live ? [{ key: "job", name: "Employer", newest: { title: "Engineer", seen: new Date().toISOString() } }] : [],
  }),
}));

afterEach(() => {
  state.live = false;
  vi.unstubAllGlobals();
});

function login() {
  vi.stubGlobal("location", { search: "", pathname: "/login" });
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
  return renderToStaticMarkup(<Login />);
}

it("does not label a fallback snapshot as fresh inventory", () => {
  expect(login()).not.toContain("lgd-stat");
});

it("shows one verified city's counts and distinguishes a first-seen date", () => {
  state.live = true;
  const html = login();
  expect(html).toContain("Hiring across 2 cities");
  expect(html).toContain("<strong>30</strong>");
  expect(html).toContain("fresh roles in <b>London</b> at 12 employers");
  expect(html).toContain("Spotted just now");
});

it("keeps password fields out of the recovery page until a session exists", () => {
  const html = renderToStaticMarkup(<ResetPassword />);
  expect(html).toContain("Open the recovery link");
  expect(html).not.toContain("new-password");
});
