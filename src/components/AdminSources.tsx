import { useCallback, useEffect, useRef, useState } from "react";
import { Button, MenuItem, TextField } from "@mui/material";
import { BriefcaseBusiness, RefreshCw, Search } from "lucide-react";
import Spinner from "./Spinner";
import { getBackend, rpc } from "../lib/backend";
import { ago } from "../lib/freshness";

// Job sources in the admin portal (22 October 2026): every employer board the collector reads,
// with refresh, on and off, and adding an employer, so nobody needs a terminal.
interface Board {
  id: string;
  provider: string;
  slug: string;
  company_name: string;
  enabled: boolean;
  status: "pending" | "live" | "empty" | "retry";
  open: number;
  fresh: number;
  board_total: number | null;
  last_ok_at: string | null;
  next_poll_at: string;
  last_error: string | null;
  url: string | null;
}
interface Sources {
  summary: {
    boards: number;
    disabled: number;
    failing: number;
    due: number;
    companies: number;
    last_read: string | null;
    reads_24h: number;
    fresh: number;
    posted_today: number;
    open: number;
  };
  total: number;
  rows: Board[];
}
interface Report {
  claimed: number;
  completed: number;
  outcomes: { id: string; status: string; accepted?: number; error?: string }[];
}
interface Preview {
  found: boolean;
  total?: number;
  london?: number;
  fresh?: number;
  examples?: { title: string; location: string | null; posted: string | null }[];
}

const PROVIDERS = [
  ["greenhouse", "Greenhouse", "job-boards.greenhouse.io/{board}"],
  ["ashby", "Ashby", "jobs.ashbyhq.com/{board}"],
  ["lever", "Lever", "jobs.lever.co/{board}"],
  ["smartrecruiters", "SmartRecruiters", "careers.smartrecruiters.com/{board}"],
  ["workable", "Workable", "apply.workable.com/{board}"],
  ["workday", "Workday", "tenant/site/wd3 from {tenant}.wd3.myworkdayjobs.com/{site}"],
  ["recruitee", "Recruitee", "{board}.recruitee.com"],
  ["breezy", "Breezy", "{board}.breezy.hr"],
] as const;
const FILTERS = [
  ["all", "All"],
  ["failing", "Failing"],
  ["due", "Due now"],
  ["quiet", "No fresh roles"],
  ["disabled", "Off"],
] as const;

async function sourcesFetch(body: Record<string, unknown>) {
  const { auth } = await getBackend();
  const token = (await auth.getSession()).data.session?.access_token;
  const response = await fetch("/api/sources", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? "Job sources could not be reached.");
  return data;
}

/** "Due now", "in 40 min", "in 3 hours". */
function until(iso: string) {
  const ms = Date.parse(iso) - Date.now();
  if (!(ms > 60_000)) return "Due now";
  const minutes = Math.round(ms / 60_000);
  if (minutes < 60) return `in ${minutes} min`;
  const hours = Math.round(minutes / 60);
  return `in ${hours} ${hours === 1 ? "hour" : "hours"}`;
}

const outcomeLabel = (o: Report["outcomes"][number]) =>
  o.status === "unchanged"
    ? "No change since the last read"
    : o.status === "success"
      ? `Read: ${o.accepted ?? 0} London roles`
      : `Failed: ${o.error ?? "unknown error"}`;

