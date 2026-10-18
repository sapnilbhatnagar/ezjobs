import { backendConfigured } from "../lib/backend";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Layers, LocateFixed, Minus, Plus, Star, X } from "lucide-react";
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
  type LngLat,
  type Viewport,
  type Bounds,
} from "../lib/geo/mercator";
import { clusterByPixel } from "../lib/geo/cluster";
import {
  basemapFor,
  tileTemplate,
  labelTemplate,
  type BasemapId,
} from "../lib/geo/basemaps";
import { type Company } from "../data/companies";
import BrandMark from "./BrandMark";
export interface MapView {
  center: LngLat;
  zoom: number;
}
interface Props {
  companies: Company[];
  topPicks: string[];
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
}
// Tile rendering and pointer-anchored pan/zoom adapted from NextMove's MapCanvas.
// Geography and clustering are the original pure modules. App-specific server
// dependencies and dark-theme UI have deliberately not been brought across.
export default function MapCanvas({
  companies,
  topPicks,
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
}: Props) {
  const host = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [dragging, setDragging] = useState(false);
  const [basemap, setBasemap] = useState<BasemapId>("clean");
  const [layerAnchor, setLayerAnchor] = useState<HTMLElement | null>(null);
  const [coincident, setCoincident] = useState<Company[]>([]);
  const [clusterQuery, setClusterQuery] = useState("");
  const [clusterLimit, setClusterLimit] = useState(40);
  const clusterCompanies = coincident.filter((c) =>
    c.name.toLocaleLowerCase().includes(clusterQuery.toLocaleLowerCase()),
  );
  const [failed, setFailed] = useState(false);
  const [tileAttempt, setTileAttempt] = useState(0);
  const drag = useRef<{ x: number; y: number; center: LngLat } | null>(null);
  const moved = useRef(false);
  const viewport: Viewport = { ...view, ...size };
  const base = basemapFor(basemap);
  useLayoutEffect(() => {
    const el = host.current!;
    const measure = () =>
      setSize({ width: el.clientWidth, height: el.clientHeight });
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  useEffect(() => {
    if (size.width) onBounds(viewportBounds({ ...view, ...size }));
  }, [view, size, onBounds]);
  function changeView(v: MapView) {
    onViewChange({
      center: {
        lat: clampLatitude(v.center.lat),
        lng: ((((v.center.lng + 180) % 360) + 360) % 360) - 180,
      },
      zoom: Math.max(9, Math.min(18, v.zoom)),
    });
  }
  function zoomAround(z: number, x = size.width / 2, y = size.height / 2) {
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
  const clusters = clusterByPixel(
    ordered.map((item) => ({ item, ...toScreen(item, viewport) })),
    view.zoom >= 17 ? 0 : view.zoom >= 13 ? 34 : 49,
  );
  return (
    <div
      className={`map-canvas ${dragging ? "dragging" : ""}`}
      data-overview={view.zoom < 14.5}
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
          zoomAround(view.zoom + 0.5);
        } else if (e.key === "-") {
          e.preventDefault();
          zoomAround(view.zoom - 0.5);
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
          (e.target as HTMLElement).closest("button,a")
        )
          return;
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
      <div className="map-tint" />
      <div className="pin-layer">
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
              view.zoom >= 18 ||
              cluster.members.every(
                (m) => m.lat === c.lat && m.lng === c.lng,
              ) ||
              cluster.members.filter((m) => m.locationPrecision === "city")
                .length > 20;
            const active = cluster.members.some(
              (m) => m.id === selected || m.id === hovered,
            );
            return (
              <button
                key={c.id}
                className={`company-pin ${active ? "active" : ""} ${cluster.members.length > 1 ? "cluster" : ""} ${cluster.members.some((member) => topPicks.includes(member.id)) ? "has-top-pick" : ""}`}
                data-precision={c.locationPrecision}
                style={{
                  left: cluster.x,
                  top: cluster.y,
                  animationDelay: `${Math.min(index, 10) * 18}ms`,
                }}
                onMouseEnter={() => onHover(c.id)}
                onMouseLeave={() => onHover(null)}
                onFocus={() => onHover(c.id)}
                onBlur={() => onHover(null)}
                onClick={() => {
                  if (cluster.members.length > 1 && browseCluster) {
                    setClusterQuery("");
                    setClusterLimit(40);
                    setCoincident(cluster.members);
                  } else if (cluster.members.length > 1) {
                    changeView({
                      center: { lat: c.lat, lng: c.lng },
                      zoom: Math.min(18, view.zoom + 1.3),
                    });
                  } else onSelect(c);
                }}
                aria-label={
                  cluster.members.length > 1
                    ? browseCluster
                      ? `Browse ${cluster.members.length} company locations in ${c.area}`
                      : `Zoom into ${cluster.members.length} companies near ${c.area}`
                    : `Explore ${c.name}, ${c.roleCount ?? c.jobs.length} ${c.jobs.some((j) => j.live) ? (c.locationPrecision === "city" ? "roles, approximate city-wide display position, office unknown" : "roles, approximate office area") : "sample roles, approximate location"}`
                }
              >
                <BrandMark company={c} />
                {cluster.members.some((member) =>
                  topPicks.includes(member.id),
                ) && (
                  <span className="pin-priority" aria-hidden="true">
                    <Star size={10} fill="currentColor" />
                  </span>
                )}
                <span className="pin-count">
                  {cluster.members.length > 1
                    ? `+${cluster.members.length - 1}`
                    : (c.roleCount ?? c.jobs.length)}
                </span>
                <span className="pin-name">
                  {cluster.members.length > 1
                    ? `${cluster.members.length} companies`
                    : c.name}
                </span>
              </button>
            );
          })}
      </div>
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
            onClick={() => zoomAround(view.zoom + 0.6)}
          >
            <Plus size={20} />
          </IconButton>
          <IconButton
            aria-label="Zoom out"
            onClick={() => zoomAround(view.zoom - 0.6)}
          >
            <Minus size={20} />
          </IconButton>
        </div>
        <Tooltip title="Reset to city" placement="left">
          <IconButton aria-label="Reset to city" onClick={onReset}>
            <LocateFixed size={19} />
          </IconButton>
        </Tooltip>
      </div>
      <div className="map-legend">
        <span className="legend-dot" />{" "}
        {backendConfigured ? "Companies hiring" : "Companies with sample roles"}{" "}
        <span className="legend-divider" /> <span className="legend-ring" />{" "}
        {companies.some((c) => c.locationPrecision === "city")
          ? "City-wide pins spread for browsing"
          : "Approximate locations"}
      </div>
      <div className="map-attribution">
        Tiles ©{" "}
        {base.attribution.includes("OpenStreetMap") ? (
          <>
            <a href="https://www.esri.com" target="_blank" rel="noreferrer">
              Esri
            </a>
            , HERE, Garmin ·{" "}
            <a
              href="https://www.openstreetmap.org/copyright"
              target="_blank"
              rel="noreferrer"
            >
              OpenStreetMap
            </a>
          </>
        ) : (
          base.attribution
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
