import { publicRead } from "../lib/publicRead";
import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { ThemeProvider } from "@mui/material";
import { Globe2, PanelLeft, Search, SlidersHorizontal } from "lucide-react";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import ProductControls from "../components/ProductControls";
import { AppLink, navigate } from "../lib/navigation";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import Details from "./MapRoles";
import type { MarketHandle } from "./MarketCanvas";
import type { CatalogueRole } from "../lib/catalogueTypes";
import {
  aggregate,
  countryLabel,
  indexTowns,
  rolePin,
  emptyFilters,
  withIndex,
  type AtlasData,
  type Filters,
} from "../lib/atlasData";
import { indexAtlas, indexPlaces, type IndexAtlas, type Places } from "../lib/jobIndex";
import { countryMatch, mapHref, placeKey, visibleCities } from "../lib/cityAtlas";
import {
  DEFAULT_POSTED,
  POSTED_WINDOWS,
  parsePosted,
  postedParam,
} from "../../shared/postingWindows";
import { featuredMarkets } from "../../shared/searchPilot";
import { jobDepartment } from "../../shared/jobTeams";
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
const noLands: never[] = [];
const blank: AtlasData = { cities: [], firms: [], points: [], groups: [] };
const noResults = withIndex(aggregate(blank, emptyFilters, ""), [], null);
const photos =
  "berlin london new-york paris san-francisco singapore sydney tokyo toronto".split(
    " ",
  );
