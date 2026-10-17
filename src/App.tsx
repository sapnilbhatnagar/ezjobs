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
  Users,
  Globe,
  Map,
  List,
  CircleHelp,
  RotateCcw,
  Navigation,
  Clock3,
  Info,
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
  const [view, setView] = useState<MapView>({
    center: { ...city, lng: city.lng - 0.024 },
    zoom: city.zoom,
  });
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
  const [resultsOpen, setResultsOpen] = useState(true);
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
    setView({ center: { ...next, lng: next.lng - 0.024 }, zoom: next.zoom });
    setSearchBounds(null);
    setAreaChanged(false);
    setSelected(null);
    setLocationAnchor(null);
  }
  function resetView() {
    setView({ center: { ...city, lng: city.lng - 0.024 }, zoom: city.zoom });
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
          { x: width / 2 + (width > 700 ? 8 : 0), y: height / 2 },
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
      <main
        className={`discovery-layout ${mobileMap ? "show-mobile-map" : ""} ${activeCompany ? "has-selection" : ""} ${!resultsOpen ? "results-collapsed" : ""}`}
      >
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
        </section>
        <header className="app-header">
          <a className="wordmark" href="/" aria-label="EzJobs home">
            <img src="/favicon.svg" alt="" />
            <span>
              ezjobs<span className="wordmark-dot">.</span>
            </span>
            <span className="brand-caption">A different way to discover.</span>
          </a>
          <section className="search-toolbar glass" aria-label="Search jobs">
            <div className="search-field">
              <Search size={20} />
              <input
                ref={searchInput}
                aria-label="Search roles, companies or keywords"
                placeholder="Your next role, company or neighbourhood"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
              {query ? (
                <IconButton
                  aria-label="Clear search"
                  size="small"
                  onClick={() => setQuery("")}
                >
                  <X size={16} />
                </IconButton>
              ) : (
                <kbd>/</kbd>
              )}
            </div>
            <button
              className="location-select"
              aria-haspopup="menu"
              onClick={(e) => setLocationAnchor(e.currentTarget)}
            >
              <MapPin size={17} />
              <span>{city.label}</span>
              <ChevronDown size={14} />
            </button>
          </section>
          <div className="header-right">
            <button
              className="prototype-pill glass"
              onClick={() => setAboutOpen(true)}
            >
              <span />
              Prototype
            </button>
            <Tooltip title="About this prototype">
              <IconButton
                className="glass help-button"
                aria-label="About this prototype"
                onClick={() => setAboutOpen(true)}
              >
                <CircleHelp size={20} />
              </IconButton>
            </Tooltip>
            <button
              className="avatar glass"
              onClick={() => setAboutOpen(true)}
              aria-label="Prototype profile"
            >
              S<span />
            </button>
          </div>
        </header>
        <section className="filter-toolbar" aria-label="Job filters">
          <div className="filter-options">
            <button
              className={`filter-chip glass ${filters.team ? "selected" : ""}`}
              onClick={(e) =>
                setFilterMenu({ type: "team", anchor: e.currentTarget })
              }
            >
              <BriefcaseBusiness size={15} />
              {filters.team || "All roles"}
              <ChevronDown size={13} />
            </button>
            <button
              className={`filter-chip glass ${filters.workplace ? "selected" : ""}`}
              onClick={(e) =>
                setFilterMenu({ type: "workplace", anchor: e.currentTarget })
              }
            >
              {filters.workplace || "Workplace"}
              <ChevronDown size={13} />
            </button>
            <button
              className={`filter-chip glass ${filters.stage ? "selected" : ""}`}
              onClick={(e) =>
                setFilterMenu({ type: "stage", anchor: e.currentTarget })
              }
            >
              {filters.stage || "Company stage"}
              <ChevronDown size={13} />
            </button>
            <button
              className={`filter-chip more-filters glass ${filterCount ? "selected" : ""}`}
              onClick={() => {
                setDraft(filters);
                setFilterOpen(true);
              }}
            >
              <SlidersHorizontal size={15} />
              Filters
              {filterCount > 0 && (
                <span className="filter-number">{filterCount}</span>
              )}
            </button>
            {(filterCount > 0 || query || searchBounds) && (
              <button className="clear-filters glass" onClick={clearFilters}>
                <X size={12} />
                Clear
              </button>
            )}
          </div>
          <div className="map-location-badge glass">
            <span className="location-pulse" />
            <strong>{city.label}</strong>
            <span className="location-badge-divider" />
            <small>{visibleCompanyCount} companies in view</small>
          </div>
        </section>
        {!resultsOpen && (
          <button
            className="reopen-results glass"
            onClick={() => setResultsOpen(true)}
          >
            <List size={18} />
            {results.length} companies
            <ChevronDown size={14} />
          </button>
        )}
        <section
          className="results-panel material"
          aria-label={savedOnly ? "Saved job results" : "Company results"}
        >
          <nav className="nav-rail" aria-label="Workspace navigation">
            <button
              aria-label="Explore map"
              className={!savedOnly ? "active" : ""}
              onClick={() => {
                setSavedOnly(false);
                setSelected(null);
              }}
            >
              <Compass size={17} />
              Explore
            </button>
            <button
              aria-label="Saved jobs"
              className={savedOnly ? "active" : ""}
              onClick={() => {
                setSavedOnly(true);
                setSelected(null);
              }}
            >
              <Bookmark size={16} />
              Saved
              {saved.length > 0 && (
                <span className="saved-count">{saved.length}</span>
              )}
            </button>
            <Tooltip title="Hide results">
              <IconButton
                aria-label="Hide results"
                onClick={() => setResultsOpen(false)}
              >
                <X size={16} />
              </IconButton>
            </Tooltip>
          </nav>
          <div className="results-intro">
            <span className="eyebrow">
              {savedOnly ? "THE ONES YOU SAVED" : "OPPORTUNITY IS EVERYWHERE"}
            </span>
            <h1>
              {savedOnly ? "Your next possibilities." : "Find your place."}
            </h1>
            <p>
              {savedOnly ? (
                `Your shortlist in ${city.label}.`
              ) : (
                <>
                  <strong>{roleCount} roles</strong> at {results.length}{" "}
                  companies in {city.label}.
                </>
              )}
            </p>
          </div>
          <div className="results-heading">
            <span>{savedOnly ? "Your collection" : "Companies near you"}</span>
            <label className="sort-label">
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
                        {c.industry}
                        <span className="middle-dot">·</span>
                        {c.area}
                      </span>
                    </div>
                    <span className="company-arrow">
                      <ArrowUpRight size={17} />
                    </span>
                  </div>
                  <p>{c.description}</p>
                  <div className="company-card-foot">
                    <span className="workplace-label">
                      <span />
                      {[...new Set(c.jobs.map((j) => j.workplace))]
                        .slice(0, 2)
                        .join(" + ")}
                    </span>
                    <span className="roles-pill">
                      {c.jobs.length} roles
                      <ArrowRight size={12} />
                    </span>
                  </div>
                </button>
                <div className="featured-role">
                  <BriefcaseBusiness size={12} />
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
                      saved.includes(c.jobs[0].id) ? "Unsave job" : "Save job"
                    }
                  >
                    <IconButton
                      size="small"
                      aria-label={`${saved.includes(c.jobs[0].id) ? "Unsave" : "Save"} ${c.jobs[0].title} at ${c.name}`}
                      onClick={() => toggleSave(c.jobs[0])}
                    >
                      <Bookmark
                        size={15}
                        fill={
                          saved.includes(c.jobs[0].id) ? "currentColor" : "none"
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
                  <Search size={24} />
                </span>
                <h2>
                  {savedOnly
                    ? "Make room for possibility."
                    : "Nothing here just yet."}
                </h2>
                <p>
                  {savedOnly
                    ? `Save a role to build your ${city.label} shortlist.`
                    : "Try fewer filters, another search or a wider map area."}
                </p>
                <Button
                  variant="outlined"
                  onClick={() => {
                    clearFilters();
                    if (savedOnly) setSavedOnly(false);
                  }}
                >
                  {savedOnly ? "Explore companies" : "Reset search"}
                </Button>
              </div>
            )}
            <div className="results-end">
              <span />
              <p>You’re all caught up.</p>
              <small>Explore a little further.</small>
            </div>
          </div>
          <div className="results-panel-footer">
            <span className="tiny-dot" />
            Illustrative roles for UI review
            <Info size={13} />
          </div>
        </section>
        {activeCompany && (
          <aside
            className="company-detail material"
            aria-label={`${activeCompany.name} company details`}
          >
            <div className="detail-cover">
              <span
                className="cover-orb"
                style={{ background: activeCompany.color }}
              />
              <span className="cover-grid" />
              <IconButton
                className="close-detail glass"
                aria-label="Close company details"
                onClick={() => setSelected(null)}
              >
                <X size={18} />
              </IconButton>
              <span className="detail-city glass">
                <MapPin size={12} />
                {city.label}
              </span>
            </div>
            <div className="detail-body">
              <div className="detail-identity">
                <BrandMark company={activeCompany} />
                <span className="detail-hiring">
                  <span />
                  {activeCompany.jobs.length} sample roles
                </span>
              </div>
              <span className="detail-eyebrow">
                {activeCompany.industry} · {activeCompany.stage}
              </span>
              <h2>{activeCompany.name}</h2>
              <p>{activeCompany.description}</p>
              <div className="detail-tags">
                <span>
                  <MapPin size={13} />
                  {activeCompany.area}
                </span>
                <span>
                  <Users size={13} />
                  {activeCompany.size} people
                </span>
              </div>
              <a
                className="company-website"
                href={activeCompany.website}
                target="_blank"
                rel="noreferrer"
              >
                <Globe size={15} />
                Explore company
                <ArrowUpRight size={15} />
              </a>
              <div className="detail-role-heading">
                <h3>Your next chapter?</h3>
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
                      {salaryLabel(j, cityId)}
                      <span>·</span>
                      {j.workplace}
                    </p>
                  </div>
                  <IconButton
                    aria-label={`${saved.includes(j.id) ? "Unsave" : "Save"} ${j.title} at ${activeCompany.name}`}
                    onClick={() => toggleSave(j)}
                  >
                    <Bookmark
                      size={17}
                      fill={saved.includes(j.id) ? "currentColor" : "none"}
                    />
                  </IconButton>
                </div>
              ))}
              <div className="location-disclosure">
                <Info size={14} />
                <span>
                  Fictional roles and salaries.
                  <br />
                  Approximate location; office address unverified.
                </span>
              </div>
            </div>
          </aside>
        )}
        {!activeCompany && (
          <div className="map-hint glass">
            <span className="hint-icon">
              <Navigation size={18} />
            </span>
            <div>
              <strong>Great work could be right around here.</strong>
              <p>Pick a pin. Meet your next possibility.</p>
            </div>
            <span className="hint-sparkle">↗</span>
          </div>
        )}
        <button
          className="mobile-view-toggle glass"
          onClick={() => setMobileMap((v) => !v)}
        >
          {mobileMap ? <List size={17} /> : <Map size={17} />}{" "}
          {mobileMap ? "Show companies" : "Explore map"}
        </button>
        <div className="app-footer">
          <button onClick={() => setAboutOpen(true)}>
            <span className="status-dot" />
            Prototype · Sample data
            <ArrowUpRight size={11} />
          </button>
        </div>
      </main>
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
