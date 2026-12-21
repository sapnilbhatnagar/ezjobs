import type { Map as Atlas } from "maplibre-gl";
import { clusterByPixel, type Placed } from "./cluster";

// Keep the same margin and insertion order at every zoom so pins enter
// smoothly while panning and the same employer leads each group.
export function clusterEmployers<T extends { lng: number; lat: number }>(
  map: Atlas,
  points: T[],
) {
  const { width, height } = map.transform;
  const margin = 180;
  const right = width + margin;
  const bottom = height + margin;
  // City views use flat Mercator. Reject distant offices before projecting
  // them, retaining the pixel check at the edges and for rotated views.
  const upright = map.getBearing() === 0 && map.getPitch() === 0;
  const nw = upright && map.unproject([-margin - 1, -margin - 1]);
  const se = upright && map.unproject([right + 1, bottom + 1]);
  const nearby: Placed<T>[] = [];
  for (const item of points) {
    if (
      nw && se &&
      (item.lng < nw.lng || item.lng > se.lng ||
        item.lat > nw.lat || item.lat < se.lat)
    ) continue;
    const { x, y } = map.project(item);
    if (x > -margin && x < right && y > -margin && y < bottom)
      nearby.push({ item, x, y });
  }
  return clusterByPixel(nearby, 62).map((c) => c.members);
}
