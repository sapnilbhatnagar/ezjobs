import type { CatalogueRole } from "./catalogueTypes";
import { DEFAULT_POSTED, type PostedWindow } from "../../shared/postingWindows";

export type City = {
  id: string;
  label: string;
  country: string;
  country_code: string;
  lat: number;
  lng: number;
};
export type Firm = {
  id: string;
  name: string;
  website: string;
  mark: string;
  color: string;
  sectors: string[];
};
export type AtlasData = {
  cities: City[];
  firms: Firm[];
  points: {
    company_id: string;
    city_id: string;
    lat: number;
    lng: number;
    accuracy: string;
  }[];
  // The final field is the shortest matching window in days (0 = last hour).
  // Earlier cached aggregates have no age information and span 21 days.
  groups: [string, string, string, boolean, string[], number, number?][];
};
export const emptyFilters = {
  team: "",
  workplace: "",
  industry: "",
  country: "",
  yc: false,
};
export type Filters = typeof emptyFilters;
// Reviewed against ycombinator.com/companies, December 2026. Partial coverage.
const alumni = new Set([
  "airbnb-com",
  "stripe-com",
  "greenhouse-coinbase",
  "reddit-com",
  "brex",
  "greenhouse-faire",
  "webflow-com",
  "zapier",
  "gitlab",
]);
export function aggregate(data: AtlasData, filters: Filters, focus: string, posted: PostedWindow = DEFAULT_POSTED) {
  const { team, workplace, industry, country, yc } = filters;
  const activeCountries = new Set<string>();
  const cities = new Map(
    data.cities
      .filter((c) => !country || c.country_code === country)
      .map((c) => [c.id, { ...c, roles: 0, companies: new Set<string>() }]),
  );
  const firms = new Map(
    data.firms
      .filter(
        (f) =>
          (!industry || f.sectors.includes(industry)) &&
          (!yc || alumni.has(f.id)),
      )
      .map((f) => [f.id, { ...f, roles: 0, broad: 0 }]),
  );
  let total = 0,
    broadCount = 0;
  for (const [id, t, w, broad, places, n, bucket = 21] of data.groups) {
    if (bucket > posted) continue;
    const firm = firms.get(id);
    if (!firm || (team && team !== t) || (workplace && workplace !== w))
      continue;
    // Regional groups count once in worldwide and country totals only.
    let include = false;
    for (const place of places) {
      if (place.startsWith("country:") && !focus && (!country || place === "country:" + country)) {
        activeCountries.add(place.slice(8));
        include = true;
        continue;
      }
      const city = cities.get(place);
      if (!city) continue;
      if (!focus || focus === place) include = true;
      activeCountries.add(city.country_code);
      city.roles += n;
      city.companies.add(id);
    }
    if (!include) continue;
    total += n;
    firm.roles += n;
    if (broad) {
      firm.broad += n;
      broadCount += n;
    }
  }
  const markets = [...cities.values()]
    .filter((c) => c.roles)
    .sort((a, b) => b.roles - a.roles);
  const employers = [...firms.values()]
    .filter((f) => f.roles)
    .sort((a, b) => b.roles - a.roles);
  const points = data.points.flatMap((p) => {
    const f = firms.get(p.company_id);
    return p.city_id === focus && f && f.roles > f.broad
      ? [{ ...p, id: f.id, label: f.name, roles: f.roles - f.broad }]
      : [];
  });
  return { markets, employers, points, total, broadCount, activeCountries };
}

// A broad listing can share an employer's real office. That does not make the
// office the location of the role. Use only the listing's matching city.
export function rolePin(
  role: Pick<CatalogueRole, "location_scope" | "offices" | "title"> & { company: {id: string; name: string} },
  cities: City[],
  scope: string,
) {
  if (role.location_scope !== "city") return;
  const places = role.offices.flatMap(office => {
    const city = cities.find(c => c.id === office.city_id);
    if (!city || (scope !== "world" && scope !== city.id && scope !== "country:" + city.country_code)) return [];
    if (!Number.isFinite(office.lat) || !Number.isFinite(office.lng) ||
        Math.abs(office.lat) > 85 || Math.abs(office.lng) > 180 ||
        office.location_precision === "regional") return [];
    return [{ lat: office.lat, lng: office.lng, city: city.label,
      approximate: office.location_precision !== "exact" }];
  });
  if (!places.length) return;
  return { ...places[0], alternatives: places.length - 1, id: role.company.id, name: role.company.name, title: role.title };
}
