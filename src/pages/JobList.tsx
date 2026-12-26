import { DEFAULT_POSTED, OLDEST_POSTED, POSTED_WINDOWS as POSTED, parsePosted, postedParam, type PostedWindow } from "../../shared/postingWindows";
import { countryMatch, mapHref as atlasHref, placeKey } from "../lib/cityAtlas";
import { rolePath } from "../lib/shortlist";
import { jobDepartment, jobTeams } from "../../shared/jobTeams";
import { placeName } from "../../shared/placeName";
// A sticky filter rail, location search and the latest roles in a list or grid.
// Company stage stays hidden (P3).
import { Dialog, ThemeProvider } from "@mui/material";
import {
  Bookmark,
  LayoutGrid,
  List,
  Lock,
  Mail,
  MapPin,
  Map as MapIcon,
  Search,
  X,
  Plus,
  Minus,
  Globe2,
  Bell,
  SlidersHorizontal,
} from "lucide-react";
import { lazy, memo, Suspense, useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Spinner from "../components/Spinner";
import DirectoryContent from "./DirectoryContent";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import ViewWelcome from "../components/ViewWelcome";
import ListedOn from "../components/ListedOn";
import ProductControls from "../components/ProductControls";
import { useAccess } from "../lib/Access";
import { useWorkspace } from "../lib/Workspace";
import {
  useCatalogue,
  fetchRole,
  useGeographies,
  type Geography,
  type SearchOptions,
} from "../lib/useCatalogue";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import { useFeedPulse } from "../lib/useFeedPulse";
import { useInteractionSound } from "../lib/useInteractionSound";
import { track, trackRole } from "../lib/analytics";
import { useTrackSearch } from "../lib/useAnalytics";
import { AppLink } from "../lib/navigation";
import { indexQuery } from "../lib/jobIndex";
import { interpretQuery, ROLE_TYPES } from "../lib/queryIntent";
import { ago, postedLabel } from "../lib/freshness";
import {
  cityCountry,
  cityLabel,
  salaryLabel,
  workplaceLabel,
  type Company,
  type Job,
} from "../data/companies";
import { asCompanies, type CatalogueRole } from "../lib/catalogueTypes";
import "../joblist.css";

const loadDetail = () => import("../components/JobDetail");
const JobDetail = lazy(loadDetail);
const JobAlert = lazy(() => import("../components/JobAlert"));
const SiteLinks = lazy(() => import("../components/SiteLinks"));
// Always the same element, so it is not drawn again with every change of the list.
const listings = <ListedOn />;
const warmDetail = () => { void loadDetail().catch(() => {}); };

const WORKPLACES = ["Remote", "Hybrid", "On-site"] as const;
const n = (v: number) => v.toLocaleString("en-GB");
const HOUR = 3600e3;

// New since your last visit: one visit per browser session. The moment before this visit is kept
// for the whole session, so "new" does not reset while someone is reading.
const VISIT = "ezjobs.last-visit";
const lastVisit: number | null = (() => {
  try {
    const held = sessionStorage.getItem(VISIT);
    if (held) return held === "first" ? null : Number(held);
    const prev = Number(localStorage.getItem(VISIT)) || null;
    sessionStorage.setItem(VISIT, prev ? String(prev) : "first");
    localStorage.setItem(VISIT, String(Date.now()));
    return prev;
  } catch {
    return null;
  }
})();
/** The last visit as the catalogue accepts it: rounded down to the hour, within 21 days. */
const since = lastVisit && lastVisit <= Date.now() && lastVisit > Date.now() - 20 * 24 * HOUR
  ? new Date(Math.floor(lastVisit / HOUR) * HOUR).toISOString()
  : undefined;

interface State {
  scope: string; // "world", "country:DE" or a city id
  q: string;
  posted: PostedWindow;
  department: string;
  role: string;
  work: string;
  visa: boolean;
  senior: boolean;
  employer: string;
  located: boolean;
  sort: "recent" | "salary";
  /** Every industry. The list opens on technology employers and technology work. */
  all: boolean;
}
/** A place's roles in the open view, or nothing until its technology roles have been counted. */
type Sized = { roles?: number; tech?: number };
const sizeOf = (place: Sized, all: boolean) => (all ? place.roles : place.tech);
const rolesText = (v: number | undefined) => (v === undefined ? "" : n(v) + (v === 1 ? " role" : " roles"));
function readState(): State {
  const p = new URLSearchParams(location.search);
  const country = p.get("country")?.toUpperCase();
  return {
    scope:
      p.get("city") && /^[a-z0-9-]{1,80}$/.test(p.get("city")!)
        ? p.get("city")!
        : country && /^[A-Z]{2}$/.test(country)
          ? `country:${country}`
          : "world",
    q: (p.get("q") ?? "").slice(0, 160).trim(),
    posted: parsePosted(p.get("posted")),
    department: jobDepartment(p.get("department")),
    role: ROLE_TYPES.some((r) => r.label === p.get("role"))
      ? p.get("role")!
      : "",
    work: WORKPLACES.includes(p.get("work") as (typeof WORKPLACES)[number])
      ? p.get("work")!
      : "",
    visa: p.get("visa") === "1",
    employer: (p.get("employer") ?? "").slice(0, 100),
    located: p.get("located") === "1",
    senior: p.get("senior") === "1",
    sort: p.get("sort") === "pay" ? "salary" : "recent",
    all: p.get("industry") === "all",
  };
}
function writeState(s: State, job?: string) {
  // An in-flight search can finish while the next workspace is mounting.
  if (location.pathname !== "/") return;
  const p = new URLSearchParams();
  if (new URLSearchParams(location.search).get("theme") === "sunset")
    p.set("theme", "sunset");
  if (job) p.set("job", job);
  if (s.scope.startsWith("country:")) p.set("country", s.scope.slice(8));
  else if (s.scope !== "world") p.set("city", s.scope);
  if (s.q) p.set("q", s.q);
  if (s.posted !== DEFAULT_POSTED) p.set("posted", postedParam(s.posted));
  if (s.department) p.set("department", s.department);
  if (s.role) p.set("role", s.role);
  if (s.work) p.set("work", s.work);
  if (s.visa) p.set("visa", "1");
  if (s.employer) p.set("employer", s.employer);
  if (s.located) p.set("located", "1");
  if (s.senior) p.set("senior", "1");
  if (s.sort === "salary") p.set("sort", "pay");
  if (s.all) p.set("industry", "all");
  const next = `/${p.size ? `?${p}` : ""}`;
  if (next !== location.pathname + location.search)
    history.replaceState(history.state, "", next);
}

function ListHeader({
  appearance,
  mapHref,
  directory,
}: {
  appearance: ReturnType<typeof useWorkspaceAppearance>;
  mapHref: string;
  directory?: boolean;
}) {
  const { paletteId, choosePalette } = appearance;
  return (
    <header className="jl-top">
      <div className="product-brand">
        <Brand />
      </div>
      <ProductControls
        current={directory ? "directory" : "list"}
        mapHref={mapHref}
        palette={paletteId}
        onPalette={choosePalette}
      />
    </header>
  );
}

export default function JobList({ directory }: { directory?: string }) {
  const appearance = useWorkspaceAppearance();
  const [mapHref, setMapHref] = useState("/map");
  return (
    <ThemeProvider theme={appearance.theme}>
      <div className={directory ? "jl directory-page" : "jl job-list-page"} style={appearance.style}>
        <a className="skip-link" href={directory ? "#directory-content" : "#jl-main"}>Skip to roles</a>
        <ListHeader appearance={appearance} mapHref={directory ? "/map" : mapHref} directory={!!directory} />
        {directory ? (
          <DirectoryContent key={directory} path={directory} />
        ) : (
          <Board setMapHref={setMapHref} />
        )}
      </div>
    </ThemeProvider>
  );
}

function Board({ setMapHref }: { setMapHref: (href: string) => void }) {
  const [state, setState] = useState<State>(readState);
  const access = useAccess();
  const sound = useInteractionSound();
  const { saved, setSaved } = useWorkspace();
  const { cities, regional, loaded, error: geoError } = useGeographies("both");
  // Keep drafts in the field. Typing should not re-render every visible role.
  const search = useRef<HTMLInputElement>(null);
  const delay = useRef<number | undefined>(undefined);
  useEffect(() => () => window.clearTimeout(delay.current), []);
  const queueSearch = (value: string) => {
    window.clearTimeout(delay.current);
    const q = value.trim();
    delay.current = window.setTimeout(
      () => setState(s => s.q === q ? s : { ...s, q }),
      210,
    );
  };
  const resetSearch = () => {
    window.clearTimeout(delay.current);
    if (search.current) search.current.value = "";
  };
  const [sinceOnly, setSinceOnly] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [compact, setCompact] = useState(() => {
    try { return localStorage.getItem("ezjobs.layout") !== "grid"; }
    catch { return true; }
  });
  const chooseLayout = (list: boolean) => {
    setCompact(list);
    try { localStorage.setItem("ezjobs.layout", list ? "list" : "grid"); }
    catch { /* Private browsing can disable storage. */ }
  };
  const [allRoles, setAllRoles] = useState(() =>
    ROLE_TYPES.slice(8).some(type => type.label === state.role));
  const [open, setOpen] = useState<{ company: Company; job: Job } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  const [shared, setShared] = useState(
    () => new URLSearchParams(location.search).get("job") || "",
  );
  const [problem, setProblem] = useState("");
  useEffect(
    () => writeState(state, open?.job.id || shared),
    [state, open, shared],
  );
  useEffect(() => {
    if (!shared || access.loading) return;
    let cancelled = false;
    async function load() {
      try {
        const company = /^[a-z0-9-]{1,180}$/.test(shared)
          ? await fetchRole(shared, access.active ? "full" : undefined)
          : null;
        if (cancelled) return;
        const job = company?.jobs.find((j) => j.id === shared);
        if (!job || !company)
          setProblem(
            "This role is no longer available. Browse current roles below.",
          );
        else if (!access.canOpen(job)) access.openPaywall("This shared role", shared);
        else setOpen({ company, job });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof Error && error.message === "locked")
          access.openPaywall("This shared role", shared);
        else
          setProblem(
            "We couldn’t load this shared role. Try opening the link again.",
          );
      }
      if (!cancelled) setShared("");
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [shared, access.loading, access.active]);
  const set = (patch: Partial<State>) => {
    sound.play("select");
    setState((s) => ({ ...s, ...patch }));
  };

  // A search is understood as on the map: a role type, a sector, work mode and leftover words.
  const intent = useMemo(() => interpretQuery(state.q, state.scope), [state.q, state.scope]);
  useTrackSearch(state.q, state.scope, intent, true);
  const roleType = ROLE_TYPES.find((r) => r.label === state.role);
  const options: SearchOptions = {
    city: intent.city ?? state.scope,
    query: intent.keywords,
    team: state.department || undefined,
    roles: roleType
      ? roleType.titles
      : intent.roles.length
        ? intent.roles
        : undefined,
    sector: intent.sector,
    min_salary: intent.minSalary,
    workplace: state.work || intent.workplace,
    company: state.employer || undefined,
    located_only: state.located || undefined,
    senior_only: state.senior || intent.senior || undefined,
    sponsor_only: state.visa || undefined,
    tech_only: !state.all || undefined,
    posted_days: state.posted === DEFAULT_POSTED ? undefined : state.posted,
    sort: state.sort,
    access: access.active ? "full" : undefined,
  };
  // New roles: the list checks the catalogue's pulse every two minutes and refreshes by itself
  // while the reader is near the top with nothing open; further down, it offers the new roles.
  const feed = useFeedPulse(
    state.scope,
    true,
    () => window.scrollY < 480 && !open && !shared && !placeOpen,
  );
  // A quiet refresh can share a public first page. A requested refresh
  // explicitly asks the origin for the latest version.
  if (feed.manual) options.v = feed.refreshKey;
  const city = cities.find((c) => c.id === state.scope);
  // The search field already waits for typing to settle.
  const results = useCatalogue({
    ...options,
    facets: true,
    since: sinceOnly ? since : undefined,
  }, true, 0, feed.refreshKey, city?.unmapped ? "index" : "both", city?.country_code);

  // The place: every public city, a country, or one city.
  const live = useMemo(() => {
    const order = (c: Sized) => sizeOf(c, state.all) ?? c.roles ?? 0;
    return cities.filter((c) => (c.roles ?? 0) > 0).sort((a, b) => order(b) - order(a));
  }, [cities, state.all]);
  const liveCountries = useMemo(() => Array.from(
    new Map([...live, ...regional].map((c) => [c.country_code, c.country])),
    ([code, name]) => ({ code, name, regional: regional.find(r => r.country_code === code) }),
  ).sort((a, b) => a.name.localeCompare(b.name)), [live, regional]);
  const pending = results.loading && !results.items.length;
  const unavailable = !!results.error && !results.items.length;
  const counts = pending || unavailable ? null : results.meta.facets;
  // Keyboard pagination should continue at the newly appended roles, unless
  // the reader has moved focus elsewhere while waiting for the page.
  const focusNext = useRef<number | null>(null);
  useEffect(() => {
    if (results.loading || focusNext.current === null) return;
    const index = focusNext.current;
    focusNext.current = null;
    const active = document.activeElement;
    if (results.items.length <= index || (active !== document.body && !active?.classList.contains("jl-load"))) return;
    document.querySelector<HTMLElement>(`.jl-cards > li:nth-child(${index + 1}) h3 :is(button, a)`)?.focus();
  }, [results.loading, results.items, results.error]);
  const newCount = useMemo(() => {
    if (!since || !counts) return null;
    if (sinceOnly) return results.total;
    if (!counts.hours) return null;
    const from = Date.parse(since) / HOUR;
    return Object.entries(counts.hours).reduce(
      (sum, [hour, qty]) => Number(hour) >= from ? sum + qty : sum, 0,
    );
  }, [counts, sinceOnly, results.total]);
  // Older roles that are still open, offered whenever the usual 45 days leave some out.
  const sixMonths = counts?.posted[OLDEST_POSTED] ?? 0;
  const older = state.posted === DEFAULT_POSTED && !sinceOnly && sixMonths > results.total && (
    <button type="button" className="jl-older" onClick={() => set({ posted: OLDEST_POSTED })}>Show {rolesText(sixMonths)} from the last 6 months</button>
  );
  const country = state.scope.startsWith("country:")
    ? liveCountries.find((c) => c.code === state.scope.slice(8))
    : undefined;
  const mapHref = atlasHref([city ? "focus=" + city.id : country ? "market=" + country.code : "", state.all && "industry=all"].filter(Boolean).join("&"), state.posted);
  const postedLabelText = POSTED.find(o => o.days === state.posted)!.label;
  useEffect(() => setMapHref(mapHref), [setMapHref, mapHref]);
  const placeName =
    city?.label ??
    country?.name ??
    (state.scope === "world"
      ? "Everywhere"
      : loaded
        ? "Choose a location"
        : "Loading");
  // What a weekly email would look for. The index cannot answer a sector or a mapped office, so those have no email.
  const alertAsk = options.sector || options.located_only ? "" : indexQuery({ ...options, country: city?.country_code, sort: undefined, access: undefined, posted_days: undefined });
  const unknownPlace = loaded && !city && !country && state.scope !== "world";
  const inPlace = intent.city ? "in " + intent.understood[0] : city
    ? `in ${city.label}`
    : country
      ? `in ${["US", "GB", "NL", "AE"].includes(country.code) ? "the " : ""}${country.name}`
      : state.scope === "world" ? "worldwide" : "in this location";
  const alertLabel = [`${state.all ? "Jobs" : "Tech and startup jobs"} ${inPlace}`, state.q && `“${state.q}”`, state.employer && "one company", state.department && `${state.department} team`,
    state.role, state.work, state.senior && "Senior and above", state.visa && "Licensed UK sponsors"].filter(Boolean).join(" · ").slice(0, 160);
  const ukScope =
    state.scope === "world" ||
    state.scope === "country:GB" ||
    city?.country_code === "GB";
  const nearby = useMemo(() => country ? live.filter(c => c.country_code === country.code) : live, [country, live]);
  const totals = useMemo(() => {
    const hiring = live.filter(c => sizeOf(c, state.all) !== 0);
    const codes = new Set(hiring.map(c => c.country_code));
    for (const c of regional) if (sizeOf(c, state.all) !== 0) codes.add(c.country_code);
    return { cities: hiring.length, countries: codes.size };
  }, [live, regional, state.all]);
  const placeCities = city ? 1 : country ? nearby.filter(c => sizeOf(c, state.all) !== 0).length : totals.cities;
  const placeCountries = totals.countries;

  const filtered = !!(
    state.q ||
    state.department ||
    state.role ||
    state.work ||
    state.visa ||
    state.employer ||
    state.located ||
    sinceOnly ||
    state.senior ||
    state.posted !== DEFAULT_POSTED
  );
  const clear = () => {
    resetSearch();
    setSinceOnly(false);
    search.current?.focus();
    set({ q: "", employer: "", located: false, department: "", role: "", work: "", visa: false, senior: false, posted: DEFAULT_POSTED });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    window.clearTimeout(delay.current);
    set({ q: search.current?.value.trim() ?? "" });
    document.getElementById("jl-latest")?.focus();
  };

  // An employer can list several offices for one posting. Keep the selected country
  // (and UK licence scope) consistent between the card, its pay and the detail sheet.
  const rows = useMemo(() => {
    const code = state.visa ? "GB" : country?.code;
    const allowed = new Set(
      cities.filter((c) => !code || c.country_code === code).map((c) => c.id),
    );
    if (results.items.every(role => role.offices.every(o => allowed.has(o.city_id))))
      return results.items;
    return results.items.map((role) => {
      const offices = role.offices.filter((o) => allowed.has(o.city_id));
      return offices.length && offices.length < role.offices.length ? { ...role, offices } : role;
    });
  }, [results.items, cities, state.visa, country?.code]);
  // Roles become the companies and jobs the role detail understands.
  const pickPlace = (scope: string) => {
    setPlaceOpen(false);
    const uk =
      scope === "world" ||
      scope === "country:GB" ||
      cities.some((c) => c.id === scope && c.country_code === "GB");
    set({ scope, visa: uk && state.visa });
  };
  // Card location labels also change when the geography request completes.
  const byRole = useMemo(() => {
    const map = new Map<string, { company: Company; job: Job }>();
    const companies = rows === results.items ? results.companies : asCompanies(rows, state.scope);
    for (const c of companies)
      for (const j of c.jobs) map.set(j.id, { company: c, job: j });
    return map;
  }, [rows, results.items, results.companies, state.scope, cities]);
  const savedIds = useMemo(() => new Set(saved), [saved]);
  const openRole = useCallback((id: string, from: HTMLElement) => {
    const hit = byRole.get(id);
    if (!hit || !access.canOpen(hit.job)) return;
    opener.current = from;
    sound.play("expand");
    setShared("");
    setProblem("");
    setOpen(hit);
  }, [access.canOpen, byRole, sound.play]);
  const unlock = useCallback((reason: string, id: string) => {
    sound.play("click");
    track("locked_role_clicked", { surface: "list" });
    const extra = results.items.filter(item => item.locked).length;
    access.openPaywall(extra > 1 ? `${reason} and ${extra - 1} other ${extra === 2 ? "role" : "roles"} shown with these results` : reason, id);
  }, [access.openPaywall, results.items, sound.play]);
  const filterEmployer = useCallback((employer: string) => {
    sound.play("select");
    setState(s => ({ ...s, employer }));
    document.getElementById("jl-latest")?.focus();
  }, [sound.play]);
  const toggleSave = useCallback((id: string, saved: boolean) => {
    const hit = byRole.get(id);
    if (hit && !saved) trackRole("role_saved", hit.job, hit.company);
    sound.play(saved ? "remove" : "save");
    setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  }, [byRole, setSaved, sound.play]);
  const card = (role: CatalogueRole) => {
    const hit = byRole.get(role.id);
    if (!hit) return null;
    return (
      <li key={role.id}>
        <RoleCard
          role={role}
          hit={hit}
          scope={state.scope}
          open={!role.locked && access.canOpen(hit.job)}
          posted={postedLabel(hit.job)}
          saved={savedIds.has(role.id)}
          onOpen={openRole}
          onEmployer={state.employer ? undefined : filterEmployer}
          onSave={toggleSave}
          onUnlock={unlock}
        />
      </li>
    );
  };
  const filters = (
    <div className="jl-filters-body">
      <fieldset className="jl-group">
        <legend className="jl-label">Date posted</legend>
        <div className="jl-posted">
          {POSTED.map((o) => (
            <button
              key={o.days}
              type="button"
              aria-pressed={state.posted === o.days}
              onClick={() => set({ posted: o.days })}
            >
              {o.label}
              <small>{counts?.posted[postedParam(o.days)] != null ? n(counts.posted[postedParam(o.days)]) : "…"}</small>
            </button>
          ))}
        </div>
      </fieldset>
      <FilterSection label="Workplace" value={state.work}>
        <ul className="jl-options">
          {["", ...WORKPLACES].map((w) => (
            <li key={w || "any"}>
              <label className="jl-option">
                <input
                  type="radio"
                  name="jl-work"
                  checked={state.work === w}
                  disabled={!!w && counts?.work[w] === 0 && state.work !== w}
                  onChange={() => set({ work: w })}
                />
                <span>{w || "Any workplace"}</span>
                {!intent.workplace && counts?.work[w] != null && (
                  <small>{n(counts.work[w])}</small>
                )}
              </label>
            </li>
          ))}
        </ul>
      </FilterSection>
      <FilterSection label="Team" value={state.department}>
        <ul className="jl-options">
          {["", ...jobTeams].map(team => (
            <li key={team}>
              <label className="jl-option">
                <input type="radio" name="department" checked={state.department === team}
                  onChange={() => set({ department: team })} />
                <span>{team || "All teams"}</span>
              </label>
            </li>
          ))}
        </ul>
      </FilterSection>
      <FilterSection label="Office location" value={state.located ? "Mapped" : ""}>
        <label className="jl-option">
          <input type="checkbox" checked={state.located} onChange={e => set({located:e.target.checked})}/>
          <span>Mapped office<small>Exclude city-only locations</small></span>
        </label>
      </FilterSection>
      <FilterSection label="Role type" value={state.role}>
        <ul className="jl-options">
          <li>
            <label className="jl-option">
              <input
                type="radio"
                name="jl-role"
                checked={!state.role}
                onChange={() => set({ role: "" })}
              />
              <span>Every role</span>
            </label>
          </li>
          {(allRoles ? ROLE_TYPES : ROLE_TYPES.slice(0, 8)).map((r) => (
            <li key={r.label}>
              <label className="jl-option">
                <input
                  type="radio"
                  name="jl-role"
                  checked={state.role === r.label}
                  onChange={() => set({ role: r.label })}
                />
                <span>{r.label}</span>
              </label>
            </li>
          ))}
        </ul>
        <button
          type="button"
          className="jl-more"
          onClick={() => setAllRoles((v) => !v)}
          aria-expanded={allRoles}
        >
          {allRoles ? "Show fewer" : `Show all ${ROLE_TYPES.length}`}
        </button>
      </FilterSection>
      <FilterSection
        label={ukScope ? "Level and visa" : "Level"}
        value={[state.senior && "Senior", state.visa && "UK licence"]
          .filter(Boolean)
          .join(", ")}
      >
        <label className="jl-option">
          <input
            type="checkbox"
            checked={state.senior}
            onChange={(e) => set({ senior: e.target.checked })}
          />
          <span>Senior and above</span>
        </label>
        {ukScope && (
          <label className="jl-option">
            <input
              type="checkbox"
              checked={state.visa}
              onChange={(e) => set({ visa: e.target.checked })}
            />
            <span>
              UK visa sponsor licence
              <small>
                A licence means the employer can sponsor, not that every role is
                sponsored.
              </small>
            </span>
          </label>
        )}
      </FilterSection>
    </div>
  );

  return (
    <>
        <div className="jl-body">
          <aside className="jl-filters" aria-label="Filters">
            <div className="jl-filter-heading">
              <h2><SlidersHorizontal size={16} aria-hidden="true" /> Filters</h2>
              {filtered && (
                <button type="button" className="jl-clear" onClick={clear} aria-label="Clear all filters">
                  Clear all
                </button>
              )}
            </div>
            {filters}
          </aside>

          <main id="jl-main" className="jl-main" tabIndex={-1}>
            <section className="jl-head" aria-labelledby="jl-title">
              {listings}
              <div className="jl-view">
                <div className="jl-sort" role="group" aria-label="Industry">
                  {[false, true].map((all) => {
                    const size = counts?.industry?.[all ? "all" : "tech"];
                    return (
                      <button key={String(all)} type="button" aria-pressed={state.all === all} onClick={() => set({ all })}>
                        {all ? "All industries" : "Tech and startups"}
                        <span>{size !== undefined ? n(size) : pending ? "…" : ""}</span>
                      </button>
                    );
                  })}
                </div>
                <AppLink className="jl-explore" href={mapHref}>
                  <MapIcon size={16} aria-hidden="true" />
                  {country && !placeCities ? "Explore hiring" : "Explore on map"}
                </AppLink>
              </div>
              <h1 id="jl-title">{state.all ? "Jobs" : "Tech and startup jobs"} {inPlace}</h1>
              <p className="jl-count" aria-live="polite">
                {pending ? (
                  "Counting open roles"
                ) : unavailable ? (
                  "Roles unavailable"
                ) : (
                  <>
                    <strong>{n(results.total)}</strong> open{" "}
                    {results.total === 1 ? "role" : "roles"}
                    {results.meta.companies != null && (
                      <>
                        {" "}
                        at <strong>{n(results.meta.companies)}</strong>{" "}
                        {results.meta.companies === 1 ? "company" : "companies"}
                      </>
                    )}
                    {!filtered && (country || state.scope === "world") && placeCities > 1 && (
                      <>
                        {" "}
                        · <strong>{placeCities}</strong> cities
                        {!country && placeCountries > 1 && (
                          <> · {placeCountries} countries</>
                        )}
                      </>
                    )}
                    {" · "}{postedLabelText}
                    <br />{older}
                  </>
                )}
              </p>
              {feed.pulse?.collected_at && (
                <span className="jl-live">
                  <i aria-hidden="true" /> Live, checked{" "}
                  {ago(feed.pulse.collected_at)}
                </span>
              )}
            </section>
            <form className="jl-search" role="search" onSubmit={submit}>
              <div className="jl-field">
                <Search size={18} aria-hidden="true" />
                <input type="search" id="jl-q" maxLength={160} aria-label="Search jobs"
                  placeholder="Job title, company or skill" autoComplete="off"
                  ref={search} defaultValue={state.q}
                  onCompositionStart={() => window.clearTimeout(delay.current)}
                  onCompositionEnd={e => queueSearch(e.currentTarget.value)}
                  onChange={e => {
                    if (!(e.nativeEvent as InputEvent).isComposing) queueSearch(e.currentTarget.value);
                  }} />
              </div>
              <button className="jl-place" type="button" onClick={e => { e.currentTarget.focus({ preventScroll: true }); setPlaceOpen(true); }}
                aria-haspopup="dialog" aria-label={`Change location, ${placeName}`}>
                <MapPin size={16} aria-hidden="true" />
                {placeName}
              </button>
              <button className="jl-find" type="submit">Search jobs</button>
            </form>
            <nav className="jl-locations" aria-label="Browse jobs by location">
              {state.scope !== "world" && (
                <button onClick={() => pickPlace("world")}>Everywhere</button>
              )}
              {country && !placeCities && !nearby.length && <span>Regional listings · No city pins</span>}
              {nearby.slice(0, 5)
                .map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={state.scope === c.id}
                    onClick={() => pickPlace(c.id)}
                  >
                    {c.label} {!filtered && sizeOf(c, state.all) !== undefined && <span>{n(sizeOf(c, state.all)!)}</span>}
                  </button>
                ))}
              <button type="button" className="jl-all-places" onClick={e => { e.currentTarget.focus({ preventScroll: true }); setPlaceOpen(true); }} aria-haspopup="dialog">
                All locations
              </button>
            </nav>
            {geoError && (
              <p role="alert">
                Locations could not be loaded. Refresh to try again.
              </p>
            )}
            {unknownPlace && !geoError && (
              <p role="status">
                That location isn’t available. Choose another location above.
              </p>
            )}
            {problem && <p role="alert">{problem}</p>}
            <section className="jl-results" aria-labelledby="jl-latest">
              {feed.changed && (
                <button
                  type="button"
                  className="jl-new-roles"
                  onClick={() => {
                    sound.play("expand");
                    feed.accept();
                    window.scrollTo({
                      top: 0,
                      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
                    });
                  }}
                >
                  {feed.arrived && !filtered && state.all
                    ? `${feed.arrived > 99 ? "99+" : feed.arrived} new ${feed.arrived === 1 ? "role" : "roles"}`
                    : "Roles updated"}
                  <em>Show</em>
                </button>
              )}
              <div className="jl-bar">
                <h2 id="jl-latest" tabIndex={-1}>
                  {state.sort === "salary" ? "Roles by pay" : filtered ? "Matching roles" : "Latest roles"}{" "}
                  {!unavailable && <span>{pending ? "…" : n(results.total)}</span>}
                </h2>
                <AppLink className="jl-saved" href="/map?saved=1">
                  <Bookmark size={14} aria-hidden="true" /> Saved <span>{n(saved.length)}</span>
                </AppLink>
                {alertAsk && !unknownPlace && (
                  <Suspense fallback={<button type="button" className="jl-saved" disabled><Mail size={14} aria-hidden="true" /> Email me new jobs</button>}>
                    <JobAlert label={alertLabel} ask={alertAsk} />
                  </Suspense>
                )}
                <span className="jl-spacer" />
                {since ? (
                  <button
                    type="button"
                    className="jl-since"
                    aria-pressed={sinceOnly}
                    onClick={() => {
                      sound.play("select");
                      setSinceOnly((v) => !v);
                    }}
                  >
                    <Bell size={15} aria-hidden="true" />
                    {newCount === null ? "New since your last visit" : `${n(newCount)} new since your last visit`}
                  </button>
                ) : null}
                <div className="jl-sort" role="group" aria-label="Sort by">
                  <button
                    type="button"
                    aria-pressed={state.sort === "recent"}
                    onClick={() => set({ sort: "recent" })}
                  >
                    Newest
                  </button>
                  <button
                    type="button"
                    aria-pressed={state.sort === "salary"}
                    onClick={() => set({ sort: "salary" })}
                  >
                    Highest pay
                  </button>
                </div>
                <div className="jl-sort jl-layout" role="group" aria-label="Job layout">
                  <button type="button" title="List view" aria-label="List view" aria-pressed={compact} onClick={()=>chooseLayout(true)}><List size={17}/></button>
                  <button type="button" title="Grid view" aria-label="Grid view" aria-pressed={!compact} onClick={()=>chooseLayout(false)}><LayoutGrid size={16}/></button>
                </div>
              </div>
              {filtered && (
                <div className="jl-chips" aria-label="Applied filters">
                  {state.q && (
                    <Chip
                      label={`“${state.q}”`}
                      onRemove={() => {
                        resetSearch();
                        set({ q: "" });
                      }}
                    />
                  )}
                  {state.employer && <Chip
                    label={results.items.find(r => r.company.id === state.employer)?.company.name || state.employer}
                    onRemove={() => set({ employer: "" })} />}
                  {state.located && <Chip label="Mapped office" onRemove={() => set({located:false})}/>}
                  {sinceOnly && <Chip label="Since last visit" onRemove={() => setSinceOnly(false)}/>}
                  {state.department && (
                    <Chip label={state.department + " team"} onRemove={() => set({ department: "" })} />
                  )}
                  {state.role && (
                    <Chip
                      label={state.role}
                      onRemove={() => set({ role: "" })}
                    />
                  )}
                  {state.work && (
                    <Chip
                      label={state.work}
                      onRemove={() => set({ work: "" })}
                    />
                  )}
                  {state.posted !== DEFAULT_POSTED && (
                    <Chip
                      label={postedLabelText}
                      onRemove={() => set({ posted: DEFAULT_POSTED })}
                    />
                  )}
                  {state.senior && (
                    <Chip
                      label="Senior and above"
                      onRemove={() => set({ senior: false })}
                    />
                  )}
                  {state.visa && (
                    <Chip
                      label="UK visa sponsor licence"
                      onRemove={() => set({ visa: false })}
                    />
                  )}
                  {intent.minSalary && (
                    <small>Minimum pay uses each role’s listed currency.</small>
                  )}
                </div>
              )}

              {results.partial && (
                <div className="jl-warning" role="status">
                  <p>Some roles could not be loaded. Showing the rest.</p>
                  <button type="button" onClick={results.retry}>Try again</button>
                </div>
              )}
              {results.error && !results.moreError && (
                <div className={unavailable ? "jl-empty" : "jl-warning"} role="alert">
                  <p>{unavailable ? results.error : "Couldn’t refresh these roles. Showing the previous results."}</p>
                  <button type="button" onClick={results.retry}>Try again</button>
                </div>
              )}
              {pending ? (
                <div className="jl-empty">
                  <Spinner size={28} label="Finding roles" />
                </div>
              ) : unavailable ? null : !results.items.length ? (
                <div className="jl-empty" role="status">
                  <p>
                    {sinceOnly
                      ? "Nothing new here since your last visit."
                      : filtered
                        ? `No ${state.all ? "" : "tech or startup "}roles match these filters ${inPlace}.`
                        : `No open ${state.all ? "" : "tech or startup "}roles ${inPlace} in the last ${DEFAULT_POSTED} days.`}
                  </p>
                  {!state.all && counts?.industry?.all ? (
                    <button type="button" onClick={() => set({ all: true })}>Show {rolesText(counts.industry.all)} in all industries</button>
                  ) : older ? null : filtered ? (
                    <button type="button" onClick={clear}>Clear filters</button>
                  ) : state.scope !== "world" && (
                    <button type="button" onClick={() => pickPlace("world")}>Search everywhere</button>
                  )}
                  {older}
                </div>
              ) : (
                <>
                  {compact && (
                    <div className="jl-columns" aria-hidden="true">
                      <span>Role and employer</span>
                      <span>Details</span>
                      <span>Location and date</span>
                      <span>Actions</span>
                    </div>
                  )}
                  <ul className={compact ? "jl-cards jl-rows" : "jl-cards"}>{rows.map(card)}</ul>
                </>
              )}
              {results.moreError && <p className="jl-end" role="alert">{results.error}</p>}
              {results.hasMore && (
                <button
                  type="button"
                  className="jl-load"
                  onClick={event => {
                    if (results.loading) return;
                    if (event.detail === 0) focusNext.current = results.items.length;
                    if (results.moreError) results.retry();
                    else void results.loadMore();
                  }}
                  aria-disabled={results.loading}
                >
                  {results.loading ? "Loading" : results.moreError ? "Try again" : "Show more roles"}
                </button>
              )}
              {!results.hasMore && results.items.length > 0 && (
                <p className="jl-end">
                  Showing {n(results.items.length)} {filtered ? "matching" : "open"}{" "}
                  {results.items.length === 1 ? "role" : "roles"} {inPlace}.
                  {" "}{older}
                </p>
              )}
            </section>
            <Suspense fallback={null}><SiteLinks /></Suspense>
          </main>
        </div>


        <ViewWelcome
          total={pending || unavailable ? null : results.total}
          mapHref={mapHref}
          focusList={() => search.current?.focus({ preventScroll: true })}
        />
        <PlacePicker
          loading={!loaded}
          open={placeOpen}
          onClose={() => setPlaceOpen(false)}
          cities={live}
          countries={liveCountries}
          all={state.all}
          total={totals}
          scope={state.scope}
          onPick={pickPlace}
        />

        {open && (
          <Suspense fallback={<span className="jl-opening" role="status">Opening role…</span>}>
            <JobDetail
              company={open.company}
              job={open.job}
              open
              onClose={() => {
                setOpen(null);
                sound.play("close");
                // Restore focus after the modal's focus trap has unmounted.
                requestAnimationFrame(() => {
                  if (opener.current?.isConnected) opener.current.focus({ preventScroll: true });
                  else document.getElementById("jl-latest")?.focus();
                });
              }}
            />
          </Suspense>
        )}
    </>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      className="jl-chip"
      onClick={event => {
        const next = event.currentTarget.nextElementSibling ?? event.currentTarget.previousElementSibling;
        if (next instanceof HTMLElement) next.focus();
        else document.getElementById("jl-latest")?.focus();
        onRemove();
      }}
      aria-label={`Remove filter: ${label}`}
    >
      {label}
      <X size={14} aria-hidden="true" />
    </button>
  );
}

