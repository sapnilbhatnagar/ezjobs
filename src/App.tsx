import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  MapPin,
  Search,
  ChevronDown,
  ArrowUpRight,
  X,
  SlidersHorizontal,
  Compass,
  ArrowRight,
  Check,
  BriefcaseBusiness,
  Building2,
  Users,
  Globe,
  Map,
  List,
  CircleHelp,
  RotateCcw,
  Navigation,
  Clock3,
} from "lucide-react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  Menu,
  MenuItem,
  Select,
  Slider,
  Snackbar,
  Switch,
  Tooltip,
} from "@mui/material";
import {
  cities,
  companies,
  salaryLabel,
  type CityId,
  type Company,
  type Job,
  type Team,
  type Workplace,
} from "./data/companies";
import {
  discover,
  emptyFilters,
  readSaved,
  type Filters,
} from "./lib/discovery";
import { fromScreen, withinBounds, type Bounds } from "./lib/geo/mercator";
import MapCanvas, { type MapView } from "./components/MapCanvas";
import BrandMark from "./components/BrandMark";

type FilterMenu = "team" | "workplace" | "stage";
export default function App() {
  const searchInput = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !(e.target as HTMLElement).closest(
          "input,textarea,[contenteditable=true]",
        )
      ) {
        e.preventDefault();
        searchInput.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const [cityId, setCityId] = useState<CityId>("london");
  const city = cities.find((c) => c.id === cityId)!;
  const [query, setQuery] = useState("");
  const [filters, setFilters] = useState<Filters>(emptyFilters);
  const [saved, setSaved] = useState<string[]>(readSaved);
  const [savedOnly, setSavedOnly] = useState(false);
  const [selected, setSelected] = useState<string | null>(null);
  const [hovered, setHovered] = useState<string | null>(null);
  const [view, setView] = useState<MapView>({ center: city, zoom: city.zoom });
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [searchBounds, setSearchBounds] = useState<Bounds | null>(null);
  const [areaChanged, setAreaChanged] = useState(false);
  const [locationAnchor, setLocationAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [filterMenu, setFilterMenu] = useState<{
    type: FilterMenu;
    anchor: HTMLElement;
  } | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [aboutOpen, setAboutOpen] = useState(false);
  const [previewJob, setPreviewJob] = useState<{
    company: Company;
    job: Job;
  } | null>(null);
  const [toast, setToast] = useState("");
  const [sort, setSort] = useState("recommended");
  const [mobileMap, setMobileMap] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem("ezjobs.saved", JSON.stringify(saved));
    } catch {
      setToast(
        "This browser could not persist your saved jobs. They will remain saved for this session.",
      );
    }
  }, [saved]);
  const filtered = useMemo(
    () =>
      discover({
        city: cityId,
        query,
        filters,
        savedOnly,
        saved,
        bounds: searchBounds,
      }),
    [cityId, query, filters, savedOnly, saved, searchBounds],
  );
  const results = useMemo(
    () =>
      [...filtered].sort((a, b) =>
        sort === "roles"
          ? b.jobs.length - a.jobs.length
          : sort === "newest"
            ? Math.min(...a.jobs.map((j) => j.days)) -
              Math.min(...b.jobs.map((j) => j.days))
            : 0,
      ),
    [filtered, sort],
  );
  const roleCount = results.reduce((n, c) => n + c.jobs.length, 0);
  const activeCompany = results.find((c) => c.id === selected);
  const filterCount = Object.values(filters).filter(Boolean).length;
  const visibleCompanyCount = bounds
    ? results.filter((c) => withinBounds(c, bounds)).length
    : results.length;
  function changeCity(id: CityId) {
    const next = cities.find((c) => c.id === id)!;
    setCityId(id);
    setView({ center: next, zoom: next.zoom });
    setSearchBounds(null);
    setAreaChanged(false);
    setSelected(null);
    setLocationAnchor(null);
  }
  function resetView() {
    setView({ center: city, zoom: city.zoom });
    setSearchBounds(null);
    setAreaChanged(false);
  }
  function changeView(next: MapView) {
    setView(next);
    setAreaChanged(true);
  }
  const updateBounds = useCallback((next: Bounds) => setBounds(next), []);
  function selectCompany(c: Company) {
    setSelected(c.id);
    setMobileMap(true);
    const panel = document.querySelector(".map-panel");
    const width = panel?.clientWidth || 800,
      height = panel?.clientHeight || 600;
    setView((v) => {
      const zoom = Math.max(v.zoom, 14.1);
      return {
        zoom,
        center: fromScreen(
          { x: width / 2 + (width > 500 ? 180 : 0), y: height / 2 },
          { center: c, zoom, width, height },
        ),
      };
    });
  }
  function toggleSave(job: Job) {
    setSaved((current) =>
      current.includes(job.id)
        ? current.filter((id) => id !== job.id)
        : [...current, job.id],
    );
    setToast(
      saved.includes(job.id)
        ? "Job removed from saved"
        : "Job saved to your collection",
    );
  }
  function clearFilters() {
    setFilters(emptyFilters);
    setQuery("");
    setSearchBounds(null);
  }
  function chooseFilter(key: FilterMenu, value: string) {
    setFilters((f) => ({ ...f, [key]: value }));
    setFilterMenu(null);
  }
  return (
    <div className="app-shell">
      <header className="app-header">
        <a className="wordmark" href="/" aria-label="EzJobs home">
          <img src="/favicon.svg" alt="" />
          <span>
            ezjobs<span className="wordmark-dot">.</span>
          </span>
        </a>
        <div className="header-divider" />
        <span className="header-tagline">A world of work. Closer to you.</span>
        <nav className="header-nav" aria-label="Main navigation">
          <button
            className={!savedOnly ? "active" : ""}
            onClick={() => {
              setSavedOnly(false);
              setSelected(null);
            }}
          >
            Explore
          </button>
          <button
            className={savedOnly ? "active" : ""}
            onClick={() => {
              setSavedOnly(true);
              setSelected(null);
            }}
          >
            Saved jobs{" "}
            {saved.length > 0 && (
              <span className="saved-count">{saved.length}</span>
            )}
          </button>
        </nav>
        <div className="header-right">
          <span className="prototype-pill">
            <span /> UI prototype
          </span>
          <Tooltip title="About this prototype">
            <IconButton
              aria-label="About this prototype"
              onClick={() => setAboutOpen(true)}
            >
              <CircleHelp size={20} />
            </IconButton>
          </Tooltip>
          <button
            className="avatar"
            onClick={() => setAboutOpen(true)}
            aria-label="Prototype profile"
          >
            S
          </button>
        </div>
      </header>
      <div className="workspace">
        <aside className="nav-rail" aria-label="Workspace navigation">
          <Tooltip title="Explore map" placement="right">
            <button
              aria-label="Explore map"
              className={!savedOnly ? "active" : ""}
              onClick={() => {
                setSavedOnly(false);
                setSelected(null);
              }}
            >
              <Compass size={22} />
              <span>Explore</span>
            </button>
          </Tooltip>
          <Tooltip title="Saved jobs" placement="right">
            <button
              aria-label="Saved jobs"
              className={savedOnly ? "active" : ""}
              onClick={() => {
                setSavedOnly(true);
                setSelected(null);
              }}
            >
              <Bookmark size={21} />
              <span>Saved</span>
            </button>
          </Tooltip>
          <div className="rail-bottom">
            <Tooltip title="How EzJobs works" placement="right">
              <button
                aria-label="How EzJobs works"
                onClick={() => setAboutOpen(true)}
              >
                <CircleHelp size={21} />
              </button>
            </Tooltip>
            <span className="rail-sprout">✳</span>
          </div>
        </aside>
        <main
          className={`discovery-layout ${mobileMap ? "show-mobile-map" : ""}`}
        >
          <section className="search-toolbar" aria-label="Search jobs">
            <div className="search-field">
              <Search size={19} />
              <input
                ref={searchInput}
                aria-label="Search roles, companies or keywords"
                placeholder="Role, company, or a little inspiration…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query && (
                <IconButton
                  aria-label="Clear search"
                  size="small"
                  onClick={() => setQuery("")}
                >
                  <X size={16} />
                </IconButton>
              )}
              <kbd>/</kbd>
            </div>
            <button
              className="location-select"
              aria-haspopup="menu"
              onClick={(e) => setLocationAnchor(e.currentTarget)}
            >
              <MapPin size={18} />
              <span>
                {city.label}
                <small>{city.country}</small>
              </span>
              <ChevronDown size={16} />
            </button>
            <Button
              className="explore-button"
              variant="contained"
              onClick={() => {
                setSearchBounds(null);
                setAreaChanged(false);
                setToast(`Showing ${roleCount} sample roles in ${city.label}`);
              }}
            >
              Find my next move <ArrowUpRight size={17} />
            </Button>
          </section>
          <section className="filter-toolbar" aria-label="Job filters">
            <div className="filter-options">
              <button
                className={
                  filters.team ? "filter-chip selected" : "filter-chip"
                }
                onClick={(e) =>
                  setFilterMenu({ type: "team", anchor: e.currentTarget })
                }
              >
                <BriefcaseBusiness size={15} />
                {filters.team || "All roles"}
                <ChevronDown size={14} />
              </button>
              <button
                className={
                  filters.workplace ? "filter-chip selected" : "filter-chip"
                }
                onClick={(e) =>
                  setFilterMenu({ type: "workplace", anchor: e.currentTarget })
                }
              >
                {filters.workplace || "Workplace"}
                <ChevronDown size={14} />
              </button>
              <button
                className={
                  filters.stage ? "filter-chip selected" : "filter-chip"
                }
                onClick={(e) =>
                  setFilterMenu({ type: "stage", anchor: e.currentTarget })
                }
              >
                {filters.stage || "Company stage"}
                <ChevronDown size={14} />
              </button>
              <span className="filter-separator" />
              <button
                className={`filter-chip more-filters ${filterCount ? "selected" : ""}`}
                onClick={() => {
                  setDraft(filters);
                  setFilterOpen(true);
                }}
              >
                <SlidersHorizontal size={15} />
                More filters
                {filterCount > 0 && (
                  <span className="filter-number">{filterCount}</span>
                )}
              </button>
              {(filterCount > 0 || query || searchBounds) && (
                <button className="clear-filters" onClick={clearFilters}>
                  Clear all
                </button>
              )}
            </div>
            <span className="sample-note">
              <span className="tiny-dot" /> Sample data, real possibilities
            </span>
          </section>
          <div className="explorer-body">
            <section
              className="results-panel"
              aria-label={savedOnly ? "Saved job results" : "Company results"}
            >
              <div className="results-intro">
                <span className="eyebrow">
                  {savedOnly ? "YOUR SHORTLIST" : "GOOD WORK. GREAT PLACES."}
                </span>
                <h1>
                  {savedOnly ? (
                    <>
                      Keep the ones
                      <br />
                      <em>that move you.</em>
                    </>
                  ) : (
                    <>
                      Your next move,
                      <br />
                      <em>a little closer.</em>
                    </>
                  )}
                </h1>
                <p>
                  {savedOnly ? (
                    `Your saved opportunities in ${city.label}, all in one place.`
                  ) : (
                    <>
                      Discover companies you’ll love.
                      <br />
                      Find where you belong.
                    </>
                  )}
                </p>
                <div className="city-caption">
                  <span className="city-caption-dot" />
                  <span>
                    {city.label},{" "}
                    {city.country === "United Kingdom"
                      ? "UK"
                      : city.country === "United States"
                        ? "US"
                        : city.country}
                  </span>
                  <span className="city-caption-line" />
                  <span>{roleCount} sample roles</span>
                </div>
              </div>
              <div className="results-heading">
                <span>
                  <strong>{results.length}</strong>{" "}
                  {savedOnly ? "saved companies" : "companies to explore"}
                </span>
                <label className="sort-label">
                  Sort:{" "}
                  <select
                    aria-label="Sort companies"
                    value={sort}
                    onChange={(e) => setSort(e.target.value)}
                  >
                    <option value="recommended">Recommended</option>
                    <option value="roles">Most roles</option>
                    <option value="newest">Newest roles</option>
                  </select>
                  <ChevronDown size={12} />
                </label>
              </div>
              <div className="company-list">
                {results.map((c) => (
                  <article
                    className={`company-card ${hovered === c.id ? "hovered" : ""} ${selected === c.id ? "selected" : ""}`}
                    key={c.id}
                    onMouseEnter={() => setHovered(c.id)}
                    onMouseLeave={() => setHovered(null)}
                  >
                    <button
                      className="company-card-main"
                      onClick={() => selectCompany(c)}
                      aria-label={`Explore ${c.name}`}
                    >
                      <div className="company-card-top">
                        <BrandMark company={c} />
                        <div className="company-card-title">
                          <h2>{c.name}</h2>
                          <span>
                            {c.industry} <span className="middle-dot">·</span>{" "}
                            {c.stage}
                          </span>
                        </div>
                        <span className="company-arrow">
                          <ArrowUpRight size={18} />
                        </span>
                      </div>
                      <p>{c.description}</p>
                      <div className="company-card-foot">
                        <span>
                          <MapPin size={13} />
                          {c.area}
                        </span>
                        <span className="roles-pill">
                          {c.jobs.length} open roles <ArrowRight size={12} />
                        </span>
                      </div>
                    </button>
                    <div className="featured-role">
                      <BriefcaseBusiness size={13} />
                      <button
                        onClick={() => {
                          selectCompany(c);
                          setPreviewJob({ company: c, job: c.jobs[0] });
                        }}
                      >
                        {c.jobs[0].title}
                      </button>
                      <Tooltip
                        title={
                          saved.includes(c.jobs[0].id)
                            ? "Unsave job"
                            : "Save job"
                        }
                      >
                        <IconButton
                          size="small"
                          aria-label={`${saved.includes(c.jobs[0].id) ? "Unsave" : "Save"} ${c.jobs[0].title} at ${c.name}`}
                          onClick={() => toggleSave(c.jobs[0])}
                        >
                          <Bookmark
                            size={16}
                            fill={
                              saved.includes(c.jobs[0].id)
                                ? "currentColor"
                                : "none"
                            }
                          />
                        </IconButton>
                      </Tooltip>
                    </div>
                  </article>
                ))}
                {!results.length && (
                  <div className="empty-state">
                    <span>
                      <Bookmark size={26} />
                    </span>
                    <h2>
                      {savedOnly
                        ? "Your next move starts here"
                        : "A little change, more possibilities"}
                    </h2>
                    <p>
                      {savedOnly
                        ? `Save a role to find it here. Your collection is filtered to ${city.label}.`
                        : "Try another keyword, a wider map area, or fewer filters."}
                    </p>
                    <Button
                      onClick={() => {
                        clearFilters();
                        if (savedOnly) setSavedOnly(false);
                      }}
                      variant="outlined"
                    >
                      {savedOnly ? "Explore companies" : "Reset search"}
                    </Button>
                  </div>
                )}
                <div className="results-end">
                  <span>✳</span>
                  <p>
                    {results.length
                      ? "Good things are around the corner."
                      : "A new opportunity could be nearby."}
                  </p>
                  <small>Fictional roles for prototype review</small>
                </div>
              </div>
            </section>
            <section
              className="map-panel"
              aria-label="Explore opportunities on the map"
            >
              <MapCanvas
                companies={results}
                selected={selected}
                hovered={hovered}
                view={view}
                onViewChange={changeView}
                onSelect={selectCompany}
                onHover={setHovered}
                onBounds={updateBounds}
                onReset={resetView}
                onSearchArea={() => {
                  setSearchBounds(bounds);
                  setAreaChanged(false);
                  setSelected(null);
                }}
                areaChanged={areaChanged}
              />
              <div className="map-location-badge">
                <span>
                  <MapPin size={15} />
                </span>
                <div>
                  <strong>Explore {city.label}</strong>
                  <small>
                    {visibleCompanyCount}{" "}
                    {visibleCompanyCount === 1 ? "company" : "companies"} in
                    this view
                  </small>
                </div>
              </div>
              {!activeCompany && (
                <div className="map-hint">
                  <div className="hint-icon">
                    <Navigation size={19} />
                  </div>
                  <div>
                    <strong>A pin could be your next beginning.</strong>
                    <p>Pick a company. Explore the possibilities.</p>
                  </div>
                  <span className="hint-sparkle">✧</span>
                </div>
              )}
              {activeCompany && (
                <aside
                  className="company-detail"
                  aria-label={`${activeCompany.name} company details`}
                >
                  <div
                    className="detail-cover"
                    style={{ background: activeCompany.color }}
                  >
                    <span
                      className="detail-cover-word"
                      aria-hidden="true"
                      style={{ color: activeCompany.ink || "#243329" }}
                    >
                      {activeCompany.name}
                    </span>
                    <IconButton
                      className="close-detail"
                      aria-label="Close company details"
                      onClick={() => setSelected(null)}
                    >
                      <X size={18} />
                    </IconButton>
                  </div>
                  <div className="detail-body">
                    <BrandMark company={activeCompany} />
                    <span className="detail-eyebrow">A CLOSER LOOK</span>
                    <h2>{activeCompany.name}</h2>
                    <p>{activeCompany.description}</p>
                    <div className="detail-tags">
                      <span>
                        <MapPin size={13} />
                        {activeCompany.area}
                      </span>
                      <span>
                        <Users size={13} />
                        {activeCompany.size}
                      </span>
                      <span>
                        <Building2 size={13} />
                        {activeCompany.stage}
                      </span>
                    </div>
                    <div className="location-disclosure">
                      <MapPin size={15} />
                      <span>
                        Approximate area. Office address unverified.
                        <br />
                        Roles below are fictional prototype examples.
                      </span>
                    </div>
                    <div className="detail-role-heading">
                      <h3>Find your place</h3>
                      <span>{activeCompany.jobs.length} roles</span>
                    </div>
                    {activeCompany.jobs.map((j) => (
                      <div className="job-row" key={j.id}>
                        <div>
                          <span className="job-team">{j.team}</span>
                          <button
                            className="job-title"
                            onClick={() =>
                              setPreviewJob({ company: activeCompany, job: j })
                            }
                          >
                            {j.title}
                            <ArrowUpRight size={14} />
                          </button>
                          <p>
                            {salaryLabel(j, cityId)} <span>·</span>{" "}
                            {j.workplace}
                          </p>
                        </div>
                        <IconButton
                          aria-label={`${saved.includes(j.id) ? "Unsave" : "Save"} ${j.title} at ${activeCompany.name}`}
                          onClick={() => toggleSave(j)}
                        >
                          <Bookmark
                            size={18}
                            fill={
                              saved.includes(j.id) ? "currentColor" : "none"
                            }
                          />
                        </IconButton>
                      </div>
                    ))}
                    <a
                      className="company-website"
                      href={activeCompany.website}
                      target="_blank"
                      rel="noreferrer"
                    >
                      <Globe size={15} />
                      Visit company website
                      <ArrowUpRight size={15} />
                    </a>
                  </div>
                </aside>
              )}
            </section>
          </div>
          <button
            className="mobile-view-toggle"
            onClick={() => setMobileMap((v) => !v)}
          >
            {mobileMap ? <List size={18} /> : <Map size={18} />}{" "}
            {mobileMap ? "Show companies" : "Explore map"}
          </button>
        </main>
      </div>
      <footer className="app-footer">
        <span>Made for your next chapter.</span>
        <span>
          <span className="status-dot" /> Explore freely. Find your place.
        </span>
        <button onClick={() => setAboutOpen(true)}>
          About this prototype <ArrowUpRight size={12} />
        </button>
      </footer>
      <Menu
        anchorEl={locationAnchor}
        open={!!locationAnchor}
        onClose={() => setLocationAnchor(null)}
      >
        {cities.map((c) => (
          <MenuItem
            key={c.id}
            selected={c.id === cityId}
            onClick={() => changeCity(c.id)}
          >
            <MapPin size={16} />
            <span className="city-menu-label">
              {c.label}
              <small>{c.country}</small>
            </span>
            {c.id === cityId && <Check size={16} />}
          </MenuItem>
        ))}
      </Menu>
      <Menu
        anchorEl={filterMenu?.anchor}
        open={!!filterMenu}
        onClose={() => setFilterMenu(null)}
      >
        {filterMenu &&
          [
            ...[""],
            ...(filterMenu.type === "team"
              ? ["Engineering", "Design", "Product", "Marketing", "Operations"]
              : filterMenu.type === "workplace"
                ? ["Hybrid", "On-site", "Remote"]
                : [
                    "Growth",
                    "Series B",
                    "Series C",
                    "Series D",
                    "Series E",
                    "Series F",
                    "Series G",
                    "Public",
                    "Bootstrapped",
                  ]),
          ].map((value) => (
            <MenuItem
              key={value}
              selected={filters[filterMenu.type] === value}
              onClick={() => chooseFilter(filterMenu.type, value)}
            >
              {value ||
                `All ${filterMenu.type === "team" ? "roles" : filterMenu.type === "stage" ? "stages" : "workplaces"}`}
            </MenuItem>
          ))}
      </Menu>
      <Dialog
        open={filterOpen}
        onClose={() => setFilterOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle className="dialog-title">
          Make it your kind of work
          <IconButton
            aria-label="Close filters"
            onClick={() => setFilterOpen(false)}
          >
            <X size={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <p className="dialog-description">
            A few details to bring your next move into focus.
          </p>
          <div className="filter-form">
            <label>
              <span id="filter-role-label">Role category</span>
              <Select
                labelId="filter-role-label"
                id="filter-role"
                size="small"
                value={draft.team}
                onChange={(e) =>
                  setDraft((f) => ({ ...f, team: e.target.value as Team | "" }))
                }
                displayEmpty
              >
                <MenuItem value="">All roles</MenuItem>
                {[
                  "Engineering",
                  "Design",
                  "Product",
                  "Marketing",
                  "Operations",
                ].map((t) => (
                  <MenuItem value={t} key={t}>
                    {t}
                  </MenuItem>
                ))}
              </Select>
            </label>
            <label>
              <span id="filter-workplace-label">Workplace</span>
              <Select
                labelId="filter-workplace-label"
                id="filter-workplace"
                size="small"
                value={draft.workplace}
                onChange={(e) =>
                  setDraft((f) => ({
                    ...f,
                    workplace: e.target.value as Workplace | "",
                  }))
                }
                displayEmpty
              >
                <MenuItem value="">Any workplace</MenuItem>
                {["Hybrid", "On-site", "Remote"].map((t) => (
                  <MenuItem value={t} key={t}>
                    {t}
                  </MenuItem>
                ))}
              </Select>
            </label>
            <label>
              Minimum annual salary{" "}
              <strong>
                {draft.salary
                  ? `${city.currency}${draft.salary}${cityId === "bangalore" ? "L" : "k"}+`
                  : "Any salary"}
              </strong>
              <Slider
                aria-label="Minimum annual salary"
                value={draft.salary}
                min={0}
                max={cityId === "bangalore" ? 60 : 140}
                step={cityId === "bangalore" ? 5 : 10}
                onChange={(_, v) =>
                  setDraft((f) => ({ ...f, salary: v as number }))
                }
              />
            </label>
            <FormControlLabel
              control={
                <Switch
                  checked={draft.seniorOnly}
                  onChange={(_, checked) =>
                    setDraft((f) => ({ ...f, seniorOnly: checked }))
                  }
                />
              }
              label="Senior roles only"
            />
            <FormControlLabel
              control={
                <Switch
                  checked={draft.postedWeek}
                  onChange={(_, checked) =>
                    setDraft((f) => ({ ...f, postedWeek: checked }))
                  }
                />
              }
              label="Posted in the last 7 days"
            />
          </div>
        </DialogContent>
        <DialogActions className="filter-dialog-actions">
          <Button
            startIcon={<RotateCcw size={15} />}
            onClick={() => setDraft(emptyFilters)}
          >
            Reset
          </Button>
          <Button
            variant="contained"
            onClick={() => {
              setFilters(draft);
              setFilterOpen(false);
            }}
          >
            Show opportunities
            <ArrowRight size={16} />
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={aboutOpen}
        onClose={() => setAboutOpen(false)}
        fullWidth
        maxWidth="xs"
      >
        <DialogTitle className="dialog-title">
          A new way to find your place
          <IconButton
            aria-label="Close about"
            onClick={() => setAboutOpen(false)}
          >
            <X size={20} />
          </IconButton>
        </DialogTitle>
        <DialogContent>
          <div className="about-symbol">
            <Compass size={35} />
          </div>
          <p>
            EzJobs brings companies and opportunities onto a map. Explore a
            neighbourhood, get to know a company, and save the roles that feel
            right.
          </p>
          <div className="about-steps">
            <span>
              <MapPin size={19} />
              Explore five cities
            </span>
            <span>
              <SlidersHorizontal size={19} />
              Find your kind of work
            </span>
            <span>
              <Bookmark size={19} />
              Keep a personal shortlist
            </span>
          </div>
          <p className="prototype-disclosure">
            This is an interactive UI prototype. Company names are real; roles,
            salaries, hiring counts and office locations are illustrative. Saved
            jobs stay in this browser. Live hiring data and accounts will follow
            after UI approval.
          </p>
        </DialogContent>
        <DialogActions>
          <Button variant="contained" onClick={() => setAboutOpen(false)}>
            Let’s explore
            <ArrowRight size={16} />
          </Button>
        </DialogActions>
      </Dialog>
      <Dialog
        open={!!previewJob}
        onClose={() => setPreviewJob(null)}
        fullWidth
        maxWidth="sm"
      >
        {previewJob && (
          <>
            <DialogTitle className="dialog-title">
              A possible next chapter
              <IconButton
                aria-label="Close job preview"
                onClick={() => setPreviewJob(null)}
              >
                <X size={20} />
              </IconButton>
            </DialogTitle>
            <DialogContent>
              <div className="job-preview-company">
                <BrandMark company={previewJob.company} />
                <span>
                  {previewJob.company.name}
                  <small>
                    {previewJob.company.area}, {city.label}
                  </small>
                </span>
                <span className="sample-job-chip">Sample role</span>
              </div>
              <h2 className="preview-title">{previewJob.job.title}</h2>
              <div className="preview-meta">
                <span>
                  <BriefcaseBusiness size={15} />
                  {previewJob.job.workplace}
                </span>
                <span>{salaryLabel(previewJob.job, cityId)} / year</span>
                <span>
                  <Clock3 size={15} />
                  {previewJob.job.days}d ago
                </span>
              </div>
              <h3>The opportunity</h3>
              <p>
                Join the {previewJob.job.team.toLowerCase()} team at{" "}
                {previewJob.company.name}. {previewJob.company.description} Work
                with a thoughtful, collaborative team to turn ambitious ideas
                into useful experiences.
              </p>
              <h3>What you could work on</h3>
              <ul className="job-bullets">
                <li>
                  Own meaningful projects from the first idea through to launch.
                </li>
                <li>
                  Partner with people across engineering, design and product.
                </li>
                <li>
                  Bring curiosity, clear thinking and care to the details.
                </li>
              </ul>
              <div className="prototype-disclosure">
                This role and salary are fictional examples for reviewing the
                experience. The company website opens in a new tab to explore
                independently.
              </div>
            </DialogContent>
            <DialogActions className="job-dialog-actions">
              <Button
                startIcon={
                  <Bookmark
                    size={17}
                    fill={
                      saved.includes(previewJob.job.id)
                        ? "currentColor"
                        : "none"
                    }
                  />
                }
                variant="outlined"
                onClick={() => toggleSave(previewJob.job)}
              >
                {saved.includes(previewJob.job.id) ? "Saved" : "Save role"}
              </Button>
              <Button
                component="a"
                href={previewJob.company.website}
                target="_blank"
                rel="noreferrer"
                variant="contained"
              >
                Explore company
                <ArrowUpRight size={16} />
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      <Snackbar
        open={!!toast}
        autoHideDuration={3000}
        onClose={() => setToast("")}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        action={
          <IconButton
            size="small"
            color="inherit"
            aria-label="Dismiss notification"
            onClick={() => setToast("")}
          >
            <X size={15} />
          </IconButton>
        }
      />
    </div>
  );
}
