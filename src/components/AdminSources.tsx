import { useEffect, useRef, useState } from "react";
import { Button, Dialog, IconButton, MenuItem, TextField } from "@mui/material";
import { BriefcaseBusiness, Plus, RefreshCw, Search, X } from "lucide-react";
import Spinner from "./Spinner";
import { rpc } from "../lib/backend";
import { ago } from "../lib/freshness";
import { ReadError, useAdminRead, sourcesFetch, PROVIDERS, providerName } from "./AdminData";
import { Suggestions, VisaSponsors, displayName, type SponsorStatus, type Suggestion } from "./AdminSponsors";

// Job sources in the admin portal (22 October 2026): every employer EzJobs reads, by country
// and city, twenty to a page, with refresh, on and off, and a guided way to add employers from
// any careers link. Built to grow to many countries, cities and thousands of employers.
interface Board {
  id: string;
  provider: string;
  slug: string;
  enabled: boolean;
  status: "pending" | "live" | "empty" | "retry";
  open: number;
  fresh: number;
  board_total: number | null;
  last_ok_at: string | null;
  next_poll_at: string;
  last_error: string | null;
  url: string | null;
  cities: string[];
}
interface Company {
  id: string;
  name: string;
  website: string;
  careers_url: string | null;
  fresh: number;
  open: number;
  failing: number;
  last_read: string | null;
  cities: string[];
  boards: Board[];
}
interface Page {
  total: number;
  page: number;
  size: number;
  summary: {
    companies: number;
    boards: number;
    failing: number;
    fresh: number;
    open: number;
    unreadable: number;
    due: number;
    last_read: string | null;
  };
  rows: Company[];
}
interface City {
  id: string;
  name: string;
  public: boolean;
  companies: number;
}
interface Country {
  code: string;
  name: string;
  public: boolean;
  cities: City[];
}
interface Report {
  claimed: number;
  completed: number;
  outcomes: { id: string; status: string; accepted?: number; error?: string }[];
}

const SIZE = 20;
const STATUSES = [
  ["all", "All"],
  ["failing", "Failing"],
  ["due", "Due now"],
  ["quiet", "No fresh roles"],
  ["unreadable", "Portal only"],
  ["off", "Switched off"],
] as const;
const SORTS = [
  ["name", "Name"],
  ["fresh", "Most live roles"],
  ["recent", "Recently read"],
  ["failing", "Failing first"],
] as const;
/** "Due now", "in 40 min", "in 3 hours". */
function until(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (!(ms > 60_000)) return "Due now";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
}
export const outcomeLabel = (o: Report["outcomes"][number] | undefined) =>
  !o
    ? "Already being read. Try again in a minute."
    : o.status === "unchanged"
      ? "No change since the last read"
      : o.status === "success"
        ? `Read: ${o.accepted ?? 0} roles for its cities`
        : `Failed: ${o.error ?? "unknown error"}`;
const boardState = (b: Board) =>
  !b.enabled ? "Off" : b.status === "retry" ? "Failing" : b.status === "empty" ? "No roles here" : b.status === "pending" ? "Not read yet" : "Live";

/** Page numbers with gaps: 1 ... 4 5 6 ... 20. */
function pages(current: number, last: number) {
  const set = new Set([1, last, current - 1, current, current + 1].filter((n) => n >= 1 && n <= last));
  const list = [...set].sort((a, b) => a - b);
  return list.flatMap((n, i) => (i && n - list[i - 1] > 1 ? ["gap" as const, n] : [n]));
}