const RoleCard = memo(function RoleCard({
  role,
  hit,
  scope,
  open,
  posted,
  saved,
  onOpen,
  onSave,
  onEmployer,
  onUnlock,
}: {
  role: CatalogueRole;
  hit: { company: Company; job: Job };
  scope: string;
  open: boolean;
  posted: string;
  saved: boolean;
  onOpen: (id: string, from: HTMLElement) => void;
  onEmployer?: (id: string) => void;
  onSave: (id: string, saved: boolean) => void;
  onUnlock: (reason: string, id: string) => void;
}) {
  const office =
    role.offices.find((o) => o.city_id === scope) ?? role.offices[0];
  const cityId = office?.city_id ?? "";
  const country = cityCountry(cityId);
  const place =
    role.location_scope === "regional" ? placeName(role.location_label ?? "") :
    role.location_scope === "country"
      ? country || cityLabel(cityId)
      : [cityLabel(cityId), country]
          .filter((v, i, list) => v && list.indexOf(v) === i)
          .join(", ");
  const { company, job } = hit;
  const work = workplaceLabel(job, cityId);
  // Pay only when the employer states it; "Not listed" on most cards would be noise.
  const stated = job.live ? salaryLabel(job, cityId) : null;
  const pay = stated && stated !== "Not listed" ? stated : null;
  const isNew =
    !!job.postedAt &&
    (lastVisit
      ? Date.parse(job.postedAt) > lastVisit
      : Date.now() - Date.parse(job.postedAt) < 24 * HOUR);
  return (
    <article className={`jl-card${open ? "" : " is-half"}`}>
      <div className="jl-card-top">
        <BrandMark company={company} small />
        <div className="jl-card-title">
          <h3>
            {!open ? (
              <AppLink href={rolePath(job.id)} title="Preview this role">{job.title}</AppLink>
            ) : (
              <button type="button" title="View job details" onPointerEnter={warmDetail} onFocus={warmDetail} onClick={(e) => onOpen(role.id, e.currentTarget)}>
                {job.title}
              </button>
            )}
          </h3>
          <p>{onEmployer && role.company.id ? (
            <button className="jl-employer" type="button" onClick={() => onEmployer(role.company.id)}
              title={`Filter by ${company.name}`}>{company.name}</button>
          ) : company.name}{isNew && <span className="jl-new">New</span>}</p>
        </div>
      </div>
      <ul className="jl-tags">
        {job.team && <li>{job.team}</li>}
        {job.seniority === "Senior" && <li>Senior</li>}
        {work && <li>{work}</li>}
        {pay && <li className="jl-pay">{pay}</li>}
        {/* A UK sponsor licence says nothing about roles abroad: UK roles only. */}
        {company.sponsor && (cityId ? cityCountry(cityId) === "United Kingdom" : role.listing_country === "GB") && (
          <li
            className="jl-visa"
            title="On the Home Office register of licensed sponsors. A licence does not mean this role is sponsored."
          >
            Sponsor licence
          </li>
        )}
      </ul>
      <span className="jl-where">
        {role.location_scope === "country" || role.location_scope === "regional"
          ? <Globe2 size={14} aria-hidden="true" />
          : <MapPin size={14} aria-hidden="true" />}
        <span>
          {place}
          <small>{posted}</small>
        </span>
      </span>
      <div className="jl-card-foot">
        <button
          type="button"
          className="jl-save"
          aria-pressed={open ? saved : undefined}
          aria-label={
            !open
              ? `Unlock to save ${job.title}`
              : saved
                ? `Remove ${job.title} from saved`
                : `Save ${job.title}`
          }
          onClick={open ? () => onSave(role.id, saved) : e => {
            e.currentTarget.focus({ preventScroll: true });
            onUnlock(`${job.title} at ${company.name}`, role.id);
          }}
        >
          <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
        </button>
        {!open ? (
          <button
            type="button"
            className="jl-apply jl-unlock-role"
            onClick={e => {
              e.currentTarget.focus({ preventScroll: true });
              onUnlock(`${job.title} at ${company.name}`, role.id);
            }}
          >
            <Lock size={14} aria-hidden="true" /> Unlock link
          </button>
        ) : (
          <a
            className="jl-apply"
            href={role.source_url}
            onClick={() => track("employer_visit", { surface: "list" })}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`Apply for ${job.title} at ${company.name} on the company’s site (opens in a new tab)`}
          >
            Apply
          </a>
        )}
      </div>
    </article>
  );
});

