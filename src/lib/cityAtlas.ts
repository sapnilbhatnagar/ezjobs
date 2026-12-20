import type { Geography } from "./useCatalogue";
import { DEFAULT_POSTED, postedParam, type PostedWindow } from "../../shared/postingWindows";

export function mapHref(search: string, posted: PostedWindow) {
  const params = new URLSearchParams(search);
  if (posted === DEFAULT_POSTED) params.delete("posted");
  else params.set("posted", postedParam(posted));
  return params.size ? "/map?" + params : "/map";
}

export function isWorldMap(path: string, search: string, hash: string) {
  if (path !== "/map" || hash) return false;
  const params = new URLSearchParams(search);
  return [...params.keys()].every(
    (k) =>
      ["world", "focus", "market", "posted", "theme", "ref"].includes(k) ||
      k.startsWith("utm_"),
  );
}

export function placeKey(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

// The List and the atlas accept country names, ISO codes and common UK/US spellings.
export function countryMatch(code: string, name: string, term: string) {
  return (
    placeKey(name).includes(term) ||
    code.toLowerCase() === term ||
    (code === "GB" && term === "uk") ||
    (code === "US" && term === "usa")
  );
}

export function visibleCities<
  T extends Pick<
    Geography,
    "label" | "country" | "country_code" | "roles" | "companies"
  >,
>(cities: T[], query: string, country: string, order: "roles" | "companies") {
  const terms = placeKey(query).split(/\s+/);
  return cities
    .filter(
      (c) =>
        (c.roles ?? 0) > 0 &&
        (!country || c.country_code === country) &&
        terms.every(
          (term) =>
            placeKey(c.label).includes(term) ||
            countryMatch(c.country_code, c.country, term),
        ),
    )
    .sort(
      (a, b) =>
        (b[order] ?? 0) - (a[order] ?? 0) || a.label.localeCompare(b.label),
    );
}

// Give the largest visible markets a full label. Smaller markets keep a dot until zoomed.
export function pinLayout(
  points: { x: number; y: number }[],
  width: number,
  height: number,
) {
  const placed: { x: number; y: number; w: number; h: number }[] = [];
  return points.map(({ x, y }) => {
    for (const [w, h, kind] of [
      [70, 25, "label"],
      [7, 7, "dot"],
    ] as const) {
      if (x < w || x > width - w || y < h || y > height - h) continue;
      if (
        placed.some(
          (p) => Math.abs(x - p.x) < p.w + w && Math.abs(y - p.y) < p.h + h,
        )
      )
        continue;
      placed.push({ x, y, w, h });
      return kind;
    }
    return "hidden";
  });
}
