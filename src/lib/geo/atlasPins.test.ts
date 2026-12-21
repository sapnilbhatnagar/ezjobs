import type { Map as Atlas } from "maplibre-gl";
import { expect, it, vi } from "vitest";
import { clusterEmployers } from "./atlasPins";
import { clusterByPixel } from "./cluster";
import { fromScreen, toScreen } from "./mercator";

const center = { lng: -0.12, lat: 51.5 };
const points = Array.from({ length: 1001 }, (_, i) => ({
  lng: center.lng + (i - 500) / 10000,
  lat: center.lat + (i - 500) / 20000,
}));

it.each([11, 14, 17, 20])("keeps the same groups and order at zoom %i", zoom => {
  const view = { center, zoom, width: 1000, height: 740 };
  const project = vi.fn((p: typeof center) => toScreen(p, view));
  const map = {
    transform: view,
    getBearing: () => 0,
    getPitch: () => 0,
    unproject: ([x, y]: number[]) => fromScreen({ x, y }, view),
    project,
  } as unknown as Atlas;
  const all = points.map(item => ({ item, ...toScreen(item, view) }));
  const visible = all.filter(({ x, y }) =>
    x > -180 && x < view.width + 180 && y > -180 && y < view.height + 180,
  );
  expect(clusterEmployers(map, points)).toEqual(
    clusterByPixel(visible, 62).map(group => group.members),
  );
  if (zoom === 20) expect(project.mock.calls.length).toBeLessThan(25);
});

it("uses the original pixel test for rotated views and excludes the exact border", () => {
  const map = {
    transform: { width: 900, height: 600 },
    getBearing: () => 90,
    project: ({ lat, lng }: typeof center) => ({ x: lat * 10, y: lng * 10 }),
  } as unknown as Atlas;
  const inside = { lng: 0, lat: -17.99 };
  const edge = { lng: 0, lat: -18 };
  expect(clusterEmployers(map, [inside, edge])).toEqual([[inside]]);
});
