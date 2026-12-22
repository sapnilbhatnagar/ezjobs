import {
  useEffect,
  useRef,
  useState,
  type ReactNode,
  type SetStateAction,
} from "react";
import { rpc } from "./backend";
import { keepInAccount } from "./jobIndex";
import { MutationQueue } from "./MutationQueue";
import { asCompanies, type CatalogueRole } from "./catalogueTypes";
import type { Company, Job } from "../data/companies";
import {
  ensureApplications,
  moveApplication,
  updateApplication,
  readApplications,
  type ApplicationRecord,
  type ApplicationStage,
} from "./tracker";
import { readSaved } from "./discovery";
import {
  readPriorities,
  type Priorities,
  type Priority,
  priorityFor,
  isIndexRole,
} from "./shortlist";
import { useInteractionSound } from "./useInteractionSound";
import { WorkspaceContext } from "./Workspace";
interface Snapshot {
  saved: string[];
  priorities: Priorities;
  applications: ApplicationRecord[];
  companies: Company[];
  trackerOrder: string[];
}
interface Page {
  items: {
    job: CatalogueRole;
    preference: { saved: boolean; priority: Priority } | null;
    application: ApplicationRecord | null;
  }[];
  next_cursor: string | null;
  total: number;
}
const empty = (): Snapshot => ({
  saved: [],
  priorities: {},
  applications: [],
  companies: [],
  trackerOrder: [],
});
export default function CloudWorkspace({
  children,
  userId,
}: {
  children: ReactNode;
  userId: string;
}) {
  const blocked = useRef(new Set<string>()),
    [conflicts, setConflicts] = useState<Record<string, boolean>>({}),
    [conflictRevisions, setConflictRevisions] = useState<
      Record<string, number>
    >({});
  const sound = useInteractionSound(),
    [state, setState] = useState<Snapshot>(empty),
    ref = useRef(state),
    [notice, setNotice] = useState(""),
    [pending, setPending] = useState(0),
    [loading, setLoading] = useState(true),
    [guestCount, setGuestCount] = useState(() => readSaved().length),
    [importing, setImporting] = useState(false);
  const epoch = useRef(0),
    loaded = useRef(false),
    alive = useRef(true),
    versions = useRef(new Map<string, number>()),
    queue = useRef<MutationQueue | null>(null);
  function commit(next: Snapshot) {
    ref.current = next;
    if (alive.current) setState(next);
  }
  async function refresh() {
    const generation = epoch.current,
      next = empty(),
      loadedVersions = new Map<string, number>();
    let after = "",
      pages = 0;
    do {
      const page = await rpc<Page>("ezjobs_workspace", {
        p_after: after,
        p_limit: 100,
      });
      for (const item of page.items) {
        if (item.preference) {
          next.priorities[item.job.id] = item.preference.priority;
          if (item.preference.saved) next.saved.push(item.job.id);
        }
        if (item.application) {
          next.applications.push(item.application);
          loadedVersions.set(item.job.id, item.application.version ?? 1);
        }
        next.companies.push(...asCompanies([item.job]));
      }
      after = page.next_cursor ?? "";
      pages++;
    } while (after && pages < 20 && alive.current);
    // The personal order is a convenience; the workspace still opens in the default order without it.
    next.trackerOrder = await rpc<string[]>("ezjobs_tracker_order", {}).catch(
      () => ref.current.trackerOrder,
    );
    if (alive.current && epoch.current === generation && !queue.current?.size) {
      versions.current = loadedVersions;
      const grouped = new Map<string, Company>();
      for (const c of next.companies) {
        const prior = grouped.get(c.id);
        if (prior) prior.jobs.push(...c.jobs);
        else grouped.set(c.id, c);
      }
      next.companies = [...grouped.values()];
      commit(next);
      loaded.current = true;
      setLoading(false);
      if (after)
        setNotice(
          "Showing your first 2,000 workspace roles. Export is available for the loaded roles.",
        );
    }
  }
  useEffect(() => {
    alive.current = true;
    queue.current = new MutationQueue((count, error) => {
      if (!alive.current) return;
      setPending(count);
      if (error)
        setNotice(
          (error as { code?: string }).code === "PT409"
            ? "This application changed on another device. Your latest account data has been loaded. Copy any draft text before reopening the role."
            : ["P0002", "42501", "22023"].includes((error as { code?: string }).code ?? "")
            ? (error as Error).message
            : "Your changes have not synced yet. Keep this tab open and retry.",
        );
      else setNotice("");
    }, refresh);
    void refresh().catch(() => {
      if (alive.current) {
        setNotice(
          "Your workspace could not be loaded. Retry before making changes.",
        );
        setLoading(false);
      }
    });
    const onFocus = () => {
      if (queue.current?.size) return;
      void refresh().catch(() => {});
    };
    window.addEventListener("focus", onFocus);
    return () => {
      alive.current = false;
      queue.current?.close();
      window.removeEventListener("focus", onFocus);
    };
  }, [userId]);
  useEffect(() => {
    if (!pending) return;
    const before = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [pending]);
  function enqueue(run: () => Promise<void>, scope = "all") {
    if (loading || !loaded.current) {
      setNotice("Wait for your workspace to finish loading.");
      return false;
    }
    try {
      epoch.current++;
      queue.current?.add(
        run,
        async () => {
          blocked.current.add(scope);
          setConflicts((current) => ({ ...current, [scope]: true }));
          await refresh();
        },
        scope,
      );
      return true;
    } catch (e) {
      setNotice((e as Error).message);
      return false;
    }
  }
  function saveOne(id: string, priority: Priority, saved: boolean) {
    const request = crypto.randomUUID();
    return enqueue(async () => {
      if (saved && isIndexRole(id)) await keepInAccount(id);
      const result = await rpc<{ version: number | null }>("ezjobs_set_saved", {
        p_job_id: id,
        p_priority: priority,
        p_saved: saved,
        p_request_id: request,
      });
      if (result.version) versions.current.set(id, result.version);
    }, id);
  }
  function setSaved(action: SetStateAction<string[]>) {
    const before = ref.current,
      ids = typeof action === "function" ? action(before.saved) : action;
    for (const id of new Set([...before.saved, ...ids]))
      if (
        before.saved.includes(id) !== ids.includes(id) &&
        !saveOne(id, priorityFor(id, before.priorities), ids.includes(id))
      )
        return;
    commit({
      ...before,
      saved: ids,
      applications: ensureApplications(
        before.applications,
        ids,
        before.priorities,
      ),
    });
  }
  function prioritise(job: Job, priority: Priority = "top") {
    if (!job.live) {
      setNotice(
        "Example roles cannot be added to an account. Discover a live role on the map.",
      );
      return;
    }
    const before = ref.current;
    if (!saveOne(job.id, priority, true)) return;
    sound.play("priority");
    commit({
      ...before,
      saved: [...new Set([...before.saved, job.id])],
      priorities: { ...before.priorities, [job.id]: priority },
      applications: ensureApplications(before.applications, [job.id], {
        [job.id]: priority,
      }),
    });
  }
  function setPriorities(action: SetStateAction<Priorities>) {
    const before = ref.current,
      priorities =
        typeof action === "function" ? action(before.priorities) : action;
    for (const [id, p] of Object.entries(priorities))
      if (p !== before.priorities[id] && !saveOne(id, p, true)) return;
    commit({
      ...before,
      priorities,
      applications: ensureApplications(
        before.applications,
        before.saved,
        priorities,
      ),
    });
  }
  function remove(id: string) {
    const before = ref.current;
    if (!before.applications.some((r) => r.jobId === id)) return;
    const request = crypto.randomUUID();
    if (
      !enqueue(async () => {
        await rpc("ezjobs_remove_application", {
          p_job_id: id,
          p_request_id: request,
        });
        versions.current.delete(id);
      }, id)
    )
      return;
    sound.play("remove");
    commit({
      ...before,
      priorities:
        before.priorities[id] === "top"
          ? { ...before.priorities, [id]: "interested" }
          : before.priorities,
      applications: before.applications.filter((r) => r.jobId !== id),
      trackerOrder: before.trackerOrder.filter((jobId) => jobId !== id),
    });
  }
  function reorder(ids: string[]) {
    const before = ref.current,
      order = ids.slice(0, 2000);
    if (
      !enqueue(async () => {
        await rpc("ezjobs_set_tracker_order", { p_job_ids: order });
      }, "tracker-order")
    )
      return;
    sound.play("stage");
    commit({ ...before, trackerOrder: order });
  }
  function patch(
    id: string,
    patch: Record<string, unknown>,
    optimistic: (r: ApplicationRecord) => ApplicationRecord,
  ) {
    if (blocked.current.has(id)) {
      setNotice(
        "This draft is paused. Copy it before choosing the account version.",
      );
      return;
    }
    const before = ref.current,
      row = before.applications.find((r) => r.jobId === id);
    if (!row || optimistic(row) === row) return;
    const request = crypto.randomUUID();
    let expected: number | undefined;
    if (
      !enqueue(async () => {
        expected ??= versions.current.get(id) ?? row.version ?? 1;
        const result = await rpc<{ version: number }>(
          "ezjobs_update_application",
          {
            p_job_id: id,
            p_expected_version: expected,
            p_patch: patch,
            p_request_id: request,
          },
        );
        versions.current.set(id, result.version);
      }, id)
    )
      return;
    commit({
      ...before,
      applications: before.applications.map((r) =>
        r.jobId === id ? optimistic(r) : r,
      ),
    });
  }
  return (
    <WorkspaceContext.Provider
      value={{
        ...state,
        setSaved,
        setPriorities,
        prioritise,
        remove,
        reorder,
        move: (id: string, stage: ApplicationStage) => {
          if (
            ref.current.applications.some(
              (r) => r.jobId === id && r.stage !== stage,
            )
          )
            sound.play("stage");
          patch(id, { stage }, (r) => moveApplication(r, stage));
        },
        update: (id, change) =>
          patch(
            id,
            {
              ...(change.notes !== undefined ? { notes: change.notes } : {}),
              ...(change.nextStep !== undefined
                ? { next_step: change.nextStep }
                : {}),
              ...(change.followUp !== undefined
                ? { follow_up: change.followUp }
                : {}),
            },
            (r) => updateApplication(r, change),
          ),
        loadExample: () =>
          setNotice("Example applications are available in guest mode."),
        storageNotice:
          notice ||
          (blocked.current.size
            ? "A role changed on another device. Its draft is paused until you choose the account version."
            : ""),
        conflicts,
        conflictRevisions,
        resolveConflict: (id) => {
          blocked.current.delete(id);
          setConflicts((current) => ({ ...current, [id]: false }));
          setConflictRevisions((current) => ({
            ...current,
            [id]: (current[id] ?? 0) + 1,
          }));
          setNotice("");
        },
        cloud: true,
        pending,
        loading,
        guestCount,
        importing,
        retrySync: () => {
          if (pending) queue.current?.retry();
          else {
            setLoading(true);
            void refresh().catch(() => {
              setLoading(false);
              setNotice("Could not reach your workspace. Please retry.");
            });
          }
        },
        importGuest: async () => {
          setImporting(true);
          try {
            const saved = readSaved(),
              priorities = readPriorities(),
              records = readApplications();
            let imported = 0,
              skipped = 0;
            // A role that is no longer listed is skipped by the import and stays in this browser.
            for (const id of saved.filter(isIndexRole)) await keepInAccount(id).catch(() => {});
            for (let at = 0; at < saved.length; at += 100) {
              const items = saved.slice(at, at + 100).map((id) => ({
                id,
                priority: priorityFor(id, priorities),
                application: records.find((r) => r.jobId === id) ?? null,
              }));
              const result = await rpc<{ imported: number; skipped: number }>(
                "ezjobs_import_guest",
                { p_items: items, p_request_id: crypto.randomUUID() },
              );
              imported += result.imported;
              skipped += result.skipped;
            }
            await refresh();
            setNotice(
              `${imported} roles imported. ${skipped} example, unavailable or existing roles were skipped. Your guest data is still in this browser.`,
            );
            setGuestCount(0);
          } catch {
            setNotice(
              "The guest import could not finish. Your browser data has been kept.",
            );
          } finally {
            setImporting(false);
          }
        },
      }}
    >
      {children}
    </WorkspaceContext.Provider>
  );
}
