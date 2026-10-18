import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { InteractionSoundEngine, type SoundKind } from "./interactionSound";
interface Sound {
  enabled: boolean;
  toggle: () => void;
  play: (kind?: SoundKind) => void;
}
const Context = createContext<Sound | null>(null);
function readEnabled() {
  try {
    return localStorage.getItem("ezjobs.sound") !== "off";
  } catch {
    return true;
  }
}
export function SoundProvider({ children }: { children: ReactNode }) {
  const [enabled, setEnabled] = useState(readEnabled);
  const engine = useRef<InteractionSoundEngine | null>(null);
  const gesture = useRef({ active: false, played: false });
  engine.current ??= new InteractionSoundEngine(enabled, {
    createContext: () => (window.AudioContext ? new AudioContext() : null),
  });
  const play = useCallback((kind: SoundKind = "click") => {
    if (gesture.current.active && gesture.current.played) return;
    if (gesture.current.active) gesture.current.played = true;
    engine.current?.play(kind);
  }, []);
  const toggle = useCallback(() => {
    const next = !enabled;
    engine.current!.setEnabled(next);
    setEnabled(next);
    try {
      localStorage.setItem("ezjobs.sound", next ? "on" : "off");
    } catch {
      /* Preference lasts this session. */
    }
  }, [enabled]);
  useEffect(() => {
    const beginClick = (event: MouseEvent) => {
      const current = { active: event.isTrusted, played: false };
      gesture.current = current;
      // Microtasks can run between capture and React listeners. Hold the
      // gesture until the next task so one action never plays two earcons.
      setTimeout(() => {
        if (gesture.current === current) current.active = false;
      }, 0);
    };
    const click = (event: MouseEvent) => {
      if (!event.isTrusted || document.hidden) return;
      const target = (event.target as Element | null)?.closest<HTMLElement>(
        'button,a,[role="menuitem"]',
      );
      if (
        !target ||
        target.matches(
          ':disabled,[aria-disabled="true"],.Mui-disabled,.sound-toggle',
        ) ||
        target.closest("[inert]")
      )
        return;
      const kind: SoundKind = target.matches(".company-pin,.company-card-main")
        ? "company"
        : target.matches(".company-role-priority,.priority-control")
          ? "priority"
          : target.getAttribute("aria-label")?.startsWith("Save ")
            ? "save"
            : target.getAttribute("aria-label")?.startsWith("Remove ")
              ? "remove"
              : target.getAttribute("aria-label")?.startsWith("Close ")
                ? "close"
                : target.matches(
                      '.filter-chip,.MuiMenuItem-root,[role="tab"],[aria-pressed]',
                    )
                  ? "select"
                  : "click";
      play(kind);
    };
    const storage = (event: StorageEvent) => {
      if (event.key === "ezjobs.sound") {
        const next = readEnabled();
        engine.current!.setEnabled(next);
        setEnabled(next);
      }
    };
    document.addEventListener("click", beginClick, true);
    document.addEventListener("click", click);
    window.addEventListener("storage", storage);
    return () => {
      gesture.current.active = false;
      document.removeEventListener("click", beginClick, true);
      document.removeEventListener("click", click);
      window.removeEventListener("storage", storage);
      engine.current?.close();
    };
  }, [play]);
  return (
    <Context.Provider value={{ enabled, toggle, play }}>
      {children}
    </Context.Provider>
  );
}
export function useInteractionSound() {
  const sound = useContext(Context);
  if (!sound) throw Error("Sound provider is missing");
  return sound;
}