export default function AdminSources() {
  const [data, setData] = useState<Sources | null>(null),
    [error, setError] = useState(""),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState<(typeof FILTERS)[number][0]>("all"),
    [running, setRunning] = useState<{ read: number; due: number } | null>(null),
    [rowBusy, setRowBusy] = useState<Record<string, string>>({}),
    [form, setForm] = useState({ name: "", website: "", provider: "greenhouse", slug: "" }),
    [preview, setPreview] = useState<Preview | null>(null),
    [formBusy, setFormBusy] = useState<"" | "test" | "add">(""),
    [formNote, setFormNote] = useState("");
  const stop = useRef(false);

  const load = useCallback(async () => {
    try {
      setData(
        await rpc<Sources>("ezjobs_admin_sources", {
          p_search: query.trim(),
          p_filter: filter,
          p_limit: 200,
          p_offset: 0,
        }),
      );
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [query, filter]);
  useEffect(() => {
    const t = setTimeout(() => void load(), 200);
    return () => clearTimeout(t);
  }, [load]);

  // Refresh everything: queue every board, then keep reading batches while this page is open.
  // Anything left when the page closes is finished by the five-minute schedule.
  async function refreshAll() {
    stop.current = false;
    setError("");
    let read = 0,
      first = true;
    setRunning({ read: 0, due: data?.summary.boards ?? 0 });
    try {
      for (let round = 0; round < 40 && !stop.current; round++) {
        const report: Report = await sourcesFetch({ action: "run", queue: first });
        first = false;
        read += report.completed;
        const latest = await rpc<Sources>("ezjobs_admin_sources", {
          p_search: "",
          p_filter: "due",
          p_limit: 1,
          p_offset: 0,
        });
        setRunning({ read, due: latest.summary.due });
        if (!latest.summary.due || !report.claimed) break;
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRunning(null);
      void load();
    }
  }

  async function refreshOne(board: Board) {
    setRowBusy((b) => ({ ...b, [board.id]: "Reading..." }));
    try {
      const report: Report = await sourcesFetch({ action: "run", ids: [board.id] });
      const outcome = report.outcomes[0];
      setRowBusy((b) => ({
        ...b,
        [board.id]: outcome ? outcomeLabel(outcome) : "Already being read; try again in a minute",
      }));
      void load();
    } catch (e) {
      setRowBusy((b) => ({ ...b, [board.id]: (e as Error).message }));
    }
  }

  async function toggle(board: Board) {
    try {
      await rpc("ezjobs_admin_set_source", { p_id: board.id, p_enabled: !board.enabled });
      void load();
    } catch (e) {
      setError((e as Error).message);
    }
  }

  async function test() {
    setFormBusy("test");
    setFormNote("");
    setPreview(null);
    try {
      setPreview(await sourcesFetch({ action: "test", provider: form.provider, slug: form.slug.trim() }));
    } catch (e) {
      setFormNote((e as Error).message);
    } finally {
      setFormBusy("");
    }
  }

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setFormBusy("add");
    setFormNote("");
    try {
      const result = await sourcesFetch({ action: "add", ...form, slug: form.slug.trim() });
      const outcome = (result.report as Report).outcomes[0];
      setFormNote(
        `Added ${form.name}. ${outcome ? outcomeLabel(outcome) : "It will be read within five minutes."}`,
      );
      setForm({ name: "", website: "", provider: form.provider, slug: "" });
      setPreview(null);
      void load();
    } catch (err) {
      setFormNote((err as Error).message);
    } finally {
      setFormBusy("");
    }
  }

  const s = data?.summary;
  const hint = PROVIDERS.find(([id]) => id === form.provider)?.[2] ?? "";
  return (
    <section className="admin-card admin-sources" aria-labelledby="sources-title">
      <div className="admin-card-head">
        <h2 id="sources-title">
          <BriefcaseBusiness size={18} /> Job sources
        </h2>
        <div className="admin-tools">
          {running ? (
            <>
              <span className="sources-progress" role="status">
                <Spinner size={16} label="Reading boards" />
                {running.read} read, {running.due} still due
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
      <p className="sources-lead">
        EzJobs reads each employer's public job board feed and lists London roles posted in the last 21
        days. Boards are read automatically every 1 to 6 hours; refresh here to read them now.
      </p>
      <div className="sources-stats">
        {[
          [s?.boards, "boards read", `${s?.companies ?? "..."} employers`],
          [s?.fresh, "live roles", "posted in 21 days"],
          [s?.posted_today, "posted today", "in London"],
          [s?.reads_24h, "reads in 24 hours", s?.last_read ? `last ${ago(s.last_read)}` : ""],
          [s?.failing, "failing", s?.disabled ? `${s.disabled} switched off` : "none off"],
        ].map(([value, label, note]) => (
          <article key={String(label)}>
            <strong>{value === undefined ? "..." : Number(value).toLocaleString()}</strong>
            <span>{label}</span>
            <small>{note}</small>
          </article>
        ))}
      </div>

      <form className="sources-add" onSubmit={add}>
        <h3>Add an employer</h3>
        <TextField
          label="Employer name"
          required
          value={form.name}
          inputProps={{ maxLength: 180 }}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <TextField
          label="Website"
          required
          value={form.website}
          placeholder="https://www.example.com"
          inputProps={{ maxLength: 300 }}
          onChange={(e) => setForm({ ...form, website: e.target.value })}
        />
        <TextField
          select
          label="Job board"
          value={form.provider}
          onChange={(e) => {
            setForm({ ...form, provider: e.target.value });
            setPreview(null);
          }}
        >
          {PROVIDERS.map(([id, label]) => (
            <MenuItem key={id} value={id}>
              {label}
            </MenuItem>
          ))}
        </TextField>
        <TextField
          label="Board name"
          required
          value={form.slug}
          helperText={hint}
          inputProps={{ maxLength: 120 }}
          onChange={(e) => {
            setForm({ ...form, slug: e.target.value });
            setPreview(null);
          }}
        />
        <div className="sources-add-actions">
          <Button variant="outlined" disabled={!form.slug.trim() || !!formBusy} onClick={() => void test()}>
            {formBusy === "test" ? <Spinner size={16} label="Testing board" /> : "Test board"}
          </Button>
          <Button
            type="submit"
            variant="contained"
            disabled={!preview?.found || !form.name.trim() || !form.website.trim() || !!formBusy}
          >
            {formBusy === "add" ? <Spinner size={16} label="Adding" /> : "Add and read now"}
          </Button>
        </div>
        {preview && (
          <div className="sources-preview" role="status">
            {preview.found ? (
              <>
                <strong>
                  {preview.total} roles on this board, {preview.london} in London or UK-wide, {preview.fresh} of
                  them from the last 21 days.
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
              <strong>No board found. Check the job board and the board name.</strong>
            )}
          </div>
        )}
        {formNote && (
          <p className="sources-note" role="status">
            {formNote}
          </p>
        )}
      </form>

      <div className="admin-card-head sources-list-head">
        <h3>Boards</h3>
        <div className="admin-tools">
          <div className="admin-search">
            <Search size={16} />
            <input
              aria-label="Search boards by employer or board name"
              placeholder="Search employer or board"
              value={query}
              maxLength={120}
              onChange={(e) => setQuery(e.target.value)}
            />
          </div>
          <div className="admin-segment" role="group" aria-label="Show boards">
            {FILTERS.map(([f, label]) => (
              <button key={f} aria-pressed={filter === f} onClick={() => setFilter(f)}>
                {label}
              </button>
            ))}
          </div>
        </div>
      </div>
      {error && (
        <p role="alert" className="paywall-error">
          {error}
        </p>
      )}
      {!data && !error ? (
        <div className="admin-empty small">
          <Spinner size={24} label="Loading boards" />
        </div>
      ) : (
        <div className="admin-table-wrap">
          <table className="admin-table sources-table">
            <thead>
              <tr>
                <th scope="col">Employer</th>
                <th scope="col">Status</th>
                <th scope="col">Live roles</th>
                <th scope="col">Last read</th>
                <th scope="col">Next read</th>
                <th scope="col">
                  <span className="sr-only">Actions</span>
                </th>
              </tr>
            </thead>
            <tbody>
              {data?.rows.map((b) => (
                <tr key={b.id} className={b.enabled ? undefined : "is-off"}>
                  <td>
                    <strong>{b.company_name}</strong>
                    <span>
                      {b.url ? (
                        <a href={b.url} target="_blank" rel="noreferrer">
                          {b.provider} · {b.slug}
                        </a>
                      ) : (
                        `${b.provider} · ${b.slug}`
                      )}
                    </span>
                  </td>
                  <td>
                    <span className={`plan-chip ${b.enabled && b.status !== "retry" ? "active" : ""}`}>
                      {!b.enabled ? "Off" : b.status === "retry" ? "Failing" : b.status === "empty" ? "No London roles" : b.status === "pending" ? "Not read yet" : "Live"}
                    </span>
                    {b.enabled && b.last_error && <span className="sources-error">{b.last_error}</span>}
                  </td>
                  <td>
                    <strong>{b.fresh}</strong>
                    <span>
                      {b.open} open in London{b.board_total !== null ? ` · ${b.board_total} on board` : ""}
                    </span>
                  </td>
                  <td>{b.last_ok_at ? ago(b.last_ok_at) : "Never"}</td>
                  <td>{b.enabled ? until(b.next_poll_at) : "Off"}</td>
                  <td className="sources-actions">
                    {rowBusy[b.id] && <span className="sources-row-note">{rowBusy[b.id]}</span>}
                    <Button size="small" variant="outlined" disabled={!b.enabled || rowBusy[b.id] === "Reading..."} onClick={() => void refreshOne(b)}>
                      Refresh
                    </Button>
                    <Button size="small" onClick={() => void toggle(b)}>
                      {b.enabled ? "Switch off" : "Switch on"}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {data && data.total > data.rows.length && (
            <p className="sources-note">
              Showing {data.rows.length} of {data.total}. Search to narrow the list.
            </p>
          )}
        </div>
      )}
    </section>
  );
}
