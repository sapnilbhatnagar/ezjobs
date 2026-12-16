// The home page (founder approval 7 December 2026, after the RemJobs review and the prototype in
// design-prototypes/2026-12-06): startup and tech jobs around the world, straight to roles.
// Filters on the left, a header card with the place and the counts, then the latest roles in two
// columns. Only roles posted in the last 21 days are ever listed. Job Map is /map, one click away.
// "New since your last visit" (P2) replaces email alerts; Company stage stays hidden (P3).
import { Dialog, ThemeProvider, Drawer } from "@mui/material";
import {
  Bookmark,
  List,
  Map as MapIcon,
  Lock,
  MapPin,
  Search,
  SlidersHorizontal,
  X,
  Plus,
  Minus,
  Globe2,
  Bell,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Spinner from "../components/Spinner";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import JobDetail from "../components/JobDetail";
import AccountPill from "../components/AccountPill";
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
import { AppLink } from "../lib/navigation";
import { interpretQuery, ROLE_TYPES } from "../lib/queryIntent";
import { ago, postedLabel } from "../lib/freshness";
import { PRICING, lockNumber } from "../lib/accessRules";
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

const POSTED = [
  { days: 21, label: "All fresh jobs" },
  { days: 14, label: "Last 14 days" },
  { days: 7, label: "Last 7 days" },
  { days: 3, label: "Last 3 days" },
  { days: 1, label: "Last 24 hours" },
] as const;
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
const since = lastVisit
  ? new Date(
      Math.floor(Math.max(lastVisit, Date.now() - 20 * 24 * HOUR) / HOUR) *
        HOUR,
    ).toISOString()
  : undefined;

interface State {
  scope: string; // "world", "country:DE" or a city id
  q: string;
  posted: number;
  role: string;
  work: string;
  visa: boolean;
  senior: boolean;
  sort: "recent" | "salary";
}
function readState(): State {
  const p = new URLSearchParams(location.search);
  const country = p.get("country")?.toUpperCase();
  const posted = Number(p.get("posted"));
  return {
    scope:
      p.get("city") && /^[a-z0-9-]{1,80}$/.test(p.get("city")!)
        ? p.get("city")!
        : country && /^[A-Z]{2}$/.test(country)
          ? `country:${country}`
          : "world",
    q: (p.get("q") ?? "").slice(0, 160),
    posted: POSTED.some((o) => o.days === posted) ? posted : 21,
    role: ROLE_TYPES.some((r) => r.label === p.get("role"))
      ? p.get("role")!
      : "",
    work: WORKPLACES.includes(p.get("work") as (typeof WORKPLACES)[number])
      ? p.get("work")!
      : "",
    visa: p.get("visa") === "1",
    senior: p.get("senior") === "1",
    sort: p.get("sort") === "pay" ? "salary" : "recent",
  };
}
function writeState(s: State, job?: string) {
  const p = new URLSearchParams();
  if (job) p.set("job", job);
  if (s.scope.startsWith("country:")) p.set("country", s.scope.slice(8));
  else if (s.scope !== "world") p.set("city", s.scope);
  if (s.q) p.set("q", s.q);
  if (s.posted !== 21) p.set("posted", String(s.posted));
  if (s.role) p.set("role", s.role);
  if (s.work) p.set("work", s.work);
  if (s.visa) p.set("visa", "1");
  if (s.senior) p.set("senior", "1");
  if (s.sort === "salary") p.set("sort", "pay");
  const next = `/${p.size ? `?${p}` : ""}`;
  if (next !== location.pathname + location.search)
    history.replaceState(history.state, "", next);
}

export default function JobList() {
  const { theme, style, paletteId, choosePalette } = useWorkspaceAppearance();
  const access = useAccess();
  const sound = useInteractionSound();
  const { saved, setSaved } = useWorkspace();
  const { cities, loaded, error: geoError } = useGeographies();
  const [state, setState] = useState<State>(readState);
  const [draft, setDraft] = useState(state.q);
  useEffect(() => {
    if (draft.trim() === state.q) return;
    const id = window.setTimeout(
      () => setState((s) => ({ ...s, q: draft.trim() })),
      350,
    );
    return () => window.clearTimeout(id);
  }, [draft, state.q]);
  const [sinceOnly, setSinceOnly] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [allRoles, setAllRoles] = useState(false);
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
        else if (!access.canOpen(job)) access.openPaywall("This shared role");
        else setOpen({ company, job });
      } catch (error) {
        if (cancelled) return;
        if (error instanceof Error && error.message === "locked")
          access.openPaywall("This shared role");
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
  const intent = useMemo(() => interpretQuery(state.q), [state.q]);
  const roleType = ROLE_TYPES.find((r) => r.label === state.role);
  const options: SearchOptions = {
    city: state.scope,
    query: intent.keywords,
    roles: roleType
      ? roleType.titles
      : intent.roles.length
        ? intent.roles
        : undefined,
    sector: intent.sector,
    workplace: state.work || intent.workplace,
    senior_only: state.senior || intent.senior || undefined,
    sponsor_only: state.visa || undefined,
    posted_days: state.posted === 21 ? undefined : state.posted,
    sort: state.sort,
    access: access.active ? "full" : undefined,
  };
  // New roles: the list checks the catalogue's pulse every two minutes and refreshes by itself
  // while the reader is near the top with nothing open; further down, it offers the new roles.
  const openRef = useRef(false);
  openRef.current = !!open;
  const feed = useFeedPulse(
    state.scope,
    true,
    () => window.scrollY < 480 && !openRef.current,
  );
  options.v = feed.refreshKey;
  const results = useCatalogue({
    ...options,
    facets: true,
    since: sinceOnly ? since : undefined,
  });
  const fresh = useCatalogue(
    { ...options, since, limit: 1 },
    !!since && !sinceOnly,
  );
  const newCount = sinceOnly ? results.total : fresh.total;

  // The place: every public city, a country, or one city.
  const live = cities.filter((c) => (c.roles ?? 0) > 0);
  const liveCountries = Array.from(
    new Map(live.map((c) => [c.country_code, c.country])),
    ([code, name]) => ({ code, name }),
  ).sort((a, b) => a.name.localeCompare(b.name));
  const counts =
    (results.loading && !results.items.length) || results.error
      ? null
      : results.meta.facets;
  const city = cities.find((c) => c.id === state.scope);
  const country = state.scope.startsWith("country:")
    ? liveCountries.find((c) => c.code === state.scope.slice(8))
    : undefined;
  const placeName =
    city?.label ??
    country?.name ??
    (state.scope === "world"
      ? "Everywhere"
      : loaded
        ? "Choose a location"
        : "Loading");
  const unknownPlace = loaded && !city && !country && state.scope !== "world";
  const inPlace = city
    ? `in ${city.label}`
    : country
      ? `in ${["US", "GB", "NL", "AE"].includes(country.code) ? "the " : ""}${country.name}`
      : "worldwide";
  const ukScope =
    state.scope === "world" ||
    state.scope === "country:GB" ||
    city?.country_code === "GB";
  const placeCities = city
    ? 1
    : (country ? live.filter((c) => c.country_code === country.code) : live)
        .length;

  const filtered = !!(
    state.q ||
    state.role ||
    state.work ||
    state.visa ||
    state.senior ||
    state.posted !== 21
  );
  const clear = () => {
    setDraft("");
    set({ q: "", role: "", work: "", visa: false, senior: false, posted: 21 });
  };
  const submit = (e: FormEvent) => {
    e.preventDefault();
    set({ q: draft.trim() });
    if (window.innerWidth <= 980) {
      setFiltersOpen(false);
      window.scrollTo(0, 0);
    }
  };

  // An employer can list several offices for one posting. Keep the selected country
  // (and UK licence scope) consistent between the card, its pay and the detail sheet.
  const rows = useMemo(() => {
    const code = state.visa ? "GB" : country?.code;
    const allowed = new Set(
      cities.filter((c) => !code || c.country_code === code).map((c) => c.id),
    );
    return results.items.map((role) => {
      const offices = role.offices.filter((o) => allowed.has(o.city_id));
      return offices.length ? { ...role, offices } : role;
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
  const byRole = useMemo(() => {
    const map = new Map<string, { company: Company; job: Job }>();
    for (const c of asCompanies(rows, state.scope))
      for (const j of c.jobs) map.set(j.id, { company: c, job: j });
    return map;
  }, [rows, state.scope]);
  const openRole = (
    role: CatalogueRole & { locked?: boolean },
    from: HTMLElement,
  ) => {
    const hit = byRole.get(role.id);
    if (
      !hit ||
      role.locked ||
      !access.companyOpen(role.company.id) ||
      !access.canOpen(hit.job)
    ) {
      sound.play("click");
      // The paywall reads "{reason} is waiting behind a pass": a noun phrase, as on the map.
      access.openPaywall(
        hit && access.companyOpen(role.company.id) && !role.locked
          ? `${hit.job.title} at ${hit.company.name}`
          : `Every role at ${maskedName(role, access.companyOpen) ?? role.company.name}`,
      );
      return;
    }
    opener.current = from;
    sound.play("expand");
    setShared("");
    setProblem("");
    setOpen(hit);
  };
  // On Free, companies a visitor can see come first and the rest follow an "Open with a pass" divider,
  // as in the map's results panel; with a pass nothing is locked and the order is the server's.
  type Row = CatalogueRole & { locked?: boolean };
  const groups = useMemo(() => {
    const open: Row[] = [],
      locked: Row[] = [];
    for (const role of rows as Row[]) {
      const hit = byRole.get(role.id);
      (role.company.id.startsWith("lk-") ||
      !hit ||
      !access.companyOpen(role.company.id)
        ? locked
        : open
      ).push(role);
    }
    return { open, locked };
  }, [rows, byRole, access]);
  const unlock = (reason?: string) => {
    sound.play("click");
    access.openPaywall(reason);
  };
  const card = (role: Row) => (
    <li key={role.id}>
      <RoleCard
        role={role}
        hit={byRole.get(role.id)}
        scope={state.scope}
        canOpen={(hit) => access.canOpen(hit.job)}
        companyOpen={access.companyOpen}
        saved={saved.includes(role.id)}
        onOpen={(el) => openRole(role, el)}
        onSave={() => toggleSave(role.id)}
        onUnlock={unlock}
      />
    </li>
  );
  const toggleSave = (id: string) => {
    sound.play(saved.includes(id) ? "remove" : "save");
    setSaved((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));
  };

  const filters = (
    <div className="jl-filters-body">
      <form className="jl-search" role="search" onSubmit={submit}>
        <label
          htmlFor={filtersOpen ? "jl-drawer-q" : "jl-q"}
          className="jl-label"
        >
          Search
        </label>
        <div className="jl-field">
          <Search size={17} aria-hidden="true" />
          <input
            id={filtersOpen ? "jl-drawer-q" : "jl-q"}
            maxLength={160}
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Job title, company or skill"
            autoComplete="off"
          />
        </div>
      </form>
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
              <small>{counts ? n(counts.posted[o.days]) : "…"}</small>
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
                {!intent.workplace && counts && (
                  <small>{n(counts.work[w])}</small>
                )}
              </label>
            </li>
          ))}
        </ul>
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
      {filtered && (
        <button type="button" className="jl-clear" onClick={clear}>
          Clear all filters
        </button>
      )}
    </div>
  );

  return (
    <ThemeProvider theme={theme}>
      <div className="jl" style={style}>
        <a className="skip-link" href="#jl-main">
          Skip to roles
        </a>
        <header className="jl-top">
          <div className="product-brand">
            <Brand />
          </div>
          <form role="search" className="jl-quick jl-field" onSubmit={submit}>
            <Search size={17} aria-hidden="true" />
            <input
              type="search"
              maxLength={160}
              aria-label="Search jobs"
              placeholder="Job title, company or skill"
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
            />
          </form>
          <span className="jl-spacer" />
          {/* The same controls, order and sizes as the Job Map and the Tracker. */}
          <ProductControls
            current="list"
            mapHref={city ? `/map?city=${city.id}` : "/map"}
            palette={paletteId}
            onPalette={choosePalette}
          />
        </header>

        <div className="jl-body">
          <aside className="jl-filters" aria-label="Filters">
            <h2>Filters</h2>
            {!filtersOpen && filters}
          </aside>

          <main id="jl-main" className="jl-main" tabIndex={-1}>
            <section className="jl-head" aria-labelledby="jl-title">
              <div className="jl-eyebrow">
                <Globe2 size={15} aria-hidden="true" /> Job board
                {feed.pulse?.collected_at && (
                  <span className="jl-live">
                    <i aria-hidden="true" /> Live, checked{" "}
                    {ago(feed.pulse.collected_at)}
                  </span>
                )}
              </div>
              {!access.active && !access.loading && !access.admin && (
                <button
                  type="button"
                  className="jl-weekly"
                  onClick={() => unlock()}
                >
                  Unlock all jobs for £{PRICING[0].price.toFixed(2)} a week
                </button>
              )}
              <h1 id="jl-title">Startup and tech jobs {inPlace}</h1>
              <p className="jl-count" aria-live="polite">
                {results.loading && !results.items.length ? (
                  "Counting fresh roles"
                ) : results.error ? (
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
                    {!filtered && !sinceOnly && !city && placeCities > 1 && (
                      <>
                        {" "}
                        in <strong>{placeCities}</strong> cities
                        {!country && liveCountries.length > 1 && (
                          <> across {liveCountries.length} countries</>
                        )}
                      </>
                    )}{" "}
                    · Last{" "}
                    {state.posted === 1 ? "24 hours" : state.posted + " days"}
                  </>
                )}
              </p>
            </section>
            <nav className="jl-locations" aria-label="Browse jobs by location">
              <button
                className="jl-place"
                type="button"
                onClick={() => setPlaceOpen(true)}
                aria-haspopup="dialog"
              >
                <MapPin size={15} aria-hidden="true" />
                {placeName}
                <em>Change</em>
              </button>
              {state.scope !== "world" && (
                <button onClick={() => pickPlace("world")}>Everywhere</button>
              )}
              {(country
                ? live.filter((c) => c.country_code === country.code)
                : live
              )
                .slice(0, 5)
                .map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={state.scope === c.id}
                    onClick={() => pickPlace(c.id)}
                  >
                    {c.label} <span>{n(c.roles ?? 0)}</span>
                  </button>
                ))}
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
                    window.scrollTo({ top: 0, behavior: "smooth" });
                  }}
                >
                  {feed.arrived
                    ? `${feed.arrived > 99 ? "99+" : feed.arrived} new ${feed.arrived === 1 ? "role" : "roles"}`
                    : "Roles updated"}
                  <em>Show</em>
                </button>
              )}
              <div className="jl-bar">
                <h2 id="jl-latest">
                  {filtered || sinceOnly ? "Matching roles" : "Latest roles"}{" "}
                  <span>
                    {results.loading && !results.items.length
                      ? "…"
                      : n(results.total)}
                  </span>
                </h2>
                <AppLink className="jl-saved" href="/map?saved=1">
                  Saved <span>{n(saved.length)}</span>
                </AppLink>
                <span className="jl-spacer" />
                <button
                  type="button"
                  className="jl-mobile-filters"
                  onClick={() => setFiltersOpen(true)}
                >
                  <SlidersHorizontal size={16} aria-hidden="true" /> Filters
                </button>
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
                    <Bell size={15} aria-hidden="true" /> {n(newCount)} new
                    since your last visit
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
              </div>
              {filtered && (
                <div className="jl-chips" aria-label="Applied filters">
                  {state.q && (
                    <Chip
                      label={`“${state.q}”`}
                      onRemove={() => {
                        setDraft("");
                        set({ q: "" });
                      }}
                    />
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
                  {state.posted !== 21 && (
                    <Chip
                      label={`Posted · ${POSTED.find((o) => o.days === state.posted)!.label}`}
                      onRemove={() => set({ posted: 21 })}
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
                </div>
              )}

              {results.loading && !results.items.length ? (
                <div className="jl-empty">
                  <Spinner size={28} label="Finding roles" />
                </div>
              ) : results.error ? (
                <div className="jl-empty" role="alert">
                  <p>{results.error}</p>
                  <button type="button" onClick={results.retry}>
                    Try again
                  </button>
                </div>
              ) : !results.loading && !results.items.length ? (
                <div className="jl-empty">
                  <p>
                    {sinceOnly
                      ? "Nothing new here since your last visit."
                      : `No roles match ${inPlace} yet.`}
                  </p>
                  {(filtered || sinceOnly) && (
                    <button
                      type="button"
                      onClick={() => {
                        setSinceOnly(false);
                        clear();
                      }}
                    >
                      Show every role
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {groups.open.length > 0 && (
                    <ul className="jl-cards">{groups.open.map(card)}</ul>
                  )}
                  {groups.locked.length > 0 && (
                    <>
                      <div className="jl-divider">
                        <span>Open with a pass</span>
                        <small>
                          {n(groups.locked.length)} more{" "}
                          {groups.locked.length === 1 ? "role" : "roles"} here
                          {results.hasMore ? " so far" : ""}
                        </small>
                        <button type="button" onClick={() => unlock()}>
                          See passes
                        </button>
                      </div>
                      <ul className="jl-cards jl-cards-locked">
                        {groups.locked.map(card)}
                      </ul>
                    </>
                  )}
                </>
              )}
              {results.hasMore && (
                <button
                  type="button"
                  className="jl-load"
                  onClick={() => void results.loadMore()}
                  disabled={results.loading}
                >
                  {results.loading ? "Loading" : "Show 40 more"}
                </button>
              )}
              {!results.hasMore && results.items.length > 0 && (
                <p className="jl-end">
                  That is every role {inPlace} from the last{" "}
                  {state.posted === 1 ? "24 hours" : `${state.posted} days`}.
                </p>
              )}
            </section>
            <footer className="jl-foot">
              <a href="/jobs">Browse jobs by location and team</a>
              <AppLink href="/about">How EzJobs works</AppLink>
              <AppLink href="/pricing">Pricing</AppLink>
              <AppLink href="/privacy">Privacy</AppLink>
              <a href="/guides">Guides</a>
            </footer>
          </main>
        </div>

        {/* Phones: the same four tabs as the map (List, Map, Saved, Account). */}
        <nav className="jl-tabs" aria-label="Phone navigation">
          <AppLink
            className="jl-tab"
            data-tab="list"
            href={`/${location.search}`}
            aria-current="page"
          >
            <List size={20} aria-hidden="true" />
            <span>List</span>
          </AppLink>
          <AppLink
            className="jl-tab"
            data-tab="explore"
            href={city ? `/map?city=${city.id}` : "/map"}
            onPointerDown={() => void import("../App")}
          >
            <MapIcon size={20} aria-hidden="true" />
            <span>Map</span>
          </AppLink>
          <AppLink className="jl-tab" data-tab="saved" href="/map?saved=1">
            <Bookmark size={20} aria-hidden="true" />
            <span>Saved</span>
            {saved.length > 0 && (
              <em className="jl-tab-count">
                {saved.length > 99 ? "99+" : saved.length}
              </em>
            )}
          </AppLink>
          <AccountPill tab />
        </nav>
        <Drawer
          anchor="bottom"
          open={filtersOpen}
          onClose={() => setFiltersOpen(false)}
          className="jl-drawer"
        >
          <div className="jl-drawer-head">
            <h2>Filters</h2>
            <button
              type="button"
              aria-label="Close filters"
              onClick={() => setFiltersOpen(false)}
            >
              <X size={20} />
            </button>
          </div>
          {filters}
          <button
            type="button"
            className="jl-drawer-done"
            onClick={() => setFiltersOpen(false)}
          >
            {results.loading
              ? "Finding roles"
              : `Show ${n(results.total)} roles`}
          </button>
        </Drawer>

        <PlacePicker
          loading={!loaded}
          open={placeOpen}
          onClose={() => setPlaceOpen(false)}
          cities={live}
          countries={liveCountries}
          scope={state.scope}
          onPick={pickPlace}
        />

        {open && (
          <JobDetail
            company={open.company}
            job={open.job}
            open
            onClose={() => {
              setOpen(null);
              sound.play("close");
              opener.current?.focus();
            }}
          />
        )}
      </div>
    </ThemeProvider>
  );
}

function Chip({ label, onRemove }: { label: string; onRemove: () => void }) {
  return (
    <button
      type="button"
      className="jl-chip"
      onClick={onRemove}
      aria-label={`Remove filter: ${label}`}
    >
      {label}
      <X size={14} aria-hidden="true" />
    </button>
  );
}

/** "Company #N" for a company hidden on Free, or null when it is open. The catalogue proxy sends it
 * already masked; a catalogue read without the proxy (development) is masked here by the same rule. */
function maskedName(
  role: CatalogueRole & { locked?: boolean },
  companyOpen: (id: string) => boolean,
) {
  if ((role.company as { locked?: boolean }).locked) return role.company.name;
  return companyOpen(role.company.id)
    ? null
    : `Company #${lockNumber(role.company.id)}`;
}

function RoleCard({
  role,
  hit,
  scope,
  canOpen,
  companyOpen,
  saved,
  onOpen,
  onSave,
  onUnlock,
}: {
  role: CatalogueRole & { locked?: boolean };
  hit?: { company: Company; job: Job };
  scope: string;
  canOpen: (hit: { company: Company; job: Job }) => boolean;
  companyOpen: (id: string) => boolean;
  saved: boolean;
  onOpen: (from: HTMLElement) => void;
  onSave: () => void;
  onUnlock: (reason?: string) => void;
}) {
  const office =
    role.offices.find((o) => o.city_id === scope) ?? role.offices[0];
  const cityId = office?.city_id ?? "london";
  const country = cityCountry(cityId);
  const place =
    role.location_scope === "country"
      ? country || cityLabel(cityId)
      : [cityLabel(cityId), country]
          .filter((v, i, list) => v && list.indexOf(v) === i)
          .join(", ");
  // A company hidden on Free is one compact row with no name. A role a pass opens inside an open
  // company keeps its title, as on the map, with Unlock in place of Apply.
  // The catalogue proxy sends a locked company already masked as "Company #N"; a catalogue read
  // without the proxy (development) is masked here by the same rule.
  const masked = maskedName(role, companyOpen);
  if (masked || !hit) {
    const name = masked ?? role.company.name;
    return (
      <button
        type="button"
        className="jl-card is-locked"
        onClick={() => onUnlock(`Every role at ${name}`)}
      >
        <span className="jl-lock" aria-hidden="true">
          <Lock size={16} />
        </span>
        <span className="jl-locked-text">
          <strong>
            {role.team ? `${role.team} role` : "A role"} at {name}
          </strong>
          <small>{place} · Open with a pass</small>
        </span>
      </button>
    );
  }
  const { company, job } = hit;
  const open = canOpen(hit);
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
            <button type="button" onClick={(e) => onOpen(e.currentTarget)}>
              {job.title}
            </button>
          </h3>
          <p>{company.name}</p>
        </div>
        {/* A UK sponsor licence says nothing about roles abroad: UK roles only. */}
        {company.sponsor && cityCountry(cityId) === "United Kingdom" && (
          <span
            className="jl-visa"
            title="On the Home Office register of licensed sponsors. A licence does not mean this role is sponsored."
          >
            Visa sponsor
          </span>
        )}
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
          onClick={
            open ? onSave : () => onUnlock(`${job.title} at ${company.name}`)
          }
        >
          <Bookmark size={18} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      <ul className="jl-tags">
        {isNew && <li className="jl-new">New</li>}
        {job.team && <li>{job.team}</li>}
        {job.seniority === "Senior" && <li>Senior</li>}
        {work && <li>{work}</li>}
        {pay && <li className="jl-pay">{pay}</li>}
      </ul>
      <div className="jl-card-foot">
        <span className="jl-where">
          <MapPin size={14} aria-hidden="true" />
          <span>
            {place}
            <small>{postedLabel(job)}</small>
          </span>
        </span>

        <span className="jl-spacer" />
        {!open ? (
          <button
            type="button"
            className="jl-apply jl-unlock-role"
            onClick={() => onUnlock(`${job.title} at ${company.name}`)}
          >
            <Lock size={14} aria-hidden="true" /> Unlock role
          </button>
        ) : (
          <a
            className="jl-apply"
            href={role.source_url}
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
}

function PlacePicker({
  loading,
  open,
  onClose,
  cities,
  countries,
  scope,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  loading: boolean;
  cities: Geography[];
  countries: readonly { code: string; name: string }[];
  scope: string;
  onPick: (scope: string) => void;
}) {
  const [filter, setFilter] = useState("");
  useEffect(() => {
    if (!open) setFilter("");
  }, [open]);
  const match = (name: string) =>
    name.toLowerCase().includes(filter.trim().toLowerCase());
  const groups = countries
    .map((c) => ({
      ...c,
      cities: cities
        .filter((g) => g.country_code === c.code)
        .sort((a, b) => (b.roles ?? 0) - (a.roles ?? 0)),
    }))
    .map((g) => ({
      ...g,
      roles: g.cities.reduce((t, c) => t + (c.roles ?? 0), 0),
      cities: g.cities.filter(
        (c) => match(c.label) || match(g.name) || match(g.code),
      ),
    }))
    .filter((g) => g.cities.length)
    .sort((a, b) => b.roles - a.roles);
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      className="jl-picker"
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
          className="jl-find-place"
          type="search"
          value={filter}
          aria-label="Find a city or country"
          placeholder="Find a city or country"
          onChange={(e) => setFilter(e.target.value)}
        />
        {loading && <Spinner label="Loading locations" />}
        {!loading && !groups.length && (
          <p role="status">
            No matching locations. Try a different city or country.
          </p>
        )}
        <button
          type="button"
          className="jl-pick jl-pick-all"
          aria-pressed={scope === "world"}
          onClick={() => onPick("world")}
        >
          <strong>Everywhere</strong>
          <small>
            {cities.length} cities across {countries.length} countries
          </small>
        </button>
        {groups.map((g) => (
          <section key={g.code} aria-labelledby={`jl-c-${g.code}`}>
            <h3 id={`jl-c-${g.code}`}>{g.name}</h3>
            <ul>
              {(match(g.name) || match(g.code)) && (
                <li>
                  <button
                    type="button"
                    className="jl-pick"
                    aria-pressed={scope === `country:${g.code}`}
                    onClick={() => onPick(`country:${g.code}`)}
                  >
                    <strong>{g.name}</strong>
                    <small>
                      {g.cities.length}{" "}
                      {g.cities.length === 1 ? "city" : "cities"}
                    </small>
                  </button>
                </li>
              )}
              {g.cities.map((c) => (
                <li key={c.id}>
                  <button
                    type="button"
                    className="jl-pick"
                    aria-pressed={scope === c.id}
                    onClick={() => onPick(c.id)}
                  >
                    <strong>{c.label}</strong>
                    <small>{n(c.roles ?? 0)} roles</small>
                  </button>
                </li>
              ))}
            </ul>
          </section>
        ))}
        <p className="jl-picker-note">
          Counts include all roles from the last 21 days before filters. A role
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
        {expanded ? <Minus size={15} /> : <Plus size={15} />}
        {label}
        {value && <span>{value}</span>}
      </button>
      <div hidden={!expanded}>{children}</div>
    </section>
  );
}
