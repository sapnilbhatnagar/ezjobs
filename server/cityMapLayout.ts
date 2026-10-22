import { createHash } from "node:crypto";
// Inspired by NextMove geo/scatter.ts: stable city-wide browsing positions.
// These rectangles describe land areas in London, never employer office evidence.
export const londonLayout = [
  [51.516, 51.523, -0.185, -0.165],
  [51.516, 51.526, -0.161, -0.139],
  [51.519, 51.526, -0.14, -0.125],
  [51.53, 51.539, -0.131, -0.115],
  [51.518, 51.526, -0.124, -0.11],
  [51.522, 51.53, -0.113, -0.095],
  [51.523, 51.53, -0.095, -0.08],
  [51.521, 51.53, -0.079, -0.066],
  [51.513, 51.521, -0.104, -0.083],
  [51.513, 51.519, -0.078, -0.063],
  [51.511, 51.517, -0.139, -0.125],
  [51.492, 51.499, -0.146, -0.135],
  [51.499, 51.504, -0.107, -0.089],
  [51.497, 51.502, -0.118, -0.11],
  [51.495, 51.502, -0.084, -0.073],
] as const;
export const layoutReference =
  "London city-wide display layout v1; office location unconfirmed";
export function placeCityOffice<
  T extends {
    id: string;
    city_id: string;
    lat: number;
    lng: number;
    location_precision: string;
    source_reference: string;
  },
>(office: T): T {
  if (office.city_id !== "london" || office.location_precision !== "city")
    return office;
  const hash = createHash("sha256").update(office.id).digest();
  const [south, north, west, east] =
    londonLayout[hash.readUInt32BE(0) % londonLayout.length];
  // Independent hashes keep positions stable across filters, ordering and new sources.
  const y = (hash.readUInt32BE(4) + 0.5) / 4294967296;
  const x = (hash.readUInt32BE(8) + 0.5) / 4294967296;
  return {
    ...office,
    lat: south + y * (north - south),
    lng: west + x * (east - west),
    source_reference: `${office.source_reference.split("; London city-wide display layout")[0]}; ${layoutReference}`,
  };
}

/** A stable browsing position for a city-wide employer outside London: a hash of the office id
 *  spread over about 2 km around the city centre. London keeps its reviewed land layout above;
 *  it is never reused for another city. */
export function placeInCity(
  officeId: string,
  city: { id: string; lat: number; lng: number },
): { lat: number; lng: number } {
  if (city.id === "london") {
    const placed = placeCityOffice({
      id: officeId,
      city_id: "london",
      lat: city.lat,
      lng: city.lng,
      location_precision: "city",
      source_reference: layoutReference,
    });
    return { lat: placed.lat, lng: placed.lng };
  }
  const hash = createHash("sha256").update(officeId).digest();
  const angle = (hash.readUInt32BE(0) / 4294967296) * 2 * Math.PI;
  const radius = 0.004 + (hash.readUInt32BE(4) / 4294967296) * 0.014;
  return {
    lat: city.lat + radius * Math.sin(angle),
    lng: city.lng + (radius * Math.cos(angle)) / Math.cos((city.lat * Math.PI) / 180),
  };
}
