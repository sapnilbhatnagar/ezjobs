import BrandMark from "../components/BrandMark";
import { clusterByPixel } from "../lib/geo/cluster";
import { useEffect, useRef, useState } from "react";
import {
  Map as Atlas,
  type MapSourceDataEvent,
  NavigationControl,
  LngLatBounds,
  LngLat,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { addDetail, detailZoom, worldStyle } from "../lib/geo/worldStyle";
import { addGraticule, colourAtlas } from "../lib/geo/atlasStyle";
import { AppLink } from "../lib/navigation";
import { mapHref, pinLayout } from "../lib/cityAtlas";
import type { PostedWindow } from "../../shared/postingWindows";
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
const noMarkets: never[] = [];
const count = (n: number) => n.toLocaleString("en-GB");
export default function MarketCanvas({
  city,
  posted,
  markets,
  points,
  employers,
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
  posted: PostedWindow;
  markets: (City & { roles: number; companies: number })[];
  points: Point[];
  employers: Result["employers"];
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
  const [limit, setLimit] = useState(20);
  const groupOrigin = useRef<HTMLButtonElement>(null);
  const showingGroup = stack.length > 0 && !selected;
  function closeGroup() {
    setStack([]);
    groupOrigin.current?.focus({ preventScroll: true });
  }
  const chooser = useRef<HTMLButtonElement>(null);
  const sphere = globe && !city;
  const [detail, setDetail] = useState<
    "overview" | "loading" | "ready" | "slow"
  >("overview");
  const [closeUp, setCloseUp] = useState(false);
  const initialView = useRef(true);
  useEffect(() => {
    let m: Atlas;
    try {
      m = new Atlas({
        container: host.current!,
        style: worldStyle,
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
    const timer = setTimeout(() => setFailed(true), 6000);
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
  }, [map, ready, paper, detail]);
  useEffect(() => {
    if (!map || !ready) return;
    const controller = new AbortController();
    let started = false;
    let timer: number | undefined;
    const unavailable = () => {
      if (!controller.signal.aborted) setDetail("slow");
    };
    const zoom = () => {
      const near = map.getZoom() >= detailZoom;
      setCloseUp(near);
      if (!near || started) return;
      started = true;
      timer = window.setTimeout(unavailable, 4000);
      addDetail(map, controller.signal)
        .then(() => {
          if (!controller.signal.aborted)
            setDetail((current) =>
              current === "overview" ? "loading" : current,
            );
        })
        .catch(unavailable);
    };
    // MapLibre also considers errored tiles "loaded" on idle. Wait for
    // actual street tiles before clearing the message.
    const received = ({ sourceId, tile }: MapSourceDataEvent) => {
      if (sourceId === "openmaptiles" && tile?.state === "loaded") {
        clearTimeout(timer);
        setDetail("ready");
      }
    };
    const error = (event: object) => {
      if ("sourceId" in event && event.sourceId === "openmaptiles")
        unavailable();
    };
    map.on("zoom", zoom);
    map.on("sourcedata", received);
    map.on("error", error);
    zoom();
    return () => {
      controller.abort();
      clearTimeout(timer);
      map.off("zoom", zoom);
      map.off("sourcedata", received);
      map.off("error", error);
    };
  }, [map, ready]);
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
  // Filtering employers or jobs must preserve a city visitor's zoom and centre.
  const overview = city ? noMarkets : markets;
  useEffect(() => {
    if (!map || !ready) return;
    const markets = overview;
    const duration = initialView.current ? 0 : motion(650);
    if (city || markets.length) initialView.current = false;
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
  }, [map, ready, city, overview, reset, sphere]);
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
  }, [points, panelOpen, reset]);
  useEffect(() => {
    if (!map || !selected) return;
    setStack((g) => (g.length && !g.some((p) => p.id === selected) ? [] : g));
    const p = points.find((p) => p.id === selected);
    if (p)
      map.easeTo({
        center: [p.lng, p.lat],
        offset: [-Math.min(155, map.getContainer().clientWidth / 5), 0],
        duration: motion(450),
      });
  }, [selected, points, map, panelOpen]);
  useEffect(() => {
    if (!showingGroup) return;
    chooser.current?.focus();
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeGroup();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [stack, showingGroup]);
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
    // Tile arrivals do not move pins. Globe projection transitions do.
    const event = sphere ? "render" : "move";
    map.on(event, draw);
    map.on("resize", draw);
    return () => {
      map.off(event, draw);
      map.off("resize", draw);
    };
  }, [map, ready, groups, markets, city, selected, hover, sphere]);
  const max = Math.max(1, ...markets.map((c) => c[metric]));
  const active = markets.find((m) => m.id === hover);
  return (
    <>
      <div className="atlas-host" data-ready={ready} ref={host} />
      <div className="atlas-pins" ref={pins} data-paper={paper}>
        {ready &&
          (city
            ? groups.map((g) => {
                const p = lead(g);
                const highlighted = p.id === selected || p.id === hover;
                const n = g.reduce((sum, v) => sum + v.roles, 0);
                const label =
                  g.length === 1 ? p.label : count(g.length) + " employers";
                const hint =
                  label +
                  " · " +
                  count(n) +
                  (n === 1 ? " mapped job" : " mapped jobs");
                return (
                  <button
                    key={g[0].id}
                    data-active={
                      highlighted || (showingGroup && stack.includes(p))
                    }
                    data-size={
                      n >= 100 ? "large" : n >= 10 ? "medium" : "small"
                    }
                    title={hint}
                    aria-label={hint}
                    onClick={(e) => {
                      if (g.length === 1) {
                        setStack([]);
                        choose(p.id, e.currentTarget);
                      } else {
                        groupOrigin.current = e.currentTarget;
                        choose("");
                        setLimit(20);
                        setStack(
                          [...g].sort(
                            (a, b) =>
                              b.roles - a.roles ||
                              a.label.localeCompare(b.label),
                          ),
                        );
                      }
                    }}
                  >
                    {highlighted && <strong>{p.label}</strong>}
                    {count(highlighted ? p.roles : n)}
                  </button>
                );
              })
            : markets.map((c) => (
                <AppLink
                  key={c.id}
                  data-active={hover === c.id}
                  href={mapHref("focus=" + c.id, posted)}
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
      {ready && !failed && (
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
      {city && ready && !failed && (
        <span className="atlas-legend">
          Jobs per pin · Approximate locations
        </span>
      )}
      {showingGroup && (
        <section
          className="atlas-card atlas-stack"
          aria-label="Employers in this group"
        >
          <div className="atlas-group-heading">
            <button
              ref={chooser}
              className="atlas-close"
              onClick={closeGroup}
              aria-label="Close group"
            >
              <X size={16} />
            </button>
            <small>
              {city?.label} · {count(stack.length)} employers
            </small>
            <h2>
              {count(stack.reduce((sum, p) => sum + p.roles, 0))} mapped jobs
            </h2>
            {map && map.getZoom() < 15.95 && (
              <button
                onClick={() => {
                  const centre = new LngLatBounds();
                  stack.forEach((p) => centre.extend([p.lng, p.lat]));
                  closeGroup();
                  map.easeTo({
                    center: centre.getCenter(),
                    zoom: Math.min(16, map.getZoom() + 2),
                    duration: motion(420),
                  });
                }}
              >
                Zoom in
              </button>
            )}
          </div>
          {stack.slice(0, limit).map((p) => {
            const firm = employers.find((f) => f.id === p.id);
            return (
              <button
                key={p.id}
                className="atlas-row"
                onClick={() => choose(p.id, groupOrigin.current ?? undefined)}
              >
                {firm && <BrandMark company={firm} small />}
                <span>{p.label}</span>
                <b>{count(p.roles)}</b>
              </button>
            );
          })}
          {limit < stack.length && (
            <button onClick={() => setLimit(limit + 20)}>More employers</button>
          )}
        </section>
      )}
      {failed && (
        <p role="status">
          Interactive map unavailable. Choose a city or browse the list.
        </p>
      )}
      {closeUp && detail === "slow" && (
        <p role="status" className="atlas-delay">
          Street detail unavailable.{" "}
          {city ? (
            <AppLink href={mapHref("city=" + city.id, posted)}>
              Open local map
            </AppLink>
          ) : (
            <a href={location.href}>Retry map</a>
          )}
        </p>
      )}
    </>
  );
}
