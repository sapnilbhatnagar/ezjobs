import { renderToStaticMarkup } from "react-dom/server";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { takeHandoff } from "../lib/geo/handoff";
import MapCanvas, { openingMapView } from "./MapCanvas";

vi.mock("../lib/geo/handoff", () => ({ takeHandoff: vi.fn() }));
vi.mock("../lib/useInteractionSound", () => ({ useInteractionSound: () => ({}) }));

const saved = { center: { lat: 51.5, lng: -0.12 }, zoom: 13 };
beforeEach(() => {
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => key === "ezjobs.saved-view" ? JSON.stringify(saved) : null,
  });
  vi.mocked(takeHandoff).mockReturnValue(null);
});
afterEach(() => vi.unstubAllGlobals());

it.each(["?city=bangalore", "?city=hyderabad&company=example", "?company=example"])(
  "leaves %s to the requested destination instead of restoring London",
  (search) => {
    expect(openingMapView(search, false)).toBeNull();
    vi.mocked(takeHandoff).mockReturnValue({ center: [-0.12, 51.5], zoom: 12 });
    expect(openingMapView(search, false)).toBeNull();
  },
);

it("prioritises tracker pins over a saved camera", () => {
  expect(openingMapView("?role=example", true)).toBeNull();
});

it("keeps the saved camera and converts the engine zoom for an implicit handoff", () => {
  expect(openingMapView("?view=jobs", false)).toEqual(saved);
  vi.mocked(takeHandoff).mockReturnValue({ center: [77.6, 12.96], zoom: 11.5 });
  expect(openingMapView("?view=jobs", false)).toEqual({ center: { lng: 77.6, lat: 12.96 }, zoom: 12.5 });
});

it("renders a usable fallback before the WebGL provider is available", () => {
  const noop = () => {};
  const html = renderToStaticMarkup(
    <MapCanvas companies={[]} topPicks={[]} selected={null} hovered={null} view={saved}
      onViewChange={noop} onBounds={noop} onHover={noop} onReset={noop} onSelect={noop} />,
  );
  expect(html).toContain("Loading map tiles");
  expect(html).toContain("tile-layer clean");
  expect(html).toContain("Interactive job discovery map");
});
