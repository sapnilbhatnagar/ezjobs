import {
  Fragment,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  Bookmark,
  MapPin,
  Search,
  X,
  SlidersHorizontal,
  Compass,
  BriefcaseBusiness,
  Map as MapIcon,
  List,
  CircleHelp,
  Info,
  Ellipsis,
  Star,
  Laptop,
  Volume2,
  VolumeX,
  Lock,
  Keyboard,
  Target,
  UserRound,
  Route as TourIcon,
  Sparkles,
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
  ThemeProvider,
} from "@mui/material";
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
  type ResultSort,
  emptyFilters,
  POSTED_WINDOWS,
  type Filters,
} from "./lib/discovery";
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
import MapCanvas, { type FocusRoles, type MapFocus, type MapView } from "./components/MapCanvas";
import { readSavedView } from "./lib/geo/globe";
import { companyInsights, newestLabel } from "./lib/companyInsights";
import { useFeedPulse } from "./lib/useFeedPulse";
import { ago, isNew, postedAge } from "./lib/freshness";
import BrandMark from "./components/BrandMark";
import CompanyPanel from "./components/CompanyPanel";
import { useInteractionSound } from "./lib/useInteractionSound";
import WorkspaceColourPicker from "./components/WorkspaceColourPicker";
import { useWorkspaceAppearance } from "./lib/useWorkspaceAppearance";
import JobResult from "./components/JobResult";
import JobDetail from "./components/JobDetail";
import WorkspaceNav from "./components/WorkspaceNav";
import { AvatarFace, useAvatar } from "./lib/avatars";
import { backendConfigured } from "./lib/backend";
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
import { AppLink, navigate } from "./lib/navigation";
import { usePhone } from "./lib/usePhone";
import { useDetentSheet, type Detent } from "./lib/useDetentSheet";
import { burst, flyTo, haptic } from "./lib/companionMotion";
import PhoneRoleCard from "./components/PhoneRoleCard";
import { SwipeGuide, useSwipeCoach } from "./components/SwipeGuide";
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
import "./companion.css";
import "./companion-fluid.css";
import "./surfaces.css";
import "./workspace-daylight.css";

