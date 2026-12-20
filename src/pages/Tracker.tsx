import "../joblist.css";
import "../stage.css";
import { useEffect, useMemo, useRef, useState } from "react";
import { Button, MenuItem, Select, ThemeProvider } from "@mui/material";
import {
  CalendarDays,
  Circle,
  FileText,
  GripVertical,
  LayoutGrid,
  List,
  Map as MapIcon,
  Search,
  Star,
} from "lucide-react";
import { companies as examples, exampleJobIds } from "../data/companies";
import { useWorkspace } from "../lib/Workspace";
import { useWorkspaceStage, type TrackerView } from "../lib/WorkspaceStage";
import { AppLink, navigate } from "../lib/navigation";
import {
  applyTrackerOrder,
  daysInStage,
  dueLabel,
  followUpCalendar,
  localDay,
  moveInOrder,
  needsAttention,
  stages,
  stageHints,
  weeklyMomentum,
  type ApplicationStage,
} from "../lib/tracker";
import { priorityFor, priorityLabel, priorityRank } from "../lib/shortlist";
import { useSavedCatalogue, mergeCompanies } from "../lib/useCatalogue";
import { canMapJob } from "../lib/catalogueTypes";
import { useInteractionSound } from "../lib/useInteractionSound";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import ProductControls from "../components/ProductControls";
import { installHoverGlow } from "../lib/hoverGlow";
import Spinner from "../components/Spinner";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import JobDetail from "../components/JobDetail";

type Sort = "order" | "followup" | "updated" | "stage" | "company";
const sorts: [Sort, string][] = [
  ["order", "Your order"],
  ["followup", "Follow-up date"],
  ["updated", "Recently updated"],
  ["stage", "Stage"],
  ["company", "Company"],
];
const views: [TrackerView, string, typeof List][] = [
  ["list", "List", List],
  ["board", "Board", LayoutGrid],
  ["map", "Map", MapIcon],
];
const PAGE_SIZE = 40;
const COLUMN_SIZE = 10;

