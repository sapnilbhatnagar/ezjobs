import { publicRead } from "../lib/publicRead";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ThemeProvider } from "@mui/material";
import { Globe2, PanelLeft, Search, SlidersHorizontal, X } from "lucide-react";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import ProductControls from "../components/ProductControls";
import { AppLink, navigate } from "../lib/navigation";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import { useCatalogue } from "../lib/useCatalogue";
import {
  aggregate,
  emptyFilters,
  type AtlasData,
  type City,
  type Filters,
  type Firm,
} from "../lib/atlasData";
import { countryMatch, mapHref, placeKey, visibleCities } from "../lib/cityAtlas";
import {
  DEFAULT_POSTED,
  POSTED_WINDOWS,
  parsePosted,
  postedParam,
  type PostedWindow,
} from "../../shared/postingWindows";
import { jobDepartment } from "../../shared/jobTeams";
import { placeName } from "../../shared/placeName";
import "../joblist.css";
import "./worldMap.css";
import { project, TILE_SIZE } from "../lib/geo/mercator";
import world from "../lib/geo/world.webp";

// Keep the city list and all filters usable even without WebGL or a map download.
const MarketCanvas = lazy(() =>
  import("./MarketCanvas").catch(() => ({
    default: () => (
      <p role="status">
        Map unavailable. Browse the list or <a href={location.href}>reload</a>.
      </p>
    ),
  })),
);

function flag(code: string) {
  return [...code]
    .map((c) => String.fromCodePoint(127397 + c.charCodeAt(0)))
    .join("");
}
const format = (n: number) => n.toLocaleString("en-GB");
const jobs = (n: number) => format(n) + (n === 1 ? " job" : " jobs");
const companies = (n: number) =>
  format(n) + (n === 1 ? " employer" : " employers");
const blank: AtlasData = { cities: [], firms: [], points: [], groups: [] };
const photos =
  "berlin london new-york paris san-francisco singapore sydney tokyo toronto".split(
    " ",
  );
