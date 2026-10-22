import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@mui/material";
import { Search } from "lucide-react";
import Spinner from "./Spinner";
import { rpc } from "../lib/backend";
import { ago } from "../lib/freshness";
import { PROVIDERS, sourcesFetch } from "./AdminSources";

// Visa sponsors and employer suggestions in the admin portal (22 October 2026). The Home Office
// register is loaded weekly; employers are matched to it by name, brand-style matches wait here
// for review, and licensed London sponsors with readable job boards are suggested as employers.
export interface SponsorStatus {
  source_url: string | null;
  published_at: string | null;
  loaded_at: string | null;
  organisations: number | null;
  probe_enabled: boolean;
  matches: { confirmed: number; review: number; rejected: number };
  companies: number;
  london_sponsors: number;
  probed: number;
  probed_today: number;
  suggestions: { new: number; added: number; dismissed: number };
}
interface SponsorRow {
  id: string;
  name: string;
  cities: string[];
  register_name: string | null;
  town: string | null;
  rating: string | null;
  routes: string[] | null;
  match: string | null;
  status: string | null;
  decided_by: string | null;
}
interface RegisterHit {
  id: number;
  name: string;
  town: string;
  rating: string;
  routes: string[];
}
export interface Suggestion {
  id: number;
  register_name: string;
  town: string | null;
  rating: string | null;
  routes: string[];
  provider: string;
  slug: string;
  url: string;
  city_id: string;
  board_total: number;
  here: number;
  fresh: number;
  sample: { title: string; location: string | null }[];
  status: string;
  found_at: string;
}
interface Paged<T> {
  total: number;
  page: number;
  size: number;
  rows: T[];
}
const SIZE = 20;
const providerName = (id: string) => PROVIDERS.find(([p]) => p === id)?.[1] ?? id;
const MATCH: Record<string, string> = {
  exact: "same name",
  trading: "trading name",
  brand: "name plus business words",
  admin: "chosen by an administrator",
};

export function useSponsorStatus() {
  const [status, setStatus] = useState<SponsorStatus | null>(null);
  const load = useCallback(
    () =>
      rpc<SponsorStatus>("ezjobs_admin_sponsor_status")
        .then(setStatus)
        .catch(() => undefined),
    [],
  );
  useEffect(() => void load(), [load]);
  return [status, load] as const;
}

function Pager({ total, page, onPage, label }: { total: number; page: number; onPage: (n: number) => void; label: string }) {
  const last = Math.max(1, Math.ceil(total / SIZE));
  if (!total) return null;
  return (
    <nav className="sources-pages" aria-label={`${label} pages`}>
      <span>
        {(page - 1) * SIZE + 1} to {Math.min(page * SIZE, total)} of {total.toLocaleString()}
      </span>
      <div>
        <Button size="small" disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </Button>
        <span className="sources-gap">
          Page {page} of {last}
        </span>
        <Button size="small" disabled={page >= last} onClick={() => onPage(page + 1)}>
          Next
        </Button>
      </div>
    </nav>
  );
}

