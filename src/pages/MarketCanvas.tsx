import BrandMark from "../components/BrandMark";
import { clusterEmployers } from "../lib/geo/atlasPins";
import {
  type Ref,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Map as Atlas,
  type MapSourceDataEvent,
  NavigationControl,
  LngLatBounds,
  LngLat,
} from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { addDetail, detailZoom, worldStyle } from "../lib/geo/worldStyle";
import { addGraticule, colourAtlas, detailGrid } from "../lib/geo/atlasStyle";
import { AppLink } from "../lib/navigation";
import { mapHref, pinLayout } from "../lib/cityAtlas";
import type { PostedWindow } from "../../shared/postingWindows";
import { countryLabel, mapLabels, type City, type Land, type Market, type aggregate, type rolePin, type withIndex } from "../lib/atlasData";
import { Globe2, Map as MapIcon, Moon, Sun, X } from "lucide-react";
type Point = ReturnType<typeof aggregate>["points"][number];
const motion = (ms: number) =>
  window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : ms;
export type MarketHandle = { inspect: (id: string) => void };
const noMarkets: never[] = [];
/** From here in, cities take over from country names. */
const NEAR = 3.1;
/** How many labels may move aside to keep their name. The rest are named only where there is room. */
const LEADS = 36;
const count = (n: number) => n.toLocaleString("en-GB");
/** Close to the drawn width of a city label, so labels can be placed without measuring each one. */
const labelWidth = (c: { label: string; roles: number; companies: number }, metric: "roles" | "companies") =>
  Math.min(150, c.label.length * 7) + count(c[metric]).length * 6.6 + 48;