function photo(id: string) {
  return photos.includes(id)
    ? { backgroundImage: "url(/markets/" + id + ".webp)" }
    : {};
}
function Details({
  firm,
  scope,
  filters,
  posted,
  close,
  city,
}: {
  firm: Firm;
  scope: string;
  filters: Filters;
  posted: PostedWindow;
  close: () => void;
  city?: City;
}) {
  const { team, workplace, country } = filters;
  const label =
    city?.label ||
    (country
      ? new Intl.DisplayNames("en", { type: "region" }).of(country)
      : "Worldwide");
  const roles = useCatalogue(
    { company: firm.id, city: scope, team, workplace, posted_days: posted, limit: 20 },
    true,
    0,
  );
  return (
    <section className="atlas-card atlas-detail" aria-label={firm.name}>
      <button
        autoFocus
        className="atlas-close"
        aria-label="Close employer"
        onClick={close}
      >
        <X size={16} />
      </button>
      <BrandMark company={firm} />
      <h2>{firm.name}</h2>
      <small>
        {label} ·{" "}
        {roles.error && !roles.items.length
          ? "Jobs unavailable"
          : roles.loading && !roles.items.length
            ? "Loading jobs"
            : jobs(roles.total)}
      </small>
      {roles.items.map((j) => (
        <AppLink
          className="atlas-row"
          key={j.id}
          href={"/job/" + encodeURIComponent(j.id)}
        >
          <span>
            {j.title}
            <small>
              {j.workplace} ·{" "}
              {j.location_scope === "country"
                ? "Country-wide"
                : city?.label || placeName(j.location_label ?? "") || j.team}
            </small>
          </span>
        </AppLink>
      ))}
      {roles.error || roles.moreError ? (
        <button onClick={roles.retry}>Retry jobs</button>
      ) : (
        roles.hasMore && (
          <button disabled={roles.loading} onClick={roles.loadMore}>
            More jobs
          </button>
        )
      )}
    </section>
  );
}
export default function WorldMap() {
  const appearance = useWorkspaceAppearance();
  const [data, setData] = useState(blank),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const params = new URLSearchParams(location.search);
  const market = params.get("market") || "";
  const posted = parsePosted(params.get("posted"));
  const dateLabel = POSTED_WINDOWS.find((option) => option.days === posted)!.label;
  const [filters, setFilters] = useState({
      ...emptyFilters,
      country: /^[A-Z]{2}$/.test(market) ? market : "",
    }),
    [panel, setPanel] = useState(false),
    [hiring, setHiring] = useState(false),
    [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState(""),
    [hover, setHover] = useState(""),
    [selected, setSelected] = useState(""),
    [limit, setLimit] = useState(25),
    [reset, setReset] = useState(0);
  const [order, setOrder] = useState<"roles" | "companies">("roles");
  const origin = useRef<HTMLElement | null>(null);
  function closePanel() {
    setPanel(false);
    setSelected("");
    if (origin.current?.isConnected)
      origin.current.focus({ preventScroll: true });
    else
      document.querySelector<HTMLInputElement>(".atlas-tools input")?.focus();
    origin.current = null;
  }
  const focus = params.get("focus");
  const city = data.cities.find((c) => c.id === focus);
  useEffect(() => {
    const ac = new AbortController();
    setError(false);
    publicRead("atlas=1", ac.signal)
      .then((r) => r.json())
      .then((a) => {
        if (!Array.isArray(a?.groups) || !Array.isArray(a.firms) || !Array.isArray(a.cities)) throw Error();
        setData({ ...a, points: a.points ?? [] });
      })
      .catch(() => {
        if (!ac.signal.aborted) setError(true);
      });
    return () => ac.abort();
  }, [retry]);
  useEffect(() => {
    setSelected("");
    setPanel(false);
    setQuery("");
    setHover("");
    setHiring(false);
    setLimit(25);
    setCollapsed(false);
    if (city)
      setFilters((f) =>
        f.country && f.country !== city.country_code
          ? { ...f, country: "" }
          : f,
      );
  }, [city]);
  useEffect(() => {
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape" && (panel || selected)) closePanel();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel, selected]);
  const { markets, employers, points, total, broadCount, activeCountries } =
    useMemo(
      () => aggregate(data, filters, city?.id || "", posted),
      [data, filters, city, posted],
    );
  const countries = useMemo(() => {
    const labels = new Map(data.cities.map((c) => [c.country_code, c.country]));
    const names = new Intl.DisplayNames("en", { type: "region" });
    for (const group of data.groups)
      for (const id of group[4]) {
        if (!/^country:[A-Z]{2}$/.test(id)) continue;
        const code = id.slice(8);
        if (!labels.has(code)) labels.set(code, names.of(code) ?? code);
      }
    return labels;
  }, [data]);
  useEffect(() => {
    if (data === blank || city) return;
    const country = countries.has(market) ? market : "";
    setFilters((f) => (f.country === country ? f : { ...f, country }));
    setHiring(!!country);
    setQuery("");
    setSelected("");
  }, [market, data, countries, city]);
  const showFirms = !!city || hiring;
  const searchPlaces = showFirms ? "" : query;
  const term = placeKey(searchPlaces);
  const countryResults = !term
    ? []
    : [...countries].filter(
        ([code, name]) =>
          countryMatch(code, name, term) &&
          (!filters.country || filters.country === code),
      );
  const matches = useMemo(
    () =>
      visibleCities(
        markets.map((c) => ({ ...c, companies: c.companies.size })),
        searchPlaces,
        "",
        order,
      ),
    [markets, searchPlaces, order],
  );
  const firms = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term && showFirms
      ? employers.filter((f) => f.name.toLowerCase().includes(term))
      : employers;
  }, [employers, query, showFirms]);
  const pins = useMemo(
    () =>
      points.filter((p) =>
        p.label.toLowerCase().includes(query.trim().toLowerCase()),
      ),
    [points, query],
  );
  const current = employers.find((f) => f.id === selected);
  const active = Object.values(filters).filter(Boolean).length + Number(posted !== DEFAULT_POSTED);
  const scope =
    city?.id || (filters.country ? "country:" + filters.country : "world");
  const list = new URLSearchParams();
  if (city) list.set("city", city.id);
  else if (filters.country) list.set("country", filters.country);
  if (jobDepartment(filters.team)) list.set("department", filters.team);
  if (filters.workplace) list.set("work", filters.workplace);
  if (posted !== DEFAULT_POSTED) list.set("posted", postedParam(posted));
  const listHref = list.size ? "/?" + list : "/";
  function change(patch: Partial<Filters>, date = posted) {
    setSelected("");
    setFilters({ ...filters, ...patch });
    setLimit(25);
    if (Object.keys(patch).length) setQuery("");
    if (patch.country !== undefined && patch.country !== filters.country) {
      const country = patch.country;
      setHiring(!!country);
      navigate(mapHref(country ? "market=" + country : "world=1", date));
    } else if (date !== posted) {
      navigate(mapHref(location.search, date), true);
    }
  }
  function browseCountry(country: string) {
    change({ country });
    setHiring(true);
  }
  function choose(id: string, trigger?: HTMLElement) {
    if (trigger) origin.current = trigger;
    setSelected(id);
    setPanel(false);
  }
  function selector(
    key: "team" | "workplace" | "industry" | "country",
    label: string,
    values: string[],
  ) {
    return (
      <label>
        {label}
        <select
          value={filters[key]}
          onChange={(e) => change({ [key]: e.target.value })}
        >
          <option value="">All</option>
          {[...new Set(values)]
            .sort((a, b) =>
              key === "country"
                ? (countries.get(a) ?? a).localeCompare(countries.get(b) ?? b)
                : a.localeCompare(b),
            )
            .map((v) => (
              <option key={v} value={v}>
                {key === "country"
                  ? countries.get(v)
                  : v === "ai"
                    ? "AI"
                    : v[0].toUpperCase() + v.slice(1)}
              </option>
            ))}
        </select>
      </label>
    );
  }
  return (
    <ThemeProvider theme={appearance.theme}>
      <div className="jl atlas" style={appearance.style}>
        <header className="jl-top">
          <div className="product-brand">
            <Brand />
          </div>
          <ProductControls
            current="map"
            listHref={listHref}
            palette={appearance.paletteId}
            onPalette={appearance.choosePalette}
          />
        </header>
        <main className="atlas-layout">
          {!collapsed && (
            <aside aria-label="Explore jobs">
              <div className="atlas-intro">
                {city ? (
                  <>
                    <AppLink href={mapHref("world=1", posted)}>
                      <Globe2 size={15} /> All cities
                    </AppLink>
                    <div style={photo(city.id)} className="atlas-cover">
                      <h1>{city.label}</h1>
                      <span>
                        {jobs(total)} · {companies(employers.length)} · {dateLabel}
                      </span>
                    </div>
                    <small>
                      {broadCount
                        ? jobs(broadCount) + " without pins"
                        : "Browse employers below"}
                    </small>
                    <AppLink
                      className="atlas-local"
                      href={mapHref("city=" + city.id, posted)}
                    >
                      Open local workspace
                    </AppLink>
                  </>
                ) : (
                  <>
                    <div className="atlas-kicker">
                      Hiring activity · {dateLabel}
                    </div>
                    <h1>{countries.get(filters.country) ?? "Job map"}</h1>
                    <div className="atlas-numbers" hidden={data === blank}>
                      {jobs(total)} · {companies(employers.length)} ·{" "}
                      {activeCountries.size}{" "}
                      {activeCountries.size === 1 ? "country" : "countries"}
                    </div>
                    <div className="atlas-tabs">
                      {["Cities", "Hiring now"].map((label, i) => (
                        <button
                          key={label}
                          aria-pressed={hiring === !!i}
                          onClick={() => {
                            setHiring(!!i);
                            setHover("");
                            setQuery("");
                            choose("");
                          }}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </>
                )}
                {data !== blank && (
                  <div className="atlas-sort">
                    <b>
                      {showFirms
                        ? companies(firms.length)
                        : matches.length +
                          (matches.length === 1 ? " city" : " cities")}
                    </b>
                    {!showFirms && (
                      <select
                        aria-label="Rank cities"
                        value={order}
                        onChange={(e) =>
                          setOrder(e.target.value as typeof order)
                        }
                      >
                        <option value="roles">Most jobs</option>
                        <option value="companies">Most employers</option>
                      </select>
                    )}
                  </div>
                )}
              </div>
              <div
                className="atlas-list"
                key={scope + query + JSON.stringify(filters) + hiring + posted}
              >
                {error ? (
                  <button onClick={() => setRetry(retry + 1)}>
                    Retry loading jobs
                  </button>
                ) : data === blank ? (
                  <p>Loading markets…</p>
                ) : !showFirms &&
                  total > 0 &&
                  !markets.length &&
                  !countryResults.length ? (
                  <p>
                    These jobs have no city pins. Choose Hiring now to browse
                    employers.
                  </p>
                ) : !(showFirms
                    ? firms.length
                    : matches.length + countryResults.length) ? (
                  <p>No matches. Try another search or clear filters.</p>
                ) : showFirms ? (
                  <>
                    {firms.slice(0, limit).map((f) => (
                      <button
                        key={f.id}
                        className="atlas-row"
                        aria-pressed={selected === f.id}
                        onMouseEnter={() => setHover(f.id)}
                        onMouseLeave={() => setHover("")}
                        onClick={(e) => choose(f.id, e.currentTarget)}
                      >
                        <BrandMark company={f} small />
                        <span>
                          {f.name}
                          <small>
                            {city && f.roles === f.broad
                              ? "Country-wide"
                              : f.sectors.join(" · ") || "Hiring now"}
                          </small>
                        </span>
                        <b>{f.roles}</b>
                      </button>
                    ))}
                    {limit < firms.length && (
                      <button onClick={() => setLimit(limit + 25)}>
                        More employers
                      </button>
                    )}
                  </>
                ) : (
                  <>
                    {countryResults.map(([code, name]) => (
                      <button
                        className="atlas-row atlas-country"
                        key={code}
                        onClick={() => browseCountry(code)}
                      >
                        <i aria-hidden="true">{flag(code)}</i>
                        <span>
                          {name}
                          <small>Browse all employers</small>
                        </span>
                      </button>
                    ))}
                    {matches.map((c, i) => (
                      <AppLink
                        className={i ? "atlas-row" : "atlas-cover"}
                        style={i ? {} : photo(c.id)}
                        href={mapHref("focus=" + c.id, posted)}
                        key={c.id}
                        onMouseEnter={() => setHover(c.id)}
                        onMouseLeave={() => setHover("")}
                      >
                        {i > 0 && (
                          <i aria-hidden="true">{flag(c.country_code)}</i>
                        )}
                        <span>
                          {c.label}
                          <small>
                            {jobs(c.roles)} · {companies(c.companies)}
                          </small>
                        </span>
                      </AppLink>
                    ))}
                  </>
                )}
              </div>
              {data !== blank && (
                <footer className="atlas-foot">
                  <span>
                    {city
                      ? "City pins are approximate"
                      : !markets.length && total
                        ? "No confirmed city pins"
                        : "Jobs can span several cities"}
                  </span>
                  <AppLink href={listHref}>Job List</AppLink>
                </footer>
              )}
            </aside>
          )}
          <section className="atlas-view" aria-label="Job map">
            <div className="atlas-preview">
              <img
                src={world}
                alt=""
                width="1536"
                height="1536"
                fetchPriority="high"
              />
              {matches.map((c) => {
                const { x, y } = project(c, 0);
                return (
                  <AppLink
                    key={c.id}
                    href={mapHref("focus=" + c.id, posted)}
                    aria-label={c.label + ", " + jobs(c.roles)}
                    title={c.label + " · " + jobs(c.roles)}
                    style={{
                      left: (x / TILE_SIZE) * 100 + "%",
                      top: (y / TILE_SIZE) * 100 + "%",
                    }}
                  />
                );
              })}
            </div>
            <Suspense fallback={null}>
              <MarketCanvas
                {...{ city, selected, choose, hover, reset, posted }}
                markets={matches}
                metric={order}
                setMetric={setOrder}
                inspect={setHover}
                panelOpen={panel}
                points={pins}
              />
            </Suspense>
            <div className="atlas-tools" hidden={data === blank}>
              <button
                aria-label="Toggle list"
                aria-expanded={!collapsed}
                onClick={() => setCollapsed(!collapsed)}
              >
                <PanelLeft size={17} />
              </button>
              <label>
                <Search size={16} />
                <input
                  type="search"
                  aria-label={
                    showFirms
                      ? "Search employers"
                      : "Search cities and countries"
                  }
                  placeholder={
                    showFirms
                      ? "Search employers"
                      : "Search cities or countries"
                  }
                  value={query}
                  onKeyDown={(e) => {
                    if (
                      e.key !== "Enter" ||
                      e.nativeEvent.isComposing ||
                      !query.trim()
                    )
                      return;
                    if (showFirms) {
                      if (firms.length === 1)
                        choose(firms[0].id, e.currentTarget);
                    } else if (
                      countryResults.length === 1 &&
                      matches.every(
                        (c) => c.country_code === countryResults[0][0],
                      )
                    ) {
                      browseCountry(countryResults[0][0]);
                    } else if (!countryResults.length && matches.length === 1) {
                      navigate(mapHref("focus=" + matches[0].id, posted));
                    }
                  }}
                  onChange={(e) => {
                    setLimit(25);
                    setQuery(e.target.value);
                    setSelected("");
                    setCollapsed(false);
                  }}
                />
              </label>
              <button
                className="atlas-globe"
                onClick={() => {
                  setFilters(emptyFilters);
                  setQuery("");
                  setHiring(false);
                  choose("");
                  setReset(reset + 1);
                  setPanel(false);
                  if (city || market) navigate(mapHref("world=1", posted));
                }}
              >
                <Globe2 size={16} /> Worldwide
              </button>
              <button
                aria-pressed={filters.workplace === "Remote"}
                onClick={() =>
                  change({
                    workplace: filters.workplace === "Remote" ? "" : "Remote",
                  })
                }
              >
                Remote
              </button>
              <button
                aria-expanded={panel}
                onClick={(e) => {
                  if (!panel) origin.current = e.currentTarget;
                  setPanel(!panel);
                  setSelected("");
                }}
              >
                <SlidersHorizontal size={16} /> Filters {active || ""}
              </button>
            </div>
            {!city &&
              filters.country &&
              !markets.length &&
              total > 0 &&
              !panel &&
              !current && (
                <div className="atlas-unmapped">
                  <h2>{countries.get(filters.country)}</h2>
                  <span>
                    {jobs(total)} across {companies(employers.length)}
                  </span>
                  <p>
                    These listings have no confirmed city pins. Browse employers
                    or open the full list.
                  </p>
                  <AppLink href={listHref}>
                    View jobs in {countries.get(filters.country)}
                  </AppLink>
                </div>
              )}
            {panel && (
              <section
                className="atlas-card atlas-filters"
                aria-label="Map filters"
              >
                <h2>Filters</h2>
                <label>
                  Date posted
                  <select
                    autoFocus
                    value={postedParam(posted)}
                    onChange={(e) => change({}, parsePosted(e.target.value))}
                  >
                    {POSTED_WINDOWS.map(({ days, label }) => (
                      <option key={days} value={postedParam(days)}>{label}</option>
                    ))}
                  </select>
                </label>
                {selector(
                  "team",
                  "Role",
                  data.groups.map((g) => g[1]),
                )}
                {selector("country", "Country", [...countries.keys()])}
                {selector(
                  "workplace",
                  "Work type",
                  data.groups.map((g) => g[2]),
                )}
                {selector(
                  "industry",
                  "Industry",
                  data.firms.flatMap((f) => f.sectors),
                )}
                <button
                  aria-pressed={filters.yc}
                  onClick={() => change({ yc: !filters.yc })}
                >
                  Y Combinator · verified subset
                </button>
                <small role="status">
                  {jobs(total)} at {companies(employers.length)}
                </small>
                <button onClick={() => change(emptyFilters, DEFAULT_POSTED)}>
                  Clear filters
                </button>
                <button onClick={closePanel}>View results</button>
              </section>
            )}
            {current && (
              <Details
                key={current.id + scope + JSON.stringify(filters) + posted}
                firm={current}
                scope={scope}
                filters={filters}
                posted={posted}
                city={city}
                close={closePanel}
              />
            )}
          </section>
        </main>
      </div>
    </ThemeProvider>
  );
}
