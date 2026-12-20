import type { Geography } from "./useCatalogue";

export function isWorldMap(path: string, search: string, hash: string) {
  if (path !== "/map" || hash) return false;
  const params = new URLSearchParams(search);
  return [...params.keys()].every(
    (k) =>
      ["world", "focus", "market", "theme", "ref"].includes(k) || k.startsWith("utm_"),
  );
}

export function visibleCities<
  T extends Pick<
    Geography,
    "label" | "country" | "country_code" | "roles" | "companies"
  >,
>(cities: T[], query: string, country: string, order: "roles" | "companies") {
  const normalize = (s: string) =>
    s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const terms = normalize(query.trim()).split(/\s+/);
  return cities
    .filter(
      (c) =>
        (c.roles ?? 0) > 0 &&
        (!country || c.country_code === country) &&
        terms.every((term) =>
          normalize([c.label, c.country, c.country_code].join(" ")).includes(
            term,
          ),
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
