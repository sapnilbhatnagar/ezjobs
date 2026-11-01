import { describe, expect, it } from "vitest";
import { cityFallback } from "../data/cityFallback";
import { redactRole } from "./accessRules";
import { BOARD, beamHeight, boardPoint, cityFromMap, fallbackCity, featuredPlaces, type MapPage } from "./cityBoard";

const role = (id: string, companyId: string, name: string, lat: number, lng: number, published = "2026-11-01T10:00:00Z") => ({
  id,
  title: `Role ${id}`,
  team: "Engineering",
  department: "",
  workplace: "Hybrid",
  seniority: "",
  salary_min: null,
  salary_max: null,
  currency: null,
  published_at: published,
  posted_precision: "exact",
  source_url: `https://example.com/${id}`,
  fetched_at: "2026-11-01T10:00:00Z",
  excerpt: "",
  company: {
    id: companyId,
    name,
    website: `https://${companyId}.example`,
    industry: "",
    stage: "",
    size: "",
    description: "",
    brand_color: "#ffffff",
    brand_ink: "#111111",
    mark: name[0]!,
  },
  offices: [{ id: `london-${companyId}`, city_id: "london", area: "London", lat, lng, location_precision: "city" }],
});

describe("the 3D city board", () => {
  it("projects its bounds onto the corners of the board", () => {
    expect(boardPoint(BOARD.north, BOARD.west)).toEqual({ x: 0, y: 0 });
    const se = boardPoint(BOARD.south, BOARD.east);
    expect(se.x).toBeCloseTo(1, 10);
    expect(se.y).toBeCloseTo(1, 10);
    // Web Mercator keeps the board's aspect: 1600 wide by 1134 tall.
    const centre = boardPoint(51.5074, -0.1278);
    expect(centre.x).toBeGreaterThan(0.4);
    expect(centre.x).toBeLessThan(0.6);
    expect(centre.y).toBeGreaterThan(0.4);
    expect(centre.y).toBeLessThan(0.65);
  });

  it("only names companies the free map leaves open", () => {
    // Find one open and one locked company under the free plan's stable hash.
    const ids = Array.from({ length: 40 }, (_, i) => `company-${i}`);
    const redacted = ids.map((id, i) => redactRole(role(`r-${i}`, id, `Name ${i}`, 51.51, -0.12) as never) as never);
    const page: MapPage = {
      items: redacted.map((job: { company: { id: string } }, i) => ({ job, role_count: i + 1, office_id: `o-${i}` })) as never,
      roles: 820,
      companies: 40,
    };
    const city = cityFromMap(page, 7, Date.parse("2026-11-01T12:00:00Z"));
    expect(city.places).toHaveLength(40);
    expect(city.live).toBe(true);
    expect(city.postedToday).toBe(7);
    const named = city.places.filter((p) => p.company);
    const hidden = city.places.filter((p) => !p.company);
    expect(named.length).toBeGreaterThan(0);
    expect(hidden.length).toBeGreaterThan(0);
    for (const place of hidden) expect(JSON.stringify(place)).not.toMatch(/Name \d/);
    for (const place of named) expect(place.company!.name).toMatch(/^Name \d+$/);
    expect(city.places[0]!.hours).toBeCloseTo(2, 5);
  });

  it("drops places outside the board", () => {
    const page: MapPage = {
      items: [{ job: role("far", "far", "Far", 53.48, -2.24) as never, role_count: 3, office_id: "far" }],
      roles: 3,
      companies: 1,
    };
    expect(cityFromMap(page, null).places).toHaveLength(0);
  });

  it("ships an anonymous snapshot: positions and counts only", () => {
    expect(cityFallback.length).toBeGreaterThan(100);
    for (const entry of cityFallback) {
      expect(entry).toHaveLength(3);
      for (const value of entry) expect(typeof value).toBe("number");
      expect(entry[0]).toBeGreaterThanOrEqual(0);
      expect(entry[0]).toBeLessThanOrEqual(1);
      expect(entry[1]).toBeGreaterThanOrEqual(0);
      expect(entry[1]).toBeLessThanOrEqual(1);
    }
    expect(fallbackCity.live).toBe(false);
    expect(fallbackCity.places.every((p) => !p.company && !p.role)).toBe(true);
  });

  it("stands busier places taller, within the board's headroom", () => {
    expect(beamHeight(1)).toBeLessThan(beamHeight(9));
    expect(beamHeight(9)).toBeLessThan(beamHeight(40));
    expect(beamHeight(10_000)).toBe(250);
  });

  it("spreads logo towers so they never crowd one corner", () => {
    const company = { name: "x" } as never;
    const places = [
      { key: "a", x: 0.5, y: 0.5, roles: 40, company },
      { key: "b", x: 0.51, y: 0.5, roles: 30, company },
      { key: "c", x: 0.8, y: 0.2, roles: 20, company },
      { key: "d", x: 0.2, y: 0.8, roles: 50 },
    ];
    expect(featuredPlaces(places, 3).map((p) => p.key)).toEqual(["a", "c"]);
  });
});
