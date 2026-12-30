import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  MapPin,
  Search,
  X,
  SlidersHorizontal,
  BriefcaseBusiness,
  List,
  Info,
  Ellipsis,
  Star,
  Laptop,
  Lock,
  Keyboard,
  Target,
  Route as TourIcon,
  Sparkles,
} from "lucide-react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  Menu,
  MenuItem,
  Select,
  Snackbar,
  ThemeProvider,
} from "@mui/material";
import Tooltip from "./components/Tooltip";
import {
  cities as exampleCities,
  companies as exampleCatalogue,
  type CityId,
  type Company,
  type Job,
  type Team,
  type Workplace,
} from "./data/companies";
import {
  discover,
  listJobs,
  salaryFloor,
  type ResultSort,
  emptyFilters,
  type Filters,
} from "./lib/discovery";
import { DEFAULT_POSTED, POSTED_WINDOWS, postedParam } from "../shared/postingWindows";
import {
  distanceKm,
  distanceLabel,
  travelEstimate,
  withinBounds,
  type Bounds,
  type LngLat,
} from "./lib/geo/mercator";
import { useWorkspaceStage } from "./lib/WorkspaceStage";
import { stages as applicationStages } from "./lib/tracker";
import MapCanvas, { openingMapView, type FocusRoles, type MapFocus } from "./components/MapCanvas";
import { readSavedView } from "./lib/geo/globe";
import { companyInsights, newestLabel } from "./lib/companyInsights";
import { useFeedPulse } from "./lib/useFeedPulse";
import { ago, isNew, postedAge } from "./lib/freshness";
import BrandMark from "./components/BrandMark";
import CompanyPanel from "./components/CompanyPanel";
import { useInteractionSound } from "./lib/useInteractionSound";
import { useWorkspaceAppearance } from "./lib/useWorkspaceAppearance";
import JobResult from "./components/JobResult";
import JobDetail from "./components/JobDetail";
import ProductControls from "./components/ProductControls";
import { backendConfigured } from "./lib/backend";
import { canMapJob, canMeasureDistance, personalMapCompanies } from "./lib/catalogueTypes";
import {
  useCatalogue,
  useMapCatalogue,
  useGeographies,
  useSavedCatalogue,
  mergeCompanies,
  fetchRole,
} from "./lib/useCatalogue";
import { useWorkspace } from "./lib/Workspace";
import { useAccess } from "./lib/Access";
import { useAuth } from "./lib/Auth";
import { useExplored } from "./lib/useExplored";
import MapTour from "./components/MapTour";
import TraverseSetup, { type TraversePlan } from "./components/TraverseSetup";
import { orderRoute } from "./lib/useExplored";
import { interpretQuery } from "./lib/queryIntent";
import { lockNumber } from "./lib/accessRules";
import "./tour.css";
import "./stage.css";
import "./freshness.css";
import "./map-focus.css";
import { isWorldMap } from "./lib/cityAtlas";
import { AppLink } from "./lib/navigation";
import ShortlistTransfer from "./components/ShortlistTransfer";
import {
  mergeShortlist,
  priorityFor,
  priorityLabel,
  priorityOptions,
  priorityRank,
  readShortlistLink,
  type Priority,
} from "./lib/shortlist";
import {
  readExplorerState,
  writeExplorerState,
  type ResultsMode,
} from "./lib/explorerState";
import "./surfaces.css";
import "./workspace-daylight.css";

import { installHoverGlow } from "./lib/hoverGlow";
import { track, trackHub, trackRole } from "./lib/analytics";
import { useAnalyticsConsent, useTrackSearch } from "./lib/useAnalytics";
const AccountMenu = lazy(() => import("./components/AccountMenu"));

const STAGE_OPTIONS = ["Growth", "Series B", "Series C", "Series D", "Series E", "Series F", "Series G", "Public", "Bootstrapped"];
type FilterMenu = "team" | "workplace" | "stage";
// The map stays mounted beneath the tracker (20 October 2026), so its keyboard
// shortcuts and URL state only apply while the map itself is the page.
const mapIsPage = () => location.pathname !== "/tracker";
// Home is a point the person chooses on the map; it never leaves this browser.
const HOME_KEY = "ezjobs.home";
function readHome(): LngLat | null {
  try {
    const value = JSON.parse(localStorage.getItem(HOME_KEY) ?? "null");
    return value && Number.isFinite(value.lat) && Number.isFinite(value.lng)
      ? { lat: value.lat, lng: value.lng }
      : null;
  } catch {
    return null;
  }
}
const DISTANCES = [2, 5, 10] as const;
const noCompanies: Company[] = [];

