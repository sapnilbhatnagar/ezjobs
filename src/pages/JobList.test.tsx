import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, expect, it, vi } from "vitest";
import { asCompanies, type CatalogueRole } from "../lib/catalogueTypes";
import { useCatalogue } from "../lib/useCatalogue";
import JobList from "./JobList";

vi.mock("../components/ProductControls", () => ({ default: () => null }));
vi.mock("../lib/Workspace", () => ({ useWorkspace: () => ({ saved: [] }) }));
vi.mock("../lib/Access", () => ({ useAccess: () => ({ canOpen: () => true }) }));
vi.mock("../lib/Auth", () => ({ useAuth: () => ({ user: null }) }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({}) }));
vi.mock("../lib/useAnalytics", () => ({ useTrackSearch: () => {} }));
vi.mock("../lib/useFeedPulse", () => ({ useFeedPulse: () => ({}) }));
vi.mock("../lib/useCatalogue", () => ({
  useCatalogue: vi.fn(),
  useGeographies: () => ({
    cities: [], loaded: true,
    regional: [{ country_code: "NZ", country: "New Zealand", roles: 1 }],
  }),
}));

const role: CatalogueRole = {
  id: "fixture", title: "Regional counsel", team: "Legal", department: "Legal",
  company: {
    id: "employer", name: "Employer", website: "", mark: "E",
    size: "", description: "", industry: "", stage: "", brand_color: "", brand_ink: "",
  },
  location_scope: "regional", listing_country: "NZ", location_label: "Waikato, New Zealand",
  offices: [], workplace: "Remote", seniority: "", currency: null, salary_max: null, salary_min: null,
  published_at: new Date().toISOString(), fetched_at: new Date().toISOString(), excerpt: "",
  source_url: "https://example.org/job",
};