function download(name: string, type: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const link = document.createElement("a");
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function Tracker() {
  useEffect(installHoverGlow, []);
  const appearance = useWorkspaceAppearance();
  const sound = useInteractionSound();
  const stageBridge = useWorkspaceStage();
  const {
    applications,
    priorities,
    move,
    remove,
    trackerOrder,
    reorder,
    loadExample,
    storageNotice,
    companies: accountCompanies,
    cloud,
    pending,
    loading,
    retrySync,
  } = useWorkspace();
  const guestIds = useMemo(() => cloud ? [] : applications.map((a) => a.jobId), [applications, cloud]);
  const preview = !cloud && guestIds.length > 0 && guestIds.every(id => exampleJobIds.has(id));
  const guestCatalogue = useSavedCatalogue(guestIds, !cloud);
  const catalogue = useMemo(
    () =>
      new Map(mergeCompanies(examples, guestCatalogue.companies, accountCompanies ?? []).flatMap(
        (company) => company.jobs.map((job) => [job.id, { company, job }] as const),
      )),
    [guestCatalogue.companies, accountCompanies],
  );
  const [query, setQuery] = useState(""),
    [stage, setStage] = useState<ApplicationStage | "all">("all"),
    [action, setAction] = useState<"attention" | "due" | null>(null),
    [limit, setLimit] = useState(PAGE_SIZE),
    [columns, setColumns] = useState<Partial<Record<ApplicationStage, number>>>({}),
    [sort, setSort] = useState<Sort>("order");
  const view = stageBridge.trackerView;
  const setView = (next: TrackerView) => {
    if (next === view) return;
    setRemoving(null);
    sound.play("toggle");
    stageBridge.setTrackerView(next);
    focusLater('.tracker-view-buttons button[aria-pressed="true"]');
  };
  const [selected, setSelected] = useState(() =>
    new URLSearchParams(location.search).get("role"),
  );
  const [focusedCompany, setFocusedCompany] = useState<string | null>(null);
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
  const ordered = useMemo(
    () =>
      applyTrackerOrder(
        applications
          .flatMap((record) => {
            const role = catalogue.get(record.jobId);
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
    [applications, priorities, trackerOrder, catalogue],
  );
  const rows = useMemo(() => {
    if (sort === "order") return ordered;
    const list = [...ordered];
    if (sort === "followup")
      list.sort(
        (a, b) =>
          (a.record.followUp || "9999").localeCompare(b.record.followUp || "9999"),
      );
    if (sort === "updated")
      list.sort((a, b) => b.record.updatedAt.localeCompare(a.record.updatedAt));
    if (sort === "stage")
      list.sort(
        (a, b) => stages.indexOf(b.record.stage) - stages.indexOf(a.record.stage),
      );
    if (sort === "company")
      list.sort((a, b) => a.company.name.localeCompare(b.company.name));
    return list;
  }, [ordered, sort]);
  const needle = query.trim().toLowerCase();
  const today = localDay();
  const visible = useMemo(() => rows.filter(
    (r) =>
      (stage === "all" || r.record.stage === stage) &&
      (action !== "attention" || needsAttention(r.record, today)) &&
      (action !== "due" || (r.record.stage !== "Closed" && !!r.record.followUp && r.record.followUp <= today)) &&
      (!needle ||
        `${r.company.name} ${r.job.title} ${r.record.nextStep} ${r.record.notes} ${r.company.area} ${r.job.posting?.location ?? ""}`
          .toLowerCase()
          .includes(needle)),
  ), [rows, stage, action, today, needle]);
  const active = rows.find((r) => r.job.id === selected);
  const momentum = useMemo(() => weeklyMomentum(rows.map(r => r.record)), [rows, today]);
  const canReorder = sort === "order";
  const [removing, setRemoving] = useState<string | null>(null),
    [announcement, setAnnouncement] = useState(""),
    [drag, setDrag] = useState<{
      id: string;
      over: string | null;
      place: "before" | "after";
    } | null>(null),
    [boardDrag, setBoardDrag] = useState<{
      id: string;
      title: string;
      over: ApplicationStage | null;
      x: number;
      y: number;
    } | null>(null);
  const dragRef = useRef(drag);
  const ghost = useRef<HTMLDivElement>(null);
  dragRef.current = drag;
  const focusLater = (selector: string) =>
    requestAnimationFrame(() =>
      document.querySelector<HTMLElement>(selector)?.focus(),
    );
  function placeRole(id: string, target: string, place: "before" | "after") {
    const next = moveInOrder(
      ordered.map((r) => r.job.id),
      id,
      target,
      place,
    );
    if (next.every((jobId, i) => jobId === ordered[i].job.id)) return;
    reorder(next);
    const role = ordered.find((r) => r.job.id === id)!;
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
      const target = row?.dataset.job;
      if (!row || !target) {
        setDrag(d => d?.over ? { ...d, over: null } : d);
        return;
      }
      const box = row.getBoundingClientRect();
      const place = e.clientY < box.top + box.height / 2 ? "before" : "after";
      setDrag((d) => !d || (d.over === target && d.place === place) ? d : { ...d, over: target, place });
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
  /** Board cards travel between stages by pointer; the stage menu on each card stays the
   *  keyboard and screen reader route. A short movement threshold keeps clicks as clicks. */
  function startBoardDrag(event: React.PointerEvent, id: string, title: string) {
    if (event.button !== 0 || (event.target as HTMLElement).closest("button,select,input,[role=combobox],a"))
      return;
    const origin = { x: event.clientX, y: event.clientY };
    let started = false;
    // The drop target lives in the gesture, not in React state, so a quick flick still lands.
    let over: ApplicationStage | null = null;
    const columnAt = (x: number, y: number) =>
      ((
        document.elementFromPoint(x, y) as HTMLElement | null
      )?.closest<HTMLElement>(".tracker-board-column[data-stage]")?.dataset.stage as
        | ApplicationStage
        | undefined) ?? null;
    const track = (e: PointerEvent) => {
      if (!started && Math.hypot(e.clientX - origin.x, e.clientY - origin.y) < 6) return;
      e.preventDefault();
      const target = columnAt(e.clientX, e.clientY);
      if (!started || target !== over) {
        if (!started) window.getSelection()?.removeAllRanges();
        started = true;
        over = target;
        setBoardDrag({ id, title, over, x: e.clientX, y: e.clientY });
      }
      // Follow the pointer without rebuilding the board on every pixel.
      if (ghost.current) ghost.current.style.translate = `${e.clientX}px ${e.clientY}px`;
    };
    const finish = (commit: boolean) => (e?: Event) => {
      window.removeEventListener("pointermove", track);
      window.removeEventListener("pointerup", drop);
      window.removeEventListener("pointercancel", cancel);
      window.removeEventListener("keydown", escape);
      setBoardDrag(null);
      if (commit && started && e instanceof PointerEvent) over = columnAt(e.clientX, e.clientY);
      if (commit && started && over) {
        const record = applications.find((r) => r.jobId === id);
        if (record && record.stage !== over) {
          move(id, over);
          setAnnouncement(`${title} moved to ${over}`);
        }
      }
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
        : ".tracker-search input, .tracker-empty a",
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
    history.replaceState(null, "", id ? `/tracker?role=${encodeURIComponent(id)}` : "/tracker");
  };
  // A pin chosen on the map beneath opens that company's plan, or lists its roles first.
  useEffect(() => {
    stageBridge.openCompany.current = (companyId) => {
      const matches = (r: typeof rows[number]) => r.company.id === companyId && canMapJob(r.company, r.job);
      // Map pins represent all tracked roles. Reveal the selected employer if a list filter hid it.
      const filtered = visible.some(matches);
      const source = filtered ? visible : rows;
      const roles = source.filter(matches);
      if (!roles.length) return;
      if (!filtered) clearFilters();
      const index = source.indexOf(roles[0]);
      if (index >= limit) setLimit(index + PAGE_SIZE);
      setFocusedCompany(companyId);
      sound.play("company");
      if (roles.length === 1) select(roles[0].job.id);
      else
        requestAnimationFrame(() =>
          document
            .querySelector(`[data-map-company="${CSS.escape(companyId)}"]`)
            ?.scrollIntoView({ block: "nearest" }),
        );
    };
    return () => {
      stageBridge.openCompany.current = null;
    };
  });
  function exportCsv() {
    const cell = (value: string) =>
      `"${/^[=+@\-]/.test(value) ? "'" : ""}${value.replaceAll('"', '""')}"`;
    const text = [
      ["Company", "Role", "Priority", "Stage", "Days in stage", "Next step", "Follow-up", "Notes"],
      ...visible.map((r) => [
        r.company.name,
        r.job.title,
        priorityLabel(priorityFor(r.job.id, priorities)),
        r.record.stage,
        String(daysInStage(r.record)),
        r.record.nextStep,
        r.record.followUp,
        r.record.notes,
      ]),
    ]
      .map((row) => row.map(cell).join(","))
      .join("\r\n");
    download("ezjobs-applications.csv", "text/csv;charset=utf-8", text);
  }
  const hasFollowUp = visible.some(({ record }) => record.stage !== "Closed" && /^\d{4}-\d{2}-\d{2}$/.test(record.followUp));
  function exportCalendar() {
    const calendar = followUpCalendar(visible.map(({ job, company, record }) =>
      ({ title: job.title, company: company.name, record, url: job.posting?.url })));
    if (calendar) download("ezjobs-follow-ups.ics", "text/calendar;charset=utf-8", calendar);
  }
  const due = (followUp: string) => {
    const d = dueLabel(followUp, today);
    return d ? (
      <span className={`due-label due-${d.tone}`} title={followUp.split("-").reverse().join("/")}>
        {d.label}
      </span>
    ) : (
      <span className="quiet-label">Not set</span>
    );
  };
  const stageCounts = stages.map((s) => ({
    stage: s,
    count: rows.filter((r) => r.record.stage === s).length,
  }));
  const employerCount = new Set(rows.map(({ company }) => company.canonicalId ?? company.id)).size;
  const clearFilters = () => {
    setStage("all");
    setAction(null);
    setQuery("");
  };
  const showMore = visible.length > limit && (
    <button className="tracker-more" onClick={() => setLimit(limit + PAGE_SIZE)}>
      Show {Math.min(PAGE_SIZE, visible.length - limit)} more
    </button>
  );
  const opening = loading || (!cloud && guestCatalogue.loading);
  const notice = storageNotice || (!cloud && guestCatalogue.error);
  const blocked = !rows.length && (opening || (cloud && !!notice) || applications.length > 0);
  const status = opening || notice || blocked ? (
    <div className="workspace-sync-notice">
      <p role={opening ? "status" : "alert"}>
        {opening ? <><Spinner size={16} /> Loading your applications</> :
          notice || "Your tracked roles could not be loaded. Reload to try again."}
      </p>
      {!opening && (retrySync ? (
        <Button onClick={retrySync}>Retry sync</Button>
      ) : guestCatalogue.error ? (
        <Button onClick={guestCatalogue.retry}>Retry</Button>
      ) : blocked && <Button onClick={() => location.reload()}>Reload</Button>)}
    </div>
  ) : null;
  const viewSwitch = (
    <div className="tracker-view-buttons" role="group" aria-label="Tracker view">
      {views.map(([mode, label, Icon]) => (
          <button key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}>
            <Icon size={15} /> {label}
          </button>
        ))}
    </div>
  );
  return (
    <ThemeProvider theme={appearance.theme}>
      <div
        className={`jl tracker-page workspace-playful ${view === "map" ? "tracker-overlay tracker-view-map" : ""}`}
        data-palette={appearance.paletteId}
        style={appearance.style}
      >
        <header className="jl-top">
          <div className="product-brand"><Brand /></div>
          {cloud && pending && <span className="sr-only" role="status">Syncing changes...</span>}
          <ProductControls current="tracker" palette={appearance.paletteId} onPalette={appearance.choosePalette} />
        </header>
        {view === "map" ? (
          <main className="tracker-map-main">
            <h1 className="sr-only">Your applications on the map</h1>
            <aside className="tracker-map-panel" aria-label="Your applications">
              <header>
                <div>
                  <strong>Your applications</strong>
                  {!blocked && <span>
                    {rows.length} {rows.length === 1 ? "role" : "roles"} at{" "}
                    {employerCount} {employerCount === 1 ? "employer" : "employers"}
                  </span>}
                </div>
                {viewSwitch}
              </header>
              {status}
              {!!rows.length && <>
                <div className="tracker-map-stages" role="group" aria-label="Filter by stage">
                  <button aria-pressed={stage === "all"} onClick={() => setStage("all")}>
                    All <span>{rows.length}</span>
                  </button>
                  {stageCounts
                    .filter((s) => s.count || s.stage === stage)
                    .map((s) => (
                      <button
                        key={s.stage}
                        data-stage={s.stage}
                        aria-pressed={stage === s.stage}
                        onClick={() => setStage((c) => (c === s.stage ? "all" : s.stage))}
                      >
                        <i className="stage-dot" />
                        {s.stage} <span>{s.count}</span>
                      </button>
                    ))}
                  {action && (
                    <button aria-pressed="true" onClick={() => setAction(null)}>
                      {action === "due" ? "Follow-ups due" : "Needs attention"} · Clear
                    </button>
                  )}
                </div>
                <label className="tracker-search">
                  <Search size={16} />
                  <input
                    aria-label="Search tracked roles"
                    placeholder="Company, role, notes or area"
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                  />
                </label>
              </>}
              {!!visible.length && <ol className="tracker-map-list">
                {visible.slice(0, limit).map(({ company, job, record }) => {
                  const mapped = canMapJob(company, job);
                  const Card = mapped ? "button" : "div";
                  return (
                    <li
                      key={job.id}
                      data-map-company={mapped ? company.id : undefined}
                      className={mapped && focusedCompany === company.id ? "focused" : undefined}
                    >
                      <Card
                        className="tracker-map-card"
                        onClick={mapped ? () => {
                          setFocusedCompany(company.id);
                          stageBridge.focusCompany(company.id);
                          sound.play("select");
                        } : undefined}
                        aria-label={mapped ? `Show ${job.title} at ${company.name} on the map` : undefined}
                      >
                        <BrandMark company={company} small />
                        <span>
                          <strong>{job.title}</strong>
                          <small>
                            {company.name} · {job.posting?.location || company.area}
                          </small>
                          <span className="tracker-map-meta">
                            <span className="stage-chip" data-stage={record.stage}>
                              <i className="stage-dot" />
                              {record.stage}
                            </span>
                            {record.followUp && due(record.followUp)}
                            {!mapped && <small>No city pin</small>}
                          </span>
                        </span>
                      </Card>
                      <button className="tracker-map-open" aria-label={`Open plan for ${job.title} at ${company.name}`} onClick={() => select(job.id)}>
                        Open plan
                      </button>
                    </li>
                  );
                })}
                {showMore && <li>{showMore}</li>}
              </ol>}
              {!rows.length && !blocked && (
                <div className="tracker-empty compact">
                  <h2>Nothing tracked yet.</h2>
                  <p>Choose Top pick on a role to start a plan. Only roles with a mapped location have pins.</p>
                  <Button component={AppLink} href="/" variant="contained">
                    Discover roles
                  </Button>
                </div>
              )}
              {!!rows.length && !visible.length && (
                <div className="tracker-empty compact" role="status">
                  <h2>No matching roles</h2>
                  <Button onClick={clearFilters}>Clear filters</Button>
                </div>
              )}
              {!!visible.length && <p className="tracker-map-hint">
                {visible.some(({ company, job }) => canMapJob(company, job))
                  ? "Select a pin to see tracked roles. City locations are approximate."
                  : "These roles have no city pins. Open a plan to see the employer’s location details."}
              </p>}
            </aside>
          </main>
        ) : (
          <main className="tracker-main">
            <div className="tracker-heading">
              <div>
                <span>{cloud ? "Your workspace" : preview ? "Example applications · Guest workspace" : "Guest workspace"}</span>
                <h1>Application tracker</h1>
              </div>
              {!!rows.length && <AppLink href="/">Browse jobs</AppLink>}
            </div>
            {status}
            {!!rows.length && view === "list" && <div
              className="tracker-stage-overview"
              aria-label="Application stage overview"
            >
              {stageCounts.map(({ stage: s, count }) => (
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
                  <strong>{count}</strong>
                  <i
                    className="stage-share"
                    aria-hidden="true"
                    style={{ width: `${rows.length ? (count / rows.length) * 100 : 0}%` }}
                  />
                </button>
              ))}
            </div>}
            {rows.length > 0 && (
              <section className="tracker-momentum" aria-label="Your week">
                <span className="momentum-title">Your week</span>
                <span>
                  <strong>{momentum.appliedThisWeek}</strong> applied
                  {momentum.appliedLastWeek > 0 && (
                    <small> ({momentum.appliedLastWeek} the week before)</small>
                  )}
                </span>
                <span>
                  <strong>{momentum.interviewing}</strong> interviewing
                </span>
                {momentum.offers > 0 && (
                  <span>
                    <strong>{momentum.offers}</strong> {momentum.offers === 1 ? "offer" : "offers"}
                  </span>
                )}
                <button
                  className={momentum.dueNow ? "has-due" : undefined}
                  aria-pressed={action === "due"}
                  onClick={() => {
                    clearFilters();
                    if (action !== "due") setAction("due");
                  }}
                  disabled={!momentum.dueNow && action !== "due"}
                >
                  <strong>{momentum.dueNow}</strong> {momentum.dueNow === 1 ? "follow-up" : "follow-ups"} due
                </button>
                <span className="momentum-days" aria-label={`Active on ${momentum.activeDays} of the last 7 days`}>
                  {Array.from({ length: 7 }, (_, i) => (
                    <i key={i} className={i < momentum.activeDays ? "on" : undefined} />
                  ))}
                  <small>{momentum.activeDays} of 7 days active</small>
                </span>
              </section>
            )}
            <section
              className="tracker-workbench material"
              aria-label="Prioritised application tracker"
            >
              <div className="tracker-toolbar">
                {viewSwitch}
                {!!rows.length && <>
                  <label className="tracker-search">
                    <Search size={16} />
                    <input
                      aria-label="Search tracked roles"
                      placeholder="Company, role, notes or area"
                      value={query}
                      onChange={(e) => setQuery(e.target.value)}
                    />
                  </label>
                  <button
                    className="attention-filter"
                    aria-pressed={action === "attention"}
                    onClick={() => setAction(action === "attention" ? null : "attention")}
                  >
                    Needs attention{" "}
                    <span>
                      {rows.filter((r) => needsAttention(r.record, today)).length}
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
                  {view === "list" && (
                    <Select
                      size="small"
                      value={sort}
                      inputProps={{ "aria-label": "Sort tracked roles" }}
                      onChange={(e) => setSort(e.target.value as Sort)}
                    >
                      {sorts.map(([value, label]) => (
                        <MenuItem key={value} value={value}>
                          {label}
                        </MenuItem>
                      ))}
                    </Select>
                  )}
                  <span className="tracker-exports">
                    <button
                      className="export-tracker"
                      disabled={!hasFollowUp}
                      title={hasFollowUp ? "Download follow-up dates for your calendar" : "Set a follow-up date on a role first"}
                      onClick={exportCalendar}
                    >
                      <CalendarDays size={15} />
                      Add to calendar
                    </button>
                    <button
                      className="export-tracker"
                      disabled={!visible.length}
                      onClick={exportCsv}
                    >
                      <FileText size={15} />
                      Export CSV
                    </button>
                  </span>
                </>}
              </div>
              {blocked ? null : !rows.length ? (
                <div className="tracker-empty">
                  <div>
                    <Star size={28} />
                  </div>
                  <h2>Track your first application</h2>
                  <p>
                    Choose <strong>Top pick</strong> on a job to start a plan here.
                    Keep notes, set a follow-up date and record each stage.
                  </p>
                  <Button
                    component={AppLink}
                    href="/"
                    variant="contained"
                  >
                    Browse jobs
                  </Button>
                  {!cloud && <button
                    className="example-tracker-button"
                    onClick={loadExample}
                    disabled={loading}
                  >
                    Preview with example applications
                  </button>}
                </div>
              ) : !visible.length ? (
                <div className="tracker-empty">
                  <h2>No roles in this view.</h2>
                  <p>Try another stage or remove your filters.</p>
                  <Button onClick={clearFilters}>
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
                      {visible.slice(0, limit).map(({ record, company, job }, index) => {
                        const days = daysInStage(record);
                        return (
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
                              {canReorder ? (
                                <button
                                  className="tracker-drag-handle"
                                  data-handle={job.id}
                                  aria-label={`Reorder ${job.title}, position ${index + 1} of ${visible.length}. Drag, or use the up and down arrow keys`}
                                  onPointerDown={(e) => startDrag(e, job.id)}
                                  onKeyDown={(e) => {
                                    if (e.key === "ArrowUp" && index > 0) {
                                      e.preventDefault();
                                      placeRole(job.id, visible[index - 1].job.id, "before");
                                    } else if (e.key === "ArrowDown" && index < visible.length - 1) {
                                      e.preventDefault();
                                      if (index + 1 >= limit) setLimit(limit + PAGE_SIZE);
                                      placeRole(job.id, visible[index + 1].job.id, "after");
                                    }
                                  }}
                                >
                                  <GripVertical size={16} />
                                </button>
                              ) : (
                                <span className="tracker-order-number" aria-hidden="true">
                                  {index + 1}
                                </span>
                              )}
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
                                    {company.name} · {job.posting?.location || company.area}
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
                              <small className="days-in-stage">
                                {days === 0 ? "Today" : `${days} ${days === 1 ? "day" : "days"} here`}
                              </small>
                            </td>
                            <td>
                              <button
                                className="next-step-cell"
                                onClick={() => select(job.id)}
                              >
                                {record.nextStep || "Add your next step"}
                              </button>
                            </td>
                            <td>{due(record.followUp)}</td>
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
                        );
                      })}
                    </tbody>
                  </table>
                  {showMore}
                </div>
              ) : (
                <div
                  className={`tracker-board ${boardDrag ? "is-dragging" : ""}`}
                  aria-label="Application board"
                >
                  {stages.map((s) => {
                    const matches = visible.filter((r) => r.record.stage === s);
                    const count = columns[s] ?? COLUMN_SIZE;
                    return (
                      <section
                        key={s}
                        className={`tracker-board-column ${boardDrag?.over === s ? "drop-target" : ""}`}
                        data-stage={s}
                      >
                        <header>
                          <Circle size={9} fill="currentColor" />
                          <h2>{s}</h2>
                          <span>{matches.length}</span>
                        </header>
                        {!matches.length && <p>{stageHints[s]}</p>}
                        {matches.slice(0, count)
                          .map(({ company, job, record }) => {
                            const days = daysInStage(record);
                            return (
                              <article
                                key={job.id}
                                className={`tracker-board-card ${boardDrag?.id === job.id ? "dragging" : ""}`}
                                onPointerDown={(e) => startBoardDrag(e, job.id, job.title)}
                              >
                                <div>
                                  <BrandMark company={company} small />
                                  <span>{company.name}</span>
                                  <GripVertical size={14} className="board-grip" aria-hidden="true" />
                                </div>
                                <button onClick={() => select(job.id)}>
                                  <h3>{job.title}</h3>
                                </button>
                                <p>{record.nextStep || "Add your next step"}</p>
                                <div className="board-card-meta">
                                  <small className="days-in-stage">
                                    {days === 0 ? "Today" : `${days}d here`}
                                  </small>
                                  {record.followUp && due(record.followUp)}
                                </div>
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
                            );
                          })}
                        {matches.length > count && (
                          <button className="tracker-more" onClick={() => setColumns({ ...columns, [s]: count + COLUMN_SIZE })}>
                            Show {Math.min(COLUMN_SIZE, matches.length - count)} more in {s}
                          </button>
                        )}
                        {boardDrag && boardDrag.over === s && (
                          <div className="board-drop-hint" aria-hidden="true">
                            Drop to move to {s}
                          </div>
                        )}
                      </section>
                    );
                  })}
                </div>
              )}
              {!!rows.length && <footer className="tracker-footer">
                <span>
                  {visible.length} of {rows.length} {rows.length === 1 ? "application" : "applications"}
                </span>
                <span>
                  {view === "list" && visible.length > 1 && canReorder
                    ? "Drag a row by its handle, or focus the handle and use the arrow keys, to set your order. "
                    : view === "board" && visible.length
                      ? "Drag a card to another stage, or use its stage menu. "
                      : ""}
                  Opening a posting never marks it as applied.
                </span>
              </footer>}
            </section>
            <p className="tracker-prototype-note">
              {cloud
                ? "Your application plans are saved to your account."
                : "Your applications and notes stay in this browser. Sign in to import live roles to your account."}
            </p>
          </main>
        )}
        <p className="sr-only" role="status">
          {announcement}
        </p>
        {boardDrag && (
          <div
            className="board-drag-ghost"
            ref={ghost}
            style={{ left: 0, top: 0, translate: `${boardDrag.x}px ${boardDrag.y}px` }}
            aria-hidden="true"
          >
            {boardDrag.title}
            <small>{boardDrag.over ? `Move to ${boardDrag.over}` : "Drop on a stage"}</small>
          </div>
        )}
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
        {selected && !active && !loading && !guestCatalogue.loading && (
          <div className="missing-role-notice" role="status">
            This role is not in your tracker.{" "}
            <button onClick={() => navigate("/")}>
              Browse jobs
            </button>
          </div>
        )}
      </div>
    </ThemeProvider>
  );
}