function photo(id: string) {
  return photos.includes(id)
    ? { backgroundImage: "url(/markets/" + id + ".webp)" }
    : {};
}
export default function WorldMap() {
  const appearance = useWorkspaceAppearance();
  const [data, setData] = useState(blank),
    [error, setError] = useState(false),
    [retry, setRetry] = useState(0);
  const [places, setPlaces] = useState<Places | null>(),
    [extra, setExtra] = useState<{ key: string; data: IndexAtlas | null }>();
  const params = new URLSearchParams(location.search), every = params.get("industry") === "all";
  const market = params.get("market") || "";
  const requested = /^[A-Z]{2}$/.test(market) ? market : "";
  const posted = parsePosted(params.get("posted"));
  const dateLabel = POSTED_WINDOWS.find((option) => option.days === posted)!.label;
  const [filters, setFilters] = useState({
      ...emptyFilters,
      country: requested,
      industry: every ? "all" : "",
    }),
    [panel, setPanel] = useState(false),
    [hiring, setHiring] = useState(!params.get("focus") && !!requested),
    [collapsed, setCollapsed] = useState(false);
  const [query, setQuery] = useState(""),
    [selected, setSelected] = useState(""),
    [limit, setLimit] = useState(25),
    [reset, setReset] = useState(0);
  const [order, setOrder] = useState<"roles" | "companies">("roles");
  const [role, setRole] = useState<CatalogueRole>();
  const origin = useRef<HTMLElement | null>(null);
  const canvas = useRef<MarketHandle>(null);
  function inspect(id: string) {
    canvas.current?.inspect(id);
  }
  function closePanel() {
    inspect("");
    setPanel(false);
    setSelected("");
    if (origin.current?.isConnected)
      origin.current.focus({ preventScroll: true });
    else
      document.querySelector<HTMLInputElement>(".atlas-tools input")?.focus();
    origin.current = null;
  }
  const focus = params.get("focus");
  const cities = useMemo(() => [...data.cities, ...(data === blank ? [] : indexTowns(data.cities, places ?? null))], [data, places]);
  // Adding the towns must not hand back a new object for a city already open.
  const open = useRef<(typeof cities)[number]>(undefined);
  const found = cities.find((c) => c.id === focus);
  if (open.current?.id !== found?.id) open.current = found;
  const city = open.current;
  useEffect(() => {
    let active = true;
    void indexPlaces().then((all) => { if (active) setPlaces(all); });
    return () => { active = false; };
  }, []);
  useEffect(() => {
    const ac = new AbortController();
    setError(false);
    publicRead("atlas=1", ac.signal)
      .then((r) => { if (!r.ok) throw Error(); return r.json(); })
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
    inspect("");
    if (city) setHiring(false);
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
      if (e.key !== "Escape" || e.defaultPrevented || document.querySelector('[role="dialog"]')) return;
      if (panel || selected) closePanel();
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [panel, selected]);
  useEffect(() => setFilters((f) => (f.industry && f.industry !== "all" || (f.industry === "all") === every ? f : { ...f, industry: every ? "all" : "" })), [every]);
  const showFirms = !!city || hiring;
  const scope =
    city?.id || (filters.country ? "country:" + filters.country : "world");
  // The index knows technology from the rest, but has no sector or Y Combinator tags. Those filters use the catalogue alone.
  const tech = !filters.industry, sector = tech || filters.industry === "all" ? "" : filters.industry;
  const joined = !filters.yc && !sector;
  const question = JSON.stringify([scope, city?.country_code, filters.team, filters.workplace, posted, joined, tech, showFirms]);
  // A worldwide or country view already knows its scope. Start both reads
  // together. A city needs the atlas first to disambiguate its country.
  const named = !focus || !!city || (data !== blank && places !== undefined);
  useEffect(() => {
    if (!named) return;
    if (!joined) { setExtra({ key: question, data: null }); return; }
    const ac = new AbortController();
    indexAtlas({
      city: scope, country: city?.country_code, team: filters.team, workplace: filters.workplace, tech_only: tech,
      posted_days: posted === DEFAULT_POSTED ? undefined : posted, employers: showFirms || undefined,
    }, ac.signal)
      .catch(() => null)
      .then((answer) => { if (!ac.signal.aborted) setExtra({ key: question, data: answer }); });
    return () => ac.abort();
  }, [question, named]);
  // Show both counts together. A number that jumps a moment later reads as a mistake.
  const ready = data !== blank && named && extra?.key === question;
  const base = useMemo(
    () => aggregate(data, filters, city?.id || "", posted),
    [data, filters, city, posted],
  );
  const latest = useMemo(
    () => ready ? withIndex(base, cities, extra.data) : noResults,
    [ready, base, cities, extra],
  );
  const settled = useRef(latest);
  if (ready) settled.current = latest;
  const { markets, lands, employers, points, total, companies: hiringFirms, unpinned } = settled.current;
  const countries = useMemo(() => {
    const labels = new Map(data.cities.map((c) => [c.country_code, c.country]));
    for (const { code } of places?.countries ?? []) if (!labels.has(code)) labels.set(code, countryLabel(code));
    for (const group of data.groups)
      for (const id of group[4]) {
        if (!/^country:[A-Z]{2}$/.test(id)) continue;
        const code = id.slice(8);
        if (!labels.has(code)) labels.set(code, countryLabel(code));
      }
    return labels;
  }, [data, places]);
  // Keep a requested country until both sources can rule it out. Adding towns
  // to the same market must not clear a search or dismiss an open job.
  const country = data === blank || places === undefined || countries.has(requested) ? requested : "";
  useEffect(() => {
    if (city) return;
    setFilters((f) => (f.country === country ? f : { ...f, country }));
    setHiring(!!country);
    setQuery("");
    setSelected("");
  }, [country, city]);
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
      visibleCities(markets, searchPlaces, "", order),
    [markets, searchPlaces, order],
  );
  const firms = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term && showFirms
      ? employers.filter((f) => f.name.toLowerCase().includes(term))
      : employers;
  }, [employers, query, showFirms]);
  const pins = useMemo(() => {
    const term = query.trim().toLowerCase();
    return term ? points.filter((p) => p.label.toLowerCase().includes(term)) : points;
  }, [points, query]);
  const browseJobs = selected === "@jobs" && joined;
  const current = selected && !browseJobs
    ? employers.find((f) => f.id === selected)
    : undefined;
  // Every industry is the wider view, not a filter.
  const opening = { ...emptyFilters, industry: every ? "all" : "" };
  const active = Object.values(filters).filter((v) => v && v !== "all").length + Number(posted !== DEFAULT_POSTED);
  const jobPin = useMemo(() => role && rolePin(role, data.cities, scope), [role, data.cities, scope]);
  const list = new URLSearchParams();
  if (city) list.set("city", city.id);
  else if (filters.country) list.set("country", filters.country);
  if (jobDepartment(filters.team)) list.set("department", filters.team);
  if (filters.workplace) list.set("work", filters.workplace);
  if (posted !== DEFAULT_POSTED) list.set("posted", postedParam(posted));
  if (!tech) list.set("industry", "all");
  const listHref = list.size ? "/?" + list : "/?list=1";
  function change(patch: Partial<Filters>, date = posted) {
    const next = { ...filters, ...patch }, wide = next.industry === "all";
    setSelected("");
    setFilters(next);
    setLimit(25);
    if (Object.keys(patch).length) setQuery("");
    if (patch.country !== undefined && patch.country !== filters.country) {
      const country = patch.country;
      setHiring(!!country);
      navigate(mapHref(country ? "market=" + country : "world=1", date, wide));
    } else if (date !== posted || wide !== every) {
      navigate(mapHref(location.search, date, wide), true);
    }
  }
  function browseCountry(country: string) {
    change({ country });
    setHiring(true);
  }
  function choose(id: string, trigger?: HTMLElement) {
    inspect("");
    if (trigger) origin.current = trigger;
    setSelected(id);
    setPanel(false);
  }
  function selector(
    key: "team" | "workplace" | "industry" | "country",
    label: string,
    values: string[],
    first = [["", "All"]],
  ) {
    return (
      <label>
        {label}
        <select
          value={filters[key]}
          onChange={(e) => change({ [key]: e.target.value })}
        >
          {first.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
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
                    <AppLink href={mapHref("world=1", posted, every)}>
                      <Globe2 size={15} /> All cities
                    </AppLink>
                    <div style={photo(city.id)} className="atlas-cover">
                      <h1>{city.label}</h1>
                      <span>
                        {ready ? jobs(total) + " · " + companies(hiringFirms) : "Counting jobs"} · {dateLabel}
                      </span>
                    </div>
                    <small>
                      {ready && unpinned
                        ? jobs(unpinned) + " without pins"
                        : "Browse employers below"}
                    </small>
                    {!city.indexOnly && <AppLink
                      className="atlas-local"
                      href={mapHref("city=" + city.id, posted, every)}
                    >
                      Open local workspace
                    </AppLink>}
                  </>
                ) : (
                  <>
                    <div className="atlas-kicker">
                      {tech ? "Tech and startups" : sector ? "Hiring activity" : "All industries"} · {dateLabel}
                    </div>
                    <h1>{countries.get(filters.country) ?? "Job map"}</h1>
                    <div className="atlas-numbers" hidden={data === blank}>
                      {ready ? <>{jobs(total)} · {companies(hiringFirms)} ·{" "}
                      {lands.length}{" "}
                      {lands.length === 1 ? "country" : "countries"}</> : "Counting jobs"}
                    </div>
                    <div className="atlas-tabs">
                      {["Cities", "Hiring now"].map((label, i) => (
                        <button
                          key={label}
                          aria-pressed={hiring === !!i}
                          onClick={() => {
                            setHiring(!!i);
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
                {ready && (
                  <div className="atlas-sort">
                    <b>
                      {showFirms
                        ? companies(query.trim() ? firms.length : hiringFirms)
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
                ) : !ready ? (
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
                        onMouseEnter={() => inspect(f.id)}
                        onMouseLeave={() => inspect("")}
                        onClick={(e) => choose(f.id, e.currentTarget)}
                      >
                        <BrandMark company={f} small />
                        <span>
                          {f.name}
                          <small>
                            {city && f.roles > 0 && f.roles === f.broad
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
                    {matches.slice(0, Math.max(50, limit)).map((c, i) => (
                      <AppLink
                        className={i ? "atlas-row" : "atlas-cover"}
                        style={i ? {} : photo(c.id)}
                        href={mapHref("focus=" + c.id, posted, every)}
                        key={c.id}
                        onMouseEnter={() => inspect(c.id)}
                        onMouseLeave={() => inspect("")}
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
                    {Math.max(50, limit) < matches.length && (
                      <button onClick={() => setLimit(Math.max(50, limit) + 50)}>
                        More cities
                      </button>
                    )}
                  </>
                )}
              </div>
              {data !== blank && (
                <footer className="atlas-foot">
                  <details className="atlas-guide">
                    <summary>How to read the map</summary>
                    <div>
                      <h2>What do the numbers mean?</h2>
                      <p>Numbered city pins group employers. Select a number to zoom in, then a name to see jobs. Shift + click opens the employer list for a group. Select a job to see its mapped location when available.</p>
                      <p>A job can appear in several cities. Country-wide roles can appear without pins. Check the workplace and any restrictions before applying.</p>
                      <h2>Recent hiring by location</h2>
                      {featuredMarkets.map(([path, name]) => <AppLink key={path} href={path}>{name}</AppLink>)}
                    </div>
                  </details>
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
              {matches.slice(0, 120).map((c) => {
                const { x, y } = project(c, 0);
                return (
                  <AppLink
                    key={c.id}
                    href={mapHref("focus=" + c.id, posted, every)}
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
                ref={canvas}
                {...{ city, selected, choose, reset, posted, every }}
                markets={matches}
                lands={filters.country || searchPlaces ? noLands : lands}
                metric={order}
                setMetric={setOrder}
                panelOpen={panel}
                points={pins}
                jobPin={jobPin}
                employers={employers}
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
                      navigate(mapHref("focus=" + matches[0].id, posted, every));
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
              {joined && (
                <button className="atlas-open-jobs" aria-pressed={browseJobs} onClick={e => {
                  if (browseJobs) closePanel();
                  else {
                    setQuery("");
                    choose("@jobs", e.currentTarget);
                  }
                }}>Find jobs</button>
              )}
              <button
                className="atlas-globe"
                onClick={() => {
                  setFilters(opening);
                  setQuery("");
                  setHiring(false);
                  choose("");
                  setReset(reset + 1);
                  setPanel(false);
                  if (city || market) navigate(mapHref("world=1", posted, every));
                }}
              >
                <Globe2 size={16} /> Worldwide
              </button>
              <button
                aria-pressed={filters.industry === "all"}
                onClick={() => change({ industry: filters.industry === "all" ? "" : "all" })}
              >
                All industries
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
              ready &&
              !markets.length &&
              total > 0 &&
              !panel &&
              !current && !browseJobs && (
                <div className="atlas-unmapped">
                  <h2>{countries.get(filters.country)}</h2>
                  <span>
                    {jobs(total)} across {companies(hiringFirms)}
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
                  [["", "Tech and startups"], ["all", "All industries"]],
                )}
                <button
                  aria-pressed={filters.yc}
                  onClick={() => change({ yc: !filters.yc })}
                >
                  Y Combinator · verified subset
                </button>
                <small role="status">
                  {ready ? jobs(total) + " at " + companies(hiringFirms) : "Counting jobs"}
                </small>
                <button onClick={() => change(opening, DEFAULT_POSTED)}>
                  Clear filters
                </button>
                <button onClick={closePanel}>View results</button>
              </section>
            )}
            {(current || browseJobs) && (
              <Details
                key={selected + scope + JSON.stringify(filters) + posted}
                firm={current}
                locate={setRole}
                inspect={inspect}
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
