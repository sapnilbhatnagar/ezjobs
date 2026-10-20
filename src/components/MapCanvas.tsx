import { backendConfigured } from "../lib/backend";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  Box,
  Crosshair,
  Globe,
  House,
  Layers,
  LocateFixed,
  MapPin,
  Minus,
  Plus,
  Radio,
  Star,
  X,
} from "lucide-react";
import type { Map as EngineMap } from "maplibre-gl";
import {
  IconButton,
  Menu,
  MenuItem,
  Tooltip,
  Dialog,
  DialogTitle,
  DialogContent,
  Button,
} from "@mui/material";
import {
  project,
  fromScreen,
  toScreen,
  viewportBounds,
  clampLatitude,
  distanceKm,
  type LngLat,
  type Viewport,
  type Bounds,
} from "../lib/geo/mercator";
import { clusterByPixel, spreadSmallClusters } from "../lib/geo/cluster";
import {
  GLOBE_ZOOM,
  MAX_ZOOM,
  MIN_ZOOM,
  OPENFREEMAP_STYLE,
  applyGround,
  facesViewer,
  fromEngineZoom,
  globeSky,
  readSavedView,
  sameView,
  satelliteStyle,
  spinStep,
  toEngineZoom,
  writeSavedView,
} from "../lib/geo/globe";
import {
  basemapFor,
  tileTemplate,
  labelTemplate,
  type BasemapId,
} from "../lib/geo/basemaps";
import { salaryLabel, type Company } from "../data/companies";
import { useInteractionSound } from "../lib/useInteractionSound";
import BrandMark from "./BrandMark";
export interface MapView {
  center: LngLat;
  zoom: number;
}
interface Props {
  companies: Company[];
  topPicks: string[];
  /** Companies the person has marked explored; drawn quieter so new ground stands out. */
  explored?: string[];
  selected: string | null;
  hovered: string | null;
  view: MapView;
  onViewChange: (view: MapView) => void;
  onSelect: (c: Company) => void;
  onHover: (id: string | null) => void;
  onBounds: (b: Bounds) => void;
  onReset: () => void;
  onSearchArea: () => void;
  areaChanged: boolean;
  /** Tracker stage per company, drawn as a small badge under its pin. */
  badges?: Record<string, string>;
  /** Bring these points into view whenever the key changes (tracked companies, a focused role). */
  fit?: {
    key: string;
    points: LngLat[];
    padding?: { top: number; right: number; bottom: number; left: number };
    maxZoom?: number;
  } | null;
  /** The person's home point: distance rings and a marker. */
  home?: LngLat | null;
  onHomeChange?: (home: LngLat | null) => void;
}
const RINGS = [1, 2, 5];
const readBasemap = (): BasemapId => {
  try {
    const value = localStorage.getItem("ezjobs.basemap");
    return value === "detailed" || value === "satellite" ? value : "clean";
  } catch {
    return "clean";
  }
};
// Tile rendering and pointer-anchored pan/zoom adapted from NextMove's MapCanvas.
// Geography and clustering are the original pure modules. App-specific server
// dependencies and dark-theme UI have deliberately not been brought across.
export default function MapCanvas({
  companies,
  topPicks,
  explored = [],
  selected,
  hovered,
  view,
  onViewChange,
  onSelect,
  onHover,
  onBounds,
  onReset,
  onSearchArea,
  areaChanged,
  badges,
  fit,
  home = null,
  onHomeChange,
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [basemap, setBasemap] = useState<BasemapId>(readBasemap);
  const [layerAnchor, setLayerAnchor] = useState<HTMLElement | null>(null);
  const [coincident, setCoincident] = useState<Company[]>([]);
  const [clusterQuery, setClusterQuery] = useState("");
  const [clusterLimit, setClusterLimit] = useState(40);
  const clusterCompanies = coincident.filter((c) =>
    c.name.toLocaleLowerCase().includes(clusterQuery.toLocaleLowerCase()),
  );
  // An expanded cluster (user request 19 October 2026): its companies fan out
  // around the circle and their roles are listed beside it, without zooming.
  const [bloom, setBloom] = useState<{ key: string; ids: string[]; anchor: LngLat; browse: boolean } | null>(null);
  const sound = useInteractionSound();
  const bloomMembers = bloom
    ? bloom.ids.map((id) => companies.find((c) => c.id === id)).filter((c): c is Company => !!c)
    : [];
  const closeBloom = (restoreFocus = true) => {
    if (!bloom) return;
    const key = bloom.key;
    setBloom(null);
    sound.play("collapse");
    if (restoreFocus)
      requestAnimationFrame(() =>
        host.current?.querySelector<HTMLElement>(`[data-cluster-key="${CSS.escape(key)}"]`)?.focus({ preventScroll: true }),
      );
  };
  useEffect(() => {
    if (!bloom) return;
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeBloom();
    };
    document.addEventListener("keydown", key);
    requestAnimationFrame(() => host.current?.querySelector<HTMLElement>(".bloom-pin")?.focus({ preventScroll: true }));
    return () => document.removeEventListener("keydown", key);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bloom?.key]);
  const [failed, setFailed] = useState(false);
  const [tileAttempt, setTileAttempt] = useState(0);
  const drag = useRef<{ x: number; y: number; center: LngLat } | null>(null);
  const moved = useRef(false);
  const viewport: Viewport = { ...view, ...size };
  const base = basemapFor(basemap);
  useLayoutEffect(() => {
    const el = host.current!;
    const measure = () => {
      setSize({ width: el.clientWidth, height: el.clientHeight });
      engine.current?.resize();
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  // Vector globe engine (19 October 2026), reverse engineered from nextdoor.company's Mapbox
  // globe and rebuilt on MapLibre with OpenFreeMap tiles. It loads in its own chunk; until it is
  // ready, or where WebGL is unavailable, the raster renderer below keeps the map usable.
  const engineHost = useRef<HTMLDivElement>(null);
  const engine = useRef<EngineMap | null>(null);
  const [engineReady, setEngineReady] = useState(false);
  const [, setFrame] = useState(0);
  const emitted = useRef<MapView | null>(null);
  const intro = useRef(false);
  const reducedMotion = useRef(
    typeof matchMedia === "function" &&
      matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  const [spinning, setSpinning] = useState(false);
  const spinningRef = useRef(false);
  spinningRef.current = spinning;
  const [pulse, setPulse] = useState(() => {
    try {
      const stored = localStorage.getItem("ezjobs.hiring-pulse");
      return stored ? stored === "on" : !reducedMotion.current;
    } catch {
      return !reducedMotion.current;
    }
  });
  const [tilted, setTilted] = useState(false);
  const tiltedRef = useRef(false);
  tiltedRef.current = tilted;
  const [savedView, setSavedView] = useState(readSavedView);
  const [located, setLocated] = useState<LngLat | null>(null);
  const [mapNotice, setMapNotice] = useState("");
  const latest = useRef({ onViewChange, onBounds, view, basemap });
  latest.current = { onViewChange, onBounds, view, basemap };
  const camera = (): MapView | null => {
    const m = engine.current;
    if (!m) return null;
    const c = m.getCenter();
    return { center: { lat: c.lat, lng: c.lng }, zoom: fromEngineZoom(m.getZoom()) };
  };
  const emitCamera = () => {
    const m = engine.current,
      cam = camera();
    if (!m || !cam) return;
    emitted.current = cam;
    latest.current.onViewChange(cam);
    const b = m.getBounds();
    latest.current.onBounds({
      west: Math.max(-180, b.getWest()),
      east: Math.min(180, b.getEast()),
      south: Math.max(-85, b.getSouth()),
      north: Math.min(85, b.getNorth()),
    });
  };
  const dress = (m: EngineMap) => {
    try {
      m.setProjection({ type: "globe" });
      m.setSky(globeSky as never);
    } catch {
      /* Older engines keep the flat map. */
    }
    if (latest.current.basemap === "clean") applyGround(m as never);
    if (m.getLayer("building-3d"))
      m.setLayoutProperty("building-3d", "visibility", tiltedRef.current ? "visible" : "none");
  };
  useEffect(() => {
    const el = engineHost.current;
    if (!el) return;
    let cancelled = false,
      map: EngineMap | null = null;
    const interrupt = () => {
      intro.current = false;
      setSpinning(false);
    };
    Promise.all([import("maplibre-gl"), import("maplibre-gl/dist/maplibre-gl.css")])
      .then(([lib]) => {
        if (cancelled) return;
        const maplibre = lib.default ?? lib;
        let first = false;
        try {
          first = !sessionStorage.getItem("ezjobs.globe-intro") && !reducedMotion.current;
        } catch {
          first = false;
        }
        const target = latest.current.view;
        try {
          map = new maplibre.Map({
            container: el,
            style: OPENFREEMAP_STYLE,
            center: first ? [target.center.lng - 70, 24] : [target.center.lng, target.center.lat],
            zoom: toEngineZoom(first ? MIN_ZOOM : target.zoom),
            minZoom: toEngineZoom(MIN_ZOOM),
            maxZoom: toEngineZoom(MAX_ZOOM),
            attributionControl: false,
            dragRotate: false,
            pitchWithRotate: false,
            touchPitch: false,
            keyboard: false,
            fadeDuration: 150,
          });
        } catch {
          return; // No WebGL: the raster renderer stays in place.
        }
        const m = map;
        m.touchZoomRotate.disableRotation();
        engine.current = m;
        if (import.meta.env.DEV) (window as unknown as { __ezjobsMap?: EngineMap }).__ezjobsMap = m;
        m.on("style.load", () => dress(m));
        m.on("move", () => setFrame((n) => (n + 1) % 1e6));
        m.on("moveend", () => {
          if (!intro.current && !spinningRef.current) emitCamera();
        });
        el.addEventListener("pointerdown", interrupt);
        el.addEventListener("wheel", interrupt, { passive: true });
        m.once("load", () => {
          if (cancelled) return;
          setEngineReady(true);
          if (!first) return emitCamera();
          // The opening: a moment of the globe turning in space, then down to the city.
          intro.current = true;
          try {
            sessionStorage.setItem("ezjobs.globe-intro", "1");
          } catch {
            /* The intro may play again next visit. */
          }
          m.easeTo({ center: [target.center.lng - 40, 30], duration: 1600, easing: (t) => t });
          m.once("moveend", () => {
            if (!intro.current) return emitCamera();
            const v = latest.current.view;
            m.flyTo({ center: [v.center.lng, v.center.lat], zoom: toEngineZoom(v.zoom), duration: 3800, curve: 1.45 });
            m.once("moveend", () => {
              intro.current = false;
              emitCamera();
            });
          });
        });
      })
      .catch(() => {
        /* The engine chunk failed to load: keep the raster map. */
      });
    return () => {
      cancelled = true;
      el.removeEventListener("pointerdown", interrupt);
      el.removeEventListener("wheel", interrupt);
      map?.remove();
      engine.current = null;
      setEngineReady(false);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  // A view chosen elsewhere (search, a selected company, reset) moves the camera smoothly.
  useEffect(() => {
    const m = engine.current;
    if (!m || !engineReady || intro.current) return;
    if (sameView(emitted.current, view) || sameView(camera(), view)) return;
    setSpinning(false);
    m.easeTo({
      center: [view.center.lng, view.center.lat],
      zoom: toEngineZoom(view.zoom),
      duration: reducedMotion.current ? 0 : 900,
    });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view.center.lat, view.center.lng, view.zoom, engineReady]);
  // Auto-rotate: a slow eastward turn at globe zoom. It pauses while the tab is hidden and
  // stops on any touch of the map; the control shows its state and turns it off again.
  useEffect(() => {
    const m = engine.current;
    if (!m || !spinning) return;
    const step = () => {
      if (!spinningRef.current || document.hidden) return;
      const cam = camera();
      const next = cam && spinStep(cam.center, cam.zoom);
      if (next) m.easeTo({ center: [next.lng, next.lat], duration: 1000, easing: (t) => t });
    };
    const visible = () => !document.hidden && step();
    m.on("moveend", step);
    document.addEventListener("visibilitychange", visible);
    const cam = camera();
    if (cam && cam.zoom >= 5) m.flyTo({ center: [cam.center.lng, 25], zoom: toEngineZoom(2.2), duration: 2200 });
    else step();
    return () => {
      m.off("moveend", step);
      document.removeEventListener("visibilitychange", visible);
      emitCamera();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [spinning]);
  // Ground and tilt react to the person's choices only, never to the engine becoming ready,
  // so the opening flight is not interrupted.
  const styled = useRef<BasemapId>("clean"),
    tiltApplied = useRef(false);
  useEffect(() => {
    const m = engine.current;
    if (!m || !engineReady || styled.current === basemap) return;
    styled.current = basemap;
    m.setStyle(basemap === "satellite" ? (satelliteStyle as never) : OPENFREEMAP_STYLE, { diff: false });
  }, [basemap, engineReady]);
  useEffect(() => {
    const m = engine.current;
    if (!m || !engineReady || tiltApplied.current === tilted) return;
    tiltApplied.current = tilted;
    if (m.getLayer("building-3d"))
      m.setLayoutProperty("building-3d", "visibility", tilted ? "visible" : "none");
    m.easeTo({
      pitch: tilted ? 58 : 0,
      zoom: tilted ? Math.max(m.getZoom(), toEngineZoom(15)) : m.getZoom(),
      duration: reducedMotion.current ? 0 : 1100,
    });
  }, [tilted, engineReady]);
  useEffect(() => {
    try {
      localStorage.setItem("ezjobs.basemap", basemap);
    } catch {
      /* The choice lasts for this visit. */
    }
  }, [basemap]);
  // Fit the camera to a set of points (tracked companies, or one focused company).
  useEffect(() => {
    if (!fit || !fit.points.length || !size.width) return;
    const m = engine.current;
    const pad = fit.padding ?? { top: 120, right: 120, bottom: 120, left: 120 };
    if (m && engineReady) {
      if (intro.current) return;
      setSpinning(false);
      const lngs = fit.points.map((p) => p.lng),
        lats = fit.points.map((p) => p.lat);
      const safe = {
        top: Math.min(pad.top, size.height / 3),
        bottom: Math.min(pad.bottom, size.height / 3),
        left: Math.min(pad.left, size.width * 0.6),
        right: Math.min(pad.right, size.width / 4),
      };
      m.fitBounds(
        [
          [Math.min(...lngs), Math.min(...lats)],
          [Math.max(...lngs), Math.max(...lats)],
        ],
        { padding: safe, maxZoom: toEngineZoom(fit.maxZoom ?? 15), duration: reducedMotion.current ? 0 : 1200 },
      );
      return;
    }
    const mean = {
      lat: fit.points.reduce((t, p) => t + p.lat, 0) / fit.points.length,
      lng: fit.points.reduce((t, p) => t + p.lng, 0) / fit.points.length,
    };
    onViewChange({ center: mean, zoom: fit.points.length > 1 ? 12.5 : Math.min(15, fit.maxZoom ?? 15) });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [fit?.key, engineReady, size.width > 0]);
  useEffect(() => {
    try {
      localStorage.setItem("ezjobs.hiring-pulse", pulse ? "on" : "off");
    } catch {
      /* The preference lasts for this visit. */
    }
  }, [pulse]);
  useEffect(() => {
    if (!mapNotice || mapNotice.endsWith("...")) return;
    const t = setTimeout(() => setMapNotice(""), 3800);
    return () => clearTimeout(t);
  }, [mapNotice]);
  const engineOn = engineReady && !!engine.current;
  const cam = (engineOn && camera()) || view;
  const point = (p: LngLat) => {
    if (engineOn) {
      const s = engine.current!.project([p.lng, p.lat]);
      return { x: s.x, y: s.y };
    }
    return toScreen(p, viewport);
  };
  const unpoint = (pt: { x: number; y: number }): LngLat => {
    if (engineOn) {
      const ll = engine.current!.unproject([pt.x, pt.y]);
      return { lat: ll.lat, lng: ll.lng };
    }
    return fromScreen(pt, viewport);
  };
  const fresh = (c: Company) => c.jobs.some((j) => j.days <= 3);
  const currentView = { center: cam.center, zoom: cam.zoom };
  const savedHere = sameView(savedView, currentView);
  useEffect(() => {
    if (size.width && !engine.current) onBounds(viewportBounds({ ...view, ...size }));
  }, [view, size, onBounds]);
  function changeView(v: MapView) {
    onViewChange({
      center: {
        lat: clampLatitude(v.center.lat),
        lng: ((((v.center.lng + 180) % 360) + 360) % 360) - 180,
      },
      zoom: Math.max(engine.current ? MIN_ZOOM : 9, Math.min(18, v.zoom)),
    });
  }
  function zoomAround(z: number, x = size.width / 2, y = size.height / 2) {
    if (engine.current && engineReady) {
      engine.current.easeTo({ zoom: toEngineZoom(Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, z))), duration: reducedMotion.current ? 0 : 300 });
      return;
    }
    const nextZoom = Math.max(9, Math.min(18, z));
    const before = fromScreen({ x, y }, viewport);
    const after = fromScreen({ x, y }, { ...viewport, zoom: nextZoom });
    changeView({
      zoom: nextZoom,
      center: {
        lat: view.center.lat + before.lat - after.lat,
        lng: view.center.lng + before.lng - after.lng,
      },
    });
  }
  useEffect(() => {
    const el = host.current!;
    const wheel = (e: WheelEvent) => {
      if (engine.current) return; // The engine zooms its own canvas.
      e.preventDefault();
      const r = el.getBoundingClientRect();
      zoomAround(
        view.zoom + Math.max(-0.5, Math.min(0.5, -e.deltaY / 360)),
        e.clientX - r.left,
        e.clientY - r.top,
      );
    };
    el.addEventListener("wheel", wheel, { passive: false });
    return () => el.removeEventListener("wheel", wheel);
  });
  const z = Math.min(base.maxZoom, Math.round(view.zoom)),
    scale = 2 ** (view.zoom - z),
    center = project(view.center, z);
  const tiles: { x: number; y: number; left: number; top: number }[] = [];
  if (size.width && size.height)
    for (
      let y = Math.floor((center.y - size.height / 2 / scale) / 256);
      y <= Math.floor((center.y + size.height / 2 / scale) / 256);
      y++
    )
      for (
        let x = Math.floor((center.x - size.width / 2 / scale) / 256);
        x <= Math.floor((center.x + size.width / 2 / scale) / 256);
        x++
      )
        if (y >= 0 && y < 2 ** z)
          tiles.push({
            x: ((x % 2 ** z) + 2 ** z) % 2 ** z,
            y,
            left: x * 256 - center.x + size.width / 2,
            top: y * 256 - center.y + size.height / 2,
          });
  const ordered = [...companies].sort(
    (a, b) => Number(b.id === selected) - Number(a.id === selected),
  );
  const clusters = spreadSmallClusters(
    clusterByPixel(
      ordered
        .filter((item) => facesViewer(item, cam.center, cam.zoom))
        .map((item) => ({ item, ...point(item) })),
      // Close to a pin's width (55px): crowded places become one circle while the city stays visibly populated.
      cam.zoom >= 17.5 ? 0 : cam.zoom >= 13 ? 40 : 54,
    ),
    point,
  );
  return (
    <div
      className={`map-canvas ${dragging ? "dragging" : ""}`}
      data-overview={cam.zoom < 14.5}
      data-globe={cam.zoom < GLOBE_ZOOM}
      ref={host}
      role="region"
      aria-label="Interactive job discovery map"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.target !== e.currentTarget) return;
        const step = 80;
        let x = size.width / 2,
          y = size.height / 2;
        if (e.key === "+" || e.key === "=") {
          e.preventDefault();
          zoomAround(cam.zoom + 0.5);
        } else if (e.key === "-") {
          e.preventDefault();
          zoomAround(cam.zoom - 0.5);
        } else if (
          engineOn &&
          ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
        ) {
          e.preventDefault();
          setSpinning(false);
          engine.current!.panBy(
            [
              e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0,
              e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0,
            ],
            { duration: reducedMotion.current ? 0 : 250 },
          );
        } else if (
          ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(e.key)
        ) {
          e.preventDefault();
          x +=
            e.key === "ArrowRight" ? step : e.key === "ArrowLeft" ? -step : 0;
          y += e.key === "ArrowDown" ? step : e.key === "ArrowUp" ? -step : 0;
          changeView({ ...view, center: fromScreen({ x, y }, viewport) });
        }
      }}
      onPointerDown={(e) => {
        // MUI menus render through a portal. Their React pointer events still
        // bubble here, but only the map's own DOM should begin a pan gesture.
        if (
          e.button !== 0 ||
          !e.currentTarget.contains(e.target as Node) ||
          (e.target as HTMLElement).closest("button,a,.cluster-card")
        )
          return;
        if (bloom && !(e.target as HTMLElement).closest(".cluster-bloom,.cluster-card")) closeBloom(false);
        if (engineOn) return; // The engine pans its own canvas.
        e.currentTarget.setPointerCapture(e.pointerId);
        drag.current = { x: e.clientX, y: e.clientY, center: view.center };
        moved.current = false;
        setDragging(true);
      }}
      onPointerMove={(e) => {
        if (!drag.current) return;
        const dx = e.clientX - drag.current.x,
          dy = e.clientY - drag.current.y;
        if (Math.abs(dx) + Math.abs(dy) > 4) moved.current = true;
        changeView({
          ...view,
          center: fromScreen(
            { x: size.width / 2 - dx, y: size.height / 2 - dy },
            { ...viewport, center: drag.current.center },
          ),
        });
      }}
      onPointerUp={(e) => {
        drag.current = null;
        setDragging(false);
        if (e.currentTarget.hasPointerCapture(e.pointerId))
          e.currentTarget.releasePointerCapture(e.pointerId);
      }}
      onPointerCancel={() => {
        drag.current = null;
        setDragging(false);
      }}
    >
      <div className="map-space" aria-hidden="true" />
      <div
        className={`map-engine ${engineOn ? "ready" : ""} ${basemap}`}
        ref={engineHost}
        aria-hidden="true"
      />
      {!engineOn && (
      <div
        className={`tile-layer ${basemap}`}
        aria-hidden="true"
        style={{
          transform: `scale(${scale})`,
          transformOrigin: `${size.width / 2}px ${size.height / 2}px`,
        }}
      >
        {tiles.map((t) => (
          <img
            className="map-tile"
            key={`${tileAttempt}/${basemap}/${z}/${t.x}/${t.y}`}
            src={tileTemplate(base, z, t.x, t.y)}
            alt=""
            draggable={false}
            onError={() => setFailed(true)}
            style={{ left: t.left, top: t.top }}
          />
        ))}
        {tiles.map((t) => {
          const url = labelTemplate(base, z, t.x, t.y);
          return url ? (
            <img
              className="map-tile labels"
              key={`label/${z}/${t.x}/${t.y}`}
              src={url}
              alt=""
              draggable={false}
              style={{ left: t.left, top: t.top }}
            />
          ) : null;
        })}
      </div>
      )}
      <div className="map-tint" />
      <div className="pin-layer">
        {home && cam.zoom >= 10 && facesViewer(home, cam.center, cam.zoom) && (() => {
          const centre = point(home);
          const kmPerLng = 111.32 * Math.cos((home.lat * Math.PI) / 180);
          return (
            <span className="home-lens" aria-hidden="true">
              {RINGS.map((km) => {
                const edge = point({ lat: home.lat, lng: home.lng + km / kmPerLng });
                const r = Math.hypot(edge.x - centre.x, edge.y - centre.y);
                return r > 24 && r < Math.max(size.width, size.height) * 1.6 ? (
                  <span key={km} className="home-ring" style={{ left: centre.x, top: centre.y, width: r * 2, height: r * 2 }}>
                    <b>{km} km</b>
                  </span>
                ) : null;
              })}
              <span className="home-marker" style={{ left: centre.x, top: centre.y }}>
                <House size={14} />
              </span>
            </span>
          );
        })()}
        {located && facesViewer(located, cam.center, cam.zoom) && (
          <span className="you-are-here" style={{ left: point(located).x, top: point(located).y }} aria-hidden="true">
            <i />
          </span>
        )}
        {clusters
          .filter(
            (c) =>
              c.x > -80 &&
              c.x < size.width + 80 &&
              c.y > -60 &&
              c.y < size.height + 60,
          )
          .map((cluster, index) => {
            const c = cluster.lead;
            const browseCluster =
              cam.zoom >= 18 ||
              cluster.members.every(
                (m) => m.lat === c.lat && m.lng === c.lng,
              ) ||
              cluster.members.filter((m) => m.locationPrecision === "city")
                .length > 20;
            const active = cluster.members.some(
              (m) => m.id === selected || m.id === hovered,
            );
            const many = cluster.members.length > 1;
            const roles = cluster.members.reduce((n, m) => n + (m.roleCount ?? m.jobs.length), 0);
            const key = `${c.id}:${cluster.members.length}`;
            const open = !!bloom && bloom.key === key;
            if (many)
              return (
                <button
                  key={key}
                  data-cluster-key={key}
                  data-density={roles >= 100 ? 4 : roles >= 40 ? 3 : roles >= 15 ? 2 : 1}
                  className={`company-pin cluster ${active ? "active" : ""} ${open ? "expanded" : ""} ${cluster.members.some((member) => topPicks.includes(member.id)) ? "has-top-pick" : ""}`}
                  style={{ left: cluster.x, top: cluster.y, animationDelay: `${Math.min(index, 10) * 18}ms` }}
                  aria-expanded={open}
                  aria-label={`${cluster.members.length} companies with ${roles} roles near ${c.area}. ${open ? "Hide them" : "Show them"}`}
                  onMouseEnter={() => onHover(c.id)}
                  onMouseLeave={() => onHover(null)}
                  onFocus={() => onHover(c.id)}
                  onBlur={() => onHover(null)}
                  onClick={() => {
                    if (open) {
                      closeBloom();
                      return;
                    }
                    if (engineOn && cam.zoom < GLOBE_ZOOM) {
                      // On the globe a place opens by flying down to it.
                      setSpinning(false);
                      engine.current!.flyTo({ center: [c.lng, c.lat], zoom: toEngineZoom(11.6), duration: reducedMotion.current ? 0 : 2600, curve: 1.4 });
                      sound.play("expand");
                      return;
                    }
                    const lat = cluster.members.reduce((t, m) => t + m.lat, 0) / cluster.members.length;
                    const lng = cluster.members.reduce((t, m) => t + m.lng, 0) / cluster.members.length;
                    setBloom({ key, ids: cluster.members.map((m) => m.id), anchor: { lat, lng }, browse: browseCluster });
                    // Room for the fan on every side: move the cluster into the open part of the map
                    // (above the roles sheet on narrow screens, beside the Explore panel on wide ones).
                    const narrow = size.width < 700;
                    const goal = { x: narrow ? size.width / 2 : size.width >= 1100 ? (size.width + 380) / 2 - 150 : size.width / 2, y: narrow ? size.height * 0.3 : size.height / 2 };
                    if (narrow || Math.abs(cluster.x - goal.x) > size.width / 2 - 200 || cluster.y < 160 || cluster.y > size.height - 160)
                      changeView({ zoom: cam.zoom, center: unpoint({ x: size.width / 2 + (cluster.x - goal.x), y: size.height / 2 + (cluster.y - goal.y) }) });
                    sound.play("expand");
                  }}
                >
                  {pulse && cluster.members.some(fresh) && <span className="pin-pulse" aria-hidden="true" />}
                  <span className="cluster-total">{cluster.members.length}</span>
                  {cluster.members.some((member) => topPicks.includes(member.id)) && (
                    <span className="pin-priority" aria-hidden="true">
                      <Star size={10} fill="currentColor" />
                    </span>
                  )}
                  <span className="pin-name">{roles} roles</span>
                </button>
              );
            return (
              <button
                key={c.id}
                className={`company-pin ${active ? "active" : ""} ${topPicks.includes(c.id) ? "has-top-pick" : ""} ${explored.includes(c.canonicalId ?? c.id) ? "is-explored" : ""} ${badges?.[c.id] ? "has-stage" : ""}`}
                data-precision={c.locationPrecision}
                data-stage={badges?.[c.id]}
                style={{
                  left: cluster.x,
                  top: cluster.y,
                  animationDelay: `${Math.min(index, 10) * 18}ms`,
                }}
                onMouseEnter={() => onHover(c.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(c.id)}
                onBlur={() => onHover(null)}
                onClick={() => onSelect(c)}
                aria-label={`${explored.includes(c.canonicalId ?? c.id) ? "Explored. " : ""}${badges?.[c.id] ? `${badges[c.id]}. ` : ""}Explore ${c.name}, ${c.roleCount ?? c.jobs.length} ${c.jobs.some((j) => j.live) ? (c.locationPrecision === "city" ? "roles, approximate city-wide display position, office unknown" : "roles, approximate office area") : "sample roles, approximate location"}`}
              >
                {(c.id === selected || (pulse && fresh(c))) && (
                  <span className={`pin-pulse ${c.id === selected ? "selected" : ""}`} aria-hidden="true" />
                )}
                <BrandMark company={c} />
                {topPicks.includes(c.id) && (
                  <span className="pin-priority" aria-hidden="true">
                    <Star size={10} fill="currentColor" />
                  </span>
                )}
                <span className="pin-count">{c.roleCount ?? c.jobs.length}</span>
                {badges?.[c.id] && <span className="pin-stage">{badges[c.id]}</span>}
                {home && (
                  <span className="pin-distance">
                    {(() => {
                      const km = distanceKm(home, c);
                      return km < 1 ? `${Math.round((km * 1000) / 50) * 50} m` : `${km.toFixed(km < 10 ? 1 : 0)} km`;
                    })()}
                  </span>
                )}
                {explored.includes(c.canonicalId ?? c.id) && (
                  <span className="pin-explored" aria-hidden="true" />
                )}
                <span className="pin-name">{c.name}</span>
              </button>
            );
          })}
      </div>
      {bloom && bloomMembers.length > 0 && size.width > 0 && (() => {
        const p = point(bloom.anchor);
        const shown = bloomMembers.slice(0, 8);
        const radius = shown.length <= 3 ? 72 : shown.length <= 5 ? 86 : 102;
        const roles = bloomMembers
          .flatMap((m) => m.jobs.map((job) => ({ company: m, job })))
          .sort((a, b) => a.job.days - b.job.days)
          .slice(0, 6);
        const total = bloomMembers.reduce((n, m) => n + (m.roleCount ?? m.jobs.length), 0);
        const cardLeft = p.x + radius + 56 + 300 < size.width ? p.x + radius + 56 : Math.max(12, p.x - radius - 56 - 300);
        const cardTop = Math.min(Math.max(12, p.y - 150), Math.max(12, size.height - 340));
        const choose = (company: Company) => {
          setBloom(null);
          onSelect(company);
        };
        return (
          <>
            <div className="cluster-bloom" style={{ left: p.x, top: p.y }} role="group" aria-label={`${bloomMembers.length} companies in this cluster`}>
              <span className="bloom-ring" aria-hidden="true" style={{ width: radius * 2 + 64, height: radius * 2 + 64 }} />
              {shown.map((m, i) => {
                const angle = -Math.PI / 2 + (i * 2 * Math.PI) / shown.length;
                return (
                  <button
                    key={m.id}
                    className="bloom-pin"
                    style={{ "--x": `${Math.cos(angle) * radius}px`, "--y": `${Math.sin(angle) * radius}px`, "--i": i } as React.CSSProperties}
                    aria-label={`Explore ${m.name}, ${m.roleCount ?? m.jobs.length} roles`}
                    onClick={() => choose(m)}
                  >
                    <BrandMark company={m} />
                    <span className="bloom-name">{m.name}</span>
                  </button>
                );
              })}
            </div>
            {createPortal(
            // Above the side panels, so the roles are never hidden behind the Explore list.
            <section className="cluster-card" style={{ left: (host.current?.getBoundingClientRect().left ?? 0) + cardLeft, top: (host.current?.getBoundingClientRect().top ?? 0) + cardTop }} aria-label="Roles in this cluster">
              <header>
                <div>
                  <strong>{bloomMembers.length} companies</strong>
                  <span>{total} roles near {bloomMembers[0]!.area}</span>
                </div>
                <IconButton aria-label="Close cluster" size="small" onClick={() => closeBloom()}>
                  <X size={18} />
                </IconButton>
              </header>
              <ul>
                {roles.map(({ company, job }) => (
                  <li key={job.id}>
                    <button onClick={() => choose(company)}>
                      <BrandMark company={company} small />
                      <span>
                        <strong>{job.title}</strong>
                        <span>
                          {company.name} · {salaryLabel(job, company.city)}
                        </span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
              <footer>
                {bloomMembers.length > shown.length || bloom.browse ? (
                  <Button
                    size="small"
                    onClick={() => {
                      setBloom(null);
                      setClusterQuery("");
                      setClusterLimit(40);
                      setCoincident(bloomMembers);
                    }}
                  >
                    See all {bloomMembers.length} companies
                  </Button>
                ) : null}
                {!bloom.browse && (
                  <Button
                    size="small"
                    onClick={() => {
                      setBloom(null);
                      changeView({ center: bloom.anchor, zoom: Math.min(18, view.zoom + 1.6) });
                    }}
                  >
                    Zoom in here
                  </Button>
                )}
              </footer>
            </section>,
            document.body)}
          </>
        );
      })()}
      <button
        className={`search-area ${areaChanged ? "visible" : ""}`}
        onClick={onSearchArea}
      >
        Search this area
      </button>
      {failed && (
        <div className="tile-error" role="status">
          Some map tiles could not load.{" "}
          <button
            onClick={() => {
              setFailed(false);
              setTileAttempt((n) => n + 1);
              onReset();
            }}
          >
            Try again
          </button>
        </div>
      )}
      <div className="map-controls">
        <Tooltip title="Map layers" placement="left">
          <IconButton
            aria-label="Map layers"
            onClick={(e) => setLayerAnchor(e.currentTarget)}
          >
            <Layers size={19} />
          </IconButton>
        </Tooltip>
        <div className="zoom-buttons">
          <IconButton
            aria-label="Zoom in"
            onClick={() => zoomAround(cam.zoom + 0.6)}
          >
            <Plus size={20} />
          </IconButton>
          <IconButton
            aria-label="Zoom out"
            onClick={() => zoomAround(cam.zoom - 0.6)}
          >
            <Minus size={20} />
          </IconButton>
        </div>
        {engineOn && (
          <div className="zoom-buttons map-tool-group">
            <Tooltip title={spinning ? "Stop turning the globe" : "Turn the globe"} placement="left">
              <IconButton
                aria-label="Turn the globe"
                aria-pressed={spinning}
                className={spinning ? "on" : ""}
                onClick={() => {
                  setSpinning((v) => !v);
                  sound.play("toggle");
                }}
              >
                <Globe size={19} />
              </IconButton>
            </Tooltip>
            <Tooltip title={pulse ? "Hide the hiring pulse" : "Show the hiring pulse"} placement="left">
              <IconButton
                aria-label="Hiring pulse for roles posted in the last three days"
                aria-pressed={pulse}
                className={pulse ? "on" : ""}
                onClick={() => {
                  setPulse((v) => !v);
                  sound.play("toggle");
                }}
              >
                <Radio size={19} />
              </IconButton>
            </Tooltip>
            <Tooltip title={tilted ? "Flat map" : "3D buildings"} placement="left">
              <IconButton
                aria-label="3D buildings"
                aria-pressed={tilted}
                className={tilted ? "on" : ""}
                onClick={() => {
                  setSpinning(false);
                  setTilted((v) => !v);
                  sound.play("toggle");
                }}
              >
                <Box size={19} />
              </IconButton>
            </Tooltip>
          </div>
        )}
        <div className="zoom-buttons map-tool-group">
          <Tooltip title={savedHere ? "Saved as your start view. Select to clear" : "Save this view as your start"} placement="left">
            <IconButton
              aria-label={savedHere ? "Clear saved start view" : "Save this view as your start"}
              aria-pressed={savedHere}
              className={savedHere ? "on" : ""}
              onClick={() => {
                const next = savedHere ? null : currentView;
                if (!writeSavedView(next)) {
                  setMapNotice("This browser could not save your view.");
                  return;
                }
                setSavedView(next);
                setMapNotice(next ? "Saved. The map opens here next time." : "Saved view cleared. The map opens on the city.");
                sound.play(next ? "save" : "remove");
              }}
            >
              <MapPin size={19} fill={savedHere ? "currentColor" : "none"} />
            </IconButton>
          </Tooltip>
          <Tooltip title="Show my location" placement="left">
            <IconButton
              aria-label="Show my location"
              onClick={() => {
                if (!navigator.geolocation) {
                  setMapNotice("Location is not available in this browser.");
                  return;
                }
                setMapNotice("Finding your location...");
                navigator.geolocation.getCurrentPosition(
                  (pos) => {
                    const here = { lat: pos.coords.latitude, lng: pos.coords.longitude };
                    setLocated(here);
                    setSpinning(false);
                    setMapNotice("Showing your location.");
                    if (engine.current) engine.current.flyTo({ center: [here.lng, here.lat], zoom: toEngineZoom(14), duration: reducedMotion.current ? 0 : 2200 });
                    else changeView({ center: here, zoom: 14 });
                  },
                  () => setMapNotice("Location permission was not given."),
                  { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
                );
              }}
            >
              <Crosshair size={19} />
            </IconButton>
          </Tooltip>
          {onHomeChange && (
            <Tooltip title={home ? "Clear home. Distances are hidden" : "Set home here: distance rings and distances to every company"} placement="left">
              <IconButton
                aria-label={home ? "Clear home" : "Set home at the centre of the map"}
                aria-pressed={!!home}
                className={home ? "on" : ""}
                onClick={() => {
                  if (home) {
                    onHomeChange(null);
                    setMapNotice("Home cleared.");
                    sound.play("remove");
                    return;
                  }
                  const here = located ?? cam.center;
                  onHomeChange({ lat: here.lat, lng: here.lng });
                  setMapNotice(located ? "Home set at your location." : "Home set at the centre of the map. Rings show 1, 2 and 5 km.");
                  sound.play("save");
                }}
              >
                <House size={19} />
              </IconButton>
            </Tooltip>
          )}
          <Tooltip title={savedView ? "Go to your saved view" : "Reset to city"} placement="left">
            <IconButton aria-label={savedView ? "Go to your saved view" : "Reset to city"} onClick={() => { setSpinning(false); onReset(); }}>
              <LocateFixed size={19} />
            </IconButton>
          </Tooltip>
        </div>
      </div>
      <p className={`map-notice ${mapNotice ? "visible" : ""}`} role="status">
        {mapNotice}
      </p>
      <div className="map-legend">
        <span className="legend-dot" />{" "}
        {backendConfigured ? "Companies hiring" : "Companies with sample roles"}{" "}
        <span className="legend-divider" /> <span className="legend-ring" />{" "}
        {companies.some((c) => c.locationPrecision === "city")
          ? "City-wide pins spread for browsing"
          : "Approximate locations"}
      </div>
      <div className="map-attribution">
        {engineOn ? (
          basemap === "satellite" ? (
            "Imagery © Esri, Maxar, Earthstar Geographics"
          ) : (
            <>
              <a href="https://openfreemap.org" target="_blank" rel="noreferrer">
                OpenFreeMap
              </a>{" "}
              ©{" "}
              <a href="https://www.openmaptiles.org" target="_blank" rel="noreferrer">
                OpenMapTiles
              </a>{" "}
              ·{" "}
              <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                OpenStreetMap
              </a>
            </>
          )
        ) : (
          <>
            Tiles ©{" "}
            {base.attribution.includes("OpenStreetMap") ? (
              <>
                <a href="https://www.esri.com" target="_blank" rel="noreferrer">
                  Esri
                </a>
                , HERE, Garmin ·{" "}
                <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
                  OpenStreetMap
                </a>
              </>
            ) : (
              base.attribution
            )}
          </>
        )}
      </div>
      <Dialog
        open={coincident.length > 0}
        onClose={() => setCoincident([])}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle className="dialog-title">
          Companies hiring here
          <IconButton
            aria-label="Close companies"
            onClick={() => setCoincident([])}
          >
            <X size={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <p>
            These roles share a hiring location. Office addresses have not been
            verified.
          </p>
          <label className="cluster-search">
            Find a company
            <input
              type="search"
              value={clusterQuery}
              placeholder="Company name"
              onChange={(e) => {
                setClusterQuery(e.target.value);
                setClusterLimit(40);
              }}
            />
          </label>
          <p role="status">{clusterCompanies.length} company locations</p>
          <div className="cluster-company-list">
            {clusterCompanies.slice(0, clusterLimit).map((c) => (
              <Button
                key={c.id}
                onClick={() => {
                  setCoincident([]);
                  onSelect(c);
                }}
                variant="outlined"
              >
                <BrandMark company={c} />
                <span>
                  {c.name} · {c.roleCount ?? c.jobs.length} roles
                </span>
              </Button>
            ))}
          </div>
          {clusterCompanies.length > clusterLimit && (
            <Button onClick={() => setClusterLimit((n) => n + 40)}>
              Load more companies
            </Button>
          )}
        </DialogContent>
      </Dialog>
      <Menu
        anchorEl={layerAnchor}
        open={!!layerAnchor}
        onClose={() => setLayerAnchor(null)}
      >
        {(["clean", "detailed", "satellite"] as BasemapId[]).map((id) => (
          <MenuItem
            key={id}
            selected={basemap === id}
            onClick={() => {
              setBasemap(id);
              setFailed(false);
              setLayerAnchor(null);
            }}
          >
            {id === "clean"
              ? "Light map"
              : id === "detailed"
                ? "Street map"
                : "Satellite"}
          </MenuItem>
        ))}
      </Menu>
    </div>
  );
}