export default function App({ overlaid = false }: { overlaid?: boolean }) {
  const {
    paletteId,
    palette,
    theme: workspaceTheme,
    style: workspaceStyle,
    choosePalette,
    clusterStyle,
    chooseClusterStyle,
  } = useWorkspaceAppearance();
  const sound = useInteractionSound();
  const access = useAccess();
  const auth = useAuth();
  // Arriving from a confirmed email or a fresh sign-in: say so, then tidy the address bar.
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const welcome = params.get("welcome");
    if (!welcome) return;
    params.delete("welcome");
    history.replaceState(null, "", location.pathname + (params.size ? `?${params}` : "") + location.hash);
    setToast(
      welcome === "back"
        ? `Signed in as ${auth.user?.email ?? "you"}.`
        : `Email confirmed. Welcome to EzJobs${auth.user?.email ? `, ${auth.user.email}` : ""}.`,
    );
    setToastVersion((v) => v + 1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [auth.user?.id]);
  // Paid accounts ask the catalogue for everything; Free includes previews of all jobs.
  const accessParam =
    backendConfigured && access.active ? ("full" as const) : undefined;
  const explored = useExplored();
  // Traverse: a planned walk through the map's companies (20 October 2026).
  const [traverseOpen, setTraverseOpen] = useState(false);
  const [tour, setTour] = useState<{ id: number; plan: TraversePlan; route: Company[] } | null>(null);
  const [tourIndex, setTourIndex] = useState(-1);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<LngLat | null>(null);
  // Handle older cached map responses with masked company ids.
  const companyLocked = (c: Company) => !access.companyOpen(c.canonicalId);
  const lockedLabel = (c: Company) => `Company #${lockNumber(c.canonicalId ?? c.id)}`;
  // Beneath the tracker the map is either a still backdrop (list and board) or, in the tracker's
  // Map view, a live map of the person's applications.
  const stage = useWorkspaceStage();
  const overlayMode = !overlaid
    ? "none"
    : stage.trackerView === "map"
      ? "map"
      : "cover";
  const [home, setHomeState] = useState<LngLat | null>(readHome);
  const setHome = (next: LngLat | null) => {
    setHomeState(next);
    if (!next) setMaxKm(null);
    try {
      if (next) localStorage.setItem(HOME_KEY, JSON.stringify(next));
      else localStorage.removeItem(HOME_KEY);
    } catch {
      /* Home lasts for this visit. */
    }
  };
  const [maxKm, setMaxKm] = useState<number | null>(null);
  const [nearest, setNearest] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(() => !overlaid && new URLSearchParams(location.search).get("shortcuts") === "1");
  const distanceTo = (c: Company) =>
    home && canMeasureDistance(c) ? distanceKm(home, c) : Infinity;
  const withinHome = (c: Company) => !home || !maxKm || distanceTo(c) <= maxKm;

  const [compactLayout, setCompactLayout] = useState(
    () => matchMedia("(max-width:1100px)").matches,
  );
  useEffect(() => {
    const media = matchMedia("(max-width:1100px)");
    const update = () => setCompactLayout(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  const [initialState] = useState(() => readExplorerState(location.search));
  const searchInput = useRef<HTMLInputElement>(null);
  const inspectorRef = useRef<HTMLElement>(null);
  const selectionOrigin = useRef<HTMLElement | null>(null);
  const saveOrigin = useRef<HTMLElement | null>(null);
  const priorityRecovery = useRef(false);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (
        !mapIsPage() ||
        e.metaKey ||
        e.ctrlKey ||
        e.altKey ||
        document.querySelector('[role="dialog"],[role="menu"]') ||
        (e.target as HTMLElement).closest(
          "input,textarea,select,[contenteditable=true]",
        )
      )
        return;
      if (e.key === "/") {
        e.preventDefault();
        searchInput.current?.focus();
      } else if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen(true);
      } else if (e.key === "t" || e.key === "T") {
        e.preventDefault();
        setTraverseOpen(true);
      } else if (e.key === "h" || e.key === "H") {
        e.preventDefault();
        document
          .querySelector<HTMLElement>('.map-controls button[aria-label*="home" i]')
          ?.click();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);
  const geographies = useGeographies();
  const cities = useMemo(() => backendConfigured
    ? geographies.cities.map((c) => ({
        ...c,
        currency: ({ GBP: "£", USD: "$", EUR: "€", INR: "₹" } as Record<string, string>)[c.currency] ?? c.currency,
      }))
    : exampleCities, [geographies.cities]);
  const [cityId, setCityId] = useState<CityId>(initialState.city);
  const market = cities.find(c => c.id === cityId);
  // Query the requested market immediately. A slow city list must never redirect the
  // search, seed a different city's camera or fetch tiles for a guessed location.
  const city = market ?? {
    id: cityId,
    label: cityId.replaceAll("-", " ").replace(/\b[a-z]/g, c => c.toUpperCase()),
    currency: "",
  };
  const country = geographies.cities.find((c) => c.id === cityId)?.country_code;
  const [query, setQuery] = useState(initialState.query);
  const [filters, setFilters] = useState<Filters>(initialState.filters);
  const {
    saved,
    setSaved,
    priorities,
    setPriorities,
    applications,
    companies: workspaceCompanies = noCompanies,
    cloud,
    pending,
    retrySync,
    loading: workspaceLoading,
    prioritise: savePriority,
    storageNotice,
  } = useWorkspace();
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
  const [camera, setView] = useState(() => openingMapView(location.search, overlaid));
  const [bounds, setBounds] = useState<Bounds | null>(null);
  const [searchBounds, setSearchBounds] = useState<Bounds | null>(null);
  const [locationAnchor, setLocationAnchor] = useState<HTMLElement | null>(
    null,
  );
  const [filterMenu, setFilterMenu] = useState<{
    type: FilterMenu;
    anchor: HTMLElement;
  } | null>(null);
  const [filterOpen, setFilterOpen] = useState(false);
  const [draft, setDraft] = useState<Filters>(emptyFilters);
  const [accountAnchor, setAccountAnchor] = useState<HTMLElement | null>(null);
  // Loaded on first open and kept mounted, so its data dialog outlives the menu.
  const [accountLoaded, setAccountLoaded] = useState(false);
  useEffect(() => {
    if (accountAnchor) setAccountLoaded(true);
  }, [accountAnchor]);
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
  useEffect(() => {
    if (!storageNotice) return;
    setToast(storageNotice);
  }, [storageNotice]);
  const [resultsOpen, setResultsOpen] = useState(true);
  // The camera's last flight to a chosen company, and the open map it settled into.
  const [focusTarget, setFocusTarget] = useState<MapFocus | null>(null);
  const [focusBounds, setFocusBounds] = useState<{ left: number; right: number }>({ left: 0, right: 0 });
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
  const [sort, setSort] = useState<ResultSort>(initialState.sort);
  // Live feed: new roles are offered as they arrive, never pushed under the reader.
  // Founder, 9 December 2026: roles refresh by themselves when nothing is open; while someone reads
  // a company or a role, the change waits behind "N new roles · Show".
  const quietRef = useRef<() => boolean>(() => true);
  // Tracker pins come from saved and tracked roles. Leave discovery idle
  // until the map itself is visible.
  const exploring = !overlaid && !savedOnly;
  const feed = useFeedPulse(city.id, backendConfigured && exploring, () => quietRef.current());
  quietRef.current = () => !selected && !previewJob;
  const listRef = useRef<HTMLDivElement>(null);
  // Searches are understood before they run: role, sector, work mode, seniority and pay.
  const intent = useMemo(() => interpretQuery(query, city.id), [query, city.id]);
  const analyticsConsent = useAnalyticsConsent();
  useEffect(() => { if (!overlaid) trackHub(city.id); }, [city.id, overlaid, analyticsConsent]);
  useTrackSearch(query, city.id, intent, !overlaid && !savedOnly);
  const remote = useCatalogue(
    {
      city: intent.city ?? city.id,
      query: intent.keywords,
      roles: intent.roles.length ? intent.roles : undefined,
      sector: intent.sector,
      team: filters.team,
      workplace: filters.workplace || intent.workplace,
      stage: filters.stage,
      min_salary: filters.salary
        ? salaryFloor(city.id, filters.salary)
        : intent.minSalary,
      sort: sort === "salary" ? "salary" : "recent",
      senior_only: filters.seniorOnly || intent.senior,
      sponsor_only: filters.sponsorOnly || undefined,
      tech_only: !filters.allIndustries || undefined,
      posted_days: filters.posted,
      access: accessParam,
      v: feed.refreshKey,
      ...(searchBounds ? { ...searchBounds, located_only: true } : {}),
    },
    exploring,
    150,
    undefined,
    "both",
    country,
  );
  const mapCatalogue = useMapCatalogue(
    {
      city: intent.city ?? city.id,
      query: intent.keywords,
      roles: intent.roles.length ? intent.roles : undefined,
      sector: intent.sector,
      team: filters.team,
      workplace: filters.workplace || intent.workplace,
      stage: filters.stage,
      min_salary: filters.salary
        ? salaryFloor(city.id, filters.salary)
        : intent.minSalary,
      sort: "recent",
      senior_only: filters.seniorOnly || intent.senior,
      sponsor_only: filters.sponsorOnly || undefined,
      tech_only: !filters.allIndustries || undefined,
      posted_days: filters.posted,
      access: accessParam,
      v: feed.refreshKey,
      ...(searchBounds ? { ...searchBounds, located_only: true } : {}),
    },
    exploring,
    bounds ?? undefined,
  );
  const savedCatalogue = useSavedCatalogue(
    [...saved, ...applications.map((a) => a.jobId)],
    !cloud,
    accessParam,
  );
  const selectedRoles = useCatalogue(
    {
      city: city.id,
      company:
        (
          remote.companies.find((c) => c.id === selected) ??
          mapCatalogue.companies.find((c) => c.id === selected)
        )?.canonicalId ??
        selected?.replace(`${city.id}-`, "") ??
        "",
      limit: 40,
      posted_days: filters.posted,
      access: accessParam,
      v: feed.refreshKey,
    },
    !!selected && !overlaid,
    150,
    undefined,
    "both",
    country,
  );
  const catalogue = useMemo(() => backendConfigured
    ? mergeCompanies(
        mapCatalogue.companies,
        remote.companies,
        savedCatalogue.companies,
        workspaceCompanies,
        selectedRoles.companies,
      )
    : exampleCatalogue, [mapCatalogue.companies, remote.companies, savedCatalogue.companies, workspaceCompanies, selectedRoles.companies]);
  const filtered = useMemo(
    () =>
      backendConfigured && !savedOnly
        ? remote.companies
        : discover({
            catalogue: backendConfigured
              ? mergeCompanies(savedCatalogue.companies, workspaceCompanies)
              : exampleCatalogue,
            city: city.id,
            query,
            filters,
            savedOnly,
            saved,
            bounds: searchBounds,
          }),
    [
      cityId,
      query,
      filters,
      savedOnly,
      saved,
      searchBounds,
      remote.companies,
      savedCatalogue.companies,
      workspaceCompanies,
    ],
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
  // Map summaries cover employers with pins, independently of the role page.
  const directory = useMemo(() => {
    const employers = new Map<string, Company>();
    // The aggregate is ordered by role count. Keep the leading location per employer.
    for (const company of mapCatalogue.companies) {
      const id = company.canonicalId ?? company.id;
      if (!employers.has(id)) employers.set(id, company);
    }
    return [...employers.values()];
  }, [mapCatalogue.companies]);
  const [companySort, setCompanySort] = useState<"newest" | "roles">("newest");
  // Companies that posted most recently lead; their newest role is the one each pin carries.
  const byNewest = <T extends Company>(list: T[]) =>
    companySort === "newest"
      ? [...list].sort(
          (a, b) =>
            Math.min(...a.jobs.map((j) => postedAge(j) ?? Infinity)) -
            Math.min(...b.jobs.map((j) => postedAge(j) ?? Infinity)),
        )
      : list;
  const [companyLimit, setCompanyLimit] = useState(40);
  useEffect(() => setCompanyLimit(40), [mapCatalogue.companies]);
  const completeDirectory = backendConfigured && !savedOnly;
  // Distance from home can narrow and order the list; the server search is unchanged.
  const nearFirst = (list: Company[]) =>
    home && nearest
      ? [...list].sort((a, b) => distanceTo(a) - distanceTo(b))
      : list;
  const directoryNear = nearFirst(byNewest(directory.filter(withinHome)));
  const resultsNear = nearFirst(byNewest(results.filter(withinHome)));
  const companyResults = completeDirectory
    ? directoryNear.slice(0, companyLimit)
    : resultsNear;
  const companyCount = completeDirectory
    ? directoryNear.length
    : resultsNear.length;
  const totalRoles = backendConfigured && !savedOnly ? remote.total : roleCount;
  const hiringCompanies = completeDirectory ? remote.meta.companies ?? companyCount : companyCount;
  const activeCompany =
    results.find((c) => c.id === selected) ??
    (backendConfigured
      ? mapCatalogue.companies.find((c) => c.id === selected)
      : undefined);
  const companyRoles = selectedRoles.companies
    .filter((c) => c.canonicalId === activeCompany?.canonicalId)
    .flatMap((c) => c.jobs);
  // The chosen company's newest roles, fanned out beside its pin on wide screens.
  const orbitPool = activeCompany
    ? backendConfigured && companyRoles.length
      ? companyRoles
      : activeCompany.jobs
    : [];
  const focusRoles: FocusRoles | null =
    activeCompany && overlayMode === "none"
      ? {
          companyId: activeCompany.id,
          roles: [...orbitPool]
            .filter((job) => job.status !== "closed" && canMapJob(activeCompany, job))
            .sort((a, b) => Number(access.canOpen(b)) - Number(access.canOpen(a)) || a.days - b.days)
            .slice(0, 5),
          total: backendConfigured && companyRoles.length ? selectedRoles.total : orbitPool.length,
          loading: backendConfigured && selectedRoles.loading,
          bounds: focusBounds,
          canOpen: access.canOpen,
          onOpen: (job) =>
            unlocked(job, activeCompany, () => setPreviewJob({ company: activeCompany, job })),
          onMore: () =>
            document.querySelector<HTMLButtonElement>(".company-sheet .cp-tabs button:last-child")?.click(),
        }
      : null;
  const mapResults = (
    backendConfigured && !savedOnly ? mapCatalogue.companies : personalMapCompanies(results)
  ).filter(withinHome);
  const visibleCompanyCount = bounds
    ? mapResults.filter((c) => withinBounds(c, bounds)).length
    : mapResults.length;
  const showJobs = savedOnly || resultsMode === "jobs";
  const jobResults = useMemo(() => {
    const distance = (company: Company, job: Job) =>
      home && canMeasureDistance(company, job) ? distanceKm(home, company) : Infinity;
    const jobs = listJobs(results, sort).filter(
      ({ company, job }) => !home || !maxKm || distance(company, job) <= maxKm,
    );
    if (home && nearest)
      return jobs.sort(
        (a, b) => distance(a.company, a.job) - distance(b.company, b.job),
      );
    return savedOnly && sort === "recommended"
      ? jobs.sort(
          (a, b) =>
            priorityRank[priorityFor(a.job.id, priorities)] -
            priorityRank[priorityFor(b.job.id, priorities)],
        )
      : jobs;
  }, [results, sort, savedOnly, priorities, home, maxKm, nearest]);
  // Wait for the selected list. Map pins and job results arrive independently.
  const listSource = savedOnly ? savedCatalogue : showJobs ? remote : mapCatalogue;
  const listBusy = listSource.loading || (savedOnly && workspaceLoading);
  const jobsError = remote.error || (showJobs && remote.partial && !listBusy && "Some roles could not be loaded.");
  const listReady = !listBusy && !listSource.error && (savedOnly || !showJobs || !remote.partial);
  const hasResults = (showJobs ? jobResults : companyResults).length > 0;
  // The person's tracked roles, grouped by company, for the map beneath the tracker.
  const tracked = (() => {
    if (!overlaid || !applications.length) return [];
    const ids = new Set(applications.map((a) => a.jobId));
    const seen = new Map<string, { company: Company; stage: string }>();
    for (const c of personalMapCompanies([...catalogue, ...exampleCatalogue], ids)) {
      if (seen.has(c.id)) continue;
      const records = applications.filter((a) =>
        c.jobs.some((j) => j.id === a.jobId),
      );
      const open = records.filter((r) => r.stage !== "Closed");
      const furthest = (open.length ? open : records).reduce((best, r) =>
        applicationStages.indexOf(r.stage) > applicationStages.indexOf(best.stage)
          ? r
          : best,
      );
      seen.set(c.id, {
        company: c,
        stage: furthest.stage,
      });
    }
    return [...seen.values()];
  })();
  const trackedKey = tracked.map((t) => t.company.id).join(",");
  const mapFit = useMemo(() => {
    if (overlayMode === "none" || !tracked.length) return null;
    const focusAt = stage.focus && Date.now() - stage.focus.at < 60000 ? stage.focus : null;
    const focused = focusAt && tracked.find((t) => t.company.id === focusAt.companyId);
    const padding =
      overlayMode === "map"
        ? { top: 130, right: 90, bottom: 60, left: 500 }
        : { top: 150, right: 80, bottom: 80, left: 80 };
    return focused
      ? {
          key: `focus-${focusAt!.at}`,
          points: [focused.company],
          padding,
          maxZoom: 15,
        }
      : {
          key: `${overlayMode}-${trackedKey}`,
          points: tracked.map((t) => t.company),
          padding,
          maxZoom: 14,
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlayMode, trackedKey, stage.focus?.at]);
  // A returned office can locate the map even when city metadata is unavailable.
  const anchor = overlaid ? mapFit?.points[0] : market ?? mapResults.find(c =>
    c.city === cityId && c.jobs.some(job => canMapJob(c, job)));
  const view = camera ?? (anchor && {
    center: { lat: anchor.lat, lng: anchor.lng - 0.024 },
    zoom: !overlaid && market ? market.zoom : 12,
  });
  const traverseCandidates = (savedOnly || !directory.length ? mapResults : directory).filter(
    (c) => !companyLocked(c),
  );
  const exploredSet = new Set(explored.explored);
  const exploredHere = traverseCandidates.filter((c) =>
    exploredSet.has(c.canonicalId ?? c.id),
  ).length;
  const savedIds = useMemo(() => new Set(saved), [saved]);
  const { topPickCompanies, savedElsewhere } = useMemo(() => {
    const savedCities = new Set<CityId>();
    const topPickCompanies: string[] = [];
    if (savedIds.size) for (const company of catalogue) {
      for (const job of company.jobs) {
        if (!savedIds.has(job.id)) continue;
        savedCities.add(company.city);
        if (canMapJob(company, job) && priorityFor(job.id, priorities) === "top") {
          topPickCompanies.push(company.id);
          break;
        }
      }
    }
    const savedElsewhere = cities.filter(c => c.id !== cityId && savedCities.has(c.id));
    return { topPickCompanies, savedElsewhere };
  }, [savedIds, catalogue, priorities, cities, cityId]);
  const postedLabel = POSTED_WINDOWS.find(({ days }) => days === filters.posted)!.label;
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
    ...(filters.sponsorOnly
      ? [{ key: "sponsorOnly" as const, label: "Visa sponsors" }]
      : []),
    ...(filters.allIndustries
      ? [{ key: "allIndustries" as const, label: "All industries" }]
      : []),
    ...(filters.posted !== DEFAULT_POSTED
      ? [{ key: "posted" as const, label: postedLabel }]
      : []),
  ];
  const filterCount = activeFilters.length;
  const hasSearchContext = !!(query || filterCount || searchBounds);
  const explorerSearch = useRef("");
  useEffect(() => {
    const search = writeExplorerState(
      { city: cityId, query, filters, mode: resultsMode, sort, savedOnly },
      location.search,
    );
    // A bare /map now opens the atlas. Preserve London on refresh and Back.
    explorerSearch.current = isWorldMap("/map", search, "")
      ? search + (search ? "&" : "?") + "city=london"
      : search;
    if (mapIsPage() && explorerSearch.current !== location.search)
      history.replaceState(
        null,
        "",
        `${location.pathname}${explorerSearch.current}${location.hash}`,
      );
  }, [cityId, query, filters, resultsMode, sort, savedOnly]);
  useEffect(() => {
    let lastPath = location.pathname;
    const restore = () => {
      const from = lastPath;
      lastPath = location.pathname;
      if (!mapIsPage() || isWorldMap(location.pathname, location.search, location.hash)) return;
      if (new URLSearchParams(location.search).get("shortcuts") === "1") setShortcutsOpen(true);
      // Back from the tracker: the map never left, so keep its search and restore the URL.
      if (from === "/tracker") {
        history.replaceState(
          null,
          "",
          `${location.pathname}${explorerSearch.current}${location.hash}`,
        );
        return;
      }
      const state = readExplorerState(location.search);
      setCityId(state.city);
      setQuery(state.query);
      setFilters(state.filters);
      setResultsMode(state.mode);
      setSort(state.sort);
      setSavedOnly(state.savedOnly);
      setSelected(null);
      setSearchBounds(null);
      setView(null);
      setBounds(null);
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
        mapIsPage() &&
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
  /** Runs an action on a role, or shows plans when the role is locked on Free. */
  function unlocked(job: Job, company: Company | undefined, action: () => void) {
    if (access.canOpen(job)) action();
    else {
      trackRole("locked_role_clicked", job, company);
      sound.play("expand");
      access.openPaywall(
        `This ${job.team ? `${job.team} role` : "role"}${company ? ` at ${companyLocked(company) ? lockedLabel(company) : company.name}` : ""}`,
      );
    }
  }
  function openRole(company: Company, job: Job) {
    if (!access.canOpen(job)) return unlocked(job, company, () => {});
    if (canMapJob(company, job)) selectCompany(company, true);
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
  useEffect(() => {
    const id = new URLSearchParams(location.search).get("job");
    if (!id) return;
    const company = catalogue.find((c) => c.jobs.some((j) => j.id === id));
    const job = company?.jobs.find((j) => j.id === id);
    if (company && job) {
      if (canMapJob(company, job)) selectCompany(company);
      setPreviewJob({ company, job });
    }
    if (backendConfigured && !company)
      void fetchRole(id, accessParam)
        .then((c) => {
          if (c) {
            if (canMapJob(c, c.jobs[0])) selectCompany(c);
            setPreviewJob({ company: c, job: c.jobs[0] });
          }
        })
        .catch(() =>
          setToast(
            "This role could not be opened. Search the map to find it again.",
          ),
        );
  }, []);
  function changeCity(id: CityId) {
    const next = cities.find((c) => c.id === id);
    if (!next) return;
    setCityId(id);
    if (next.currency !== city.currency)
      setFilters((current) => ({ ...current, salary: 0 }));
    setView(null);
    setBounds(null);
    setSearchBounds(null);
    setSelected(null);
    setLocationAnchor(null);
  }
  function resetView() {
    setView(readSavedView());
    setSearchBounds(null);
  }
  const updateBounds = useCallback((next: Bounds) => setBounds(next), []);
  function offerUnlock(c: Company) {
    track("locked_role_clicked", { hub: c.city, company: lockedLabel(c), locked: true });
    sound.play("expand");
    access.openPaywall(`${lockedLabel(c)}`);
  }
  useEffect(installHoverGlow, []);
  // Arriving with ?company=<id> (the landing page's shelf, pins and role cards): open it once the
  // map has loaded it, then tidy the address bar.
  const deepCompany = useRef<string | null>(new URLSearchParams(location.search).get("company"));
  useEffect(() => {
    const id = deepCompany.current;
    if (!id || !mapCatalogue.companies.length) return;
    const c = mapCatalogue.companies.find((x) => x.canonicalId === id || x.id === id || x.id === `${city.id}-${id}`);
    if (!c) {
      if (!mapCatalogue.loading) deepCompany.current = null;
      return;
    }
    deepCompany.current = null;
    const params = new URLSearchParams(location.search);
    params.delete("company");
    history.replaceState(null, "", location.pathname + (params.size ? `?${params}` : "") + location.hash);
    selectCompany(c);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [mapCatalogue.companies, mapCatalogue.loading]);
  function selectCompany(c: Company, feedback = false) {
    if (companyLocked(c)) return offerUnlock(c);
    if (c.id !== selected) track("company_opened", { hub: c.city, company: c.name, company_id: c.canonicalId ?? c.id });
    if (feedback && c.id !== selected) sound.play("company");
    selectionOrigin.current = document.activeElement as HTMLElement;
    setSelected(c.id);
    if (!c.jobs.some((job) => canMapJob(c, job))) {
      setFocusTarget(null);
      return;
    }
    const panel = document.querySelector(".map-panel");
    const width = panel?.clientWidth || 800,
      height = panel?.clientHeight || 600;
    const leftEdge =
      width > 1100 && resultsOpen
        ? (document.querySelector(".results-panel")?.getBoundingClientRect()
            .right ?? 380) + 24
        : 24;
    const companyWidth =
      width >= 1600 ? 440 : width > 1250 ? 420 : width > 1100 ? 380 : 360;
    const targetX =
      width > 600 ? (leftEdge + width - companyWidth - 50) / 2 : width / 2;
    const targetY = height / 2 + 30;
    // Fly down to street level (2 November 2026, user request): close enough that the company
    // and its roles are unmistakable. City-wide employers stop a step higher, since their pin is a
    // browsing position rather than a confirmed office.
    setFocusBounds({ left: leftEdge, right: width > 600 ? width - companyWidth - 40 : width });
    setFocusTarget({
      key: Date.now(),
      lat: c.lat,
      lng: c.lng,
      zoom: c.locationPrecision === "city" ? 15 : 15.8,
      pitch: 40,
      offset: [targetX - width / 2, targetY - height / 2],
    });
  }
  function toggleSave(job: Job) {
    if (!saved.includes(job.id) && !access.canOpen(job))
      return unlocked(job, undefined, () => {});
    if (!saved.includes(job.id)) {
      sound.play("save");
      trackRole("role_saved", job, catalogue.find((c) => c.jobs.some((j) => j.id === job.id)));
    }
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
    if (!access.canOpen(job) && !saved.includes(job.id))
      return unlocked(job, undefined, () => {});
    priorityRecovery.current =
      !!priorityMenu &&
      savedOnly &&
      priorityFilter !== "all" &&
      priority !== priorityFilter;
    prioritise(job, priority);
    setPriorityMenu(null);
    setUndoChange(null);
    setToastVersion((version) => version + 1);
    setToast(`${priorityLabel(priority)} set for ${job.title}`);
    if (
      !priorityMenu &&
      savedOnly &&
      priorityFilter !== "all" &&
      priority !== priorityFilter
    ) {
      requestAnimationFrame(() => {
        if (!document.querySelector(".company-role-panel")) {
          setSelected(null);
          document
            .querySelector<HTMLElement>(
              '.priority-filters button[aria-pressed="true"]',
            )
            ?.focus();
        }
      });
    }
  }
  function prioritise(job: Job, priority: Priority = "top") {
    if (!saved.includes(job.id)) trackRole("role_saved", job, catalogue.find((c) => c.jobs.some((j) => j.id === job.id)));
    savePriority(job, priority);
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
    <ThemeProvider theme={workspaceTheme}>
      <div
        className={`app-shell workspace-playful ${overlayMode === "cover" ? "under-tracker" : overlayMode === "map" ? "under-tracker tracker-map-mode" : ""}`}
        inert={overlayMode === "cover"}
        aria-hidden={overlayMode === "cover" || undefined}
        data-palette={palette.id}
        data-clusters={clusterStyle}
        data-sound={sound.enabled ? "on" : "off"}
        style={workspaceStyle}
      >
        <main
          className={`discovery-layout ${activeCompany ? "has-selection" : ""} ${!resultsOpen ? "results-collapsed" : ""}`}
        >
          <section
            className="map-panel"
            aria-label="Explore opportunities on the map"
          >
            {!view ? (
              <div className="route-loading" role="status">
                <MapPin size={24} />
                {overlaid
                  ? workspaceLoading || savedCatalogue.loading ? "Locating your applications" : "No tracked roles with map pins"
                  : !geographies.loaded || mapCatalogue.loading ? `Locating ${city.label}`
                  : <>{city.label} map unavailable <Button onClick={() => location.reload()}>Retry</Button></>}
              </div>
            ) : <MapCanvas
              companies={
                overlayMode !== "none"
                  ? tracked.map((t) => t.company)
                  : mapResults
              }
              badges={
                overlayMode !== "none"
                  ? Object.fromEntries(
                      tracked.map((t) => [t.company.id, t.stage]),
                    )
                  : undefined
              }
              fit={mapFit}
              home={home}
              onHomeChange={setHome}
              isLocked={companyLocked}
              onLocked={offerUnlock}
              trail={tour ? { start: tour.plan.start, stops: tour.route, index: tourIndex } : null}
              picking={picking}
              onPick={(point) => {
                setPicked(point);
                setPicking(false);
                setTraverseOpen(true);
                sound.play("save");
              }}
              topPicks={topPickCompanies}
              explored={explored.explored}
              focus={selected ? focusTarget : null}
              focusRoles={focusRoles}
              selected={selected}
              hovered={hovered}
              view={view}
              onViewChange={setView}
              onSelect={(company) =>
                overlayMode === "map"
                  ? stage.openCompany.current?.(company.id)
                  : selectCompany(company, true)
              }
              onHover={setHovered}
              onBounds={updateBounds}
              onReset={resetView}
            />}
          </section>
          <header className="app-header">
            <a className="wordmark" href="/" aria-label="EzJobs home">
              <img src="/ezjobs-mark.svg?v=gold-2" alt="" />
              <span>
                EzJobs
              </span>
              <span className="brand-caption">
                A different way to discover.
              </span>
            </a>
            <section className="search-toolbar glass" aria-label="Search jobs">
              <div className="search-field">
                <Search size={20} />
                <input
                  ref={searchInput}
                  aria-label="Search roles, companies or keywords"
                  maxLength={250}
                  placeholder="Job title, company or area"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  enterKeyHint="search"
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
                <button
                  className={`search-filters ${filterCount ? "active" : ""}`}
                  aria-haspopup="dialog"
                  aria-expanded={filterOpen}
                  aria-label={filterCount ? `Filters, ${filterCount} on` : "Filters"}
                  onClick={() => {
                    sound.play("expand");
                    setDraft(filters);
                    setFilterOpen(true);
                  }}
                >
                  <SlidersHorizontal size={16} aria-hidden="true" />
                  Filters
                  {filterCount > 0 && <b className="search-filters-count">{filterCount}</b>}
                </button>
            </section>
            <div className="header-right">
              {/* The same controls, order and sizes as the Job List and the Tracker. */}
              <ProductControls
                current="map"
                listHref={`/?city=${cityId}${filters.posted === DEFAULT_POSTED ? "" : "&posted=" + postedParam(filters.posted)}${filters.allIndustries ? "&industry=all" : ""}`}
                palette={paletteId}
                onPalette={choosePalette}
                clusterStyle={clusterStyle}
                onClusterStyle={chooseClusterStyle}
                onShortcuts={() => setShortcutsOpen(true)}
              />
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
              {/* Company stage stays hidden until stage data exists (founder decision P3, 7 December 2026);
                  a stage already in the address still shows so it can be cleared. */}
              {filters.stage && <button
                className={`filter-chip glass ${filters.stage ? "selected" : ""}`}
                aria-haspopup="menu"
                aria-expanded={filterMenu?.type === "stage"}
                onClick={(e) =>
                  setFilterMenu({ type: "stage", anchor: e.currentTarget })
                }
              >
                {filters.stage || "Company stage"}
                <Ellipsis size={13} />
              </button>}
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
                {visibleCompanyCount === 1 ? "location" : "locations"} in view
              </small>
            </div>
          </section>
          {!resultsOpen && (
            <button
              className="reopen-results glass"
              onClick={() => setResultsOpen(true)}
            >
              <List size={18} />
              {companyCount} companies
              <Ellipsis size={14} />
            </button>
          )}
          <section
            className={`results-panel material ${savedOnly ? "is-shortlist" : ""}`}
            inert={!!activeCompany && compactLayout}
            aria-label={
              savedOnly
                ? "Saved job results"
                : showJobs
                  ? "Job results"
                  : "Company results"
            }
          >
            {/* Daylight header (4 November 2026, as in the approved workspace prototype): the city
                with its live state, the count, then one switch for Companies, Roles and Saved. */}
              <div className="results-intro results-head">
                <div className="results-title">
                  <h1>{savedOnly ? "Saved roles" : city.label}</h1>
                  {!savedOnly && feed.pulse && (
                    <span className="results-live">
                      <i aria-hidden="true" />
                      <span>Live{feed.pulse.collected_at ? ` · checked ${ago(feed.pulse.collected_at)}` : ""}</span>
                    </span>
                  )}
                  <Tooltip title="Hide results">
                    <IconButton className="results-hide" aria-label="Hide results" onClick={() => setResultsOpen(false)}>
                      <X size={16} />
                    </IconButton>
                  </Tooltip>
                </div>
                <p className="results-count" aria-live="polite" aria-atomic="true">
                  {savedOnly ? (
                    <>
                      <strong>
                        {roleCount} {roleCount === 1 ? "role" : "roles"}
                      </strong>{" "}
                      saved in {city.label}{results.some((c) => !c.city) && " and places without a pin"}
                    </>
                  ) : backendConfigured && !remote.items.length && (remote.loading || remote.error) ? (
                    <strong>{remote.error ? "Role counts unavailable" : "Finding jobs…"}</strong>
                  ) : (
                    <>
                      <strong>{totalRoles.toLocaleString()} {totalRoles === 1 ? "role" : "roles"}</strong>{" "}
                      at <strong>{hiringCompanies.toLocaleString()} {hiringCompanies === 1 ? "company" : "companies"}</strong>
                      <span className="results-window">
                        {postedLabel}
                        {filters.posted > 1 && remote.meta.today ? ` · ${remote.meta.today.toLocaleString()} in 24h` : ""}
                      </span>
                    </>
                  )}
                </p>
                {!savedOnly && feed.changed && (
                  <button
                    className="feed-new"
                    onClick={() => {
                      sound.play("expand");
                      feed.accept();
                      listRef.current?.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                  >
                    {feed.arrived
                      ? `${feed.arrived > 99 ? "99+" : feed.arrived} new ${feed.arrived === 1 ? "role" : "roles"}`
                      : "Roles updated"}
                    <em>Show</em>
                  </button>
                )}
              </div>
            <div className="results-intro results-extra">
              {savedOnly && (
                <p className="shortlist-guidance">
                  Prioritise here. Follow up on the web.
                </p>
              )}
              {!access.active && !access.loading && !savedOnly && (
                <button
                  className="free-banner slim"
                  onClick={() => access.openPaywall()}
                  aria-label="Free includes previews of all jobs. See plans to unlock everything from £3.99"
                >
                  <Lock size={13} aria-hidden="true" />
                  <span>
                    <strong>Preview every job</strong> on Free
                  </span>
                  <em>Unlock all</em>
                </button>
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
                    [
                      { value: "all", label: "All" },
                      ...priorityOptions,
                    ] as const
                  ).map((option) => (
                    <button
                      key={option.value}
                      aria-pressed={priorityFilter === option.value}
                      onClick={() => {
                        setPriorityFilter(option.value);
                        setSelected(null);
                      }}
                    >
                      {option.value === "all"
                        ? option.label
                        : option.label}
                      <span>
                        {filtered.reduce(
                          (count, company) =>
                            count +
                            company.jobs.filter(
                              (job) =>
                                option.value === "all" ||
                                priorityFor(job.id, priorities) ===
                                  option.value,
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
            {savedOnly && applications.length > 0 && (
              <AppLink className="shortlist-tracker-link" href="/tracker">
                Open application tracker{" "}
                <span>
                  {applications.length} {applications.length === 1 ? "role" : "roles"}
                </span>
              </AppLink>
            )}
            {!savedOnly && intent.understood.length > 0 && (
              <div className="search-understood" aria-live="polite">
                <span className="search-understood-label">
                  <Sparkles size={13} aria-hidden="true" />
                  Searching for
                </span>
                {intent.understood.map((part) => (
                  <span key={part} className="search-understood-chip">
                    {part}
                  </span>
                ))}
                {intent.corrected.length > 0 && (
                  <small>
                    Read {intent.corrected.map(([from, to]) => `“${from}” as “${to}”`).join(", ")}
                  </small>
                )}
                <button
                  className="search-understood-clear"
                  aria-label="Clear search"
                  onClick={() => setQuery("")}
                >
                  <X size={12} />
                </button>
              </div>
            )}
            {hasSearchContext && (
              <div
                className="active-filter-list"
                aria-label="Active search filters"
              >
                {query && !intent.understood.length && (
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
                    }}
                    aria-label="Search the whole city"
                  >
                    Located offices in this area
                    <X size={11} />
                  </button>
                )}
              </div>
            )}
            <div className="results-heading">
                <div
                  className="results-mode"
                  role="group"
                  aria-label="Result type"
                >
                  <button
                    aria-pressed={!savedOnly && resultsMode === "companies"}
                    onClick={() => {
                      if (savedOnly) {
                        setSavedOnly(false);
                        setSelected(null);
                      }
                      setResultsMode("companies");
                    }}
                  >
                    Companies{!savedOnly && <span>{companyCount.toLocaleString()}</span>}
                  </button>
                  <button
                    aria-pressed={!savedOnly && resultsMode === "jobs"}
                    onClick={() => {
                      if (savedOnly) {
                        setSavedOnly(false);
                        setSelected(null);
                      }
                      setResultsMode("jobs");
                    }}
                  >
                    Roles{!savedOnly && <span>{totalRoles.toLocaleString()}</span>}
                  </button>
                    <button
                      aria-pressed={savedOnly}
                      aria-label={`Saved jobs${saved.length ? `, ${saved.length}` : ""}`}
                      onClick={() => {
                        setSavedOnly(true);
                        setSelected(null);
                      }}
                    >
                      Saved{saved.length > 0 && <span>{saved.length}</span>}
                    </button>
                </div>
              {showJobs ? (
                <Select
                  className="sort-control"
                  variant="standard"
                  disableUnderline
                  value={sort}
                  onChange={(e) => setSort(e.target.value as ResultSort)}
                  inputProps={{ "aria-label": "Sort results" }}
                  IconComponent={Ellipsis}
                  renderValue={(value) =>
                    value === "newest" ? "Newest" : value === "salary" ? "Pay" : savedOnly ? "Priority" : "Mixed"
                  }
                >
                  <MenuItem value="newest">Newest first</MenuItem>
                  <MenuItem value="recommended">
                    {savedOnly ? "Priority order" : "Mixed employers"}
                  </MenuItem>
                  <MenuItem value="salary">Highest salary</MenuItem>
                </Select>
              ) : (
                <Select
                  className="sort-control"
                  variant="standard"
                  disableUnderline
                  value={companySort}
                  onChange={(e) => setCompanySort(e.target.value as "newest" | "roles")}
                  inputProps={{ "aria-label": "Sort companies" }}
                  IconComponent={Ellipsis}
                  renderValue={(value) => (value === "roles" ? "Most roles" : "Newest")}
                >
                  <MenuItem value="newest">Newest roles</MenuItem>
                  <MenuItem value="roles">Most roles</MenuItem>
                </Select>
              )}
            </div>
            {home && (
              <div className="home-tools" role="group" aria-label="Distance from home">
                <button
                  aria-pressed={nearest}
                  onClick={() => setNearest((v) => !v)}
                >
                  Nearest first
                </button>
                <span className="home-tools-label">Within</span>
                {DISTANCES.map((km) => (
                  <button
                    key={km}
                    aria-pressed={maxKm === km}
                    aria-label={`Within ${km} km of home`}
                    onClick={() => setMaxKm((v) => (v === km ? null : km))}
                  >
                    {km} km
                  </button>
                ))}
              </div>
            )}
            <div className="company-list" ref={listRef} aria-busy={listBusy}>
              {showJobs
                ? jobResults.map(({ company, job }) => (
                    <JobResult
                      key={job.id}
                      company={company}
                      job={job}
                  saved={savedIds.has(job.id)}
                      locked={!access.canOpen(job)}
                      lockedCompany={companyLocked(company) ? lockedLabel(company) : undefined}
                      selected={selected === company.id}
                      onOpen={() => openRole(company, job)}
                      onCompany={() => selectCompany(company, true)}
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
                : companyResults.map((c) => {
                    const insight = companyInsights(c);
                    return (
                    <article
                      className={`company-card ${hovered === c.id ? "hovered" : ""} ${selected === c.id ? "selected" : ""}`}
                      key={c.id}
                      data-company={c.id}
                      onMouseEnter={() => setHovered(c.id)}
                      onMouseLeave={() => setHovered(null)}
                    >
                      <button
                        className="company-card-main"
                        onClick={() => selectCompany(c, true)}
                        aria-label={`Explore ${c.name}`}
                      >
                        <div className="company-card-top">
                          <BrandMark company={c} />
                          <div className="company-card-title">
                            <h2>{c.name}</h2>
                            <span>
                              {c.industry && (
                                <>
                                  {c.industry}
                                  <span className="middle-dot">·</span>
                                </>
                              )}
                              {c.area}
                            </span>
                          </div>
                          {c.sponsor && (
                            <span className="sponsor-badge">Visa sponsor</span>
                          )}
                        </div>
                        {c.jobs[0] && (
                          <span className="company-card-role">
                            {access.canOpen(c.jobs[0]) ? (
                              c.jobs[0].title
                            ) : (
                              <>
                                <Lock size={12} aria-hidden="true" />
                                {c.jobs[0].team ? `${c.jobs[0].team} role` : "Role open with a pass"}
                              </>
                            )}
                          </span>
                        )}
                        <span
                          className="company-card-hiring"
                          data-hiring={insight.hiring}
                        >
                          <i aria-hidden="true" />
                          {newestLabel(insight)}
                          {c.jobs.some((j) => isNew(j)) && (
                            <b className="fresh-badge">New</b>
                          )}
                        </span>
                        {insight.description && <p>{insight.description}</p>}
                        {(insight.facts.length > 0 ||
                          insight.teams.length > 0 ||
                          insight.salary) && (
                          <dl className="company-card-facts">
                            {insight.teams.length > 0 && (
                              <div>
                                <dt>Teams hiring</dt>
                                <dd>{insight.teams.join(", ")}</dd>
                              </div>
                            )}
                            {insight.salary && (
                              <div>
                                <dt>Pay listed</dt>
                                <dd>{insight.salary}</dd>
                              </div>
                            )}
                            {insight.facts.length > 0 && (
                              <div>
                                <dt>Company</dt>
                                <dd>{insight.facts.join(" · ")}</dd>
                              </div>
                            )}
                          </dl>
                        )}
                        <div className="company-card-foot">
                          <span className="workplace-label">
                            <span />
                            {insight.workplaces.length
                              ? insight.workplaces
                                  .map((w) => `${w.workplace} ${w.count}`)
                                  .join(" · ")
                              : "Workplace not stated"}
                          </span>
                          {home && Number.isFinite(distanceTo(c)) && (
                            <span className="distance-pill">
                              {distanceLabel(distanceTo(c))} ·{" "}
                              {travelEstimate(distanceTo(c)).walk < 60
                                ? `${travelEstimate(distanceTo(c)).walk} min walk`
                                : `${travelEstimate(distanceTo(c)).cycle} min cycle`}
                            </span>
                          )}
                          <span className="roles-pill">
                            {c.roleCount ?? c.jobs.length}{" "}
                            {(c.roleCount ?? c.jobs.length) === 1
                              ? "role"
                              : "roles"}
                          </span>
                        </div>
                      </button>
                    </article>
                    );
                  })}
              {!hasResults && !savedOnly && !listReady && (
                <div className="empty-state">
                  <h2>{showJobs ? "Jobs" : "Employers"} in {city.label}</h2>
                  <p>Search by job title or choose an employer on the map.</p>
                  {!listBusy && <Button component="a" href="/jobs" variant="outlined">Browse the directory</Button>}
                </div>
              )}
              {!hasResults && listReady && (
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
              {hasResults && listReady && (!backendConfigured ||
                savedOnly ||
                (showJobs
                  ? !remote.hasMore
                  : companyLimit >= directory.length)) && (
                <div className="results-end">
                  <span />
                  <p>You’re all caught up.</p>
                  <small>Explore a little further.</small>
                </div>
              )}
            </div>
            {backendConfigured && (
              <div className="catalogue-status" role="status">
                {savedOnly
                  ? workspaceLoading
                    ? "Loading your workspace..."
                    : savedCatalogue.error || "Your saved roles"
                  : showJobs
                    ? jobsError || (remote.loading
                      ? "Loading roles…"
                      : `Showing ${roleCount} of ${remote.total.toLocaleString()} roles`)
                    : !mapCatalogue.error && (mapCatalogue.loading
                      ? "Loading employers…"
                      : `Showing ${companyResults.length} of ${companyCount} mapped employers`)}
                {savedOnly && savedCatalogue.error && <Button onClick={savedCatalogue.retry}>Retry</Button>}
                {!savedOnly && jobsError && <Button onClick={remote.retry}>Retry jobs</Button>}
                {!savedOnly && showJobs && mapCatalogue.loading && (
                  <p>Updating the map...</p>
                )}
                {!savedOnly && mapCatalogue.error && (
                  <p>
                    {mapCatalogue.error}{" "}
                    <Button onClick={mapCatalogue.retry}>Retry map</Button>
                  </p>
                )}
                {!savedOnly && mapCatalogue.truncated && (
                  <p>
                    Showing the first 500 company locations. Zoom in or filter
                    to narrow the map.
                  </p>
                )}
                {!savedOnly &&
                  (showJobs
                    ? remote.hasMore
                    : companyLimit < directory.length) && (
                    <Button
                      className="catalogue-load-more"
                      disabled={
                        showJobs ? remote.loading : mapCatalogue.loading
                      }
                      onClick={() =>
                        showJobs
                          ? void remote.loadMore()
                          : setCompanyLimit((n) => n + 40)
                      }
                    >
                      {showJobs ? "Load more roles" : "Load more companies"}
                    </Button>
                  )}
                {storageNotice && (
                  <p>
                    {storageNotice}{" "}
                    {retrySync && (
                      <button onClick={retrySync}>Retry sync</button>
                    )}
                  </p>
                )}
              </div>
            )}
            <div className="results-panel-footer">
              <span className="tiny-dot" />
              {backendConfigured
                ? cloud
                  ? pending
                    ? "Syncing your changes..."
                    : "Account workspace"
                  : "Guest workspace · Saved in this browser"
                : "Prototype · Examples and source snapshots"}
              <Info size={13} />
            </div>
          </section>
          {activeCompany && (
            <CompanyPanel
              key={activeCompany.id}
              windowLabel={postedLabel}
              company={{
                ...activeCompany,
                // The merged workspace also contains saved jobs outside this date range.
                ...(backendConfigured && (selectedRoles.summary || companyRoles.length)
                  ? { jobs: companyRoles, roleCount: selectedRoles.total }
                  : {}),
              }}
              summary={backendConfigured ? selectedRoles.summary : null}
              hasMore={backendConfigured && selectedRoles.hasMore}
              loading={backendConfigured && selectedRoles.loading}
              onLoadMore={selectedRoles.loadMore}
              loadError={selectedRoles.error}
              inspectorRef={inspectorRef}
              saved={saved}
              priorities={priorities}
              canOpen={access.canOpen}
              onLocked={(job) => unlocked(job, activeCompany, () => {})}
              explored={explored.isExplored(
                activeCompany.canonicalId ?? activeCompany.id,
              )}
              onExplored={(value) =>
                explored.mark(
                  activeCompany.canonicalId ?? activeCompany.id,
                  value,
                )
              }
              distance={
                home && Number.isFinite(distanceTo(activeCompany))
                  ? (() => {
                      const km = distanceTo(activeCompany);
                      const t = travelEstimate(km);
                      return `${distanceLabel(km)} from home · about ${t.walk} min walk or ${t.cycle} min cycle`;
                    })()
                  : undefined
              }
              onClose={closeCompany}
              onOpen={(job) =>
                unlocked(job, activeCompany, () =>
                  setPreviewJob({ company: activeCompany, job }),
                )
              }
              onSave={toggleSave}
              onPrioritise={(job) =>
                setPriority(
                  job,
                  saved.includes(job.id) &&
                    priorityFor(job.id, priorities) === "top"
                    ? "interested"
                    : "top",
                )
              }
            />
          )}
          {tour ? (
            <MapTour
              key={tour.id}
              route={tour.route}
              start={tour.plan.start}
              startLabel={tour.plan.startLabel}
              selected={selected}
              explored={explored.explored}
              onMark={explored.mark}
              onVisit={(company) => selectCompany(company)}
              onIndex={setTourIndex}
              onRestart={() => setTraverseOpen(true)}
              onEnd={() => {
                setTour(null);
                setTourIndex(-1);
              }}
            />
          ) : (
            <div className={`traverse-dock glass ${activeCompany ? "compact" : ""}`}>
              <span className="traverse-ring" aria-hidden="true" style={{ "--done": traverseCandidates.length ? exploredHere / traverseCandidates.length : 0 } as React.CSSProperties}>
                <TourIcon size={18} />
              </span>
              <div>
                <strong>Traverse the map</strong>
                <p>
                  {exploredHere
                    ? `${exploredHere} of ${traverseCandidates.length} explored`
                    : "Every company, in turn"}
                </p>
              </div>
              <button
                className="map-tour-launch"
                aria-keyshortcuts="T"
                onClick={() => {
                  sound.play("expand");
                  setTraverseOpen(true);
                }}
              >
                {exploredHere ? "Continue" : "Start"}
              </button>
            </div>
          )}
          {picking && (
            <div className="pick-banner glass" role="status">
              <Target size={16} aria-hidden="true" />
              Tap anywhere on the map to start your traverse there.
              <button onClick={() => { setPicking(false); setTraverseOpen(true); }}>Cancel</button>
            </div>
          )}
          {view && <TraverseSetup
            open={traverseOpen}
            city={city.id}
            centre={view.center}
            home={home}
            companies={traverseCandidates}
            explored={explored.explored}
            picked={picked}
            onPick={() => {
              setTraverseOpen(false);
              setPicking(true);
            }}
            onStart={(plan) => {
              const seen = new Set(explored.explored);
              const pool = traverseCandidates.filter(
                (c) =>
                  (!plan.skipExplored || !seen.has(c.canonicalId ?? c.id)) &&
                  (!plan.radiusKm || (canMeasureDistance(c) && distanceKm(plan.start, c) <= plan.radiusKm)),
              );
              setTour({ id: Date.now(), plan, route: orderRoute(pool, plan.start, plan.order) });
              setTourIndex(-1);
              setTraverseOpen(false);
              setSelected(null);
              setView({ center: plan.start, zoom: Math.max(view.zoom, 13.6) });
              sound.play("expand");
            }}
            onClose={() => setTraverseOpen(false)}
          />}
          <div className="app-footer">
            <AppLink href="/about">
              <span className="status-dot" /> About EzJobs
            </AppLink>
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
          <MenuItem component={AppLink} href="/map?world=1">Worldwide map</MenuItem>
          {cities.map((c) => (
            <MenuItem
              key={c.id}
              selected={c.id === cityId}
              onClick={() => changeCity(c.id)}
              disabled={!backendConfigured && c.id !== "london"}
            >
              <MapPin size={16} />
              <span className="city-menu-label">
                {c.label}
                <small>
                  {c.country}
                  {"roles" in c && typeof c.roles === "number"
                    ? ` · ${c.roles.toLocaleString("en-GB")} ${c.roles === 1 ? "role" : "roles"}`
                    : ""}
                </small>
              </span>
              {!backendConfigured && c.id !== "london" && (
                <span className="current-city-label">Later</span>
              )}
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
                ? [
                    "Engineering",
                    "Design",
                    "Product",
                    "Marketing",
                    "Operations",
                  ]
                : filterMenu.type === "workplace"
                  ? ["Hybrid", "On-site", "Remote"]
                  : STAGE_OPTIONS),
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
          className="filter-dialog"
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
                    setDraft((f) => ({
                      ...f,
                      team: e.target.value as Team | "",
                    }))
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
              {draft.stage && (
              <label>
                <span id="filter-stage-label">Company stage</span>
                <Select
                  labelId="filter-stage-label"
                  id="filter-stage"
                  size="small"
                  value={draft.stage}
                  onChange={(e) => setDraft((f) => ({ ...f, stage: e.target.value }))}
                  displayEmpty
                >
                  <MenuItem value="">Any stage</MenuItem>
                  {STAGE_OPTIONS.map((t) => (
                    <MenuItem value={t} key={t}>
                      {t}
                    </MenuItem>
                  ))}
                </Select>
              </label>
              )}
              <label>
                Minimum annual salary{" "}
                <strong>
                  {draft.salary
                    ? `${city.currency}${draft.salary}${cityId === "bangalore" ? "L" : "k"}+`
                    : "Any salary"}
                </strong>
                <input
                  type="range"
                  aria-valuetext={draft.salary ? `${city.currency}${draft.salary}${cityId === "bangalore" ? "L" : "k"}+` : "Any salary"}
                  aria-label="Minimum annual salary"
                  value={draft.salary}
                  min={0}
                  max={cityId === "bangalore" ? 60 : 140}
                  step={cityId === "bangalore" ? 5 : 10}
                  onChange={({ currentTarget: { valueAsNumber } }) =>
                    setDraft((f) => ({ ...f, salary: valueAsNumber }))
                  }
                />
              </label>
              <label className="filter-switch">
                <input type="checkbox" role="switch" checked={draft.allIndustries}
                  onChange={({ currentTarget: { checked } }) => setDraft((f) => ({ ...f, allIndustries: checked }))} />
                All industries, not only tech and startups
              </label>
              <label className="filter-switch">
                <input type="checkbox" role="switch" checked={draft.seniorOnly}
                  onChange={({ currentTarget: { checked } }) => setDraft((f) => ({ ...f, seniorOnly: checked }))} />
                Senior roles only
              </label>
              <label className="filter-switch">
                <input type="checkbox" role="switch" checked={draft.sponsorOnly} aria-describedby="sponsor-note"
                  onChange={({ currentTarget: { checked } }) => setDraft((f) => ({ ...f, sponsorOnly: checked }))} />
                Licensed visa sponsors only
              </label>
              <p className="filter-hint" id="sponsor-note">
                A UK sponsor licence does not guarantee sponsorship for this role. Check the employer’s posting.
              </p>
              <div className="posted-window">
                <span id="filter-posted-label">Date posted</span>
                <div
                  className="posted-window-options"
                  role="radiogroup"
                  aria-labelledby="filter-posted-label"
                >
                  {POSTED_WINDOWS.filter(({ days }) => days <= DEFAULT_POSTED).map(({ days, label }) => (
                    <label key={days}>
                      <input
                        type="radio"
                        name="posted"
                        checked={draft.posted === days}
                        onChange={() => setDraft((f) => ({ ...f, posted: days }))}
                      />
                      <span>{savedOnly && days === DEFAULT_POSTED ? "All saved" : label}</span>
                    </label>
                  ))}
                </div>
                <small>
                  {savedOnly
                    ? "All saved includes older roles, even after they close."
                    : "Posted uses the employer’s date. Spotted is when we first saw a role without a posting date."}
                </small>
              </div>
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
        {accountLoaded && (
          <Suspense fallback={null}>
            <AccountMenu
              anchor={accountAnchor}
              onClose={() => setAccountAnchor(null)}
              onShortcuts={() => setShortcutsOpen(true)}
            />
          </Suspense>
        )}
        <Dialog
          open={shortcutsOpen}
          onClose={() => setShortcutsOpen(false)}
          fullWidth
          maxWidth="xs"
          className="shortcuts-dialog"
        >
          <DialogTitle className="dialog-title">
            <span>
              <Keyboard size={18} aria-hidden="true" /> Keyboard shortcuts
            </span>
            <IconButton
              aria-label="Close keyboard shortcuts"
              onClick={() => setShortcutsOpen(false)}
            >
              <X size={20} />
            </IconButton>
          </DialogTitle>
          <DialogContent>
            <dl className="shortcut-list">
              {(
                [
                  ["/", "Search roles, companies and places"],
                  ["T", "Tour every company, nearest first"],
                  ["H", "Set or clear home at the centre of the map"],
                  ["+  -", "Zoom in and out (map focused)"],
                  ["Arrow keys", "Pan the map (map focused)"],
                  ["Esc", "Close the open company"],
                  ["?", "Show these shortcuts"],
                ] as const
              ).map(([keys, label]) => (
                <div key={keys}>
                  <dt>
                    {keys.split("  ").map((k) => (
                      <kbd key={k}>{k}</kbd>
                    ))}
                  </dt>
                  <dd>{label}</dd>
                </div>
              ))}
            </dl>
          </DialogContent>
        </Dialog>
        {previewJob && (
          <JobDetail
            key={previewJob.job.id}
            open
            company={previewJob.company}
            job={previewJob.job}
            onClose={() => setPreviewJob(null)}
          />
        )}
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
    </ThemeProvider>
  );
}
