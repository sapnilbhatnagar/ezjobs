import { useEffect, useMemo, useState } from "react";
import { Button, MenuItem, Select, ThemeProvider } from "@mui/material";
import { Circle, FileText, LayoutGrid, List, Search, Star } from "lucide-react";
import { companies as examples } from "../data/companies";
import { useWorkspace } from "../lib/Workspace";
import { AppLink, navigate } from "../lib/navigation";
import {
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
export default function Tracker() {
  const appearance = useWorkspaceAppearance();
  const {
    applications,
    priorities,
    move,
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
    [applications, priorities, accountCompanies, guestCatalogue.companies],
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
        className="tracker-page workspace-playful"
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
                    {visible.map(({ record, company, job }) => (
                      <tr key={job.id} data-job={job.id}>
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
                          <button
                            className="open-workspace-button"
                            onClick={() => select(job.id)}
                          >
                            Open role
                          </button>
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
              <span>Opening a posting never marks it as applied.</span>
            </footer>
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
