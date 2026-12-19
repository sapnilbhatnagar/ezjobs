import { clusterByPixel } from "../lib/geo/cluster";
import { useEffect, useRef, useState } from "react";
import { Map as Atlas, NavigationControl, LngLatBounds } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { POSITRON_STYLE } from "../lib/geo/daylight";
import { AppLink } from "../lib/navigation";
import { pinLayout } from "../lib/cityAtlas";
import type { City, aggregate } from "../lib/atlasData";
type Result = ReturnType<typeof aggregate>;
type Point = Result["points"][number];
export function flag(code: string) {
  return [...code]
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}
function cluster(map: Atlas, points: Point[]) {
  return clusterByPixel(
    points.map((item) => {
      const { x, y } = map.project([item.lng, item.lat]);
      return { item, x, y };
    }),
    62,
  ).map((c) => c.members);
}
export default function MarketCanvas({
  city,
  markets,
  points,
  selected,
  choose,
  hover,
  reset,
}: {
  city?: City;
  markets: (City & { roles: number })[];
  points: Point[];
  selected: string;
  choose: (id: string) => void;
  hover: string;
  reset: number;
}) {
  const host = useRef<HTMLDivElement>(null),
    pins = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Atlas>(),
    [failed, setFailed] = useState(false),
    [groups, setGroups] = useState<Point[][]>([]);
  useEffect(() => {
    let m: Atlas;
    try {
      m = new Atlas({
        container: host.current!,
        style: POSITRON_STYLE,
        center: [10, 27],
        zoom: 1,
        maxZoom: 16,
        renderWorldCopies: false,
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
      });
    } catch {
      setFailed(true);
      return;
    }
    m.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    const timer = setTimeout(() => setFailed(true), 15000);
    m.once("load", () => {
      clearTimeout(timer);
      setFailed(false);
      for (const layer of m.getStyle().layers) {
        if (layer.type === "background")
          m.setPaintProperty(layer.id, "background-color", "#faf9f5");
        if (layer.type === "fill" && layer.id === "water")
          m.setPaintProperty(layer.id, "fill-color", "#c5e5f1");
      }
    });
    const observer = new ResizeObserver(() => m.resize());
    observer.observe(host.current!);
    setMap(m);
    return () => {
      clearTimeout(timer);
      observer.disconnect();
      m.remove();
    };
  }, []);
  useEffect(() => {
    if (!map) return;
    const duration = 1450;
    if (city) map.flyTo({ center: [city.lng, city.lat], zoom: 11, duration });
    else if (markets.length) {
      const bounds = new LngLatBounds();
      markets.forEach((c) => bounds.extend([c.lng, c.lat]));
      map.fitBounds(bounds, {
        padding: { left: 82, right: 82, top: 105, bottom: 55 },
        maxZoom: 7,
        duration,
      });
    }
  }, [map, city, markets, reset]);
  useEffect(() => {
    if (!map) return;
    const update = () => setGroups(cluster(map, points));
    update();
    map.on("moveend", update);
    return () => {
      map.off("moveend", update);
    };
  }, [map, points]);
  useEffect(() => {
    if (!map || !selected) return;
    const p = points.find((p) => p.id === selected);
    if (p)
      map.easeTo({
        center: [p.lng, p.lat],
        offset: [-Math.min(155, map.getContainer().clientWidth / 5), 0],
        duration: 450,
      });
  }, [selected, points, map]);
  const lead = (g: Point[]) =>
    g.find((v) => v.id === selected) || g.find((v) => v.id === hover) || g[0];
  useEffect(() => {
    if (!map) return;
    const draw = () => {
      const el = pins.current!;
      const coords = (city ? groups.map(lead) : markets).map((p) =>
        map.project([p.lng, p.lat]),
      );
      const kinds = city
        ? null
        : pinLayout(coords, el.clientWidth, el.clientHeight);
      coords.forEach(({ x, y }, i) => {
        const child = el.children[i] as HTMLElement;
        if (!child) return;
        child.style.transform =
          "translate(" +
          Math.round(x) +
          "px," +
          Math.round(y) +
          "px) translate(-50%,-50%)";
        child.dataset.kind = kinds?.[i] ?? "group";
      });
    };
    draw();
    map.on("move", draw);
    map.on("resize", draw);
    return () => {
      map.off("move", draw);
      map.off("resize", draw);
    };
  }, [map, groups, markets, city, selected, hover]);
  return (
    <>
      <div className="atlas-host" ref={host} />
      <div className="atlas-pins" ref={pins}>
        {city
          ? groups.map((g) => {
              const p = lead(g);
              const single =
                g.length === 1 || p.id === selected || p.id === hover;
              return (
                <button
                  key={g[0].id}
                  data-active={selected === p.id || hover === p.id}
                  aria-label={
                    single ? p.label : g.length + " employers, zoom in"
                  }
                  onClick={() => {
                    if (single || map?.getZoom() === 16) choose(p.id);
                    else
                      map?.easeTo({
                        center: [p.lng, p.lat],
                        zoom: Math.min(16, map.getZoom() + 2),
                      });
                  }}
                >
                  {single ? <strong>{p.label}</strong> : g.length}
                </button>
              );
            })
          : markets.map((c) => (
              <AppLink
                key={c.id}
                data-active={hover === c.id}
                href={"/map?focus=" + c.id}
                aria-label={c.label + ", " + c.roles + " jobs"}
              >
                <i>{flag(c.country_code)}</i>
                <strong>{c.label}</strong>
                <span>{c.roles.toLocaleString("en-GB")}</span>
              </AppLink>
            ))}
      </div>
      {failed && <p role="status">Map unavailable. Browse the list instead.</p>}
    </>
  );
}
