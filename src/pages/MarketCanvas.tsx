import { clusterByPixel } from "../lib/geo/cluster";
import { useEffect, useRef, useState } from "react";
import {
  Map as Atlas,
  NavigationControl,
  LngLatBounds,
  LngLat,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { POSITRON_STYLE } from "../lib/geo/daylight";
import { addGraticule, colourAtlas } from "../lib/geo/atlasStyle";
import { AppLink } from "../lib/navigation";
import { pinLayout } from "../lib/cityAtlas";
import type { City, aggregate } from "../lib/atlasData";
import { Globe2, Map as MapIcon, Moon, Sun, X } from "lucide-react";
type Result = ReturnType<typeof aggregate>;
type Point = Result["points"][number];
const motion = (ms: number) =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
function cluster(map: Atlas, points: Point[]) {
  return clusterByPixel(
    points.map((item) => {
      const { x, y } = map.project([item.lng, item.lat]);
      return { item, x, y };
    }),
    62,
  ).map((c) => c.members);
}
const count = (n: number) => n.toLocaleString("en-GB");
export default function MarketCanvas({
  city,
  markets,
  points,
  selected,
  choose,
  hover,
  reset,
  metric,
  setMetric,
  inspect,
  panelOpen,
}: {
  city?: City;
  markets: (City & { roles: number; companies: number })[];
  points: Point[];
  selected: string;
  choose: (id: string, trigger?: HTMLElement) => void;
  hover: string;
  reset: number;
  metric: "roles" | "companies";
  setMetric: (m: "roles" | "companies") => void;
  inspect: (id: string) => void;
  panelOpen: boolean;
}) {
  const host = useRef<HTMLDivElement>(null),
    pins = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Atlas>();
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false);
  const [globe, setGlobe] = useState(false),
    [paper, setPaper] = useState(false);
  const [groups, setGroups] = useState<Point[][]>([]),
    [stack, setStack] = useState<Point[]>([]);
  const chooser = useRef<HTMLButtonElement>(null);
  const sphere = globe && !city;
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
        attributionControl: { compact: true },
      });
    } catch {
      setFailed(true);
      return;
    }
    m.addControl(new NavigationControl({ showCompass: false }), "bottom-right");
    const timer = setTimeout(() => setFailed(true), 15000);
    m.once("load", () => {
      clearTimeout(timer);
      addGraticule(m);
      setFailed(false);
      setReady(true);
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
    if (map && ready) colourAtlas(map, paper);
  }, [map, ready, paper]);
  useEffect(() => {
    if (!map || !ready) return;
    map.setProjection({ type: sphere ? "globe" : "mercator" });
    map.setSky(
      sphere
        ? {
            "sky-color": "#13191b",
            "horizon-color": "#b7a27f",
            "fog-color": "#24221f",
            "sky-horizon-blend": 0.25,
            "horizon-fog-blend": 0.55,
            "fog-ground-blend": 0.85,
            "atmosphere-blend": 0.45,
          }
        : {},
    );
  }, [map, ready, sphere]);
  useEffect(() => {
    if (!map || !ready) return;
    const duration = motion(760);
    if (city) map.flyTo({ center: [city.lng, city.lat], zoom: 11, duration });
    else if (sphere && markets.length > 1) {
      const c = markets[0];
      const span = Math.min(
        map.getContainer().clientWidth,
        map.getContainer().clientHeight - 130,
      );
      map.easeTo({
        center: markets.length > 12 ? [0, 32] : [c.lng, c.lat],
        zoom: Math.max(0, Math.log2((Math.max(span, 260) * Math.PI) / 512)),
        duration,
      });
    } else if (markets.length) {
      const bounds = new LngLatBounds();
      markets.forEach((c) => bounds.extend([c.lng, c.lat]));
      map.fitBounds(bounds, {
        padding: { left: 86, right: 86, top: 94, bottom: 100 },
        maxZoom: 7,
        duration,
      });
    }
  }, [map, ready, city, markets, reset, sphere]);
  useEffect(() => {
    if (!map || !points.length) {
      setGroups((prev) => (prev.length ? [] : prev));
      return;
    }
    const update = () => setGroups(cluster(map, points));
    update();
    map.on("moveend", update);
    return () => {
      map.off("moveend", update);
    };
  }, [map, points]);
  useEffect(() => {
    setStack([]);
    if (!map || !selected) return;
    const p = points.find((p) => p.id === selected);
    if (p)
      map.easeTo({
        center: [p.lng, p.lat],
        offset: [-Math.min(155, map.getContainer().clientWidth / 5), 0],
        duration: motion(450),
      });
  }, [selected, points, map, panelOpen]);
  useEffect(() => {
    if (!stack.length) return;
    chooser.current?.focus();
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape") setStack([]);
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [stack]);
  const lead = (g: Point[]) =>
    g.find((v) => v.id === selected) || g.find((v) => v.id === hover) || g[0];
  useEffect(() => {
    if (!map || !ready) return;
    const locations = (city ? groups.map(lead) : markets).map(
      (p) => new LngLat(p.lng, p.lat),
    );
    const positions: string[] = [];
    const draw = () => {
      const el = pins.current;
      if (!el) return;
      const width = el.clientWidth,
        height = el.clientHeight;
      const coords = locations.map((ll) => {
        return sphere && map.transform.isLocationOccluded(ll)
          ? { x: -200, y: -200 }
          : map.project(ll);
      });
      const kinds = city ? null : pinLayout(coords, width, height);
      coords.forEach(({ x, y }, i) => {
        const child = el.children[i] as HTMLElement;
        if (!child) return;
        const outside = x < 8 || y < 8 || x > width - 8 || y > height - 8;
        const kind = outside ? "hidden" : (kinds?.[i] ?? "group");
        if (child.dataset.kind !== kind) child.dataset.kind = kind;
        if (outside) return;
        const position = `translate(${Math.round(x)}px,${Math.round(y)}px) translate(-50%,-50%)`;
        if (positions[i] !== position) {
          child.style.transform = position;
          positions[i] = position;
        }
      });
    };
    draw();
    // One update for each rendered frame, including globe transitions and resizes.
    map.on("render", draw);
    return () => {
      map.off("render", draw);
    };
  }, [map, ready, groups, markets, city, selected, hover, sphere]);
  const max = Math.max(1, ...markets.map((c) => c[metric]));
  const active = markets.find((m) => m.id === hover);
  return (
    <>
      <div className="atlas-host" ref={host} />
      <div className="atlas-pins" ref={pins} data-paper={paper}>
        {ready &&
          (city
            ? groups.map((g) => {
                const p = lead(g);
                const single =
                  g.length === 1 || p.id === selected || p.id === hover;
                return (
                  <button
                    key={g[0].id}
                    data-active={selected === p.id || hover === p.id}
                    aria-label={
                      single
                        ? p.label + ", " + p.roles + " mapped jobs"
                        : g.length + " employers, explore group"
                    }
                    onClick={(e) => {
                      if (single) choose(p.id, e.currentTarget);
                      else if (map && map.getZoom() < 15.95)
                        map.easeTo({
                          center: [p.lng, p.lat],
                          zoom: Math.min(16, map.getZoom() + 2),
                          duration: motion(420),
                        });
                      else setStack(g);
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
                  onMouseEnter={() => inspect(c.id)}
                  onMouseLeave={() => inspect("")}
                  onFocus={() => inspect(c.id)}
                  onBlur={() => inspect("")}
                  aria-label={
                    c.label +
                    ", " +
                    c.roles +
                    " jobs at " +
                    c.companies +
                    " employers"
                  }
                >
                  <i style={{ width: 8 + Math.sqrt(c[metric] / max) * 15 }} />
                  <strong>{c.label}</strong>
                  <span>{count(c[metric])}</span>
                </AppLink>
              )))}
      </div>
      {!failed && (
        <div className="atlas-layers">
          {!city && (
            <div role="group" aria-label="Map projection">
              <button aria-pressed={!globe} onClick={() => setGlobe(false)}>
                <MapIcon size={15} />
                Flat
              </button>
              <button aria-pressed={globe} onClick={() => setGlobe(true)}>
                <Globe2 size={15} />
                Globe
              </button>
            </div>
          )}
          <div role="group" aria-label="Map display">
            {!city && (
              <>
                <button
                  aria-pressed={metric === "roles"}
                  onClick={() => setMetric("roles")}
                >
                  Jobs
                </button>
                <button
                  aria-pressed={metric === "companies"}
                  onClick={() => setMetric("companies")}
                >
                  Employers
                </button>
              </>
            )}
            <button
              aria-label={paper ? "Use ink map" : "Use paper map"}
              title={paper ? "Use ink map" : "Use paper map"}
              onClick={() => setPaper(!paper)}
            >
              {paper ? <Moon size={16} /> : <Sun size={16} />}
            </button>
          </div>
        </div>
      )}
      {!city && ready && active && (
        <div className="atlas-insight">
          <strong>
            {active.label}, {active.country}
          </strong>
          <span>
            {count(active.roles)} jobs · {count(active.companies)} employers
          </span>
        </div>
      )}
      {stack.length > 0 && (
        <section
          className="atlas-card atlas-stack"
          aria-label="Nearby employers"
        >
          <button
            ref={chooser}
            className="atlas-close"
            onClick={() => setStack([])}
            aria-label="Close group"
          >
            <X size={16} />
          </button>
          <h2>{stack.length} employers</h2>
          {stack.map((p) => (
            <button
              key={p.id}
              className="atlas-row"
              onClick={() => choose(p.id)}
            >
              {p.label}
              <b>{p.roles}</b>
            </button>
          ))}
        </section>
      )}
      {failed && <p role="status">Map unavailable. Browse the list instead.</p>}
    </>
  );
}
