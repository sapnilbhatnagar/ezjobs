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