function render(search: string, patch: Partial<ReturnType<typeof useCatalogue>> = {}) {
  vi.stubGlobal("location", { search, pathname: "/" });
  vi.mocked(useCatalogue).mockReturnValue({
    loading: false, error: "", moreError: false, summary: null, items: [], total: 0,
    companies: [], meta: { companies: null, today: null }, retry: vi.fn(),
    hasMore: false, partial: false, loadMore: vi.fn(), ...patch,
  });
  return renderToStaticMarkup(<JobList />);
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

it("keeps country-only coverage precise and moves to the market view", () => {
  const html = render("?country=nz", { items: [role], companies: asCompanies([role]), total: 1 });
  expect(html).toContain("Tech and startup jobs in New Zealand");
  expect(html).toContain('href="/map?market=NZ"');
  expect(html).toContain("Waikato, New Zealand");
  expect(html).not.toContain("</strong> cities");
  expect(html).toContain("Regional listings · No city pins");
  expect(html).toContain('href="https://example.org/job"');
});

it("shows the rest of the list and says so when the live catalogue does not answer", () => {
  const html = render("", { items: [role], companies: asCompanies([role]), total: 1, partial: true });
  expect(html).toContain("Some roles could not be loaded. Showing the rest.");
  expect(html).toContain("Regional counsel");
});

it("labels a UK sponsor licence on a UK role without a mapped office, and nowhere else", () => {
  const sponsored = { ...role, company: { ...role.company, sponsor: { name: "Employer", town: null, rating: null, routes: null } } };
  const card = (listing_country: string) => { const item = { ...sponsored, listing_country }; return render("", { items: [item], companies: asCompanies([item]), total: 1 }); };
  expect(card("GB")).toContain("Sponsor licence");
  expect(card("NZ")).not.toContain("Sponsor licence");
});

it("links locked titles to public previews without exposing application links", () => {
  const locked = { ...role, locked: true };
  const html = render("", { items: [locked], companies: asCompanies([locked]), total: 1 });
  expect(html).toContain('href="/job/fixture"');
  expect(html).toContain("Unlock link");
  expect(html).not.toContain(role.source_url);
});

it("carries salary intent and deep-linked role types into the catalogue and filters", () => {
  const html = render("?q=remote+over+80k&posted=7&sort=pay&role=Executive+assistant");
  expect(vi.mocked(useCatalogue).mock.calls[0][0]).toMatchObject({
    city: "world", workplace: "Remote", posted_days: 7, sort: "salary", min_salary: 80000,
  });
  expect(html).toMatch(/name="jl-role" checked=""\/><span>Executive assistant/);
  expect(html).toContain("Roles by pay");
  expect(html).toContain("each role’s listed currency");
  expect(html).toContain("Clear filters");
});

it("distinguishes a failed first page from a genuine empty result", () => {
  const html = render("", { error: "Catalogue unavailable" });
  expect(html).toContain("Catalogue unavailable");
  expect(html).toContain("Try again");
  expect(html).not.toContain("No open roles");
  expect(html).not.toContain("<span>0</span></h2>");
  expect(render("?country=NZ")).toContain("Search everywhere");
});

it.each([true, false])("preserves loaded roles and counts after a failed request (pagination %s)", moreError => {
  const html = render("", {
    items: [role], companies: asCompanies([role]), total: 2, hasMore: true,
    error: "Request failed", moreError,
  });
  expect(html).toContain("Tech and startup jobs worldwide");
  expect(html).toContain("Regional counsel");
  expect(html).toContain("<strong>2</strong> open roles");
  expect(html).toContain(moreError ? "Request failed" : "Showing the previous results");
  expect(html).toContain("Try again");
  expect(html.includes("Show more roles")).toBe(!moreError);
});

it("keeps the default on the shared cache and accepts partial counts during rollout", () => {
  const html = render("", { meta: { companies: 0, today: 0, facets: { posted: { 21: 3 }, work: {} } } });
  expect(html).toContain("Last 45 days");
  expect(html).not.toContain("NaN");
  expect(vi.mocked(useCatalogue).mock.calls[0][0].posted_days).toBeUndefined();
});

it.each([["hour", 1 / 24], ["21", 21], ["30", 30]] as const)("shares %s with Job Maps", (key, days) => {
  const html = render("?posted=" + key);
  expect(html).toContain('href="/map?posted=' + key + '"');
  expect(vi.mocked(useCatalogue).mock.calls[0][0].posted_days).toBe(days);
});

it("opens on technology, counts both choices and carries every industry to the map", () => {
  const meta = { companies: 2, today: 1, facets: { posted: {}, work: {}, industry: { tech: 1200, all: 3400 } } };
  const opening = render("", { items: [role], companies: asCompanies([role]), total: 1200, meta });
  expect(vi.mocked(useCatalogue).mock.calls[0][0].tech_only).toBe(true);
  expect(opening).toMatch(/aria-pressed="true">Tech and startups<span>1,200<\/span>/);
  expect(opening).toMatch(/aria-pressed="false">All industries<span>3,400<\/span>/);
  expect(opening).toContain('href="/map"');
  vi.mocked(useCatalogue).mockClear();
  const wide = render("?industry=all&country=NZ", { items: [role], companies: asCompanies([role]), total: 3400, meta });
  expect(vi.mocked(useCatalogue).mock.calls[0][0].tech_only).toBeUndefined();
  expect(wide).toContain("Jobs in New Zealand");
  expect(wide).toMatch(/aria-pressed="true">All industries/);
  expect(wide).toContain('href="/map?market=NZ&amp;industry=all"');
});

it("offers every industry when technology has nothing here", () => {
  const html = render("?country=NZ", { meta: { companies: 0, today: 0, facets: { posted: {}, work: {}, industry: { tech: 0, all: 7 } } } });
  expect(html).toContain("No open tech or startup roles in New Zealand");
  expect(html).toContain("Show 7 roles in all industries");
});

it("offers the older open roles beside the count, after the last role and when nothing newer fits", () => {
  const meta = (usual: number, half: number) => ({ companies: 1, today: 0, facets: { posted: { "45": usual, "180": half }, work: {}, hours: {}, industry: { tech: usual, all: usual } } });
  const some = render("", { items: [role], companies: asCompanies([role]), total: 1, meta: meta(1, 1200) });
  expect(some.match(/Show 1,200 roles from the last 6 months<\/button>/g)).toHaveLength(2);
  expect(some).toMatch(/Last 6 months<small>1,200<\/small>/);
  const none = render("?q=geologist", { meta: meta(0, 3) });
  expect(none).toContain("Show 3 roles from the last 6 months</button>");
  expect(none).not.toContain("Clear filters</button></div>");
  // Nothing older, or six months already chosen: no offer.
  expect(render("", { items: [role], companies: asCompanies([role]), total: 1, meta: meta(1, 1) })).not.toContain("jl-older");
  const chosen = render("?posted=180", { items: [role], companies: asCompanies([role]), total: 1, meta: meta(1, 1200) });
  expect(chosen).not.toContain("jl-older");
  expect(vi.mocked(useCatalogue).mock.lastCall![0]).toMatchObject({ posted_days: 180 });
});

it("offers a weekly email for a search the index can answer, and only then", () => {
  expect(render("?q=designer&country=NZ")).toContain("Email me new jobs");
  expect(render("?located=1")).not.toContain("Email me new jobs");
});