function PlacePicker({
  loading,
  open,
  onClose,
  cities,
  countries,
  all,
  total,
  scope,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  cities: Geography[];
  countries: readonly { code: string; name: string; regional?: Sized }[];
  /** Count every industry, or technology alone. */
  all: boolean;
  total: { cities: number; countries: number };
  scope: string;
  onPick: (scope: string) => void;
}) {
  const [filter, setFilter] = useState("");
  const field = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!open) setFilter("");
  }, [open]);
  const query = placeKey(filter);
  // Group and rank once per opening. Typing only filters the prepared names.
  const ranked = useMemo(() => {
    if (!open) return [];
    const byCountry = new Map<string, Geography[]>();
    for (const city of cities) {
      const group = byCountry.get(city.country_code);
      if (group) group.push(city);
      else byCountry.set(city.country_code, [city]);
    }
    return countries.map(country => {
      const local = byCountry.get(country.code) ?? [];
      local.sort((a, b) => (sizeOf(b, all) ?? 0) - (sizeOf(a, all) ?? 0));
      const roles = country.regional ? sizeOf(country.regional, all) ?? 0 : local.reduce((t, c) => t + (sizeOf(c, all) ?? 0), 0);
      return { ...country, roles, cities: local.map(c => ({ ...c, search: placeKey(c.label) })) };
    }).sort((a, b) => b.roles - a.roles);
  }, [open, cities, countries, all]);
  const groups = ranked.map(g => {
    const match = countryMatch(g.code, g.name, query);
    return { ...g, countryMatch: match, cities: match ? g.cities : g.cities.filter(c => c.search.includes(query)) };
  }).filter(g => g.cities.length || (g.regional?.roles && g.countryMatch));
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      className="jl-picker"
      slotProps={{ transition: { onEntered: () => field.current?.focus() } }}
      aria-labelledby="jl-picker-title"
    >
      <div className="jl-picker-head">
        <h2 id="jl-picker-title">Where do you want to work?</h2>
        <button type="button" aria-label="Close" onClick={onClose}>
          <X size={20} />
        </button>
      </div>
      <div className="jl-picker-body">
        <input
          ref={field}
          className="jl-find-place"
          onKeyDown={e => {
            if (e.key !== "Enter" || e.nativeEvent.isComposing || !query || groups.length !== 1) return;
            e.preventDefault();
            const group = groups[0];
            if (group.countryMatch) onPick("country:" + group.code);
            else if (group.cities.length === 1) onPick(group.cities[0].id);
          }}
          type="search"
          autoFocus
          value={filter}
          aria-label="Find a city or country"
          placeholder="Find a city or country"
          onChange={(e) => {
            e.currentTarget.parentElement?.scrollTo(0, 0);
            setFilter(e.currentTarget.value);
          }}
        />
        {loading && <Spinner label="Loading locations" />}
        {!loading && !groups.length && (
          <p role="status">
            No matching locations. Try a different city or country.
          </p>
        )}
        {!query && !loading && <button
          type="button"
          className="jl-pick jl-pick-all"
          aria-pressed={scope === "world"}
          onClick={() => onPick("world")}
        >
          <strong>Everywhere</strong>
          <small>
            {total.cities} cities · {total.countries} countries
          </small>
        </button>}
        {groups.map((g) => (
          <section key={g.code} aria-labelledby={`jl-c-${g.code}`}>
            <h3 id={`jl-c-${g.code}`}>{g.name}</h3>
            <ul>
              {g.countryMatch && (
                <li>
                  <button
                    type="button"
                    className="jl-pick"
                    aria-pressed={scope === `country:${g.code}`}
                    onClick={() => onPick(`country:${g.code}`)}
                  >
                    <strong>{g.name}</strong>
                    <small>
                      {g.regional?.roles ? rolesText(sizeOf(g.regional, all))
                        : g.cities.length + (g.cities.length === 1 ? " city" : " cities")}
                    </small>
                  </button>
                </li>
              )}
              {g.cities.filter((c, i) => query || !c.unmapped || i < 8).map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="jl-pick"
                    aria-pressed={scope === c.id}
                    onClick={() => onPick(c.id)}
                  >
                    <strong>{c.label}</strong>
                    <small>{rolesText(sizeOf(c, all))}</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="jl-picker-note">
          Counts include {all ? "all" : "tech and startup"} roles from the last {DEFAULT_POSTED} days before filters. A role
          can appear in several cities. Remote roles may require living in the
          country shown.
        </p>
      </div>
    </Dialog>
  );
}

function FilterSection({
  label,
  value,
  children,
}: {
  label: string;
  value: string;
  children: React.ReactNode;
}) {
  const [expanded, setExpanded] = useState(!!value);
  return (
    <section className="jl-section">
      <button
        type="button"
        aria-expanded={expanded}
        onClick={() => setExpanded((v) => !v)}
      >
        {label}
        {value && <span>{value}</span>}
        {expanded ? <Minus size={15} aria-hidden="true" /> : <Plus size={15} aria-hidden="true" />}
      </button>
      <div hidden={!expanded}>{children}</div>
    </section>
  );
}