const PULL_TIP_KEY = "ezjobs.pull-tip.v1";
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
  const avatar = useAvatar();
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
  // Paid accounts ask the catalogue for everything; Free shows 1 in 4 companies and half their roles.
  const accessParam =
    backendConfigured && access.active ? ("full" as const) : undefined;
  const explored = useExplored();
  // Traverse: a planned walk through the map's companies (20 October 2026).
  const [traverseOpen, setTraverseOpen] = useState(false);
  const [tour, setTour] = useState<{ id: number; plan: TraversePlan; route: Company[] } | null>(null);
  const [tourIndex, setTourIndex] = useState(-1);
  const [picking, setPicking] = useState(false);
  const [picked, setPicked] = useState<LngLat | null>(null);
  // On Free three companies in four are numbered locks: opening one offers a pass instead.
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
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const distanceTo = (c: LngLat) => (home ? distanceKm(home, c) : 0);
  const withinHome = (c: LngLat) => !home || !maxKm || distanceTo(c) <= maxKm;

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
  const cities = backendConfigured
    ? geographies.cities.length
      ? geographies.cities.map((c) => ({
          ...c,
          currency:
            (
              { GBP: "£", USD: "$", EUR: "€", INR: "₹" } as Record<
                string,
                string
              >
            )[c.currency] ?? c.currency,
        }))
      : exampleCities.slice(0, 1)
    : exampleCities;
  const [cityId, setCityId] = useState<CityId>(initialState.city);
  // Until the city list arrives, a linked city (?city=manchester) is asked for by its id, so its
  // roles load straight away; the map moves to it when its position is known.
  const city =
    cities.find((c) => c.id === cityId) ??
    (!geographies.loaded && /^[a-z0-9-]{1,80}$/.test(cityId)
      ? {
          ...cities[0],
          id: cityId,
          label: cityId.split("-").map((w) => w[0]!.toUpperCase() + w.slice(1)).join(" "),
        }
      : cities[0]);
  useEffect(() => {
    // Fall back only once the real list is known, never while it is loading.
    if (geographies.loaded && !cities.some((c) => c.id === cityId))
      setCityId(cities[0].id);
  }, [cityId, geographies.loaded, cities.map((c) => c.id).join(",")]);
  const [query, setQuery] = useState(initialState.query);
  const [filters, setFilters] = useState<Filters>(initialState.filters);
  const {
    saved,
    setSaved,
    priorities,
    setPriorities,
    applications,
    companies: workspaceCompanies = [],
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
  // A start view the person saved on the map wins over the city default.
  const [view, setView] = useState<MapView>(
    () =>
      readSavedView() ?? {
        center: { ...city, lng: city.lng - 0.024 },
        zoom: city.zoom,
      },
  );
  // When the city resolves or changes, frame it (a saved start view belongs to its own city).
  const framed = useRef(`${city.id}:${city.lat}:${city.lng}`);
  useEffect(() => {
    const key = `${city.id}:${city.lat}:${city.lng}`;
    if (framed.current === key) return;
    framed.current = key;
    setView({ center: { ...city, lng: city.lng - 0.024 }, zoom: city.zoom });
  }, [city.id, city.lat, city.lng]);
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
  const [aboutOpen, setAboutOpen] = useState(false);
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
    setToastAction(null);
  }, [storageNotice]);
  const [mobileMap, setMobileMap] = useState(false);
  const [resultsOpen, setResultsOpen] = useState(true);
  // The camera's last flight to a chosen company, and the open map it settled into.
  const [focusTarget, setFocusTarget] = useState<MapFocus | null>(null);
  const [focusBounds, setFocusBounds] = useState<{ left: number; right: number }>({ left: 0, right: 0 });
  // The phone companion (26 October 2026): one results sheet over the map, a company sheet,
  // swipeable role cards and a tab bar. Wider screens keep the workspace exactly as it was.
  const phone = usePhone();
  const [sheet, setSheet] = useState<Detent>(() =>
    initialState.savedOnly ? "full" : "peek",
  );
  const [companyDetent, setCompanyDetent] = useState<Detent>("half");
  const [resultsEl, setResultsEl] = useState<HTMLElement | null>(null);
  const [companyEl, setCompanyEl] = useState<HTMLElement | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);
  const [coachPending, dismissCoach] = useSwipeCoach();
  const [toastAction, setToastAction] = useState<{
    label: string;
    run: () => void;
  } | null>(null);
  const [trackedMenu, setTrackedMenu] = useState<{
    job: Job;
    company?: Company;
    anchor: HTMLElement;
  } | null>(null);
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
  const feed = useFeedPulse(city.id, backendConfigured && !savedOnly);
  const listRef = useRef<HTMLDivElement>(null);
  // Searches are understood before they run: role, sector, work mode, seniority and pay.
  const intent = useMemo(() => interpretQuery(query), [query]);
  const analyticsConsent = useAnalyticsConsent();
  useEffect(() => { if (!overlaid) trackHub(city.id); }, [city.id, overlaid, analyticsConsent]);
  useTrackSearch(query, city.id, intent, !overlaid && !savedOnly);
  const remote = useCatalogue(
    {
      city: city.id,
      query: intent.keywords,
      roles: intent.roles.length ? intent.roles : undefined,
      sector: intent.sector,
      team: filters.team,
      workplace: filters.workplace || intent.workplace,
      stage: filters.stage,
      min_salary: filters.salary
        ? filters.salary * 1000
        : intent.minSalary,
      sort: sort === "salary" ? "salary" : "recent",
      senior_only: filters.seniorOnly || intent.senior,
      sponsor_only: filters.sponsorOnly || undefined,
      posted_days: filters.posted || undefined,
      access: accessParam,
      v: feed.refreshKey,
      ...(searchBounds ? { ...searchBounds, located_only: true } : {}),
    },
    !savedOnly,
  );
  const mapCatalogue = useMapCatalogue(
    {
      city: city.id,
      query: intent.keywords,
      roles: intent.roles.length ? intent.roles : undefined,
      sector: intent.sector,
      team: filters.team,
      workplace: filters.workplace || intent.workplace,
      stage: filters.stage,
      min_salary: filters.salary
        ? filters.salary * 1000
        : intent.minSalary,
      sort: "recent",
      senior_only: filters.seniorOnly || intent.senior,
      sponsor_only: filters.sponsorOnly || undefined,
      posted_days: filters.posted || undefined,
      access: accessParam,
      v: feed.refreshKey,
      ...(searchBounds ? { ...searchBounds, located_only: true } : {}),
    },
    !savedOnly,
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
      access: accessParam,
      v: feed.refreshKey,
    },
    !!selected,
  );
  const catalogue = backendConfigured
    ? mergeCompanies(
        mapCatalogue.companies,
        remote.companies,
        savedCatalogue.companies,
        workspaceCompanies,
        selectedRoles.companies,
      )
    : exampleCatalogue;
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
      remote.items,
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
  // Map summaries cover every matching employer, independently of the role page.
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
  const nearFirst = <T extends LngLat>(list: T[]) =>
    home && nearest
      ? [...list].sort((a, b) => distanceTo(a) - distanceTo(b))
      : list;
  // On Free the open companies lead the list; locked ones follow as numbered teasers.
  const openFirst = <T extends Company>(list: T[]) =>
    access.active ? list : [...list].sort((a, b) => Number(companyLocked(a)) - Number(companyLocked(b)));
  const directoryNear = openFirst(nearFirst(byNewest(directory.filter(withinHome))));
  const resultsNear = openFirst(nearFirst(byNewest(results.filter(withinHome))));
  const companyResults = completeDirectory
    ? directoryNear.slice(0, companyLimit)
    : resultsNear;
  const companyCount = completeDirectory
    ? directoryNear.length
    : resultsNear.length;
  const totalRoles = backendConfigured && !savedOnly ? remote.total : roleCount;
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
    activeCompany && !phone && overlayMode === "none"
      ? {
          companyId: activeCompany.id,
          roles: [...orbitPool]
            .filter((job) => job.status !== "closed")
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
  const filterCount = Object.values(filters).filter(Boolean).length;
  const mapResults = (
    backendConfigured && !savedOnly ? mapCatalogue.companies : results
  ).filter(withinHome);
  const visibleCompanyCount = bounds
    ? mapResults.filter((c) => withinBounds(c, bounds)).length
    : mapResults.length;
  const showJobs = savedOnly || resultsMode === "jobs";
  const jobResults = useMemo(() => {
    const jobs = listJobs(
      results.filter(
        (c) => !home || !maxKm || distanceKm(home, c) <= maxKm,
      ),
      sort,
    );
    if (home && nearest)
      return jobs.sort(
        (a, b) => distanceKm(home, a.company) - distanceKm(home, b.company),
      );
    return savedOnly && sort === "recommended"
      ? jobs.sort(
          (a, b) =>
            priorityRank[priorityFor(a.job.id, priorities)] -
            priorityRank[priorityFor(b.job.id, priorities)],
        )
      : jobs;
  }, [results, sort, savedOnly, priorities, home, maxKm, nearest]);
  // The person's tracked roles, grouped by company, for the map beneath the tracker.
  const tracked = (() => {
    if (!overlaid || !applications.length) return [];
    const ids = new Set(applications.map((a) => a.jobId));
    const seen = new Map<string, { company: Company; stage: string }>();
    for (const c of [...catalogue, ...exampleCatalogue]) {
      if (seen.has(c.id)) continue;
      const jobs = c.jobs.filter((j) => ids.has(j.id));
      if (!jobs.length) continue;
      const records = applications.filter((a) =>
        jobs.some((j) => j.id === a.jobId),
      );
      const open = records.filter((r) => r.stage !== "Closed");
      const furthest = (open.length ? open : records).reduce((best, r) =>
        applicationStages.indexOf(r.stage) > applicationStages.indexOf(best.stage)
          ? r
          : best,
      );
      seen.set(c.id, {
        company: { ...c, jobs, roleCount: jobs.length },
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
  // Leaving the tracker returns the map to where the person left it.
  const viewBeforeTracker = useRef<MapView | null>(null);
  useEffect(() => {
    if (overlayMode !== "none" && !viewBeforeTracker.current)
      viewBeforeTracker.current = view;
    if (overlayMode === "none" && viewBeforeTracker.current) {
      setView(viewBeforeTracker.current);
      viewBeforeTracker.current = null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [overlayMode]);
  const traverseCandidates = (directory.length ? directory : results).filter(
    (c) => !companyLocked(c),
  );
  const exploredSet = new Set(explored.explored);
  const exploredHere = traverseCandidates.filter((c) =>
    exploredSet.has(c.canonicalId ?? c.id),
  ).length;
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
    ...(filters.sponsorOnly
      ? [{ key: "sponsorOnly" as const, label: "Visa sponsors" }]
      : []),
    ...(filters.posted
      ? [
          {
            key: "posted" as const,
            label:
              filters.posted === 1
                ? "Posted in 24 hours"
                : `Posted in ${filters.posted} days`,
          },
        ]
      : []),
  ];
  const explorerSearch = useRef("");
  useEffect(() => {
    const search = writeExplorerState(
      { city: cityId, query, filters, mode: resultsMode, sort, savedOnly },
      location.search,
    );
    explorerSearch.current = search;
    if (mapIsPage() && search !== location.search)
      history.replaceState(
        null,
        "",
        `${location.pathname}${search}${location.hash}`,
      );
  }, [cityId, query, filters, resultsMode, sort, savedOnly]);
  useEffect(() => {
    let lastPath = location.pathname;
    const restore = () => {
      const from = lastPath;
      lastPath = location.pathname;
      if (!mapIsPage()) return;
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
      const next = cities.find((c) => c.id === state.city) ?? cities[0];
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
    selectCompany(company, true);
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
      selectCompany(company);
      setPreviewJob({ company, job });
    }
    if (backendConfigured && !company)
      void fetchRole(id, accessParam)
        .then((c) => {
          if (c) {
            selectCompany(c);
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
    setView({ center: { ...next, lng: next.lng - 0.024 }, zoom: next.zoom });
    setSearchBounds(null);
    setSelected(null);
    setLocationAnchor(null);
  }
  function resetView() {
    setView(
      readSavedView() ?? {
        center: { ...city, lng: city.lng - 0.024 },
        zoom: city.zoom,
      },
    );
    setSearchBounds(null);
  }
  function changeView(next: MapView) {
    setView(next);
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
    setMobileMap(true);
    if (c.id !== selected) setCompanyDetent("half");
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
    // On the phone the pin sits in the map that stays visible above the half-open sheet.
    const targetY = phone ? height * 0.29 : height / 2 + 30;
    // Fly down to street level (2 November 2026, user request): close enough that the company
    // and its roles are unmistakable. City-wide employers stop a step higher, since their pin is a
    // browsing position rather than a confirmed office.
    setFocusBounds({ left: leftEdge, right: width > 600 ? width - companyWidth - 40 : width });
    setFocusTarget({
      key: Date.now(),
      lat: c.lat,
      lng: c.lng,
      zoom: c.locationPrecision === "city" ? 15 : 15.8,
      pitch: phone ? 0 : 40,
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
    setToastAction(null);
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
    setToastAction(null);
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
  const trackedIds = useMemo(
    () => applications.map((a) => a.jobId),
    [applications],
  );
  function notify(message: string, action?: { label: string; run: () => void }) {
    setUndoChange(null);
    setToast(message);
    setToastAction(action ?? null);
    setToastVersion((v) => v + 1);
  }
  const viewInTracker = (job: Job) => ({
    label: "View",
    run: () => navigate(`/tracker?role=${encodeURIComponent(job.id)}`),
  });
  /** Apply on web (phone): save, prioritise and create one tracker application at Prioritised.
   *  Repeating it changes nothing and says so. Visiting the employer is never implied. */
  function applyOnWeb(job: Job, company: Company | undefined, origin: HTMLElement | null) {
    if (!access.canOpen(job) && !saved.includes(job.id))
      return unlocked(job, company, () => {});
    if (trackedIds.includes(job.id)) {
      // Raise it again if it was lowered; the existing application is reused, never copied.
      if (!(saved.includes(job.id) && priorityFor(job.id, priorities) === "top"))
        prioritise(job, "top");
      notify("Already in your tracker. Nothing was duplicated.", viewInTracker(job));
      return;
    }
    prioritise(job, "top");
    haptic(sound.enabled, 16);
    burst(document.querySelector(`.pr-card[data-job="${CSS.escape(job.id)}"] .pr-web`));
    flyTo(
      origin ?? document.querySelector(".company-sheet .cp-logo .brand-mark"),
      document.querySelector('.mobile-nav [data-tab="saved"]'),
    );
    notify("Added to your tracker at Prioritised. Finish it on the web.", viewInTracker(job));
  }
  /** Later (phone): keep it saved at a lower priority. Application work is never touched. */
  function keepForLater(job: Job, company?: Company) {
    if (!access.canOpen(job) && !saved.includes(job.id))
      return unlocked(job, company, () => {});
    const wasSaved = saved.includes(job.id),
      previous = priorities[job.id];
    if (wasSaved && priorityFor(job.id, priorities) === "later") {
      notify("Already kept for later.");
      return;
    }
    prioritise(job, "later");
    haptic(sound.enabled, 8);
    notify(
      trackedIds.includes(job.id)
        ? "Kept for later. Your tracker work is unchanged."
        : "Kept for later. It stays in Saved.",
      {
        label: "Undo",
        run: () => {
          setPriorities((current) => {
            const next = { ...current };
            if (previous) next[job.id] = previous;
            else delete next[job.id];
            return next;
          });
          if (!wasSaved) setSaved((current) => current.filter((id) => id !== job.id));
          notify("Priority restored.");
        },
      },
    );
  }
  const armSwipe = () => {
    haptic(sound.enabled, 6);
    sound.play("select");
  };
  // Phone sheets: the results list and the company sheet, each with its own detents.
  useLayoutEffect(() => {
    setCompanyEl(activeCompany ? inspectorRef.current : null);
  }, [activeCompany?.id, phone]);
  useDetentSheet({
    element: resultsEl,
    enabled: phone && overlayMode === "none",
    detents: savedOnly ? ["half", "full"] : ["peek", "half", "full"],
    detent: savedOnly && sheet === "peek" ? "half" : sheet,
    onDetent: setSheet,
    peek: 212,
    dragSelector: ".sheet-grabber, .results-intro, .results-heading",
    contentSelector: ".company-list",
  });
  useDetentSheet({
    element: companyEl,
    enabled: phone && !!activeCompany && overlayMode === "none",
    detents: ["half", "full"],
    detent: companyDetent,
    onDetent: setCompanyDetent,
    onDismiss: closeCompany,
    half: innerHeight < 720 ? 0.62 : 0.56,
    dragSelector: ".sheet-grabber, .cp-head",
    contentSelector: ".cp-body",
    identity: activeCompany?.id,
  });
  // A tap on open map lowers whichever sheet is up, so the map is never more than a tap away.
  const mapPanel = useRef<HTMLElement>(null);
  useEffect(() => {
    const panel = mapPanel.current;
    if (!phone || !panel) return;
    let start: { x: number; y: number } | null = null;
    const down = (e: PointerEvent) => {
      start = (e.target as Element).closest("button, a, [role='button'], .cluster-card")
        ? null
        : { x: e.clientX, y: e.clientY };
    };
    const up = (e: PointerEvent) => {
      if (!start || Math.hypot(e.clientX - start.x, e.clientY - start.y) > 6) return;
      start = null;
      if (selected) setCompanyDetent("half");
      else setSheet((current) => (current === "peek" ? current : "peek"));
    };
    panel.addEventListener("pointerdown", down);
    panel.addEventListener("pointerup", up);
    return () => {
      panel.removeEventListener("pointerdown", down);
      panel.removeEventListener("pointerup", up);
    };
  }, [phone, selected]);
  // One hint, once: the list can be pulled up (phones only; gone after any use of the sheet or 8 s).
  const [pullTip, setPullTip] = useState(() => {
    try {
      return localStorage.getItem(PULL_TIP_KEY) !== "seen";
    } catch {
      return false;
    }
  });
  const pullTipOn = phone && pullTip && sheet === "peek" && !activeCompany && !savedOnly && overlayMode === "none";
  useEffect(() => {
    if (!phone || !pullTip) return;
    const done = () => {
      setPullTip(false);
      try {
        localStorage.setItem(PULL_TIP_KEY, "seen");
      } catch {
        /* Private mode: the hint simply shows again next time. */
      }
    };
    if (sheet !== "peek" || activeCompany || savedOnly) {
      done();
      return;
    }
    const timer = setTimeout(done, 8000);
    return () => clearTimeout(timer);
  }, [phone, pullTip, sheet, activeCompany, savedOnly]);
  const tab = accountAnchor && phone ? "you" : savedOnly ? "saved" : "explore";
  const phonePriorityLabel = (value: Priority, label: string) =>
    phone && value === "top" ? "In tracker" : label;
  return (
    <ThemeProvider theme={workspaceTheme}>
      <div
        className={`app-shell workspace-playful ${phone ? "is-phone" : ""} ${overlayMode === "cover" ? "under-tracker" : overlayMode === "map" ? "under-tracker tracker-map-mode" : ""}`}
        data-tab={phone ? tab : undefined}
        data-sheet={phone ? (activeCompany ? `company-${companyDetent}` : sheet) : undefined}
        inert={overlayMode === "cover"}
        aria-hidden={overlayMode === "cover" || undefined}
        data-palette={palette.id}
        data-clusters={clusterStyle}
        data-sound={sound.enabled ? "on" : "off"}
        style={workspaceStyle}
      >
        <main
          className={`discovery-layout ${mobileMap ? "show-mobile-map" : ""} ${activeCompany ? "has-selection" : ""} ${!resultsOpen ? "results-collapsed" : ""}`}
        >
          <section
            ref={mapPanel}
            className="map-panel"
            aria-label="Explore opportunities on the map"
          >
            <MapCanvas
              companies={
                overlayMode !== "none" && tracked.length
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
              focus={focusTarget}
              focusRoles={focusRoles}
              selected={selected}
              hovered={hovered}
              view={view}
              onViewChange={changeView}
              onSelect={(company) =>
                overlayMode === "map"
                  ? stage.openCompany.current?.(company.id)
                  : selectCompany(company, true)
              }
              onHover={setHovered}
              onBounds={updateBounds}
              onReset={resetView}
            />
          </section>
          <header className="app-header">
            <a className="wordmark" href="/" aria-label="EzJobs home">
              <img src="/ezjobs-mark-animated.svg?v=eyes-1" alt="" />
              <span>
                ezjobs<span className="wordmark-dot">.</span>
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
                  placeholder={phone ? "Search roles, companies, places" : "Your next role, company or neighbourhood"}
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  enterKeyHint="search"
                  onKeyDown={(e) => {
                    if (!phone || e.key !== "Enter") return;
                    e.currentTarget.blur();
                    setSelected(null);
                    setSheet((current) => (current === "full" ? current : "half"));
                  }}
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
              {!phone && (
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
              )}
            </section>
            <div className="header-right">
              {/* Map and Tracker sit with the other controls at the top right (Daylight). */}
              <div className="map-workspace-nav">
                <WorkspaceNav current="map" />
              </div>
              <WorkspaceColourPicker
                value={paletteId}
                onChange={choosePalette}
                clusterStyle={clusterStyle}
                onClusterStyleChange={chooseClusterStyle}
              />
              <Tooltip title={sound.enabled ? "Sound on" : "Sound off"}>
                <IconButton
                  className="sound-toggle glass"
                  aria-label={
                    sound.enabled
                      ? "Mute interface sounds"
                      : "Enable interface sounds"
                  }
                  aria-pressed={sound.enabled}
                  onClick={sound.toggle}
                >
                  {sound.enabled ? (
                    <Volume2 size={20} />
                  ) : (
                    <VolumeX size={20} />
                  )}
                </IconButton>
              </Tooltip>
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
                onClick={(e) => setAccountAnchor(e.currentTarget)}
                aria-haspopup="dialog"
                aria-expanded={!!accountAnchor}
                aria-label={`${auth.user ? `Signed in as ${auth.user.email}. ` : "Not signed in. "}Open your account. ${access.active ? (access.plan ? `${access.plan} pass` : "Full access") : "Free plan"}`}
              >
                {avatar.avatar ? (
                  <AvatarFace avatar={avatar.avatar} size={42} className="avatar-face" />
                ) : (
                  <i className="avatar-face" aria-hidden="true">
                    {auth.user?.email ? auth.user.email[0].toUpperCase() : <UserRound size={18} />}
                  </i>
                )}
                {auth.user && <span />}
                <em className={`avatar-plan ${access.active ? "paid" : ""}`}>
                  {access.active ? (access.plan ? "Pass" : "Admin") : "Free"}
                </em>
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
              {phone && (
                <button
                  className="filter-chip glass phone-traverse-chip"
                  onClick={() => {
                    sound.play("expand");
                    setTraverseOpen(true);
                  }}
                >
                  <TourIcon size={15} />
                  Traverse
                </button>
              )}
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
            ref={setResultsEl}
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
            {phone && (
              <button
                className="sheet-grabber"
                aria-label={sheet === "full" ? "Lower the list" : "Raise the list"}
                onClick={() =>
                  setSheet((current) =>
                    current === "full" ? (savedOnly ? "half" : "peek") : current === "half" ? "full" : "half",
                  )
                }
              />
            )}
            {phone && (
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
            )}
            {/* Daylight header (4 November 2026, as in the approved workspace prototype): the city
                with its live state, the count, then one switch for Companies, Roles and Saved. */}
            {!phone && (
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
                      saved in {city.label}
                    </>
                  ) : (
                    <>
                      <strong>
                        {backendConfigured && remote.loading && !remote.items.length
                          ? "Searching"
                          : `${totalRoles.toLocaleString()} ${totalRoles === 1 ? "role" : "roles"}`}
                      </strong>{" "}
                      at <strong>{companyCount.toLocaleString()} {companyCount === 1 ? "company" : "companies"}</strong>
                      <span className="results-window">
                        Last 21 days
                        {feed.pulse?.posted_today ? ` · ${feed.pulse.posted_today.toLocaleString()} today` : ""}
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
            )}
            {/* Phones keep the companion header; every width keeps the free note and guidance. */}
            <div className={`results-intro ${phone ? "" : "results-extra"}`}>
              {phone && (
              <>
              <h1>{savedOnly ? "Your saved roles." : city.label}</h1>
              <p aria-live="polite" aria-atomic="true">
                {savedOnly ? (
                  `${roleCount} ${roleCount === 1 ? "role" : "roles"} saved in ${city.label}.`
                ) : (
                  <>
                    <strong>
                      {backendConfigured && remote.loading && !remote.items.length
                        ? "Searching"
                        : `${totalRoles.toLocaleString()} ${totalRoles === 1 ? "role" : "roles"}`}
                    </strong>{" "}
                    at <strong>{companyCount.toLocaleString()} {companyCount === 1 ? "company" : "companies"}</strong>{" "}
                    {mapCatalogue.viewportScoped && <span>in view</span>}
                  </>
                )}
              </p>
              {!savedOnly && feed.pulse && (
                <div className="feed-live" aria-live="polite">
                  <span className="feed-live-dot" aria-hidden="true" />
                  <span>
                    <strong>Live</strong> · last 21 days
                    {feed.pulse.posted_today
                      ? ` · ${feed.pulse.posted_today.toLocaleString()} posted today`
                      : ""}
                    {feed.pulse.collected_at
                      ? ` · checked ${ago(feed.pulse.collected_at)}`
                      : ""}
                  </span>
                  {feed.changed && (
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
              )}
              </>
              )}
              {savedOnly && (
                <p className="shortlist-guidance">
                  Prioritise here. Follow up on the web.
                </p>
              )}
              {!access.active && !access.loading && !savedOnly && (
                <button
                  className="free-banner slim"
                  onClick={() => access.openPaywall()}
                  aria-label="Free shows 1 in 4 companies and half their roles. See plans to unlock everything from £3.99"
                >
                  <Lock size={13} aria-hidden="true" />
                  <span>
                    <strong>1 in 4 companies open</strong> on Free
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
                        : phonePriorityLabel(option.value, option.label)}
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
              {savedOnly && phone ? (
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
                  {!phone && (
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
                  )}
                </div>
              )}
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
            <div className="company-list" ref={listRef}>
              {showJobs && phone
                ? jobResults.map(({ company, job }, index) => (
                    <PhoneRoleCard
                      key={job.id}
                      company={company}
                      job={job}
                      index={index}
                      showCompany
                      saved={saved.includes(job.id)}
                      priority={saved.includes(job.id) ? priorityFor(job.id, priorities) : null}
                      tracked={trackedIds.includes(job.id)}
                      locked={!access.canOpen(job)}
                      lockedCompany={companyLocked(company) ? lockedLabel(company) : undefined}
                      onSave={() => toggleSave(job)}
                      onApplyWeb={(origin) => applyOnWeb(job, company, origin)}
                      onTracked={(anchor) => setTrackedMenu({ job, company, anchor })}
                      onLater={() => keepForLater(job, company)}
                      onOpenFull={() => openRole(company, job)}
                      onCompany={() => selectCompany(company, true)}
                      onLocked={() => unlocked(job, company, () => {})}
                      onArm={armSwipe}
                    />
                  ))
                : showJobs
                ? jobResults.map(({ company, job }) => (
                    <JobResult
                      key={job.id}
                      company={company}
                      job={job}
                      saved={saved.includes(job.id)}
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
                : companyResults.map((c, i) => {
                    if (companyLocked(c))
                      return (
                        <Fragment key={c.id}>
                        {!access.active && (i === 0 || !companyLocked(companyResults[i - 1]!)) && (
                          <p className="results-divider">
                            <span>Open with a pass</span>
                          </p>
                        )}
                        <article
                          className={`company-card locked-company ${hovered === c.id ? "hovered" : ""}`}
                          data-company={c.id}
                          onMouseEnter={() => setHovered(c.id)}
                          onMouseLeave={() => setHovered(null)}
                        >
                          <button
                            className="company-card-main"
                            onClick={() => offerUnlock(c)}
                            aria-label={`${lockedLabel(c)}, locked on Free. See plans to unlock`}
                          >
                            <div className="company-card-top">
                              <span className="lock-tile" aria-hidden="true">
                                <Lock size={18} />
                              </span>
                              <div className="company-card-title">
                                <h2>{lockedLabel(c)}</h2>
                                <span>Hidden on Free · {c.area}</span>
                              </div>
                            </div>
                            <div className="company-card-foot">
                              <span className="workplace-label">
                                <span />
                                Unlock to see who is hiring here
                              </span>
                              <span className="roles-pill">
                                {c.roleCount ?? c.jobs.length}{" "}
                                {(c.roleCount ?? c.jobs.length) === 1 ? "role" : "roles"}
                              </span>
                            </div>
                          </button>
                        </article>
                        </Fragment>
                      );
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
                          {home && (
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
              {!(showJobs ? results.length : companyResults.length) && (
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
              {(!backendConfigured ||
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
                  : (showJobs ? remote.error : mapCatalogue.error) ||
                    ((showJobs ? remote.loading : mapCatalogue.loading)
                      ? "Loading opportunities..."
                      : showJobs
                        ? `Showing ${roleCount} of ${remote.total.toLocaleString()} roles`
                        : `Showing ${companyResults.length} of ${companyCount} companies`)}
                {remote.error && <Button onClick={remote.retry}>Retry</Button>}
                {!savedOnly && mapCatalogue.loading && (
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
              company={{
                ...(catalogue.find(
                  (company) => company.id === activeCompany.id,
                ) ?? activeCompany),
                ...(backendConfigured && companyRoles.length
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
                home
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
              phone={phone}
              tracked={trackedIds}
              onApplyWeb={(job, origin) => applyOnWeb(job, activeCompany, origin)}
              onTracked={(job, anchor) => setTrackedMenu({ job, company: activeCompany, anchor })}
              onLater={(job) => keepForLater(job, activeCompany)}
              onGuide={() => {
                dismissCoach();
                setGuideOpen(true);
              }}
              onArm={armSwipe}
              coach={coachPending}
              onCoachDone={dismissCoach}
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
          <TraverseSetup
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
                  (!plan.radiusKm || distanceKm(plan.start, c) <= plan.radiusKm),
              );
              setTour({ id: Date.now(), plan, route: orderRoute(pool, plan.start, plan.order) });
              setTourIndex(-1);
              setTraverseOpen(false);
              setSelected(null);
              setView((v) => ({ center: plan.start, zoom: Math.max(v.zoom, 13.6) }));
              sound.play("expand");
            }}
            onClose={() => setTraverseOpen(false)}
          />
          {pullTipOn && (
            <p className="phone-tip" role="note">
              <span aria-hidden="true" />
              Pull up to browse every company
            </p>
          )}
          <nav className="mobile-nav glass" aria-label="Phone navigation">
            {phone ? (
              <>
                {/* The same four tabs as the job list on phones: List, Map, Saved, Account. */}
                <AppLink data-tab="list" href="/" onPointerDown={() => void import("./pages/JobList")}>
                  <List size={20} />
                  <span>List</span>
                </AppLink>
                <button
                  data-tab="explore"
                  aria-current={tab === "explore" ? "page" : undefined}
                  onClick={() => {
                    if (selected) closeCompany();
                    setSavedOnly(false);
                    setSheet((current) => (tab === "explore" && current !== "peek" ? "peek" : current === "full" ? "half" : current));
                  }}
                >
                  <MapIcon size={20} />
                  <span>Map</span>
                </button>
                <button
                  data-tab="saved"
                  aria-current={tab === "saved" ? "page" : undefined}
                  onClick={() => {
                    setSelected(null);
                    setSavedOnly(true);
                    setSheet("full");
                  }}
                >
                  <Bookmark size={20} />
                  <span>Saved</span>
                  {saved.length > 0 && (
                    <em className="tab-count" aria-label={`${saved.length} saved`}>
                      {saved.length > 99 ? "99+" : saved.length}
                    </em>
                  )}
                </button>
                <button
                  data-tab="you"
                  aria-current={tab === "you" ? "page" : undefined}
                  aria-haspopup="dialog"
                  aria-expanded={!!accountAnchor}
                  onClick={(e) => setAccountAnchor(e.currentTarget)}
                >
                  <UserRound size={20} />
                  <span>{auth.user ? "You" : "Account"}</span>
                  {!access.active && !access.loading && <i className="tab-plan">Free</i>}
                </button>
              </>
            ) : (
              <>
                <button
                  aria-label="Explore map on phone"
                  aria-pressed={mobileMap && !activeCompany}
                  onClick={() => {
                    setSelected(null);
                    setMobileMap(true);
                    setSavedOnly(false);
                  }}
                >
                  <MapIcon size={19} />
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
              </>
            )}
          </nav>
          <div className="app-footer">
            <button onClick={() => setAboutOpen(true)}>
              <span className="status-dot" />
              {backendConfigured
                ? "Global Jobs · Live roles"
                : "Global Jobs · Prototype"}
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
                    checked={draft.sponsorOnly}
                    onChange={(_, checked) =>
                      setDraft((f) => ({ ...f, sponsorOnly: checked }))
                    }
                  />
                }
                label="Licensed visa sponsors only"
              />
              <p className="filter-hint">
                Employers on the Home Office register of licensed sponsors. Each advert says whether that
                role can be sponsored.
              </p>
              <div className="posted-window">
                <span id="filter-posted-label">Posted within</span>
                <div
                  className="posted-window-options"
                  role="radiogroup"
                  aria-labelledby="filter-posted-label"
                >
                  {POSTED_WINDOWS.map(({ days, label }) => (
                    <button
                      key={days}
                      type="button"
                      role="radio"
                      aria-checked={draft.posted === days}
                      onClick={() => setDraft((f) => ({ ...f, posted: days }))}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                <small>
                  EzJobs only lists roles posted in the last 21 days. Older roles are left out,
                  even when they are still on the employer&rsquo;s portal.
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
              onAbout={() => setAboutOpen(true)}
            >
              {phone && (
                <div className="phone-prefs">
                  <div className="phone-pref">
                    <span>
                      <strong>Colour</strong>
                      <small>{palette.name}</small>
                    </span>
                    <WorkspaceColourPicker
                      value={paletteId}
                      onChange={choosePalette}
                      clusterStyle={clusterStyle}
                      onClusterStyleChange={chooseClusterStyle}
                    />
                  </div>
                  <FormControlLabel
                    className="phone-pref"
                    labelPlacement="start"
                    control={<Switch checked={sound.enabled} onChange={sound.toggle} />}
                    label={
                      <span>
                        <strong>Sounds and haptics</strong>
                        <small>Short taps on gestures only</small>
                      </span>
                    }
                  />
                  <button
                    className="phone-pref-link"
                    onClick={() => {
                      setAccountAnchor(null);
                      setGuideOpen(true);
                    }}
                  >
                    Swipe guide
                  </button>
                </div>
              )}
            </AccountMenu>
          </Suspense>
        )}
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
                Explore jobs on the map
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
              {backendConfigured
                ? "Roles are refreshed daily from employer job boards. City-wide hiring pins are spread across each city for browsing, not verified office addresses. Area searches use located offices. Read the employer posting for current availability. Sign in to keep your shortlist and application plans across devices."
                : "This is an interactive UI prototype. Most roles and map positions are illustrative. Selected London roles include dated employer posting snapshots and source links. Your shortlist and application tracker stay in this browser."}
            </p>
          </DialogContent>
          <DialogActions>
            <Button
              onClick={() => {
                setAboutOpen(false);
                setShortcutsOpen(true);
              }}
            >
              Keyboard shortcuts
            </Button>
            <Button variant="contained" onClick={() => setAboutOpen(false)}>
              Let’s explore
            </Button>
          </DialogActions>
        </Dialog>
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
        <SwipeGuide open={guideOpen} onClose={() => setGuideOpen(false)} />
        <Menu
          anchorEl={trackedMenu?.anchor}
          open={!!trackedMenu}
          onClose={() => setTrackedMenu(null)}
        >
          <MenuItem
            onClick={() => {
              const job = trackedMenu!.job;
              setTrackedMenu(null);
              navigate(`/tracker?role=${encodeURIComponent(job.id)}`);
            }}
          >
            <span className="priority-menu-label">
              Open your tracker
              <small>Finish the application on the web</small>
            </span>
          </MenuItem>
          <MenuItem
            onClick={() => {
              const { job, company } = trackedMenu!;
              setTrackedMenu(null);
              keepForLater(job, company);
            }}
          >
            <span className="priority-menu-label">
              Keep for later
              <small>Stays saved; tracker work is kept</small>
            </span>
          </MenuItem>
        </Menu>
        {previewJob && (
          <JobDetail
            key={previewJob.job.id}
            open
            company={previewJob.company}
            job={previewJob.job}
            onClose={() => setPreviewJob(null)}
            onTransfer={() => {
              setSaved((current) =>
                current.includes(previewJob.job.id)
                  ? current
                  : [...current, previewJob.job.id],
              );
              setTransferOpen(true);
            }}
          />
        )}
        <Snackbar
          key={toastVersion}
          open={!!toast}
          autoHideDuration={5000}
          onClose={() => {
            setToast("");
            setUndoChange(null);
            setToastAction(null);
          }}
          className={phone ? "phone-toast" : undefined}
          message={toast}
          anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
          action={
            <>
              {undoChange && (
                <Button color="inherit" size="small" onClick={undoSave}>
                  Undo
                </Button>
              )}
              {toastAction && (
                <Button
                  color="inherit"
                  size="small"
                  onClick={() => {
                    const action = toastAction;
                    setToastAction(null);
                    setToast("");
                    action.run();
                  }}
                >
                  {toastAction.label}
                </Button>
              )}
              <IconButton
                size="small"
                color="inherit"
                aria-label="Dismiss notification"
                onClick={() => {
                  setToast("");
                  setUndoChange(null);
                  setToastAction(null);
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
