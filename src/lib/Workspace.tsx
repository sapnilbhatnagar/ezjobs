import {
  createContext,
  lazy,
  Suspense,
  useContext,
  useEffect,
  useState,
  type Dispatch,
  type SetStateAction,
  type ReactNode,
} from "react";
import { companies, type Job } from "../data/companies";
import { readSaved } from "./discovery";
import { readPriorities, type Priorities, type Priority } from "./shortlist";
import {
  ensureApplications,
  moveApplication,
  readApplications,
  readTrackerOrder,
  updateApplication,
  type ApplicationRecord,
  type ApplicationStage,
} from "./tracker";
import { useAuth } from "./Auth";
import Spinner from "../components/Spinner";
const CloudWorkspace = lazy(() => import("./CloudWorkspace"));
import { useInteractionSound } from "./useInteractionSound";
import { keepLocally } from "./jobIndex";
export interface Workspace {
  conflicts?: Record<string, boolean>;
  conflictRevisions?: Record<string, number>;
  resolveConflict?: (id: string) => void;
  companies?: import("../data/companies").Company[];
  cloud?: boolean;
  pending?: number;
  loading?: boolean;
  guestCount?: number;
  importing?: boolean;
  retrySync?: () => void;
  importGuest?: () => Promise<void>;
  saved: string[];
  setSaved: Dispatch<SetStateAction<string[]>>;
  priorities: Priorities;
  setPriorities: Dispatch<SetStateAction<Priorities>>;
  applications: ApplicationRecord[];
  prioritise: (job: Job, priority?: Priority) => void;
  move: (id: string, stage: ApplicationStage) => void;
  /** Remove a role from the tracker. Its application work is deleted and a Top pick becomes
   * Interested, so the role stays saved but is not tracked again automatically. */
  remove: (id: string) => void;
  trackerOrder: string[];
  reorder: (ids: string[]) => void;
  update: (
    id: string,
    patch: Partial<Pick<ApplicationRecord, "nextStep" | "followUp" | "notes">>,
  ) => void;
  loadExample: () => void;
  storageNotice: string;
}
export const WorkspaceContext = createContext<Workspace | null>(null);
const Context = WorkspaceContext;
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const auth = useAuth();
  // A direct Directory visit has usable server-rendered content already.
  const [serverPage] = useState(() => typeof document !== "undefined" && !!document.querySelector("body > #directory-content"));
  // First-time public visits have no cloud workspace to restore. Leave
  // callback URLs, stored sessions and restricted storage on the normal gate.
  const [guestStart] = useState(() => {
    try {
      return ["/", "/map", "/about", "/pricing"].includes(location.pathname) &&
        !location.search && !location.hash && !localStorage.getItem("ezjobs.auth");
    } catch {
      return false;
    }
  });
  if (auth.loading && !guestStart)
    return serverPage ? null : (
      <div className="route-loading" role="status">
        <Spinner size={30} />
        <span>Opening your workspace</span>
      </div>
    );
  if (auth.user)
    return (
      <Suspense
        fallback={serverPage ? null :
          <div className="route-loading" role="status">
            <Spinner size={30} />
            <span>Opening your workspace</span>
          </div>
        }
      >
        <CloudWorkspace key={auth.user.id} userId={auth.user.id}>
          {children}
        </CloudWorkspace>
      </Suspense>
    );
  return <GuestWorkspaceProvider>{children}</GuestWorkspaceProvider>;
}
function GuestWorkspaceProvider({ children }: { children: ReactNode }) {
  const sound = useInteractionSound();
  const [saved, setSaved] = useState(readSaved),
    [priorities, setPriorities] = useState(readPriorities);
  const [applications, setApplications] = useState(readApplications);
  const [trackerOrder, setTrackerOrder] = useState(readTrackerOrder);
  const [storageNotice, setStorageNotice] = useState("");
  useEffect(
    () =>
      setApplications((current) =>
        ensureApplications(current, saved, priorities),
      ),
    [saved, priorities],
  );
  useEffect(() => {
    try {
      localStorage.setItem("ezjobs.saved", JSON.stringify(saved));
      localStorage.setItem("ezjobs.priorities", JSON.stringify(priorities));
      localStorage.setItem("ezjobs.applications", JSON.stringify(applications));
      localStorage.setItem(
        "ezjobs.tracker-order",
        JSON.stringify(trackerOrder),
      );
      keepLocally([...saved, ...applications.map((a) => a.jobId)]);
    } catch {
      setStorageNotice(
        "This browser could not save your changes. Keep this tab open to retain this session.",
      );
    }
  }, [saved, priorities, applications, trackerOrder]);
  const prioritise = (job: Job, priority: Priority = "top") => {
    sound.play("priority");
    setSaved((current) =>
      current.includes(job.id) ? current : [...current, job.id],
    );
    setPriorities((current) => ({ ...current, [job.id]: priority }));
    if (priority === "top")
      setApplications((current) =>
        ensureApplications(current, [job.id], { [job.id]: priority }),
      );
  };
  const loadExample = () => {
    const jobs = companies
      .filter((c) => c.city === "london")
      .slice(0, 5)
      .map((c) => c.jobs[0]);
    setSaved((current) => [...new Set([...current, ...jobs.map((j) => j.id)])]);
    setPriorities((current) => ({
      ...current,
      ...Object.fromEntries(jobs.map((j) => [j.id, "top" as const])),
    }));
    setApplications((current) => {
      let next = ensureApplications(
        current,
        jobs.map((j) => j.id),
        Object.fromEntries(jobs.map((j) => [j.id, "top" as const])),
      );
      const examples: ApplicationStage[] = [
        "Preparing",
        "Applied",
        "Interview",
        "Prioritised",
        "Offer",
      ];
      return next.map((record) => {
        const index = jobs.findIndex((j) => j.id === record.jobId);
        if (index < 0 || current.some((r) => r.jobId === record.jobId))
          return record;
        return updateApplication(moveApplication(record, examples[index]), {
          nextStep: [
            "Review my CV against the posting",
            "Follow up with the recruiting team",
            "Prepare examples for the interview",
            "Read the role requirements",
            "Review the offer details",
          ][index],
          notes:
            "Example application added for prototype review. Replace this note with your own.",
        });
      });
    });
  };
  return (
    <Context.Provider
      value={{
        saved,
        setSaved,
        priorities,
        setPriorities,
        applications,
        prioritise,
        move: (id, stage) => {
          if (applications.some((r) => r.jobId === id && r.stage !== stage))
            sound.play("stage");
          setApplications((current) =>
            current.map((r) =>
              r.jobId === id ? moveApplication(r, stage) : r,
            ),
          );
        },
        remove: (id) => {
          sound.play("remove");
          setPriorities((current) =>
            current[id] === "top"
              ? { ...current, [id]: "interested" }
              : current,
          );
          setApplications((current) => current.filter((r) => r.jobId !== id));
          setTrackerOrder((current) => current.filter((jobId) => jobId !== id));
        },
        trackerOrder,
        reorder: (ids) => {
          sound.play("stage");
          setTrackerOrder(ids.slice(0, 2000));
        },
        update: (id, patch) =>
          setApplications((current) =>
            current.map((r) =>
              r.jobId === id ? updateApplication(r, patch) : r,
            ),
          ),
        loadExample,
        storageNotice,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw Error("Workspace provider is missing");
  return value;
}
