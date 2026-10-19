import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from "react";
import { flushSync } from "react-dom";
function go(path: string, replace: boolean) {
  history[replace ? "replaceState" : "pushState"](null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "instant" });
}
// Moving between the two workspace modules is a shared-element transition (19 October 2026):
// the current-page pill slides across, the map recedes as the tracker rises, and the reverse
// on the way back. The destination's code is loaded first so the animation never captures a
// loading screen. Browsers without View Transitions, and reduced motion, change instantly.
const workspace = { "/map": () => import("../App"), "/tracker": () => import("../pages/Tracker") } as const;
type WorkspacePath = keyof typeof workspace;
const isWorkspace = (p: string): p is WorkspacePath => p in workspace;
export function navigate(path: string, replace = false) {
  const from = location.pathname,
    to = path.split(/[?#]/)[0];
  const start = (document as Document & {
    startViewTransition?: (update: () => void | Promise<void>) => { finished: Promise<void> };
  }).startViewTransition;
  if (
    !start ||
    from === to ||
    !isWorkspace(from) ||
    !isWorkspace(to) ||
    matchMedia("(prefers-reduced-motion: reduce)").matches
  )
    return go(path, replace);
  void workspace[to]()
    .catch(() => undefined)
    .then(() => {
      const root = document.documentElement;
      root.dataset.moduleTransition = to === "/tracker" ? "to-tracker" : "to-map";
      const transition = start.call(document, () => {
        flushSync(() => go(path, replace));
        // A lazy route may render its fallback for one pass; let the real screen paint first.
        return new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        );
      });
      transition.finished.finally(() => delete root.dataset.moduleTransition);
    });
}
export function AppLink({
  href = "/",
  onClick,
  ...props
}: AnchorHTMLAttributes<HTMLAnchorElement>) {
  return (
    <a
      {...props}
      href={href}
      onClick={(event: MouseEvent<HTMLAnchorElement>) => {
        onClick?.(event);
        if (
          !event.defaultPrevented &&
          !event.metaKey &&
          !event.ctrlKey &&
          !event.shiftKey &&
          !event.altKey &&
          event.button === 0 &&
          !props.target &&
          href.startsWith("/")
        ) {
          event.preventDefault();
          navigate(href);
        }
      }}
    />
  );
}
export function useRoute() {
  const [route, setRoute] = useState(location.pathname);
  useEffect(() => {
    const read = () => setRoute(location.pathname);
    window.addEventListener("popstate", read);
    return () => window.removeEventListener("popstate", read);
  }, []);
  return route;
}