/** Register status and the review of employer to sponsor matches. */
export function VisaSponsors({ status, onChanged }: { status: SponsorStatus | null; onChanged: () => void }) {
  const [filter, setFilter] = useState<"review" | "confirmed" | "unmatched" | "rejected">("review"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [data, setData] = useState<Paged<SponsorRow> | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [picking, setPicking] = useState<string | null>(null),
    [updating, setUpdating] = useState("");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await rpc<Paged<SponsorRow>>("ezjobs_admin_sponsors", { p: { status: filter, q: query.trim(), page, size: SIZE } }));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filter, query, page]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => setPage(1), [filter, query]);

  async function decide(company: string, decision: "confirmed" | "rejected", registerId?: number) {
    try {
      await rpc("ezjobs_admin_set_sponsor", { p_company: company, p_status: decision, p_register_id: registerId ?? null });
      setPicking(null);
      void load();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function updateRegister() {
    setUpdating("Loading the register. This takes about half a minute...");
    try {
      const r = await sourcesFetch({ action: "register" });
      setUpdating(
        r.unchanged
          ? `The register has not changed since the last load. ${r.matched} employers matched.`
          : `Loaded ${Number(r.organisations).toLocaleString()} organisations. ${r.matched} employers matched.`,
      );
      void load();
      onChanged();
    } catch (e) {
      setUpdating((e as Error).message);
    }
  }

  const counts = status?.matches;
  return (
    <div className="sponsors-view">
      <div className="sponsors-register">
        <div>
          <strong>Home Office register of licensed sponsors</strong>
          <span>
            {status?.loaded_at
              ? `${Number(status.organisations ?? 0).toLocaleString()} organisations, published ${
                  status.published_at ? new Date(status.published_at).toLocaleDateString("en-GB") : "recently"
                }, loaded ${ago(status.loaded_at)}. Loads again every Monday.`
              : "Not loaded yet. It loads every Monday, or now with the button."}
          </span>
          {updating && <span role="status">{updating}</span>}
        </div>
        <Button variant="outlined" disabled={updating.startsWith("Loading")} onClick={() => void updateRegister()}>
          {updating.startsWith("Loading") ? <Spinner size={16} label="Loading the register" /> : "Load register now"}
        </Button>
      </div>
      <p className="sources-lead">
        Employers matched by the same name or trading name show a Visa sponsor badge straight away. A brand matched to a
        longer legal name waits here until you confirm it. Your decisions are kept when the register reloads.
      </p>
      <div className="sources-filters sponsors-filters">
        <div className="admin-segment" role="radiogroup" aria-label="Match status">
          {(
            [
              ["review", `Needs review${counts ? ` (${counts.review})` : ""}`],
              ["confirmed", `Confirmed${counts ? ` (${counts.confirmed})` : ""}`],
              ["unmatched", "Not matched"],
              ["rejected", `Not a sponsor${counts ? ` (${counts.rejected})` : ""}`],
            ] as const
          ).map(([value, label]) => (
            <button key={value} role="radio" aria-checked={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <div className="admin-search">
          <Search size={16} />
          <input aria-label="Search employers" placeholder="Search employer or register name" value={query} maxLength={120} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      {error && (
        <p role="alert" className="paywall-error">
          {error}
        </p>
      )}
      <div className="sources-list" aria-busy={loading}>
        {!data ? (
          <div className="admin-empty small">
            <Spinner size={24} label="Loading matches" />
          </div>
        ) : data.rows.length === 0 ? (
          <p className="sources-empty">
            {filter === "review" ? "Nothing waiting for review." : "No employers here."}
          </p>
        ) : (
          data.rows.map((row) => (
            <article key={row.id} className="sources-company sponsor-row">
              <div className="sponsor-row-main">
                <div className="sources-company-name">
                  <strong>{row.name}</strong>
                  <span>{row.cities.join(", ") || "No city yet"}</span>
                </div>
                <div className="sponsor-entry">
                  {row.register_name ? (
                    <>
                      <strong>{row.register_name}</strong>
                      <span>
                        {[row.town, row.rating && `${row.rating} rating`, row.match && MATCH[row.match] && `matched by ${MATCH[row.match]}`]
                          .filter(Boolean)
                          .join(" · ")}
                      </span>
                      {row.routes && row.routes.length > 0 && <span>{row.routes.join(", ")}</span>}
                    </>
                  ) : (
                    <span>{row.status === "rejected" ? `Marked as not a licensed sponsor${row.decided_by ? ` by ${row.decided_by}` : ""}` : "No register entry matched"}</span>
                  )}
                </div>
                <div className="sources-company-actions">
                  {row.status === "review" && (
                    <Button size="small" variant="contained" onClick={() => void decide(row.id, "confirmed")}>
                      Confirm
                    </Button>
                  )}
                  <Button size="small" variant="outlined" onClick={() => setPicking(picking === row.id ? null : row.id)}>
                    {picking === row.id ? "Close" : row.register_name ? "Change" : "Find in register"}
                  </Button>
                  {row.status !== "rejected" && (
                    <Button size="small" onClick={() => void decide(row.id, "rejected")}>
                      Not a sponsor
                    </Button>
                  )}
                </div>
              </div>
              {picking === row.id && <RegisterPicker initial={row.name} onPick={(hit) => void decide(row.id, "confirmed", hit.id)} />}
            </article>
          ))
        )}
      </div>
      {data && <Pager total={data.total} page={page} onPage={setPage} label="Sponsor matches" />}
    </div>
  );
}

function RegisterPicker({ initial, onPick }: { initial: string; onPick: (hit: RegisterHit) => void }) {
  const [q, setQ] = useState(initial),
    [hits, setHits] = useState<RegisterHit[] | null>(null);
  useEffect(() => {
    const t = setTimeout(() => {
      rpc<RegisterHit[]>("ezjobs_admin_sponsor_search", { p_q: q })
        .then(setHits)
        .catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q]);
  return (
    <div className="sponsor-picker">
      <div className="admin-search">
        <Search size={16} />
        <input aria-label="Search the register" placeholder="Search the register by name" value={q} maxLength={120} onChange={(e) => setQ(e.target.value)} autoFocus />
      </div>
      {hits === null ? (
        <Spinner size={18} label="Searching the register" />
      ) : hits.length === 0 ? (
        <p className="sources-empty">No register entries match. Try the legal name.</p>
      ) : (
        <div role="list">
          {hits.map((h) => (
            <button key={h.id} role="listitem" onClick={() => onPick(h)}>
              <strong>{h.name}</strong>
              <span>
                {h.town} · {h.rating} rating · {h.routes.join(", ")}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

/** "MONZO BANK LTD" as an employer name: "Monzo Bank". */
export function displayName(register: string) {
  const name = (/\bt\/a\s+(.+)$/i.exec(register)?.[1] ?? register)
    .replace(/\s*\((?:uk|u\.k\.)\)\s*/gi, " ")
    .replace(/\s+(?:limited|ltd\.?|plc|llp|uk|inc\.?)\s*$/i, "")
    .replace(/\s+(?:limited|ltd\.?|plc|llp|uk)\s*$/i, "")
    .trim();
  return name === name.toUpperCase() ? name.toLowerCase().replace(/\b[a-z]/g, (c) => c.toUpperCase()) : name;
}

/** Licensed London sponsors whose names led to a readable job board with roles here. */
export function Suggestions({
  status,
  onChanged,
  onReview,
}: {
  status: SponsorStatus | null;
  onChanged: () => void;
  onReview: (s: Suggestion) => void;
}) {
  const [filter, setFilter] = useState<"new" | "added" | "dismissed">("new"),
    [query, setQuery] = useState(""),
    [page, setPage] = useState(1),
    [data, setData] = useState<Paged<Suggestion> | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(false),
    [running, setRunning] = useState<{ checked: number; found: number } | null>(null);
  const stop = useRef(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setData(await rpc<Paged<Suggestion>>("ezjobs_admin_suggestions", { p: { status: filter, q: query.trim(), page, size: SIZE } }));
      setError("");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [filter, query, page]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load]);
  useEffect(() => setPage(1), [filter, query]);

  async function lookNow() {
    stop.current = false;
    let checked = 0,
      found = 0;
    setRunning({ checked, found });
    try {
      for (let round = 0; round < 30 && !stop.current; round++) {
        const r = await sourcesFetch({ action: "probe" });
        checked += r.checked;
        found += r.suggested;
        setRunning({ checked, found });
        if (!r.checked) break;
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(null);
      void load();
      onChanged();
    }
  }
  async function setStatus(s: Suggestion, next: "dismissed" | "new") {
    try {
      await rpc("ezjobs_admin_set_suggestion", { p_id: s.id, p_status: next });
      void load();
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function toggleProbing() {
    try {
      await rpc("ezjobs_admin_set_probing", { p_enabled: !status?.probe_enabled });
      onChanged();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  const left = status ? Math.max(0, status.london_sponsors - status.probed) : null;
  return (
    <div className="sponsors-view">
      <div className="sponsors-register">
        <div>
          <strong>Job boards of London licensed sponsors</strong>
          <span>
            {status
              ? `Checked ${status.probed.toLocaleString()} of ${status.london_sponsors.toLocaleString()} London licensed sponsors${
                  left !== null ? `, ${left.toLocaleString()} to go` : ""
                }. ${status.probed_today.toLocaleString()} checked in the last day.`
              : "Loading..."}
          </span>
          <span>
            {status?.probe_enabled
              ? "Checks run in the background every 10 minutes."
              : "Background checks are paused."}{" "}
            Each name is tried on Greenhouse, Lever, Ashby, SmartRecruiters, Workable, Teamtailor, BambooHR and Recruitee.
            Only boards with London or UK-wide roles are suggested.
          </span>
          {running && (
            <span role="status" className="sources-progress">
              <Spinner size={16} label="Checking sponsors" />
              {running.checked} sponsors checked, {running.found} new suggestions
            </span>
          )}
        </div>
        <div className="sponsors-register-actions">
          {running ? (
            <Button variant="outlined" onClick={() => (stop.current = true)}>
              Stop
            </Button>
          ) : (
            <Button variant="contained" onClick={() => void lookNow()}>
              Check more now
            </Button>
          )}
          <Button size="small" onClick={() => void toggleProbing()}>
            {status?.probe_enabled ? "Pause background checks" : "Resume background checks"}
          </Button>
        </div>
      </div>
      <div className="sources-filters sponsors-filters">
        <div className="admin-segment" role="radiogroup" aria-label="Suggestion status">
          {(
            [
              ["new", `New${status ? ` (${status.suggestions.new})` : ""}`],
              ["added", `Added${status ? ` (${status.suggestions.added})` : ""}`],
              ["dismissed", `Dismissed${status ? ` (${status.suggestions.dismissed})` : ""}`],
            ] as const
          ).map(([value, label]) => (
            <button key={value} role="radio" aria-checked={filter === value} onClick={() => setFilter(value)}>
              {label}
            </button>
          ))}
        </div>
        <div className="admin-search">
          <Search size={16} />
          <input aria-label="Search suggestions" placeholder="Search sponsor or board" value={query} maxLength={120} onChange={(e) => setQuery(e.target.value)} />
        </div>
      </div>
      {error && (
        <p role="alert" className="paywall-error">
          {error}
        </p>
      )}
      <div className="sources-list" aria-busy={loading}>
        {!data ? (
          <div className="admin-empty small">
            <Spinner size={24} label="Loading suggestions" />
          </div>
        ) : data.rows.length === 0 ? (
          <p className="sources-empty">
            {filter === "new" ? "No suggestions yet. They appear as sponsors are checked." : "Nothing here."}
          </p>
        ) : (
          data.rows.map((s) => (
            <article key={s.id} className="sources-company sponsor-row">
              <div className="sponsor-row-main">
                <div className="sources-company-name">
                  <strong>{displayName(s.register_name)}</strong>
                  <span>
                    {s.register_name}
                    {s.town ? `, ${s.town}` : ""}
                    {s.rating ? ` · ${s.rating} rating` : ""}
                  </span>
                </div>
                <div className="sponsor-entry">
                  <strong>
                    <a href={s.url} target="_blank" rel="noreferrer">
                      {providerName(s.provider)} · {s.slug}
                    </a>
                  </strong>
                  <span>
                    {s.board_total} on the board, {s.here} in London or UK-wide, {s.fresh} from the last 21 days
                  </span>
                  {s.sample.length > 0 && <span>{s.sample.map((x) => x.title).join(" · ")}</span>}
                  <span className="sponsor-caution">
                    Found by name. Check the board belongs to this employer before adding it.
                  </span>
                </div>
                <div className="sources-company-actions">
                  {s.status === "new" && (
                    <>
                      <Button size="small" variant="contained" onClick={() => onReview(s)}>
                        Review and add
                      </Button>
                      <Button size="small" onClick={() => void setStatus(s, "dismissed")}>
                        Dismiss
                      </Button>
                    </>
                  )}
                  {s.status === "dismissed" && (
                    <Button size="small" onClick={() => void setStatus(s, "new")}>
                      Restore
                    </Button>
                  )}
                </div>
              </div>
            </article>
          ))
        )}
      </div>
      {data && <Pager total={data.total} page={page} onPage={setPage} label="Suggestions" />}
    </div>
  );
}
