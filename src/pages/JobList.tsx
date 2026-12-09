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
  Bell,
} from "lucide-react";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import JobDetail from "../components/JobDetail";
import AccountPill from "../components/AccountPill";
import ProductControls from "../components/ProductControls";
import { useAccess } from "../lib/Access";
import { useWorkspace } from "../lib/Workspace";
import {
  useCatalogue,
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
import { lockNumber } from "../lib/accessRules";
import {
  cityCountry,
  cityLabel,
  salaryLabel,
  workplaceLabel,
  type Company,
  type Job,
} from "../data/companies";
import type { CatalogueRole } from "../lib/catalogueTypes";
import "../joblist.css";

/** The founder's first wave (7 December 2026). A country is live once one of its cities is. */
export const SCOPE_COUNTRIES = [
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "IN", name: "India" },
  { code: "IE", name: "Ireland" },
  { code: "DE", name: "Germany" },
  { code: "NL", name: "Netherlands" },
  { code: "ES", name: "Spain" },
  { code: "PT", name: "Portugal" },
  { code: "HR", name: "Croatia" },
] as const;

const POSTED = [
  { days: 21, label: "21 days" },
  { days: 14, label: "14 days" },
  { days: 7, label: "7 days" },
  { days: 3, label: "3 days" },
  { days: 1, label: "24 hours" },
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
function writeState(s: State) {
  const p = new URLSearchParams();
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
  const { cities } = useGeographies();
  const [state, setState] = useState<State>(readState);
  const [draft, setDraft] = useState(state.q);
  const [sinceOnly, setSinceOnly] = useState(false);
  const [placeOpen, setPlaceOpen] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [allRoles, setAllRoles] = useState(false);
  const [open, setOpen] = useState<{ company: Company; job: Job } | null>(null);
  const opener = useRef<HTMLElement | null>(null);
  useEffect(() => writeState(state), [state]);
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
    since: sinceOnly ? since : undefined,
  });
  const fresh = useCatalogue(
    { ...options, since, limit: 1 },
    !!since && !sinceOnly,
  );
  const newCount = sinceOnly ? results.total : fresh.total;

  // The place: every public city, a country, or one city.
  const live = cities.filter((c) => (c.roles ?? 0) > 0);
  const liveCountries = SCOPE_COUNTRIES.filter((c) =>
    live.some((g) => g.country_code === c.code),
  );
  const nextCountries = SCOPE_COUNTRIES.filter(
    (c) => !liveCountries.includes(c),
  );
  const city = cities.find((c) => c.id === state.scope);
  const country = state.scope.startsWith("country:")
    ? SCOPE_COUNTRIES.find((c) => c.code === state.scope.slice(8))
    : undefined;
  const placeName = city ? city.label : country ? country.name : "Everywhere";
  const inPlace = city
    ? `in ${city.label}`
    : country
      ? `in ${country.name}`
      : "around the world";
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
  };

  // Roles become the companies and jobs the role detail understands.
  const byRole = useMemo(() => {
    const map = new Map<string, { company: Company; job: Job }>();
    for (const c of results.companies)
      for (const j of c.jobs) map.set(j.id, { company: c, job: j });
    return map;
  }, [results.companies]);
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
    setOpen(hit);
  };
  // On Free, roles a visitor can open come first and the rest follow an "Open with a pass" divider,
  // as in the map's results panel; with a pass nothing is locked and the order is the server's.
  type Row = CatalogueRole & { locked?: boolean };
  const groups = useMemo(() => {
    const open: Row[] = [],
      locked: Row[] = [];
    for (const role of results.items as Row[]) {
      const hit = byRole.get(role.id);
      (role.locked || !hit || !access.companyOpen(role.company.id)
        ? locked
        : open
      ).push(role);
    }
    return { open, locked };
  }, [results.items, byRole, access]);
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
        <label htmlFor="jl-q" className="jl-label">
          Search
        </label>
        <div className="jl-field">
          <Search size={17} aria-hidden="true" />
          <input
            id="jl-q"
            type="search"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onBlur={() => draft.trim() !== state.q && set({ q: draft.trim() })}
            placeholder="Job title, company or skill"
            autoComplete="off"
          />
        </div>
      </form>
      <fieldset className="jl-group">
        <legend className="jl-label">Posted</legend>
        <div className="jl-posted">
          {POSTED.map((o) => (
            <button
              key={o.days}
              type="button"
              aria-pressed={state.posted === o.days}
              onClick={() => set({ posted: o.days })}
            >
              {o.label}
            </button>
          ))}
        </div>
        <p className="jl-note">
          Only roles posted in the last 21 days. No stale jobs.
        </p>
      </fieldset>
      <fieldset className="jl-group">
        <legend className="jl-label">Role type</legend>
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
      </fieldset>
      <fieldset className="jl-group">
        <legend className="jl-label">Workplace</legend>
        <ul className="jl-options">
          {["", ...WORKPLACES].map((w) => (
            <li key={w || "any"}>
              <label className="jl-option">
                <input
                  type="radio"
                  name="jl-work"
                  checked={state.work === w}
                  onChange={() => set({ work: w })}
                />
                <span>{w || "Any workplace"}</span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <fieldset className="jl-group">
        <legend className="jl-label">More</legend>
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
      </fieldset>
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
            {filters}
          </aside>

          <main id="jl-main" className="jl-main" tabIndex={-1}>
            <section className="jl-head" aria-labelledby="jl-title">
              <p className="jl-eyebrow">
                <span>Job board</span>
                <button
                  type="button"
                  className="jl-place"
                  onClick={() => setPlaceOpen(true)}
                  aria-haspopup="dialog"
                >
                  <MapPin size={14} aria-hidden="true" /> {placeName}{" "}
                  <em>Change</em>
                </button>
              </p>
              <h1 id="jl-title">Startup and tech jobs {inPlace}</h1>
              <p className="jl-count" aria-live="polite">
                {results.loading && !results.items.length ? (
                  "Counting fresh roles"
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
                    {!city && placeCities > 1 && (
                      <>
                        {" "}
                        in <strong>{placeCities}</strong> cities
                        {!country && liveCountries.length > 1 && (
                          <> across {liveCountries.length} countries</>
                        )}
                      </>
                    )}
                    , straight from each company’s careers page.
                  </>
                )}
              </p>
              <p className="jl-fresh">
                Posted in the last 21 days, newest first. No stale jobs.
                {results.meta.today != null && !sinceOnly && (
                  <> {n(results.meta.today)} posted in the last 24 hours.</>
                )}
                {feed.pulse?.collected_at && (
                  <span className="jl-live">
                    <i aria-hidden="true" /> Live, checked{" "}
                    {ago(feed.pulse.collected_at)}
                  </span>
                )}
              </p>
              {!city && !country && liveCountries.length > 0 && (
                <div className="jl-countries">
                  <span className="jl-label">Countries</span>
                  <ul>
                    {liveCountries.map((c) => (
                      <li key={c.code}>
                        <button
                          type="button"
                          onClick={() => set({ scope: `country:${c.code}` })}
                        >
                          {c.name}
                        </button>
                      </li>
                    ))}
                  </ul>
                  {nextCountries.length > 0 && (
                    <span className="jl-next">
                      Next: {nextCountries.map((c) => c.name).join(", ")}
                    </span>
                  )}
                </div>
              )}
            </section>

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
                  <span>{n(results.total)}</span>
                </h2>
                <AppLink className="jl-saved" href="/tracker">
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
                ) : (
                  <span className="jl-since-note">
                    New roles are marked when you come back
                  </span>
                )}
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
                      label={`Posted in ${POSTED.find((o) => o.days === state.posted)!.label}`}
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

              {results.error ? (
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
            Show {n(results.total)} roles
          </button>
        </Drawer>

        <PlacePicker
          open={placeOpen}
          onClose={() => setPlaceOpen(false)}
          cities={live}
          countries={liveCountries}
          scope={state.scope}
          onPick={(scope) => {
            setPlaceOpen(false);
            set({
              scope,
              visa:
                scope === "world" ||
                scope === "country:GB" ||
                cities.find((c) => c.id === scope)?.country_code === "GB"
                  ? state.visa
                  : false,
            });
          }}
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
  if (role.locked || (role.company as { locked?: boolean }).locked)
    return role.company.name;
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
  const place = cityLabel(cityId);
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
        {job.team && <li>{job.team}</li>}
        {job.seniority === "Senior" && <li>Senior</li>}
        {work && <li>{work}</li>}
        {pay && <li className="jl-pay">{pay}</li>}
      </ul>
      <div className="jl-card-foot">
        <span className="jl-where">
          <MapPin size={14} aria-hidden="true" />
          {place}
          {office?.location_precision === "city" &&
          job.locationScope !== "country"
            ? ", city-wide"
            : ""}{" "}
          · {postedLabel(job)}
        </span>
        {isNew && <span className="jl-new">New</span>}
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
  open,
  onClose,
  cities,
  countries,
  scope,
  onPick,
}: {
  open: boolean;
  onClose: () => void;
  cities: Geography[];
  countries: readonly { code: string; name: string }[];
  scope: string;
  onPick: (scope: string) => void;
}) {
  const total = cities.reduce((t, c) => t + (c.roles ?? 0), 0);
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
    }))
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
        <button
          type="button"
          className="jl-pick jl-pick-all"
          aria-pressed={scope === "world"}
          onClick={() => onPick("world")}
        >
          <strong>Everywhere</strong>
          <small>
            {n(total)} roles in {cities.length} cities
          </small>
        </button>
        {groups.map((g) => (
          <section key={g.code} aria-labelledby={`jl-c-${g.code}`}>
            <h3 id={`jl-c-${g.code}`}>{g.name}</h3>
            <ul>
              {g.cities.length > 1 && (
                <li>
                  <button
                    type="button"
                    className="jl-pick"
                    aria-pressed={scope === `country:${g.code}`}
                    onClick={() => onPick(`country:${g.code}`)}
                  >
                    <strong>All of {g.name}</strong>
                    <small>{n(g.roles)} roles</small>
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
          <Plus size={14} aria-hidden="true" /> More cities are added as
          employers’ own job boards fill up. Every role was posted in the last
          21 days.
        </p>
      </div>
    </Dialog>
  );
}