export default function AdminSources({ failing = false }: { failing?: boolean }) {
  const [country, setCountry] = useState(""),
    [city, setCity] = useState(""),
    [status, setStatus] = useState<(typeof STATUSES)[number][0]>(failing ? "failing" : "all"),
    [sort, setSort] = useState<(typeof SORTS)[number][0]>("name"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [error, setError] = useState(""),
    [open, setOpen] = useState<Set<string>>(new Set()),
    [notes, setNotes] = useState<Record<string, string>>({}),
    [running, setRunning] = useState<{ read: number; due: number } | null>(null),
    [adding, setAdding] = useState<false | AddInitial>(false),
    [includeSponsors, setIncludeSponsors] = useState(false),
    [view, setView] = useState<"employers" | "sponsors" | "suggestions">("employers");
  const { data: geo = [], error: geoError, reload: reloadGeo } = useAdminRead<Country[]>("ezjobs_admin_source_filters");
  // The status RPC counts distinct names across the UK sponsor register.
  // Defer it until the first sponsor view, then share it between both tabs.
  const { data: sponsorStatus = null, error: sponsorError, reload: reloadSponsors, loading: sponsorLoading } =
    useAdminRead<SponsorStatus>(includeSponsors ? "ezjobs_admin_sponsor_status" : null);
  const stop = useRef(false),
    listTop = useRef<HTMLDivElement>(null);

  const { data, loading, error: readError, reload: load } = useAdminRead<Page>(
    "ezjobs_admin_companies",
    { p: { country, city, status, sort, q: query.trim(), page, size: SIZE } },
    query.trim(),
  );
  useEffect(() => () => { stop.current = true; }, []);

  const note = (id: string, text: string) => setNotes((n) => ({ ...n, [id]: text }));
  async function refresh(ids: string[], key: string) {
    note(key, "Reading...");
    try {
      const report: Report = await sourcesFetch({ action: "run", ids });
      note(key, ids.length === 1 ? outcomeLabel(report.outcomes[0]) : `Read ${report.completed} of ${ids.length} boards`);
      load();
    } catch (e) {
      note(key, (e as Error).message);
    }
  }
  async function refreshAll() {
    stop.current = false;
    setError("");
    let read = 0;
    setRunning({ read: 0, due: data?.summary.companies ?? 0 });
    try {
      for (let round = 0; round < 60 && !stop.current; round++) {
        const report: Report = await sourcesFetch({ action: "run", queue: round === 0 });
        if (stop.current) break;
        read += report.completed;
        const due = await rpc<Page>("ezjobs_admin_companies", { p: { status: "due", size: 1 } });
        setRunning({ read, due: due.total });
        if (!due.total || !report.claimed) break;
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(null);
      load();
    }
  }
  async function toggle(b: Board) {
    setError("");
    try {
      await rpc("ezjobs_admin_set_source", { p_id: b.id, p_enabled: !b.enabled });
      load();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function addCity(b: Board, company: Company, cityId: string) {
    note(b.id, "Adding city and reading...");
    try {
      const report: Report = await sourcesFetch({ action: "add_city", id: b.id, city: cityId, company_id: company.id });
      note(b.id, outcomeLabel(report.outcomes[0]));
      load();
    } catch (e) {
      note(b.id, (e as Error).message);
    }
  }

  const s = data?.summary,
    cities = geo.find((c) => c.code === country)?.cities ?? geo.flatMap((c) => c.cities),
    lastPage = data ? Math.max(1, Math.ceil(data.total / SIZE)) : 1,
    scope = city ? cities.find((c) => c.id === city)?.name : country ? geo.find((c) => c.code === country)?.name : "every city";
  const goTo = (n: number) => {
    setPage(n);
    listTop.current?.scrollIntoView({ block: "start" });
  };

  return (
    <section className="admin-card admin-sources" aria-labelledby="sources-title">
      <div className="admin-card-head">
        <div>
          <h2 id="sources-title">
            <BriefcaseBusiness size={18} /> Job sources
          </h2>
          <p className="sources-lead">
            Review official employer feeds and their last collection. Fresh counts cover 21 days. Search can include reconfirmed roles up to 45 days old.
            Country and regional listings have no map pins.
          </p>
        </div>
        <div className="admin-tools">
          <Button variant="outlined" startIcon={<Plus size={16} />} onClick={() => setAdding({})}>
            Add employer
          </Button>
          {running ? (
            <>
              <span className="sources-progress" role="status">
                <Spinner size={16} label="Reading boards" />
                {running.read} boards read, {running.due} employers still due
              </span>
              <Button variant="outlined" onClick={() => (stop.current = true)}>
                Stop
              </Button>
            </>
          ) : (
            <Button variant="contained" startIcon={<RefreshCw size={16} />} onClick={() => void refreshAll()}>
              Refresh all boards
            </Button>
          )}
        </div>
      </div>

      <div className="admin-segment sources-views" role="tablist" aria-label="Job sources views">
        {(
          [
            ["employers", "Employers"],
            ["sponsors", `Visa sponsors${sponsorStatus?.matches.review ? ` · ${sponsorStatus.matches.review} to review` : ""}`],
            ["suggestions", `Suggestions${sponsorStatus?.suggestions.new ? ` · ${sponsorStatus.suggestions.new} new` : ""}`],
          ] as const
        ).map(([value, label]) => (
          <button key={value} role="tab" aria-selected={view === value} onClick={() => {
            if (value !== "employers") setIncludeSponsors(true);
            setView(value);
          }}>
            {label}
          </button>
        ))}
      </div>

      {geoError && <ReadError error={"Location filters unavailable. " + geoError} retry={reloadGeo} />}
      {sponsorLoading && !sponsorStatus && <p role="status">Checking the sponsor register</p>}
      {sponsorError && <ReadError error={"Sponsor status unavailable. " + sponsorError} retry={reloadSponsors} />}
      {view === "sponsors" && <VisaSponsors status={sponsorStatus} onChanged={() => void reloadSponsors()} />}
      {view === "suggestions" && (
        <Suggestions
          status={sponsorStatus}
          onChanged={() => void reloadSponsors()}
          onReview={(s: Suggestion) =>
            setAdding({ link: s.url, name: displayName(s.register_name), city: s.city_id, suggestionId: s.id })
          }
        />
      )}
      {view === "employers" && (
        <>
          <div className="sources-filters" role="group" aria-label="Filter employers">
            <TextField
              select
              size="small"
              label="Country"
              value={country}
              SelectProps={{ displayEmpty: true }}
              InputLabelProps={{ shrink: true }}
              onChange={(e) => {
                setPage(1);
                setCountry(e.target.value);
                setCity("");
              }}
            >
              <MenuItem value="">All countries</MenuItem>
              {geo.map((c) => (
                <MenuItem key={c.code} value={c.code}>
                  {c.name}
                  {c.public ? "" : " (not live)"}
                </MenuItem>
              ))}
            </TextField>
            <TextField
              select
              size="small"
              label="City"
              value={city}
              SelectProps={{ displayEmpty: true }}
              InputLabelProps={{ shrink: true }}
              onChange={(e) => { setPage(1); setCity(e.target.value); }}
            >
              <MenuItem value="">{country ? "All its cities" : "All cities"}</MenuItem>
              {cities.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}, {c.companies} {c.companies === 1 ? "employer" : "employers"}
                  {c.public ? "" : ", not live"}
                </MenuItem>
              ))}
            </TextField>
            <div className="admin-search">
              <Search size={16} />
              <input
                aria-label="Search employers or boards"
                placeholder="Search employer or board"
                value={query}
                maxLength={120}
                onChange={(e) => { setPage(1); setQuery(e.target.value); }}
              />
            </div>
            <TextField select size="small" label="Sort" value={sort} onChange={(e) => { setPage(1); setSort(e.target.value as typeof sort); }}>
              {SORTS.map(([value, label]) => (
                <MenuItem key={value} value={value}>
                  {label}
                </MenuItem>
              ))}
            </TextField>
            <div className="admin-segment sources-status" role="radiogroup" aria-label="Status">
              {STATUSES.map(([value, label]) => (
                <button key={value} role="radio" aria-checked={status === value} onClick={() => { setPage(1); setStatus(value); }}>
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="sources-stats" aria-live="polite">
            {[
              [s?.companies, "employers", `in ${scope}`],
              [s?.boards, "boards read", s?.last_read ? `last read ${ago(s.last_read)}` : "not read yet"],
              [s?.fresh, "fresh roles", "posted in 21 days"],
              [s?.open, "open roles", "any age, held for saved roles"],
              [s?.failing, "employers failing", s?.unreadable ? `${s.unreadable} portal only` : "none portal only"],
            ].map(([value, label, hint]) => (
              <article key={String(label)}>
                <strong>{value === undefined ? "..." : Number(value).toLocaleString()}</strong>
                <span>{label}</span>
                <small>{s ? hint : readError ? "Unavailable" : "Checking"}</small>
              </article>
            ))}
          </div>

          {error && (
            <p role="alert" className="paywall-error">
              {error}
            </p>
          )}
          {readError && <ReadError error={readError} retry={load} />}
          <div ref={listTop} className="sources-list" aria-busy={loading} inert={loading && !!data}>
            {readError ? null : !data ? (
              <div className="admin-empty small">
                <Spinner size={24} label="Loading employers" />
              </div>
            ) : data.rows.length === 0 ? (
              <p className="sources-empty">No employers match. Clear a filter or add one.</p>
            ) : (
              data.rows.map((c) => {
                const expanded = open.has(c.id),
                  on = c.boards.filter((b) => b.enabled);
                return (
                  <article key={c.id} className={`sources-company ${expanded ? "is-open" : ""}`}>
                    <div className="sources-company-main">
                      <span className="sources-initial" aria-hidden="true">
                        {c.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div className="sources-company-name">
                        <strong>{c.name}</strong>
                        <span>
                          {c.cities.join(", ") || "No city yet"}
                          {c.careers_url && (
                            <>
                              {" · "}
                              <a href={c.careers_url} target="_blank" rel="noreferrer">
                                job portal
                              </a>
                            </>
                          )}
                          {" · "}
                          <a href={c.website} target="_blank" rel="noreferrer">
                            website
                          </a>
                        </span>
                      </div>
                      <div className="sources-figure">
                        <strong>{c.fresh.toLocaleString()}</strong>
                        <span>live of {c.open.toLocaleString()} open</span>
                      </div>
                      <div className="sources-figure">
                        {c.boards.length ? (
                          <>
                            <strong className={c.failing ? "is-warning" : undefined}>
                              {c.failing ? `${c.failing} failing` : `${on.length} ${on.length === 1 ? "board" : "boards"}`}
                            </strong>
                            <span>{c.last_read ? `read ${ago(c.last_read)}` : "not read yet"}</span>
                          </>
                        ) : (
                          <>
                            <strong>Portal only</strong>
                            <span>waiting for a connector</span>
                          </>
                        )}
                      </div>
                      <div className="sources-company-actions">
                        {notes[c.id] && <span className="sources-row-note">{notes[c.id]}</span>}
                        {on.length > 0 && (
                          <Button size="small" variant="outlined" disabled={notes[c.id] === "Reading..."} onClick={() => void refresh(on.map((b) => b.id), c.id)}>
                            Refresh
                          </Button>
                        )}
                        {c.boards.length > 0 && (
                          <Button
                            size="small"
                            aria-expanded={expanded}
                            onClick={() =>
                              setOpen((set) => {
                                const next = new Set(set);
                                if (next.has(c.id)) next.delete(c.id);
                                else next.add(c.id);
                                return next;
                              })
                            }
                          >
                            {expanded ? "Hide boards" : "Boards"}
                          </Button>
                        )}
                      </div>
                    </div>
                    {expanded && (
                      <div className="sources-boards">
                        {c.boards.map((b) => (
                          <div key={b.id} className={`sources-board ${b.enabled ? "" : "is-off"}`}>
                            <div>
                              <strong>
                                {b.url ? (
                                  <a href={b.url} target="_blank" rel="noreferrer">
                                    {providerName(b.provider)} · {b.slug}
                                  </a>
                                ) : (
                                  `${providerName(b.provider)} · ${b.slug}`
                                )}
                              </strong>
                              <span>Reads for {b.cities.join(", ") || "no city"}</span>
                            </div>
                            <div>
                              <span className={`plan-chip ${boardState(b) === "Live" ? "active" : ""}`}>{boardState(b)}</span>
                              {b.enabled && b.last_error && <span className="sources-error">{b.last_error}</span>}
                            </div>
                            <div>
                              <strong>{b.fresh}</strong>
                              <span>
                                live · {b.open} open{b.board_total !== null ? ` · ${b.board_total} on board` : ""}
                              </span>
                            </div>
                            <div>
                              <span>{b.last_ok_at ? `Read ${ago(b.last_ok_at)}` : "Never read"}</span>
                              <span>{!b.enabled ? "Switched off" : until(b.next_poll_at) === "Due now" ? "Due for a read" : `Next read ${until(b.next_poll_at)}`}</span>
                            </div>
                            <div className="sources-board-actions">
                              {notes[b.id] && <span className="sources-row-note">{notes[b.id]}</span>}
                              <Button size="small" variant="outlined" disabled={!b.enabled || notes[b.id] === "Reading..."} onClick={() => void refresh([b.id], b.id)}>
                                Refresh
                              </Button>
                              <Button size="small" onClick={() => void toggle(b)}>
                                {b.enabled ? "Switch off" : "Switch on"}
                              </Button>
                              <TextField
                                select
                                size="small"
                                label="Read for city"
                                value=""
                                className="sources-add-city"
                                onChange={(e) => void addCity(b, c, e.target.value)}
                              >
                                {geo.flatMap((co) =>
                                  co.cities
                                    .filter((ct) => !b.cities.includes(ct.name))
                                    .map((ct) => (
                                      <MenuItem key={ct.id} value={ct.id}>
                                        {ct.name}, {co.name}
                                      </MenuItem>
                                    )),
                                )}
                              </TextField>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </div>

          {data && data.total > 0 && (
            <nav className="sources-pages" aria-label="Employer pages">
              <span>
                {(data.page - 1) * SIZE + 1} to {Math.min(data.page * SIZE, data.total)} of {data.total.toLocaleString()} employers
              </span>
              <div>
                <Button size="small" disabled={page <= 1 || loading} onClick={() => goTo(page - 1)}>
                  Previous
                </Button>
                {pages(page, lastPage).map((n, i) =>
                  n === "gap" ? (
                    <span key={`gap-${i}`} className="sources-gap" aria-hidden="true">
                      ...
                    </span>
                  ) : (
                    <button key={n} className="sources-page" aria-current={n === page ? "page" : undefined} disabled={loading} onClick={() => goTo(n)}>
                      {n}
                    </button>
                  ),
                )}
                <Button size="small" disabled={page >= lastPage || loading} onClick={() => goTo(page + 1)}>
                  Next
                </Button>
              </div>
            </nav>
          )}
        </>
      )}

      {adding && (
        <AddEmployer
          geo={geo}
          initial={adding}
          onClose={() => setAdding(false)}
          onAdded={() => {
            setAdding(false);
            load();
            void reloadSponsors();
          }}
        />
      )}
    </section>
  );
}

interface Preview {
  found: boolean;
  total?: number;
  city?: string;
  here?: number;
  fresh?: number;
  examples?: { title: string; location: string | null; posted: string | null }[];
}

/** Add an employer from any careers link: find the board, choose or create the company and its
 *  city, preview what it would add, then add and read it. A portal we cannot read yet is saved. */
interface AddInitial {
  link?: string;
  name?: string;
  city?: string;
  /** Set when the employer comes from a suggestion; it is marked added. */
  suggestionId?: number;
}
function AddEmployer({
  geo,
  initial = {},
  onClose,
  onAdded,
}: {
  geo: Country[];
  initial?: AddInitial;
  onClose: () => void;
  onAdded: () => void;
}) {
  const [link, setLink] = useState(initial.link ?? ""),
    [detecting, setDetecting] = useState(false),
    [detected, setDetected] = useState<{ name?: string; website?: string; candidates: { provider: string; slug: string }[]; unreadable: string[]; pageRead: boolean } | null>(null),
    [provider, setProvider] = useState(""),
    [slug, setSlug] = useState(""),
    [manual, setManual] = useState(false),
    [mode, setMode] = useState<"new" | "existing">("new"),
    [name, setName] = useState(initial.name ?? ""),
    [website, setWebsite] = useState(""),
    [search, setSearch] = useState(""),
    [matches, setMatches] = useState<Company[]>([]),
    [existing, setExisting] = useState<Company | null>(null),
    [country, setCountry] = useState(
      geo.find((c) => c.cities.some((ct) => ct.id === initial.city))?.code ?? "GB",
    ),
    [city, setCity] = useState(initial.city ?? "london"),
    [preview, setPreview] = useState<Preview | null>(null),
    [listed, setListed] = useState<string | null>(null),
    [testing, setTesting] = useState(false),
    [saving, setSaving] = useState(false),
    [message, setMessage] = useState("");

  const lookup = useRef(0);
  function changeLink(value: string) {
    lookup.current++;
    setLink(value);
    setDetecting(false);
    if (name === detected?.name) setName(initial.name ?? "");
    if (website === detected?.website) setWebsite("");
    setDetected(null);
    setProvider("");
    setSlug("");
    setManual(false);
    setPreview(null);
    setListed(null);
    setTesting(false);
    setMessage("");
  }

  async function detect() {
    const request = ++lookup.current;
    setDetecting(true);
    setMessage("");
    setPreview(null);
    try {
      const d = await sourcesFetch({ action: "detect", url: link });
      if (request !== lookup.current) return;
      setDetected(d);
      if (d.name) setName(value => value || d.name);
      if (d.website) setWebsite(value => value || d.website);
      setProvider("");
      setSlug("");
      setListed(null);
      setTesting(false);
      if (d.candidates[0]) {
        setProvider(d.candidates[0].provider);
        setSlug(d.candidates[0].slug);
        setManual(false);
      }
    } catch (e) {
      if (request === lookup.current) setMessage((e as Error).message);
    } finally {
      if (request === lookup.current) setDetecting(false);
    }
  }
  // Preview again whenever the board or the city changes, and say if the board is already listed.
  useEffect(() => {
    if (detecting || !provider || !slug.trim()) return;
    let live = true;
    setTesting(true);
    setPreview(null);
    setListed(null);
    const t = setTimeout(() => {
      const id = `${provider}:${slug.trim()}`.toLowerCase();
      rpc<Page>("ezjobs_admin_companies", { p: { q: slug.trim().split("/")[0], size: 10 } })
        .then((p) => live && setListed(p.rows.find((c) => c.boards.some((b) => b.id.toLowerCase() === id))?.name ?? null))
        .catch(() => undefined);
      sourcesFetch({ action: "test", provider, slug: slug.trim(), city })
        .then((p) => live && setPreview(p))
        .catch((e) => live && setMessage((e as Error).message))
        .finally(() => live && setTesting(false));
    }, 400);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [provider, slug, city, detecting]);
  useEffect(() => {
    if (mode !== "existing" || search.trim().length < 2) return setMatches([]);
    let live = true;
    setMatches([]);
    const t = setTimeout(() => {
      rpc<Page>("ezjobs_admin_companies", { p: { q: search.trim(), size: 6 } })
        .then((p) => live && setMatches(p.rows))
        .catch(() => live && setMessage("Could not search employers. Try again."));
    }, 250);
    return () => { live = false; clearTimeout(t); };
  }, [search, mode]);

  // A suggestion arrives with its board link: find the board straight away.
  useEffect(() => {
    if (initial.link) void detect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const readable = Boolean(provider && slug.trim());
  const ready =
    !listed &&
    (mode === "existing" ? !!existing : name.trim() && (website.trim() || readable)) &&
    (readable ? preview?.found : link.trim());
  async function save() {
    setSaving(true);
    setMessage("");
    try {
      const result = await sourcesFetch({
        action: "add",
        ...(mode === "existing" ? { company_id_existing: existing!.id } : { name, website }),
        ...(readable ? { provider, slug: slug.trim() } : {}),
        careers_url: link.trim() || undefined,
        city,
        suggestion_id: initial.suggestionId,
      });
      setMessage(result.report ? `Added. ${outcomeLabel(result.report.outcomes[0])}.` : "Saved. It will show as Portal only until a connector can read it.");
      setTimeout(onAdded, 1400);
    } catch (e) {
      setMessage((e as Error).message);
    } finally {
      setSaving(false);
    }
  }

  const cities = geo.find((c) => c.code === country)?.cities ?? [];
  return (
    <Dialog open onClose={onClose} className="sources-dialog" aria-labelledby="add-employer-title" maxWidth={false}>
      <IconButton className="traverse-close" aria-label="Close" onClick={onClose}>
        <X size={18} />
      </IconButton>
      <div className="sources-dialog-body">
        <h2 id="add-employer-title">Add an employer</h2>
        <p>Paste their careers page or job board link. EzJobs finds the board, shows what it would add, then reads it.</p>

        <section>
          <h3>1. Where are their jobs?</h3>
          <div className="sources-detect">
            <TextField
              label="Careers page or job board link"
              placeholder="https://careers.example.com or https://jobs.ashbyhq.com/example"
              value={link}
              fullWidth
              inputProps={{ maxLength: 500 }}
              onChange={(e) => changeLink(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !detecting && link.trim()) void detect();
              }}
            />
            <Button variant="contained" disabled={!link.trim() || detecting} onClick={() => void detect()}>
              {detecting ? <Spinner size={16} label="Finding board" /> : "Find board"}
            </Button>
          </div>
          {detected && (
            <div className="sources-found" role="status">
              {detected.candidates.length > 0 ? (
                <div className="admin-segment" role="radiogroup" aria-label="Board found">
                  {detected.candidates.map((cand) => (
                    <button
                      key={`${cand.provider}:${cand.slug}`}
                      role="radio"
                      aria-checked={!manual && provider === cand.provider && slug === cand.slug}
                      onClick={() => {
                        setProvider(cand.provider);
                        setSlug(cand.slug);
                        setManual(false);
                      }}
                    >
                      {providerName(cand.provider)} · {cand.slug}
                    </button>
                  ))}
                </div>
              ) : (
                <p>
                  {detected.unreadable.length
                    ? `This site uses ${detected.unreadable.join(", ")}, which EzJobs cannot read yet. You can still save the employer with this portal link.`
                    : detected.pageRead
                      ? "No job board found on that page. Enter it below if you know it, or save the portal link for later."
                      : "That page could not be opened. Enter the board below, or save the portal link for later."}
                </p>
              )}
              <button className="sources-link-button" onClick={() => setManual((m) => !m)}>
                {manual ? "Use the board found" : "Enter the board myself"}
              </button>
            </div>
          )}
          {manual && (
            <div className="sources-grid">
              <TextField select label="Job board" value={provider} onChange={(e) => setProvider(e.target.value)}>
                {PROVIDERS.map(([id, label]) => (
                  <MenuItem key={id} value={id}>
                    {label}
                  </MenuItem>
                ))}
              </TextField>
              <TextField
                label="Board name"
                value={slug}
                helperText={
                  provider === "workday"
                    ? "tenant/site/wd3 from tenant.wd3.myworkdayjobs.com/site"
                    : provider === "teamtailor"
                      ? "acme for acme.teamtailor.com, or the careers site's own address"
                      : provider === "personio"
                        ? "acme for acme.jobs.personio.de, com/acme for acme.jobs.personio.com"
                      : "The name in the board's link"
                }
                inputProps={{ maxLength: 120 }}
                onChange={(e) => setSlug(e.target.value)}
              />
            </div>
          )}
        </section>

        <section>
          <h3>2. Which employer?</h3>
          <div className="admin-segment" role="radiogroup" aria-label="Employer">
            <button role="radio" aria-checked={mode === "new"} onClick={() => setMode("new")}>
              New employer
            </button>
            <button role="radio" aria-checked={mode === "existing"} onClick={() => setMode("existing")}>
              Already listed
            </button>
          </div>
          {mode === "new" ? (
            <div className="sources-grid">
              <TextField label="Employer name" value={name} inputProps={{ maxLength: 180 }} onChange={(e) => setName(e.target.value)} />
              <TextField
                label={readable ? "Website (optional)" : "Website"}
                value={website}
                helperText={readable && !website.trim() ? "Leave empty to use the job board's address" : undefined}
                inputProps={{ maxLength: 300 }}
                onChange={(e) => setWebsite(e.target.value)}
              />
            </div>
          ) : (
            <div className="sources-pick">
              <TextField label="Find the employer" value={search} fullWidth onChange={(e) => { setSearch(e.target.value); setExisting(null); }} />
              {matches.length > 0 && (
                <div role="radiogroup" aria-label="Employers found">
                  {matches.map((m) => (
                    <button key={m.id} role="radio" aria-checked={existing?.id === m.id} onClick={() => setExisting(m)}>
                      <strong>{m.name}</strong>
                      <span>{m.cities.join(", ") || "No city yet"}</span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </section>

        <section>
          <h3>3. Which city?</h3>
          <div className="sources-grid">
            <TextField
              select
              label="Country"
              value={country}
              onChange={(e) => {
                setCountry(e.target.value);
                setCity(geo.find((c) => c.code === e.target.value)?.cities[0]?.id ?? "");
              }}
            >
              {geo.map((c) => (
                <MenuItem key={c.code} value={c.code}>
                  {c.name}
                  {c.public ? "" : " (not live)"}
                </MenuItem>
              ))}
            </TextField>
            <TextField select label="City" value={city} onChange={(e) => setCity(e.target.value)}>
              {cities.map((c) => (
                <MenuItem key={c.id} value={c.id}>
                  {c.name}
                  {c.public ? "" : " (not live)"}
                </MenuItem>
              ))}
            </TextField>
          </div>
        </section>

        {(testing || preview) && (
          <div className="sources-preview" role="status">
            {testing ? (
              <Spinner size={18} label="Reading the board" />
            ) : preview?.found ? (
              <>
                <strong>
                  {preview.total} roles on this board. {preview.here} in {preview.city} or country-wide, {preview.fresh} posted in the
                  last 21 days.
                </strong>
                {preview.examples?.length ? (
                  <ul>
                    {preview.examples.map((x, i) => (
                      <li key={i}>
                        {x.title}
                        <span>
                          {x.location}
                          {x.posted ? `, posted ${ago(x.posted)}` : ""}
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : null}
              </>
            ) : (
              <strong>That board could not be read. Check the job board and board name.</strong>
            )}
          </div>
        )}
        {listed && (
          <p className="sources-note" role="status">
            This board is already listed under {listed}. Find {listed} in Job sources to refresh it or read it for another city.
          </p>
        )}
        {message && (
          <p className="sources-note" role="status">
            {message}
          </p>
        )}
        <div className="sources-dialog-actions">
          <Button onClick={onClose}>Cancel</Button>
          <Button variant="contained" disabled={!ready || saving || testing || detecting} onClick={() => void save()}>
            {saving ? <Spinner size={16} label="Adding" /> : readable ? "Add and read now" : "Save portal link"}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
