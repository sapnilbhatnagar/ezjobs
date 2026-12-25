import { useMemo, useState } from "react";
import { Dialog, IconButton } from "@mui/material";
import { Building2, Crosshair, House, MapPin, Route, Target, X } from "lucide-react";
import type { Company } from "../data/companies";
import { neighbourhoods } from "../data/neighbourhoods";
import { canMeasureDistance } from "../lib/catalogueTypes";
import { distanceKm, type LngLat } from "../lib/geo/mercator";
import type { TraverseOrder } from "../lib/useExplored";

export type StartKind = "location" | "home" | "centre" | "area" | "pick";
export interface TraversePlan {
  start: LngLat;
  startLabel: string;
  order: TraverseOrder;
  radiusKm: number | null;
  skipExplored: boolean;
}

/** Where should a traverse begin, and how should it walk? Asked once, remembered for next time. */
export default function TraverseSetup({
  open,
  city,
  centre,
  home,
  companies,
  explored,
  picked,
  onPick,
  onStart,
  onClose,
}: {
  open: boolean;
  city: string;
  centre: LngLat;
  home: LngLat | null;
  companies: Company[];
  explored: string[];
  picked: LngLat | null;
  onPick: () => void;
  onStart: (plan: TraversePlan) => void;
  onClose: () => void;
}) {
  const areas = neighbourhoods[city] ?? [];
  const [kind, setKind] = useState<StartKind>(picked ? "pick" : home ? "home" : "centre");
  const [area, setArea] = useState(areas[0]?.name ?? "");
  const [order, setOrder] = useState<TraverseOrder>("nearest");
  const [radiusKm, setRadiusKm] = useState<number | null>(null);
  const [skipExplored, setSkipExplored] = useState(true);
  const [locating, setLocating] = useState("");
  const [located, setLocated] = useState<LngLat | null>(null);

  const start: LngLat | null =
    kind === "home"
      ? home
      : kind === "centre"
        ? centre
        : kind === "pick"
          ? picked
          : kind === "location"
            ? located
            : (areas.find((a) => a.name === area) ?? null);
  const startLabel =
    kind === "home"
      ? "home"
      : kind === "centre"
        ? "the centre of the map"
        : kind === "pick"
          ? "the point you picked"
          : kind === "location"
            ? "where you are"
            : area;
  const count = useMemo(() => {
    if (!start) return 0;
    const seen = new Set(explored);
    return companies.filter(
      (c) =>
        (!skipExplored || !seen.has(c.canonicalId ?? c.id)) &&
        (!radiusKm || (canMeasureDistance(c) && distanceKm(start, c) <= radiusKm)),
    ).length;
  }, [start?.lat, start?.lng, companies, explored, skipExplored, radiusKm]);

  function locate() {
    setKind("location");
    if (located) return;
    if (!navigator.geolocation) {
      setLocating("Location is not available in this browser.");
      return;
    }
    setLocating("Finding you...");
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setLocated({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocating("");
      },
      () => setLocating("Location permission was not given. Choose another start."),
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  const choice = (value: StartKind, label: string, Icon: typeof MapPin, hint: string, onClick?: () => void, disabled = false) => (
    <button
      type="button"
      className="traverse-choice"
      role="radio"
      aria-checked={kind === value}
      disabled={disabled}
      onClick={onClick ?? (() => setKind(value))}
    >
      <span className="traverse-choice-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <span>
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
    </button>
  );

  return (
    <Dialog open={open} onClose={onClose} className="traverse-dialog" aria-labelledby="traverse-title" maxWidth={false}>
      <IconButton className="traverse-close" aria-label="Close" onClick={onClose}>
        <X size={18} />
      </IconButton>
      <div className="traverse-body">
        <span className="traverse-badge" aria-hidden="true">
          <Route size={20} />
        </span>
        <h2 id="traverse-title">Where should we start?</h2>
        <p>Traverse visits every company one by one and remembers where you have been, so you never walk the same streets twice.</p>
        <div className="traverse-choices" role="radiogroup" aria-label="Starting point">
          {choice("location", "Where I am", Crosshair, locating || (located ? "Located" : "Uses your location once"), locate)}
          {choice("home", "Home", House, home ? "Your saved home point" : "Set home on the map first", undefined, !home)}
          {choice("centre", "Centre of the map", MapPin, "Wherever the map is now")}
          {choice("pick", "Pick a point", Target, picked ? "Point chosen" : "Tap anywhere on the map", () => {
            setKind("pick");
            onPick();
          })}
          {areas.length > 0 &&
            choice("area", "A neighbourhood", Building2, kind === "area" ? area : "Shoreditch, Soho, King's Cross...")}
        </div>
        {kind === "area" && (
          <div className="traverse-areas" role="radiogroup" aria-label="Neighbourhood">
            {areas.map((a) => (
              <button key={a.name} type="button" role="radio" aria-checked={area === a.name} onClick={() => setArea(a.name)}>
                {a.name}
              </button>
            ))}
          </div>
        )}
        <div className="traverse-options">
          <div role="radiogroup" aria-label="Order">
            <span>Order</span>
            {(
              [
                ["nearest", "Nearest first"],
                ["roles", "Most roles"],
                ["newest", "Newest roles"],
              ] as const
            ).map(([value, label]) => (
              <button key={value} type="button" role="radio" aria-checked={order === value} onClick={() => setOrder(value)}>
                {label}
              </button>
            ))}
          </div>
          <div role="radiogroup" aria-label="Range">
            <span>Range</span>
            {([null, 2, 5, 10] as const).map((km) => (
              <button key={String(km)} type="button" role="radio" aria-checked={radiusKm === km} onClick={() => setRadiusKm(km)}>
                {km ? `${km} km` : "Anywhere"}
              </button>
            ))}
          </div>
          <label className="traverse-skip">
            <input type="checkbox" checked={skipExplored} onChange={(e) => setSkipExplored(e.target.checked)} />
            Skip companies I have explored
          </label>
        </div>
        <button
          type="button"
          className="traverse-start"
          disabled={!start || !count}
          onClick={() => start && onStart({ start, startLabel, order, radiusKm, skipExplored })}
        >
          {!start
            ? kind === "pick"
              ? "Pick a point on the map"
              : "Choose a start"
            : count
              ? `Start from ${startLabel} · ${count} ${count === 1 ? "company" : "companies"}`
              : "Nothing left to explore here"}
        </button>
      </div>
    </Dialog>
  );
}
