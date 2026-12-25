import type { CatalogueRole } from "./catalogueTypes";
import type { IndexAtlas, Places } from "./jobIndex";
import { DEFAULT_POSTED, type PostedWindow } from "../../shared/postingWindows";

export type City = {
  id: string;
  label: string;
  country: string;
  country_code: string;
  lat: number;
  lng: number;
  /** A town only the job index covers, so its employers have no pins. */
  indexOnly?: boolean;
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
  // The last field is 1 for technology roles.
  groups: [string, string, string, boolean, string[], number, number?, number?][];
};
export const emptyFilters = {
  team: "",
  workplace: "",
  /** Nothing opens the map on technology, "all" shows every industry and any other word is one sector. */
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
  const lands = new Map<string, { roles: number; companies: Set<string> }>();
  const codes = new Map(data.cities.map((c) => [c.id, c.country_code]));
  const cities = new Map(
    data.cities
      .filter((c) => !country || c.country_code === country)
      .map((c) => [c.id, { ...c, roles: 0, companies: new Set<string>() }]),
  );
  const firms = new Map(
    data.firms
      .filter(
        (f) =>
          (!industry || industry === "all" || f.sectors.includes(industry)) &&
          (!yc || alumni.has(f.id)),
      )
      .map((f) => [f.id, { ...f, roles: 0, broad: 0 }]),
  );
  let total = 0,
    broadCount = 0;
  for (const [id, t, w, broad, places, n, bucket = 21, tech] of data.groups) {
    if (bucket > posted || (!industry && tech === 0)) continue;
    const firm = firms.get(id);
    if (!firm || (team && team !== t) || (workplace && workplace !== w))
      continue;
    // Regional groups count once in worldwide and country totals only.
    let include = false;
    for (const place of places) {
      if (place.startsWith("country:") && !focus && (!country || place === "country:" + country)) {
        include = true;
        continue;
      }
      const city = cities.get(place);
      if (!city) continue;
      if (!focus || focus === place) include = true;
      city.roles += n;
      city.companies.add(id);
    }
    if (!include) continue;
    // A job in two cities of one country counts once there.
    for (const code of new Set(places.map((place) => place.startsWith("country:") ? place.slice(8) : codes.get(place)))) {
      if (!code || (country && code !== country)) continue;
      const land = lands.get(code) ?? { roles: 0, companies: new Set<string>() };
      land.roles += n;
      land.companies.add(id);
      lands.set(code, land);
    }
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
  return { markets, employers, points, total, broadCount, lands };
}

export type Market = City & { roles: number; companies: number };
export type Land = { code: string; name: string; lat: number; lng: number; roles: number; companies: number };
const regions = new Intl.DisplayNames("en", { type: "region" });
/** Short names people use, where the standard one is too long for a map. */
const shortNames: Record<string, string> = { AE: "UAE", HK: "Hong Kong", MO: "Macau" };
/** The middle of countries whose busiest city sits at one edge. The others use that city. */
const middles: Record<string, [lat: number, lng: number]> = {
  AR: [-35, -65], AU: [-25, 134], BR: [-10, -53], CA: [57, -105], CL: [-33, -71], CN: [34, 104], CO: [4, -73], DZ: [28, 3], EG: [27, 30], ES: [40, -4], FI: [63, 26],
  ID: [-2, 114], IN: [22, 79], IT: [42.8, 12.5], JP: [36.5, 138], KZ: [48, 67], MX: [23.5, -102], NG: [9.5, 8], NO: [61.5, 9], PE: [-9.5, -75], PL: [52, 19.3], RO: [45.9, 25],
  RU: [61, 95], SA: [24, 45], SE: [62, 15.5], TR: [39, 35], US: [39.5, -98], ZA: [-29.5, 24],
};
export const countryLabel = (code: string) => shortNames[code] ?? regions.of(code) ?? code;

/** Towns the index adds. One with the address of a catalogue city elsewhere stays with that city. */
export function indexTowns(own: City[], places: Places | null): City[] {
  const taken = new Set(own.map((c) => c.id)), out: City[] = [];
  for (const { id, label, country_code, lat, lng } of places?.cities ?? []) {
    if (taken.has(id)) continue;
    taken.add(id);
    out.push({ id, label, country_code, country: regions.of(country_code) ?? country_code, lat, lng, indexOnly: true });
  }
  return out;
}

/** The catalogue's counts and the index's counts for one question. No job is in both. */
export function withIndex(base: ReturnType<typeof aggregate>, cities: City[], extra: IndexAtlas | null) {
  const known = new Map(cities.map((c) => [c.id, c]));
  const markets = new Map<string, Market>(base.markets.map((c) => [c.id, { ...c, companies: c.companies.size }]));
  for (const [id, code, roles, companies] of extra?.cities ?? []) {
    const city = known.get(id), mine = markets.get(id);
    if (city?.country_code !== code) continue;
    markets.set(id, { ...city, roles: (mine?.roles ?? 0) + roles, companies: (mine?.companies ?? 0) + companies });
  }
  const sorted = [...markets.values()].sort((a, b) => b.roles - a.roles);
  const largest = new Map<string, Market>();
  for (const c of sorted) if (!largest.has(c.country_code)) largest.set(c.country_code, c);
  const counts = new Map([...base.lands].map(([code, land]) => [code, { roles: land.roles, companies: land.companies.size, at: [NaN, NaN] }]));
  for (const [code, lat, lng, roles, companies] of extra?.countries ?? []) {
    const mine = counts.get(code);
    counts.set(code, { roles: (mine?.roles ?? 0) + roles, companies: (mine?.companies ?? 0) + companies, at: [lat ?? NaN, lng ?? NaN] });
  }
  const lands: Land[] = [...counts].map(([code, { roles, companies, at }]) => {
    const city = largest.get(code);
    const [lat, lng] = middles[code] ?? [city?.lat ?? at[0], city?.lng ?? at[1]];
    return { code, name: countryLabel(code), lat, lng, roles, companies };
  });
  const employers = new Map(base.employers.map((f) => [f.id, f]));
  for (const [id, name, website, roles] of extra?.employers ?? []) {
    const mine = employers.get(id);
    employers.set(id, mine ? { ...mine, roles: mine.roles + roles } : { id, name, website, mark: name.slice(0, 2).toUpperCase(), color: "#f0f0ed", sectors: [], roles, broad: 0 });
  }
  return {
    markets: sorted, lands, points: base.points,
    employers: [...employers.values()].sort((a, b) => b.roles - a.roles),
    total: base.total + (extra?.total ?? 0),
    companies: base.employers.length + (extra?.companies ?? 0),
    unpinned: base.broadCount + (extra?.total ?? 0),
  };
}

export interface MapLabel { id: string; label: string; land: string; lat: number; lng: number; roles: number; companies: number; country?: boolean; /** Shown as a point until the map is closer. */ small?: boolean }
/** From afar the largest cities keep their names. A country without one shows its own name and total. */
export function mapLabels(markets: Market[], lands: Land[], metric: "roles" | "companies", near: boolean): MapLabel[] {
  const cities = [...markets].sort((a, b) => b[metric] - a[metric]);
  const label = (c: Market) => c.label.replace(/^(?!Washington)(.+), [A-Z]{2}$/, "$1");
  const big = near || !lands.length ? 0 : (cities[0]?.[metric] ?? 1) / 8;
  // A handful of jobs is a point on the map, not a name.
  const few = big / 50;
  const named = new Set(cities.filter((c) => c[metric] >= big).map((c) => c.country_code));
  const all: MapLabel[] = [
    ...cities.map((c) => ({ id: c.id, label: label(c), land: c.country_code, lat: c.lat, lng: c.lng, roles: c.roles, companies: c.companies, small: c[metric] < big })),
    ...(big ? lands.filter((l) => !named.has(l.code) && Number.isFinite(l.lat) && Number.isFinite(l.lng)).map((l) => ({ id: "country:" + l.code, label: l.name, land: l.code, lat: l.lat, lng: l.lng, roles: l.roles, companies: l.companies, country: true, small: l[metric] < few })) : []),
  ];
  return all.sort((a, b) => Number(!!a.small) - Number(!!b.small) || Number(!!a.country) - Number(!!b.country) || b[metric] - a[metric]);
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
