import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bookmark,
  MapPin,
  Search,
  X,
  SlidersHorizontal,
  Compass,
  BriefcaseBusiness,
  Users,
  Globe,
  Map,
  List,
  CircleHelp,
  Clock3,
  Info,
  Ellipsis,
  Star,
  Laptop,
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
  companies as catalogue,
  salaryLabel,
  type CityId,
  type Company,
  type Job,
  type Team,
  type Workplace,
} from "./data/companies";
import {
  discover,
  listJobs,
  type ResultSort,
  emptyFilters,
  readSaved,
  type Filters,
} from "./lib/discovery";
import { fromScreen, withinBounds, type Bounds } from "./lib/geo/mercator";
import MapCanvas, { type MapView } from "./components/MapCanvas";
import BrandMark from "./components/BrandMark";
import JobResult from "./components/JobResult";
import ShortlistTransfer from "./components/ShortlistTransfer";
import {
  mergeShortlist,
  priorityFor,
  priorityLabel,
  priorityOptions,
  priorityRank,
  readPriorities,
  readShortlistLink,
  type Priority,
} from "./lib/shortlist";
import {
  readExplorerState,
  writeExplorerState,
  type ResultsMode,
} from "./lib/explorerState";

type FilterMenu = "team" | "workplace" | "stage";
export default function App() {
  const [initialState] = useState(() => readExplorerState(location.search));
  const searchInput = useRef<HTMLInputElement>(null);
  const inspectorRef = useRef<HTMLElement>(null);
  const selectionOrigin = useRef<HTMLElement | null>(null);
  const saveOrigin = useRef<HTMLElement | null>(null);
  const priorityRecovery = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        e.key === "/" &&
        !document.querySelector('[role="dialog"],[role="menu"]') &&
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
  const [cityId, setCityId] = useState<CityId>(initialState.city);
  const city = cities.find((c) => c.id === cityId)!;
  const [query, setQuery] = useState(initialState.query);
  const [filters, setFilters] = useState<Filters>(initialState.filters);
  const [saved, setSaved] = useState<string[]>(readSaved);
  const [priorities, setPriorities] = useState(readPriorities);
  const [priorityFilter, setPriorityFilter] = useState<Priority | "all">("all");
  const [priorityMenu, setPriorityMenu] = useState<{
    job: Job;
    company: Company;
    anchor: HTMLElement;
  } | null>(null);
  const [incoming, setIncoming] = useState(() =>
    readShortlistLink(location.hash),
  );
  const [transferOpen, setTransferOpen] = useState(!!incoming);
  const [savedOnly, setSavedOnly] = useState(initialState.savedOnly);
  const [resultsMode, setResultsMode] = useState<ResultsMode>(
    initialState.mode,
  );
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
  const [toastVersion, setToastVersion] = useState(0);
  const [undoChange, setUndoChange] = useState<{
    jobId: string;
    wasSaved: boolean;
  } | null>(null);
  const [sort, setSort] = useState<ResultSort>(initialState.sort);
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
  useEffect(() => {
    try {
      localStorage.setItem("ezjobs.priorities", JSON.stringify(priorities));
    } catch {
      setToast("Priorities will stay available for this session.");
    }
  }, [priorities]);
  useEffect(() => {
    const read = () => {
      const snapshot = readShortlistLink(location.hash);
      if (snapshot) {
        setIncoming(snapshot);
        setTransferOpen(true);
      }
    };
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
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
      filtered
        .map((company) => ({
          ...company,
          jobs: company.jobs.filter(
            (job) =>
              !savedOnly ||
              priorityFilter === "all" ||
              priorityFor(job.id, priorities) === priorityFilter,
          ),
        }))
        .filter((company) => company.jobs.length)
        .sort((a, b) =>
          sort === "salary"
            ? Math.max(...b.jobs.map((j) => j.salary)) -
              Math.max(...a.jobs.map((j) => j.salary))
            : sort === "newest"
              ? Math.min(...a.jobs.map((j) => j.days)) -
                Math.min(...b.jobs.map((j) => j.days))
              : 0,
        ),
    [filtered, sort, savedOnly, priorityFilter, priorities],
  );
  const roleCount = results.reduce((n, c) => n + c.jobs.length, 0);
  const activeCompany = results.find((c) => c.id === selected);
  const filterCount = Object.values(filters).filter(Boolean).length;
  const visibleCompanyCount = bounds
    ? results.filter((c) => withinBounds(c, bounds)).length
    : results.length;
  const showJobs = savedOnly || resultsMode === "jobs";
  const jobResults = useMemo(() => {
    const jobs = listJobs(results, sort);
    return savedOnly && sort === "recommended"
      ? jobs.sort(
          (a, b) =>
            priorityRank[priorityFor(a.job.id, priorities)] -
            priorityRank[priorityFor(b.job.id, priorities)],
        )
      : jobs;
  }, [results, sort, savedOnly, priorities]);
  const topPickCompanies = catalogue
    .filter((company) =>
      company.jobs.some(
        (job) =>
          saved.includes(job.id) && priorityFor(job.id, priorities) === "top",
      ),
    )
    .map((company) => company.id);
  const savedElsewhere = cities.filter(
    (candidate) =>
      candidate.id !== cityId &&
      catalogue.some(
        (company) =>
          company.city === candidate.id &&
          company.jobs.some((job) => saved.includes(job.id)),
      ),
  );
  const hasSearchContext = !!(query || filterCount || searchBounds);
  const activeFilters: { key: keyof Filters; label: string }[] = [
    ...(filters.team ? [{ key: "team" as const, label: filters.team }] : []),
    ...(filters.workplace
      ? [{ key: "workplace" as const, label: filters.workplace }]
      : []),
    ...(filters.stage ? [{ key: "stage" as const, label: filters.stage }] : []),
    ...(filters.salary
      ? [
          {
            key: "salary" as const,
            label: `${city.currency}${filters.salary}${cityId === "bangalore" ? "L" : "k"}+`,
          },
        ]
      : []),
    ...(filters.seniorOnly
      ? [{ key: "seniorOnly" as const, label: "Senior roles" }]
      : []),
    ...(filters.postedWeek
      ? [{ key: "postedWeek" as const, label: "Last 7 days" }]
      : []),
  ];
  useEffect(() => {
    const search = writeExplorerState(
      { city: cityId, query, filters, mode: resultsMode, sort, savedOnly },
      location.search,
    );
    if (search !== location.search)
      history.replaceState(
        null,
        "",
        `${location.pathname}${search}${location.hash}`,
      );
  }, [cityId, query, filters, resultsMode, sort, savedOnly]);
  useEffect(() => {
    const restore = () => {
      const state = readExplorerState(location.search);
      setCityId(state.city);
      setQuery(state.query);
      setFilters(state.filters);
      setResultsMode(state.mode);
      setSort(state.sort);
      setSavedOnly(state.savedOnly);
      setSelected(null);
      setSearchBounds(null);
      const next = cities.find((c) => c.id === state.city)!;
      setView({ center: { ...next, lng: next.lng - 0.024 }, zoom: next.zoom });
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, []);
  useEffect(() => {
    if (!selected) return;
    const frame = requestAnimationFrame(() => {
      if (!document.querySelector('[role="dialog"]'))
        inspectorRef.current?.focus({ preventScroll: true });
      const list = document.querySelector(".company-list");
      const row = list?.querySelector<HTMLElement>(
        `[data-company="${selected}"]`,
      );
      if (list && row && innerWidth > 600) {
        const area = list.getBoundingClientRect(),
          card = row.getBoundingClientRect();
        if (card.top < area.top || card.bottom > area.bottom)
          list.scrollTo({
            top: list.scrollTop + card.top - area.top - 8,
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
              ? "instant"
              : "smooth",
          });
      }
    });
    return () => cancelAnimationFrame(frame);
  }, [selected]);
  useEffect(() => {
    const close = (event: KeyboardEvent) => {
      if (
        event.key === "Escape" &&
        selected &&
        !document.querySelector('[role="dialog"],[role="menu"]')
      ) {
        event.preventDefault();
        closeCompany();
      }
    };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [selected]);
  function closeCompany() {
    setSelected(null);
    requestAnimationFrame(() => {
      const original = selectionOrigin.current;
      if (
        original?.isConnected &&
        getComputedStyle(original).visibility !== "hidden" &&
        original.getClientRects().length
      )
        original.focus({ preventScroll: true });
      else
        document
          .querySelector<HTMLElement>(".map-canvas")
          ?.focus({ preventScroll: true });
    });
  }
  function openRole(company: Company, job: Job) {
    selectCompany(company);
    setPreviewJob({ company, job });
  }
  function undoSave() {
    if (!undoChange) return;
    const { jobId, wasSaved } = undoChange;
    setSaved((current) =>
      wasSaved
        ? current.includes(jobId)
          ? current
          : [...current, jobId]
        : current.filter((id) => id !== jobId),
    );
    setUndoChange(null);
    setToast(wasSaved ? "Role restored to saved" : "Save undone");
    requestAnimationFrame(() => {
      if (saveOrigin.current?.isConnected)
        saveOrigin.current.focus({ preventScroll: true });
      else
        document
          .querySelector<HTMLElement>(`[data-job="${jobId}"] button`)
          ?.focus({ preventScroll: true });
    });
    setToastVersion((v) => v + 1);
  }
  function changeCity(id: CityId) {
    const next = cities.find((c) => c.id === id)!;
    setCityId(id);
    if (next.currency !== city.currency)
      setFilters((current) => ({ ...current, salary: 0 }));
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
    selectionOrigin.current = document.activeElement as HTMLElement;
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
    saveOrigin.current = document.activeElement as HTMLElement;
    if (savedOnly && jobResults.length === 1 && saved.includes(job.id))
      requestAnimationFrame(() => {
        if (!document.querySelector('[role="dialog"]'))
          document
            .querySelector<HTMLElement>(".MuiSnackbarContent-action button")
            ?.focus();
      });
    setUndoChange({ jobId: job.id, wasSaved: saved.includes(job.id) });
    setToastVersion((v) => v + 1);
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
    setPriorityFilter("all");
  }
  function setPriority(job: Job, priority: Priority) {
    priorityRecovery.current =
      !!priorityMenu &&
      savedOnly &&
      priorityFilter !== "all" &&
      priority !== priorityFilter;
    setPriorities((current) => ({ ...current, [job.id]: priority }));
    setSaved((current) =>
      current.includes(job.id) ? current : [...current, job.id],
    );
    setPriorityMenu(null);
    setUndoChange(null);
    setToastVersion((version) => version + 1);
    setToast(`${priorityLabel(priority)} set for ${job.title}`);
  }
  function closeTransfer() {
    setTransferOpen(false);
    setIncoming(null);
    if (new URLSearchParams(location.hash.slice(1)).has("shortlist"))
      history.replaceState(null, "", location.pathname + location.search);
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
            topPicks={topPickCompanies}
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
            <img src="/favicon.svg?v=coral-1" alt="" />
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
                maxLength={250}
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
              aria-expanded={!!locationAnchor}
              onClick={(e) => setLocationAnchor(e.currentTarget)}
            >
              <MapPin size={17} />
              <span>{city.label}</span>
              <Ellipsis size={14} />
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
              aria-haspopup="menu"
              aria-expanded={filterMenu?.type === "team"}
              onClick={(e) =>
                setFilterMenu({ type: "team", anchor: e.currentTarget })
              }
            >
              <BriefcaseBusiness size={15} />
              {filters.team || "All roles"}
              <Ellipsis size={13} />
            </button>
            <button
              className={`filter-chip glass ${filters.workplace ? "selected" : ""}`}
              aria-haspopup="menu"
              aria-expanded={filterMenu?.type === "workplace"}
              onClick={(e) =>
                setFilterMenu({ type: "workplace", anchor: e.currentTarget })
              }
            >
              {filters.workplace || "Workplace"}
              <Ellipsis size={13} />
            </button>
            <button
              className={`filter-chip glass ${filters.stage ? "selected" : ""}`}
              aria-haspopup="menu"
              aria-expanded={filterMenu?.type === "stage"}
              onClick={(e) =>
                setFilterMenu({ type: "stage", anchor: e.currentTarget })
              }
            >
              {filters.stage || "Company stage"}
              <Ellipsis size={13} />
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
            <small>
              {visibleCompanyCount}{" "}
              {visibleCompanyCount === 1 ? "company" : "companies"} in view
            </small>
          </div>
        </section>
        {!resultsOpen && (
          <button
            className="reopen-results glass"
            onClick={() => setResultsOpen(true)}
          >
            <List size={18} />
            {results.length} companies
            <Ellipsis size={14} />
          </button>
        )}
        <section
          className="results-panel material"
          aria-label={
            savedOnly
              ? "Saved job results"
              : showJobs
                ? "Job results"
                : "Company results"
          }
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
              {savedOnly
                ? "A LITTLE CLOSER TO YOUR NEXT MOVE"
                : "OPPORTUNITY IS EVERYWHERE"}
            </span>
            <h1>{savedOnly ? "Your saved roles." : "Find your place."}</h1>
            <p aria-live="polite" aria-atomic="true">
              {savedOnly ? (
                `${roleCount} ${roleCount === 1 ? "role" : "roles"} saved in ${city.label}.`
              ) : (
                <>
                  <strong>
                    {roleCount} {roleCount === 1 ? "role" : "roles"}
                  </strong>{" "}
                  at {results.length}{" "}
                  {results.length === 1 ? "company" : "companies"} in{" "}
                  {city.label}.
                </>
              )}
            </p>
            {savedOnly && (
              <p className="shortlist-guidance">
                Prioritise here. Follow up on the web.
              </p>
            )}
          </div>
          {savedOnly && (
            <div className="shortlist-tools">
              <div
                className="priority-filters"
                role="group"
                aria-label="Shortlist priority"
              >
                {(
                  [{ value: "all", label: "All" }, ...priorityOptions] as const
                ).map((option) => (
                  <button
                    key={option.value}
                    aria-pressed={priorityFilter === option.value}
                    onClick={() => {
                      setPriorityFilter(option.value);
                      setSelected(null);
                    }}
                  >
                    {option.label}
                    <span>
                      {filtered.reduce(
                        (count, company) =>
                          count +
                          company.jobs.filter(
                            (job) =>
                              option.value === "all" ||
                              priorityFor(job.id, priorities) === option.value,
                          ).length,
                        0,
                      )}
                    </span>
                  </button>
                ))}
              </div>
              {!!saved.length && (
                <button
                  className="handoff-button"
                  onClick={() => setTransferOpen(true)}
                >
                  <Laptop size={16} />
                  Continue on the web<span>{saved.length} saved</span>
                </button>
              )}
            </div>
          )}
          {hasSearchContext && (
            <div
              className="active-filter-list"
              aria-label="Active search filters"
            >
              {query && (
                <button
                  title={query}
                  onClick={() => setQuery("")}
                  aria-label="Remove search keyword"
                >
                  Search: {query}
                  <X size={11} />
                </button>
              )}
              {activeFilters.map(({ key, label }) => (
                <button
                  key={key}
                  onClick={() =>
                    setFilters((current) => ({
                      ...current,
                      [key]: emptyFilters[key],
                    }))
                  }
                  aria-label={`Remove ${label} filter`}
                >
                  {label}
                  <X size={11} />
                </button>
              ))}
              {searchBounds && (
                <button
                  className="area-scope-filter"
                  onClick={() => {
                    setSearchBounds(null);
                    setAreaChanged(false);
                  }}
                  aria-label="Search the whole city"
                >
                  This map area
                  <X size={11} />
                </button>
              )}
            </div>
          )}
          <div className="results-heading">
            {savedOnly ? (
              <span>
                {roleCount} saved {roleCount === 1 ? "role" : "roles"}
              </span>
            ) : (
              <div
                className="results-mode"
                role="group"
                aria-label="Result type"
              >
                <button
                  aria-pressed={resultsMode === "companies"}
                  onClick={() => setResultsMode("companies")}
                >
                  Companies<span>{results.length}</span>
                </button>
                <button
                  aria-pressed={resultsMode === "jobs"}
                  onClick={() => setResultsMode("jobs")}
                >
                  Jobs<span>{roleCount}</span>
                </button>
              </div>
            )}
            <Select
              className="sort-control"
              variant="standard"
              disableUnderline
              value={sort}
              onChange={(e) => setSort(e.target.value as ResultSort)}
              inputProps={{ "aria-label": "Sort results" }}
              IconComponent={Ellipsis}
            >
              <MenuItem value="recommended">
                {savedOnly ? "Priority order" : "Discovery order"}
              </MenuItem>
              <MenuItem value="newest">Newest roles</MenuItem>
              <MenuItem value="salary">Highest salary</MenuItem>
            </Select>
          </div>
          <div className="company-list">
            {showJobs
              ? jobResults.map(({ company, job }) => (
                  <JobResult
                    key={job.id}
                    company={company}
                    job={job}
                    saved={saved.includes(job.id)}
                    selected={selected === company.id}
                    onOpen={() => openRole(company, job)}
                    onCompany={() => selectCompany(company)}
                    onSave={() => toggleSave(job)}
                    onHover={setHovered}
                    priority={
                      savedOnly ? priorityFor(job.id, priorities) : undefined
                    }
                    onPriority={(anchor) =>
                      setPriorityMenu({ job, company, anchor })
                    }
                  />
                ))
              : results.map((c) => (
                  <article
                    className={`company-card ${hovered === c.id ? "hovered" : ""} ${selected === c.id ? "selected" : ""}`}
                    key={c.id}
                    data-company={c.id}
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
                          {c.jobs.length}{" "}
                          {c.jobs.length === 1 ? "role" : "roles"}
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
                            size={15}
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
                  <Search size={24} />
                </span>
                <h2>
                  {savedOnly
                    ? saved.length
                      ? "Your roles are still here."
                      : "Make room for possibility."
                    : "Nothing here just yet."}
                </h2>
                <p>
                  {savedOnly
                    ? priorityFilter !== "all"
                      ? "Try another priority to see more saved roles."
                      : hasSearchContext
                        ? "Your search or filters may be hiding saved roles."
                        : savedElsewhere.length
                          ? "Your saved roles are in another city."
                          : `Save a role to build your ${city.label} shortlist.`
                    : "Try fewer filters, another search or a wider map area."}
                </p>
                <Button
                  variant="outlined"
                  onClick={() => {
                    clearFilters();
                    if (
                      savedOnly &&
                      !hasSearchContext &&
                      priorityFilter === "all"
                    ) {
                      if (savedElsewhere.length)
                        changeCity(savedElsewhere[0].id);
                      else setSavedOnly(false);
                    }
                  }}
                >
                  {savedOnly
                    ? priorityFilter !== "all"
                      ? "Show all priorities"
                      : hasSearchContext
                        ? "Clear filters"
                        : savedElsewhere.length
                          ? `View saved in ${savedElsewhere[0].label}`
                          : "Explore companies"
                    : "Reset search"}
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
            key={activeCompany.id}
            ref={inspectorRef}
            tabIndex={-1}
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
                onClick={closeCompany}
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
              <MapPin size={18} />
            </span>
            <div>
              <strong>Great work could be right around here.</strong>
              <p>Pick a pin. Meet your next possibility.</p>
            </div>
          </div>
        )}
        <nav className="mobile-nav glass" aria-label="Mobile discovery">
          <button
            aria-label="Explore map on phone"
            aria-pressed={mobileMap && !activeCompany}
            onClick={() => {
              setSelected(null);
              setMobileMap(true);
              setSavedOnly(false);
            }}
          >
            <Map size={19} />
            <span>Map</span>
          </button>
          <button
            aria-label="Browse jobs on phone"
            aria-pressed={!mobileMap && !savedOnly}
            onClick={() => {
              setSelected(null);
              setResultsOpen(true);
              setMobileMap(false);
              setSavedOnly(false);
              setResultsMode("jobs");
            }}
          >
            <List size={19} />
            <span>Jobs</span>
          </button>
          <button
            aria-label="Open shortlist on phone"
            aria-pressed={!mobileMap && savedOnly}
            onClick={() => {
              setSelected(null);
              setResultsOpen(true);
              setMobileMap(false);
              setSavedOnly(true);
            }}
          >
            <Bookmark size={19} />
            <span>Shortlist{saved.length ? ` · ${saved.length}` : ""}</span>
          </button>
        </nav>
        <div className="app-footer">
          <button onClick={() => setAboutOpen(true)}>
            <span className="status-dot" />
            Prototype · Sample data
          </button>
        </div>
      </main>
      <ShortlistTransfer
        key={transferOpen ? "open" : "closed"}
        open={transferOpen}
        saved={saved}
        priorities={priorities}
        incoming={incoming}
        onClose={closeTransfer}
        onImport={() => {
          if (!incoming) return;
          const merged = mergeShortlist({ saved, priorities }, incoming);
          setSaved(merged.saved);
          setPriorities(merged.priorities);
          const company = catalogue.find((company) =>
            company.jobs.some((job) => incoming.saved.includes(job.id)),
          );
          if (company) changeCity(company.city);
          clearFilters();
          setSavedOnly(true);
          setResultsOpen(true);
          setMobileMap(false);
          setSelected(null);
          closeTransfer();
          setToast("Shortlist added to this browser");
          setUndoChange(null);
          setToastVersion((version) => version + 1);
        }}
      />
      <Menu
        anchorEl={priorityMenu?.anchor}
        open={!!priorityMenu}
        onClose={() => setPriorityMenu(null)}
        slotProps={{
          transition: {
            onExited: () => {
              if (priorityRecovery.current) {
                document
                  .querySelector<HTMLElement>(
                    '.priority-filters button[aria-pressed="true"]',
                  )
                  ?.focus();
                priorityRecovery.current = false;
              }
            },
          },
        }}
      >
        {priorityOptions.map((option) => (
          <MenuItem
            key={option.value}
            selected={
              !!priorityMenu &&
              priorityFor(priorityMenu.job.id, priorities) === option.value
            }
            onClick={() =>
              priorityMenu && setPriority(priorityMenu.job, option.value)
            }
          >
            <Star
              size={16}
              fill={option.value === "top" ? "currentColor" : "none"}
            />
            <span className="priority-menu-label">
              {option.label}
              <small>{option.hint}</small>
            </span>
          </MenuItem>
        ))}
      </Menu>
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
            {c.id === cityId && (
              <span className="current-city-label">Current</span>
            )}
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
          <Button onClick={() => setDraft(emptyFilters)}>Reset</Button>
          <Button
            variant="contained"
            onClick={() => {
              setFilters(draft);
              setFilterOpen(false);
            }}
          >
            Show opportunities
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
              <div className="preview-priorities">
                <h3>Where does this role fit?</h3>
                <p>Choose a priority to save it to your shortlist.</p>
                <div role="group" aria-label="Role priority">
                  {priorityOptions.map((option) => (
                    <button
                      key={option.value}
                      className={`priority-${option.value}`}
                      aria-pressed={
                        saved.includes(previewJob.job.id) &&
                        priorityFor(previewJob.job.id, priorities) ===
                          option.value
                      }
                      onClick={() => setPriority(previewJob.job, option.value)}
                    >
                      {option.value === "top" && <Star size={14} />}
                      {option.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="desktop-job-reading">
                <h3>The opportunity</h3>
                <p>
                  Join the {previewJob.job.team.toLowerCase()} team at{" "}
                  {previewJob.company.name}. {previewJob.company.description}{" "}
                  Work with a thoughtful, collaborative team to turn ambitious
                  ideas into useful experiences.
                </p>
                <h3>What you could work on</h3>
                <ul className="job-bullets">
                  <li>
                    Own meaningful projects from the first idea through to
                    launch.
                  </li>
                  <li>
                    Partner with people across engineering, design and product.
                  </li>
                  <li>
                    Bring curiosity, clear thinking and care to the details.
                  </li>
                </ul>
              </div>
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
                className="web-research-action"
                component="a"
                href={previewJob.company.website}
                target="_blank"
                rel="noreferrer"
                variant="contained"
              >
                Explore company
              </Button>
              <Button
                className="phone-handoff-action"
                variant="contained"
                onClick={() => {
                  setSaved((current) =>
                    current.includes(previewJob.job.id)
                      ? current
                      : [...current, previewJob.job.id],
                  );
                  setTransferOpen(true);
                }}
              >
                Continue on web
              </Button>
            </DialogActions>
          </>
        )}
      </Dialog>
      <Snackbar
        key={toastVersion}
        open={!!toast}
        autoHideDuration={5000}
        onClose={() => {
          setToast("");
          setUndoChange(null);
        }}
        message={toast}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        action={
          <>
            {undoChange && (
              <Button color="inherit" size="small" onClick={undoSave}>
                Undo
              </Button>
            )}
            <IconButton
              size="small"
              color="inherit"
              aria-label="Dismiss notification"
              onClick={() => {
                setToast("");
                setUndoChange(null);
              }}
            >
              <X size={15} />
            </IconButton>
          </>
        }
      />
    </div>
  );
}
