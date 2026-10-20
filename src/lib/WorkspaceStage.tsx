import {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useRef,
  useState,
  type MutableRefObject,
  type ReactNode,
} from "react";

// Map and tracker share one stage (20 October 2026). The map stays mounted beneath the tracker;
// this context is how the two talk: which tracker view is showing, which company the map should
// fly to, and which role a pin on the map should open in the tracker.
export type TrackerView = "list" | "board" | "map";

interface Stage {
  trackerOpen: boolean;
  trackerView: TrackerView;
  setTrackerView: (view: TrackerView) => void;
  /** The latest request to bring a company into view on the map. */
  focus: { companyId: string; at: number } | null;
  focusCompany: (companyId: string) => void;
  /** Registered by the tracker: open the plan for a company chosen on the map. */
  openCompany: MutableRefObject<((companyId: string) => void) | null>;
}

const Context = createContext<Stage | null>(null);
const KEY = "ezjobs.tracker-view";

function readView(): TrackerView {
  try {
    const value = localStorage.getItem(KEY);
    return value === "board" || value === "map" ? value : "list";
  } catch {
    return "list";
  }
}

export function WorkspaceStageProvider({
  trackerOpen,
  children,
}: {
  trackerOpen: boolean;
  children: ReactNode;
}) {
  const [trackerView, setView] = useState<TrackerView>(readView);
  const [focus, setFocus] = useState<Stage["focus"]>(null);
  const openCompany = useRef<((companyId: string) => void) | null>(null);
  const setTrackerView = useCallback((view: TrackerView) => {
    setView(view);
    try {
      localStorage.setItem(KEY, view);
    } catch {
      /* The view lasts for this visit. */
    }
  }, []);
  const focusCompany = useCallback(
    (companyId: string) => setFocus({ companyId, at: Date.now() }),
    [],
  );
  const value = useMemo(
    () => ({ trackerOpen, trackerView, setTrackerView, focus, focusCompany, openCompany }),
    [trackerOpen, trackerView, setTrackerView, focus, focusCompany],
  );
  return <Context.Provider value={value}>{children}</Context.Provider>;
}

/** Outside the shared stage (tests, other routes) the map behaves as a page of its own. */
export function useWorkspaceStage(): Stage {
  return (
    useContext(Context) ?? {
      trackerOpen: false,
      trackerView: "list",
      setTrackerView: () => undefined,
      focus: null,
      focusCompany: () => undefined,
      openCompany: { current: null },
    }
  );
}