export default function MarketCanvas({
  city,
  posted,
  every,
  markets,
  lands,
  points,
  employers,
  jobPin,
  selected,
  choose,
  ref,
  reset,
  metric,
  setMetric,
  panelOpen,
}: {
  city?: City;
  posted: PostedWindow;
  every: boolean;
  markets: Market[];
  /** Countries to name from afar. Empty inside one country or a search. */
  lands: Land[];
  points: Point[];
  employers: ReturnType<typeof withIndex>["employers"];
  jobPin?: ReturnType<typeof rolePin>;
  selected: string;
  choose: (id: string, trigger?: HTMLElement) => void;
  ref: Ref<MarketHandle>;
  reset: number;
  metric: "roles" | "companies";
  setMetric: (m: "roles" | "companies") => void;
  panelOpen: boolean;
}) {
  // A highlight only affects this overlay. Keep pointer movement out of
  // the job list, filters and the rest of the workspace.
  const [hover, inspect] = useState("");
  useImperativeHandle(ref, () => ({ inspect }), []);
  const host = useRef<HTMLDivElement>(null),
    pins = useRef<HTMLDivElement>(null);
  const grid = useRef<SVGPathElement>(null),
    leaders = useRef<SVGPathElement>(null);
  const marker = useRef<HTMLDivElement>(null);
  const [map, setMap] = useState<Atlas>();
  const [ready, setReady] = useState(false),
    [failed, setFailed] = useState(false);
  const [globe, setGlobe] = useState(false),
    [paper, setPaper] = useState(false);
  const [groups, setGroups] = useState<Point[][]>([]),
    [stack, setStack] = useState<Point[]>([]);
  const [limit, setLimit] = useState(20);
  const [peek, setPeek] = useState<Point[]>();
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
  const [near, setNear] = useState(false);
  const initialView = useRef(true);
  useEffect(() => {
    let m: Atlas;
    try {
      m = new Atlas({
        container: host.current!,
        style: worldStyle,
        center: [10, 27],
        zoom: 1,
        maxZoom: 20,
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
    // DOM labels sit above the WebGL canvas. Preserve trackpad and wheel
    // zoom at the cursor even when it lands directly over a pin.
    const overlay = pins.current!;
    const wheel = (event: WheelEvent) => {
      const forwarded = new WheelEvent("wheel", event);
      if (!m.getCanvas().dispatchEvent(forwarded)) event.preventDefault();
    };
    overlay.addEventListener("wheel", wheel, { passive: false });
    const observer = new ResizeObserver(() => m.resize());
    observer.observe(host.current!);
    setMap(m);
    return () => {
      clearTimeout(timer);
      overlay.removeEventListener("wheel", wheel);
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
      const close = map.getZoom() >= detailZoom;
      setCloseUp(close);
      setNear(map.getZoom() >= NEAR);
      if (!close || started) return;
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
      // One country opens on its main cities. A far town such as Honolulu is a drag away.
      const country = markets.length > 12 && markets.every((c) => c.country_code === markets[0].country_code);
      const floor = country ? Math.max(...markets.map((c) => c.roles)) / 20 : 0;
      markets.forEach((c) => c.roles >= floor && bounds.extend([c.lng, c.lat]));
      map.fitBounds(bounds, {
        padding: { left: 100, right: 100, top: 94, bottom: 100 },
        maxZoom: 7,
        duration,
      });
    }
  }, [map, ready, city, overview, reset, sphere]);
  useEffect(() => {
    if (!map || !ready || !points.length) {
      setGroups((prev) => (prev.length ? [] : prev));
      return;
    }
    const update = () => {
      setPeek(undefined);
      map.getContainer().dataset.zoom = map.getZoom().toFixed(2);
      setGroups(clusterEmployers(map, points));
    };
    update();
    map.on("moveend", update);
    return () => {
      map.off("moveend", update);
    };
  }, [map, ready, points]);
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
        zoom: Math.max(map.getZoom(), p.accuracy === "city" ? 14 : 16),
        offset: [-Math.min(206, map.getContainer().clientWidth * 0.24), 0],
        duration: motion(450),
      });
  }, [selected, points, map, panelOpen]);
  // Compare mapped jobs in place. Keep the prior camera for returning to
  // the results, including a manually zoomed view and the globe projection.
  const previous = useRef<{
    center: LngLat;
    zoom: number;
    city?: City;
    selected: string;
    reset: number;
  } | null>(null);
  useEffect(() => {
    if (!map || !ready) return;
    if (!jobPin) {
      const view = previous.current;
      previous.current = null;
      if (
        view &&
        view.city === city &&
        view.reset === reset &&
        (!selected || selected === view.selected)
      ) {
        map.flyTo({
          center: view.center,
          zoom: view.zoom,
          duration: motion(530),
        });
      }
      return;
    }
    previous.current ??= {
      center: map.getCenter(),
      zoom: map.getZoom(),
      city,
      selected,
      reset,
    };
    const options = {
      center: [jobPin.lng, jobPin.lat] as [number, number],
      zoom:
        jobPin.approximate && selected !== jobPin.id
          ? 14
          : Math.max(previous.current.zoom, jobPin.approximate ? 14 : 17),
      offset: [-Math.min(206, map.getContainer().clientWidth * 0.24), 0] as [
        number,
        number,
      ],
      duration: motion(city ? 460 : 850),
    };
    // flyTo becomes jumpTo under reduced motion, dropping the panel offset.
    if (options.duration) map.flyTo(options);
    else map.easeTo(options);
  }, [map, ready, jobPin, city, selected, reset]);
  useEffect(() => {
    if (!showingGroup) return;
    chooser.current?.focus();
    const close = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.defaultPrevented) closeGroup();
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [stack, showingGroup]);
  // The grid tracks the camera only. Highlighting a pin or opening a
  // panel at a fixed location does not change the geographic lines.
  useEffect(() => {
    if (!map || !ready) return;
    const draw = () => {
      if (!grid.current) return;
      const { width, height } = map.transform;
      const path =
        sphere && map.getZoom() < 7 ? "" : detailGrid(map, width, height);
      if (grid.current.getAttribute("d") !== path)
        grid.current.setAttribute("d", path);
    };
    draw();
    map.on("move", draw);
    map.on("resize", draw);
    return () => {
      map.off("move", draw);
      map.off("resize", draw);
    };
  }, [map, ready, sphere]);
  const leads = useMemo(
    () => groups.map((group) =>
      (selected && group.find((p) => p.id === selected)) ||
      (hover && group.find((p) => p.id === hover)) ||
      group[0],
    ),
    [groups, selected, hover],
  );
  const labels = useMemo(() => (city ? [] : mapLabels(markets, lands, metric, near)), [city, markets, lands, metric, near]);
  const locations = city ? leads : labels;
  useEffect(() => {
    if (!map || !ready) return;
    const coordinates = locations.map(
      (p) => new LngLat(p.lng, p.lat),
    );
    const positions: string[] = [];
    const draw = () => {
      const el = pins.current;
      if (!el) return;
      const { width, height } = map.transform;
      const target = jobPin && map.project([jobPin.lng, jobPin.lat]);
      if (marker.current && target) {
        marker.current.style.transform = `translate(${Math.round(target.x)}px,${Math.round(target.y)}px)`;
      }
      const coords = coordinates.map((ll) => {
        return sphere && map.transform.isLocationOccluded(ll)
          ? { x: -200, y: -200 }
          : map.project(ll);
      });
      const kinds = city ? null : pinLayout(coords.map((c, i) => ({ ...c, land: i < LEADS ? labels[i].land : undefined, width: labelWidth(labels[i], metric), dot: labels[i].small })), width, height);
      // A label moved off its city keeps a line back to the true point.
      let lines = "";
      coords.forEach(({ x, y }, i) => {
        const child = el.children[i] as HTMLElement;
        if (!child) return;
        const outside =
          x < 8 ||
          y < 8 ||
          x > width - 8 ||
          y > height - 8 ||
          (target &&
            (!city ||
              (Math.abs(target.x - x) < 174 &&
                y > target.y - 135 &&
                y < target.y + 35)));
        const spot = kinds?.[i], kind = outside ? "hidden" : (spot?.kind ?? "group"), left = Math.round(x + (spot?.dx ?? 0)), top = Math.round(y + (spot?.dy ?? 0));
        if (child.dataset.kind !== kind) child.dataset.kind = kind;
        if (outside) return;
        if (spot && (spot.dx || spot.dy)) lines += `M${Math.round(x) - 3} ${Math.round(y)}a3 3 0 1 0 6 0a3 3 0 1 0 -6 0M${Math.round(x)} ${Math.round(y)}L${left} ${top}`;
        const position = `translate(${left}px,${top}px) translate(-50%,-50%)`;
        if (positions[i] !== position) {
          child.style.transform = position;
          positions[i] = position;
        }
      });
      if (leaders.current && leaders.current.getAttribute("d") !== lines) leaders.current.setAttribute("d", lines);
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
  }, [map, ready, locations, labels, metric, city, sphere, jobPin]);
  const max = Math.max(1, ...labels.map((c) => c[metric]));
  const active = labels.find((m) => m.id === hover);
  return (
    <>
      <div className="atlas-host" data-ready={ready} ref={host} />
      <svg aria-hidden="true" className="atlas-grid" data-paper={paper}>
        <path ref={grid} />
        <path ref={leaders} className="atlas-leaders" />
      </svg>
      <div className="atlas-pins" ref={pins} data-paper={paper}>
        {ready &&
          (city
            ? groups.map((g, i) => {
                const p = leads[i];
                const highlighted = p.id === selected || p.id === hover;
                const single = g.length === 1 || highlighted;
                const n = single
                  ? p.roles
                  : g.reduce((sum, v) => sum + v.roles, 0);
                const hint =
                  (single ? p.label : count(g.length) + " employers") +
                  " · " +
                  count(n) +
                  (n === 1 ? " mapped job" : " mapped jobs");
                return (
                  <button
                    key={g[0].id}
                    data-active={
                      highlighted || (showingGroup && stack.includes(p))
                    }
                    data-cluster={!single}
                    title={single ? hint : undefined}
                    aria-label={
                      single
                        ? hint
                        : hint +
                          ". Select to zoom, Shift and select for employers"
                    }
                    onMouseEnter={() => setPeek(single ? undefined : g)}
                    onFocus={() => setPeek(single ? undefined : g)}
                    onBlur={() => setPeek(undefined)}
                    onMouseLeave={() => setPeek(undefined)}
                    onClick={(e) => {
                      setPeek(undefined);
                      if (single) {
                        setStack([]);
                        choose(p.id, e.currentTarget);
                      } else if (
                        !e.shiftKey &&
                        map &&
                        map.getZoom() < map.getMaxZoom() - 0.05 &&
                        g.some((v) => v.lng !== p.lng || v.lat !== p.lat)
                      ) {
                        previous.current = null;
                        choose("");
                        setStack([]);
                        map.easeTo({
                          center: [p.lng, p.lat],
                          zoom: Math.min(map.getMaxZoom(), map.getZoom() + 2),
                          duration: motion(420),
                        });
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
                    {single ? <strong>{p.label}</strong> : count(g.length)}
                  </button>
                );
              })
            : labels.map((c) => (
                <AppLink
                  key={c.id}
                  data-active={hover === c.id}
                  href={mapHref(c.country ? "market=" + c.land : "focus=" + c.id, posted, every)}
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
      {ready && jobPin && (
        <div ref={marker} className="atlas-job-pin">
          <div>
            <small>
              {jobPin.city}
              {jobPin.approximate ? " · Approximate" : ""}
              {jobPin.alternatives ? " · More locations" : ""}
            </small>
            <strong>{jobPin.title}</strong>
            <span>{jobPin.name}</span>
          </div>
        </div>
      )}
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
            {active.country ? active.label : active.label + ", " + countryLabel(active.land)}
          </strong>
          <span>
            {count(active.roles)} jobs · {count(active.companies)} employers
          </span>
        </div>
      )}
      {city && peek && !showingGroup && !selected && !panelOpen && (
        <div className="atlas-insight">
          <strong>
            {count(peek.length)} employers ·{" "}
            {count(peek.reduce((sum, p) => sum + p.roles, 0))} mapped jobs
          </strong>
          <span>Click to zoom · Shift + click for employers</span>
        </div>
      )}
      {city && ready && !failed && (
        <span className="atlas-legend">Employers · Approximate locations</span>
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
            <AppLink href={mapHref("city=" + city.id, posted, every)}>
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
