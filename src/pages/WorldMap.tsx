import { useEffect, useMemo, useRef, useState } from "react";
import { ThemeProvider } from "@mui/material";
import { Globe2, PanelLeft, Search } from "lucide-react";
import { LngLatBounds, Map as Atlas, NavigationControl } from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import Brand from "../components/Brand";
import ProductControls from "../components/ProductControls";
import { AppLink } from "../lib/navigation";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import { useGeographies } from "../lib/useCatalogue";
import { POSITRON_STYLE } from "../lib/geo/daylight";
import { visibleCities, pinLayout } from "../lib/cityAtlas";
import "../joblist.css";
import "./worldMap.css";

const format = (value = 0) => value.toLocaleString("en-GB");
const illustrations = new Set([
  "london",
  "manchester",
  "paris",
  "singapore",
  "tokyo",
  "sydney",
]);
export default function WorldMap() {
  const appearance = useWorkspaceAppearance();
  const { cities, loaded, error } = useGeographies();
  const [resetKey, setResetKey] = useState(0);
  const [query, setQuery] = useState("");
  const [country, setCountry] = useState("");
  const [order, setOrder] = useState<"roles" | "companies">("roles");
  const [collapsed, setCollapsed] = useState(false);
  const [focus, setFocus] = useState("");
  const [failed, setFailed] = useState(false);
  const [map, setMap] = useState<Atlas>();
  const host = useRef<HTMLDivElement>(null);
  const pins = useRef<HTMLDivElement>(null);
  const matches = useMemo(
    () => visibleCities(cities, query, country, order),
    [cities, query, country, order],
  );
  const countryCount = new Set(matches.map((c) => c.country_code)).size;
  const countries = [
    ...new Map(
      cities.filter((c) => c.roles).map((c) => [c.country_code, c.country]),
    ),
  ].sort((a, b) => a[1].localeCompare(b[1]));
  useEffect(() => {
    let atlas: Atlas;
    try {
      atlas = new Atlas({
        container: host.current!,
        style: POSITRON_STYLE,
        center: [10, 27],
        zoom: 1,
        renderWorldCopies: false,
        maxZoom: 9,
        dragRotate: false,
        pitchWithRotate: false,
        maxPitch: 0,
      });
    } catch {
      setFailed(true);
      return;
    }
    atlas.addControl(
      new NavigationControl({ showCompass: false }),
      "bottom-right",
    );
    const timer = window.setTimeout(() => {
      if (!atlas.isStyleLoaded()) setFailed(true);
    }, 12000);
    atlas.once("load", () => {
      clearTimeout(timer);
      setFailed(false);
    });
    const resize = new ResizeObserver(() => atlas.resize());
    resize.observe(host.current!);
    setMap(atlas);
    return () => {
      clearTimeout(timer);
      resize.disconnect();
      atlas.remove();
    };
  }, []);
  useEffect(() => {
    if (!map || !matches.length) return;
    const bounds = new LngLatBounds();
    matches.forEach((c) => bounds.extend([c.lng, c.lat]));
    map.fitBounds(bounds, {
      padding: { top: 95, bottom: 65, left: 82, right: 82 },
      maxZoom: 6,
      duration: 0,
    });
    const draw = () => {
      if (!pins.current) return;
      const points = matches.map((c) => map.project([c.lng, c.lat]));
      const kinds = pinLayout(
        points,
        map.getContainer().clientWidth,
        map.getContainer().clientHeight,
      );
      Array.from(pins.current.children).forEach((item, i) => {
        const el = item as HTMLElement;
        const point = points[i];
        if (!point) return;
        el.dataset.kind = kinds[i];
        el.style.transform = `translate(${Math.round(point.x)}px,${Math.round(point.y)}px) translate(-50%,-50%)`;
      });
    };
    draw();
    map.on("move", draw);
    return () => {
      map.off("move", draw);
    };
  }, [map, matches, resetKey]);
  const reset = () => {
    setQuery("");
    setCountry("");
    setCollapsed(false);
    setResetKey((v) => v + 1);
  };
  return (
    <ThemeProvider theme={appearance.theme}>
      <div className="jl atlas" style={appearance.style}>
        <header className="jl-top">
          <div className="product-brand">
            <Brand />
          </div>
          <ProductControls
            current="map"
            palette={appearance.paletteId}
            onPalette={appearance.choosePalette}
          />
        </header>
        <main className="atlas-layout">
          <aside hidden={collapsed} aria-label="Cities">
            <div className="atlas-intro">
              <h1>
                Job <em>map</em>
              </h1>
              <p aria-live="polite">
                {!loaded
                  ? "Loading cities…"
                  : error ||
                    `${matches.length} ${matches.length === 1 ? "city" : "cities"} · ${countryCount} ${countryCount === 1 ? "country" : "countries"}`}
              </p>
              <label>
                <Search size={17} />
                <input
                  type="search"
                  aria-label="Search cities and countries"
                  placeholder="City or country"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <div className="atlas-selects">
                <select
                  aria-label="Country"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                >
                  <option value="">Worldwide</option>
                  {countries.map(([id, name]) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </select>
                <select
                  aria-label="Order cities by"
                  value={order}
                  onChange={(e) =>
                    setOrder(e.target.value === "roles" ? "roles" : "companies")
                  }
                >
                  <option value="roles">Most jobs</option>
                  <option value="companies">Most employers</option>
                </select>
              </div>
            </div>
            <div className="atlas-list" key={query + country + order}>
              {matches.map((c) => (
                <AppLink
                  href={`/map?city=${c.id}`}
                  key={c.id}
                  data-active={focus === c.id}
                  onMouseEnter={() => setFocus(c.id)}
                  onMouseLeave={() => setFocus("")}
                  onFocus={() => setFocus(c.id)}
                  onBlur={() => setFocus("")}
                >
                  {illustrations.has(c.id) ? (
                    <img src={`/media/${c.id}-day.svg`} alt="" />
                  ) : (
                    <b aria-hidden="true">{c.country_code}</b>
                  )}
                  <span>
                    <small>{c.country}</small>
                    <strong>{c.label}</strong>
                    {format(c.roles)} jobs · {format(c.companies)} employers
                  </span>
                </AppLink>
              ))}
              {loaded &&
                !matches.length &&
                (error ? (
                  <AppLink href="/map?city=london">Open London map</AppLink>
                ) : (
                  <button onClick={reset}>
                    No cities found. Reset filters
                  </button>
                ))}
            </div>
          </aside>
          <section className="atlas-view" aria-label="Worldwide job map">
            <div ref={host} className="atlas-host" />
            <div className="atlas-pins" ref={pins}>
              {matches.map((c) => (
                <AppLink
                  key={c.id}
                  href={`/map?city=${c.id}`}
                  tabIndex={collapsed ? 0 : -1}
                  data-active={focus === c.id}
                  onMouseEnter={() => setFocus(c.id)}
                  onMouseLeave={() => setFocus("")}
                  onFocus={() => setFocus(c.id)}
                  onBlur={() => setFocus("")}
                  aria-label={`${c.label}, ${format(c.roles)} jobs`}
                >
                  <strong>{c.label}</strong>
                  <span>
                    {order === "roles"
                      ? format(c.roles) + " jobs"
                      : format(c.companies) + " employers"}
                  </span>
                </AppLink>
              ))}
            </div>
            <div className="atlas-tools">
              <button
                aria-label={collapsed ? "Show cities" : "Hide cities"}
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                <PanelLeft size={18} />
              </button>
              <button onClick={reset}>
                <Globe2 size={17} /> Worldwide
              </button>
            </div>
            {failed && (
              <p role="status">Map unavailable. Choose a city from the list.</p>
            )}
          </section>
        </main>
      </div>
    </ThemeProvider>
  );
}
