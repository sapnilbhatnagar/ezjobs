import { useEffect, useMemo, useRef, useState } from "react";
import { Button, MenuItem, Select, ThemeProvider } from "@mui/material";
import {
  Circle,
  FileText,
  GripVertical,
  LayoutGrid,
  List,
  Search,
  Star,
} from "lucide-react";
import { companies as examples } from "../data/companies";
import { useWorkspace } from "../lib/Workspace";
import { AppLink, navigate } from "../lib/navigation";
import {
  applyTrackerOrder,
  moveInOrder,
  needsAttention,
  stages,
  stageHints,
  type ApplicationStage,
} from "../lib/tracker";
import { priorityFor, priorityLabel, priorityRank } from "../lib/shortlist";
import { useSavedCatalogue, mergeCompanies } from "../lib/useCatalogue";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import WorkspaceNav from "../components/WorkspaceNav";
import WorkspaceColourPicker from "../components/WorkspaceColourPicker";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import JobDetail from "../components/JobDetail";
export default function Tracker({
  overlay = false,
  leaving = false,
}: {
  overlay?: boolean;
  leaving?: boolean;
}) {
  const appearance = useWorkspaceAppearance();
  const {
    applications,
    priorities,
    move,
    remove,
    trackerOrder,
    reorder,
    loadExample,
    storageNotice,
    companies: accountCompanies = [],
    cloud,
    pending,
    loading,
    retrySync,
  } = useWorkspace();
  const guestCatalogue = useSavedCatalogue(
    applications.map((a) => a.jobId),
    !cloud,
  );
  const catalogue = mergeCompanies(
    examples,
    guestCatalogue.companies,
    accountCompanies,
  ).flatMap((company) => company.jobs.map((job) => ({ company, job })));
  const [query, setQuery] = useState(""),
    [stage, setStage] = useState<ApplicationStage | "all">("all"),
    [attention, setAttention] = useState(false),
    [view, setView] = useState<"list" | "board">(() => {
      try {
        return localStorage.getItem("ezjobs.tracker-view") === "board"
          ? "board"
          : "list";
      } catch {
        return "list";
      }
    });
  const [selected, setSelected] = useState(() =>
    new URLSearchParams(location.search).get("role"),
  );
  useEffect(() => {
    const sync = () =>
      setSelected(new URLSearchParams(location.search).get("role"));
    window.addEventListener("popstate", sync);
    return () => window.removeEventListener("popstate", sync);
  }, []);
  useEffect(() => {
    if (new URLSearchParams(location.search).get("example") === "1") {
      loadExample();
      history.replaceState(null, "", "/tracker");
    }
  }, []);
  const rows = useMemo(
    () =>
      applyTrackerOrder(
        applications
          .flatMap((record) => {
            const role = catalogue.find((r) => r.job.id === record.jobId);
            return role ? [{ ...role, record }] : [];
          })
          .sort(
            (a, b) =>
              priorityRank[priorityFor(a.job.id, priorities)] -
                priorityRank[priorityFor(b.job.id, priorities)] ||
              b.record.updatedAt.localeCompare(a.record.updatedAt),
          ),
        (row) => row.job.id,
        trackerOrder,
      ),
    [
      applications,
      priorities,
      trackerOrder,
      accountCompanies,
      guestCatalogue.companies,
    ],
  );
  const visible = rows.filter(
    (r) =>
      (stage === "all" || r.record.stage === stage) &&
      (!attention || needsAttention(r.record)) &&
      `${r.company.name} ${r.job.title} ${r.record.nextStep}`
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  const active = rows.find((r) => r.job.id === selected);
  const [removing, setRemoving] = useState<string | null>(null),
    [announcement, setAnnouncement] = useState(""),
    [drag, setDrag] = useState<{
      id: string;
      over: string | null;
      place: "before" | "after";
    } | null>(null);
  const dragRef = useRef(drag);
  dragRef.current = drag;
  const focusLater = (selector: string) =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(selector)?.focus(),
    );
  function placeRole(id: string, target: string, place: "before" | "after") {
    const next = moveInOrder(
      rows.map((r) => r.job.id),
      id,
      target,
      place,
    );
    if (next.every((jobId, i) => jobId === rows[i].job.id)) return;
    reorder(next);
    const role = rows.find((r) => r.job.id === id)!;
    setAnnouncement(
      `${role.job.title} moved to position ${next.indexOf(id) + 1} of ${next.length}`,
    );
    focusLater(`[data-handle="${CSS.escape(id)}"]`);
  }
  function startDrag(event: React.PointerEvent, id: string) {
    if (event.button !== 0) return;
    event.preventDefault();
    setDrag({ id, over: null, place: "before" });
    const track = (e: PointerEvent) => {
      const row = (
        document.elementFromPoint(e.clientX, e.clientY) as HTMLElement | null
      )?.closest<HTMLElement>("tr[data-job]");
      if (!row?.dataset.job) return;
      const box = row.getBoundingClientRect();
      const place = e.clientY < box.top + box.height / 2 ? "before" : "after";
      setDrag((d) => d && { ...d, over: row.dataset.job!, place });
    };
    const finish = (commit: boolean) => () => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape);
      const d = dragRef.current;
      setDrag(null);
      if (commit && d?.over && d.over !== d.id)
        placeRole(d.id, d.over, d.place);
    };
    const drop = finish(true),
      cancel = finish(false),
      escape = (e: KeyboardEvent) => e.key === "Escape" && cancel();
    window.addEventListener("pointermove", track);
    window.addEventListener("pointerup", drop);
    window.addEventListener("pointercancel", cancel);
    window.addEventListener("keydown", escape);
  }
  function confirmRemove(id: string) {
    const index = visible.findIndex((r) => r.job.id === id);
    const role = visible[index];
    const neighbour = visible[index + 1] ?? visible[index - 1];
    remove(id);
    setRemoving(null);
    setAnnouncement(
      `${role.job.title} removed from your tracker. It stays saved as Interested.`,
    );
    focusLater(
      neighbour
        ? `[data-remove="${CSS.escape(neighbour.job.id)}"]`
        : ".tracker-search input",
    );
  }
  const removeControls = (id: string, title: string) =>
    removing === id ? (
      <span
        className="tracker-remove-confirm"
        role="group"
        aria-label={`Remove ${title}?`}
      >
        <span>Remove from tracker?</span>
        <button
          className="tracker-remove-yes"
          onClick={() => confirmRemove(id)}
          autoFocus
        >
          Remove
        </button>
        <button
          onClick={() => {
            setRemoving(null);
            focusLater(`[data-remove="${CSS.escape(id)}"]`);
          }}
        >
          Keep
        </button>
      </span>
    ) : (
      <button
        className="tracker-remove-button"
        data-remove={id}
        aria-label={`Remove ${title} from tracker`}
        onClick={() => setRemoving(id)}
      >
        Remove
      </button>
    );
  const select = (id: string | null) => {
    setSelected(id);
    history.replaceState(null, "", id ? `/tracker?role=${id}` : "/tracker");
  };
  function exportCsv() {
    const cell = (value: string) =>
      `"${/^[=+@\-]/.test(value) ? "'" : ""}${value.replaceAll('"', '""')}"`;
    const text = [
      [
        "Company",
        "Role",
        "Priority",
        "Stage",
        "Next step",
        "Follow-up",
        "Notes",
      ],
      ...visible.map((r) => [
        r.company.name,
        r.job.title,
        priorityLabel(priorityFor(r.job.id, priorities)),
        r.record.stage,
        r.record.nextStep,
        r.record.followUp,
        r.record.notes,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/csv;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = "ezjobs-applications.csv";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return (
    <ThemeProvider theme={appearance.theme}>
      <div
        className={`tracker-page workspace-playful ${overlay ? "tracker-overlay" : ""}`}
        data-leaving={leaving || undefined}
        data-palette={appearance.paletteId}
        style={appearance.style}
      >
        <header className="product-page-header">
          <Brand />
          <WorkspaceNav current="tracker" />
          <div className="product-header-end">
            <WorkspaceColourPicker
              value={appearance.paletteId}
              onChange={appearance.choosePalette}
            />
            <SoundToggle />
            <Button
              component={AppLink}
              href="/map"
              variant="outlined"
              className="tracker-find-roles"
            >
              Find roles
            </Button>
            <span className="prototype-label">
              {cloud
                ? pending
                  ? "Syncing changes..."
                  : "Account workspace"
                : "Guest · Browser-local"}
            </span>
            <AppLink href="/login" className="profile-link">
              Account
            </AppLink>
          </div>
        </header>
        <main className="tracker-main">
          <h1 className="sr-only">Application tracker</h1>
          {(storageNotice || loading) && (
            <div className="workspace-sync-notice">
              <p role={storageNotice ? "alert" : "status"}>
                {loading ? "Loading your applications..." : storageNotice}
              </p>
              {retrySync && !loading && (
                <Button onClick={retrySync}>Retry sync</Button>
              )}
            </div>
          )}
          <div
            className="tracker-stage-overview"
            aria-label="Application stage overview"
          >
            {stages.map((s) => (
              <button
                key={s}
                aria-pressed={stage === s}
                data-stage={s}
                onClick={() =>
                  setStage((current) => (current === s ? "all" : s))
                }
              >
                <span className="stage-dot" />
                <span>{s}</span>
                <strong>
                  {rows.filter((r) => r.record.stage === s).length}
                </strong>
              </button>
            ))}
          </div>
          <section
            className="tracker-workbench material"
            aria-label="Prioritised application tracker"
          >
            <div className="tracker-toolbar">
              <div
                className="tracker-view-buttons"
                role="group"
                aria-label="Tracker view"
              >
                {(["list", "board"] as const).map((mode) => (
                  <button
                    key={mode}
                    aria-pressed={view === mode}
                    onClick={() => {
                      setView(mode);
                      try {
                        localStorage.setItem("ezjobs.tracker-view", mode);
                      } catch {}
                    }}
                  >
                    {mode === "list" ? (
                      <List size={15} />
                    ) : (
                      <LayoutGrid size={15} />
                    )}{" "}
                    {mode === "list" ? "List" : "Board"}
                  </button>
                ))}
              </div>
              <label className="tracker-search">
                <Search size={16} />
                <input
                  aria-label="Search tracked roles"
                  placeholder="Company, role or next step"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </label>
              <button
                className="attention-filter"
                aria-pressed={attention}
                onClick={() => setAttention((v) => !v)}
              >
                Needs attention{" "}
                <span>
                  {rows.filter((r) => needsAttention(r.record)).length}
                </span>
              </button>
              <Select
                size="small"
                value={stage}
                inputProps={{ "aria-label": "Filter tracker stage" }}
                onChange={(e) =>
                  setStage(e.target.value as ApplicationStage | "all")
                }
              >
                <MenuItem value="all">All stages</MenuItem>
                {stages.map((s) => (
                  <MenuItem key={s} value={s}>
                    {s}
                  </MenuItem>
                ))}
              </Select>
              <button
                className="export-tracker"
                disabled={!visible.length}
                onClick={exportCsv}
              >
                <FileText size={15} />
                Export CSV
              </button>
            </div>
            {!rows.length ? (
              <div className="tracker-empty">
                <div>
                  <Star size={28} />
                </div>
                <h2>Your next chapter starts on the map.</h2>
                <p>
                  Choose Top pick or Prioritise for application on a role. It
                  will appear here, ready to plan, apply and follow up.
                </p>
                <Button
                  component={AppLink}
                  href="/map?view=jobs"
                  variant="contained"
                >
                  Discover London roles
                </Button>
                <button
                  className="example-tracker-button"
                  onClick={loadExample}
                  disabled={!!cloud || loading}
                >
                  Preview with example applications
                </button>
              </div>
            ) : !visible.length ? (
              <div className="tracker-empty">
                <h2>No roles in this view.</h2>
                <p>Try another stage or remove your filters.</p>
                <Button
                  onClick={() => {
                    setStage("all");
                    setAttention(false);
                    setQuery("");
                  }}
                >
                  Show all applications
                </Button>
              </div>
            ) : view === "list" ? (
              <div className="tracker-table-scroll">
                <table className="tracker-table">
                  <thead>
                    <tr>
                      <th className="tracker-order-cell">
                        <span className="sr-only">Order</span>
                      </th>
                      <th>Role & company</th>
                      <th>Priority</th>
                      <th>Application stage</th>
                      <th>Next step</th>
                      <th>Follow-up</th>
                      <th>
                        <span className="sr-only">Open role</span>
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {visible.map(({ record, company, job }, index) => (
                      <tr
                        key={job.id}
                        data-job={job.id}
                        className={
                          drag?.id === job.id
                            ? "dragging"
                            : drag?.over === job.id
                              ? `drop-${drag.place}`
                              : undefined
                        }
                      >
                        <td className="tracker-order-cell">
                          <button
                            className="tracker-drag-handle"
                            data-handle={job.id}
                            aria-label={`Reorder ${job.title}, position ${index + 1} of ${visible.length}. Drag, or use the up and down arrow keys`}
                            onPointerDown={(e) => startDrag(e, job.id)}
                            onKeyDown={(e) => {
                              if (e.key === "ArrowUp" && index > 0) {
                                e.preventDefault();
                                placeRole(
                                  job.id,
                                  visible[index - 1].job.id,
                                  "before",
                                );
                              } else if (
                                e.key === "ArrowDown" &&
                                index < visible.length - 1
                              ) {
                                e.preventDefault();
                                placeRole(
                                  job.id,
                                  visible[index + 1].job.id,
                                  "after",
                                );
                              }
                            }}
                          >
                            <GripVertical size={16} />
                          </button>
                        </td>
                        <td>
                          <button
                            className="tracked-role"
                            onClick={() => select(job.id)}
                          >
                            <BrandMark company={company} small />
                            <span>
                              <strong>{job.title}</strong>
                              <small>
                                {company.name} · {company.area}
                              </small>
                            </span>
                          </button>
                        </td>
                        <td>
                          <span
                            className={`tracker-priority priority-${priorityFor(job.id, priorities)}`}
                          >
                            <Star size={12} />
                            {priorityLabel(priorityFor(job.id, priorities))}
                          </span>
                        </td>
                        <td>
                          <Select
                            className="stage-select"
                            size="small"
                            value={record.stage}
                            inputProps={{
                              "aria-label": `Stage for ${job.title}`,
                            }}
                            onChange={(e) =>
                              move(job.id, e.target.value as ApplicationStage)
                            }
                          >
                            {stages.map((s) => (
                              <MenuItem key={s} value={s}>
                                {s}
                              </MenuItem>
                            ))}
                          </Select>
                        </td>
                        <td>
                          <button
                            className="next-step-cell"
                            onClick={() => select(job.id)}
                          >
                            {record.nextStep || "Add your next step"}
                          </button>
                        </td>
                        <td>
                          {record.followUp ? (
                            record.followUp.split("-").reverse().join("/")
                          ) : (
                            <span className="quiet-label">Not set</span>
                          )}
                        </td>
                        <td>
                          <span className="tracker-row-actions">
                            <button
                              className="open-workspace-button"
                              onClick={() => select(job.id)}
                            >
                              Open role
                            </button>
                            {removeControls(job.id, job.title)}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="tracker-board" aria-label="Application board">
                {stages.map((s) => (
                  <section
                    key={s}
                    className="tracker-board-column"
                    data-stage={s}
                  >
                    <header>
                      <Circle size={9} fill="currentColor" />
                      <h2>{s}</h2>
                      <span>
                        {visible.filter((r) => r.record.stage === s).length}
                      </span>
                    </header>
                    <p>{stageHints[s]}</p>
                    {visible
                      .filter((r) => r.record.stage === s)
                      .map(({ company, job, record }) => (
                        <article key={job.id} className="tracker-board-card">
                          <div>
                            <BrandMark company={company} small />
                            <span>{company.name}</span>
                          </div>
                          <button onClick={() => select(job.id)}>
                            <h3>{job.title}</h3>
                          </button>
                          <p>{record.nextStep || "Add your next step"}</p>
                          <Select
                            size="small"
                            value={record.stage}
                            inputProps={{
                              "aria-label": `Stage for ${job.title}`,
                            }}
                            onChange={(e) =>
                              move(job.id, e.target.value as ApplicationStage)
                            }
                          >
                            {stages.map((s) => (
                              <MenuItem key={s} value={s}>
                                {s}
                              </MenuItem>
                            ))}
                          </Select>
                          {removeControls(job.id, job.title)}
                        </article>
                      ))}
                  </section>
                ))}
              </div>
            )}
            <footer className="tracker-footer">
              <span>
                {visible.length} of {rows.length} applications
              </span>
              <span>
                {view === "list" && visible.length > 1
                  ? "Drag a row by its handle, or focus the handle and use the arrow keys, to set your order. "
                  : ""}
                Opening a posting never marks it as applied.
              </span>
            </footer>
            <p className="sr-only" role="status">
              {announcement}
            </p>
          </section>
          <p className="tracker-prototype-note">
            {cloud
              ? "Your application plans are saved to your account. Employer visits never mark a role as applied."
              : "Guest workspace. Your applications and notes stay in this browser. Sign in to import live roles to your account."}
          </p>
        </main>
        {active && (
          <JobDetail
            key={active.job.id}
            company={active.company}
            job={active.job}
            open
            onClose={() => select(null)}
            workspace
          />
        )}
        {selected && !active && (
          <div className="missing-role-notice" role="status">
            This role is not in your tracker.{" "}
            <button onClick={() => navigate("/map?view=jobs")}>
              Find it on the map
            </button>
          </div>
        )}
      </div>
    </ThemeProvider>
  );
}
