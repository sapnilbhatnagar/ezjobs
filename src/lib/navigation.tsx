import {
  useEffect,
  useState,
  type AnchorHTMLAttributes,
  type MouseEvent,
} from "react";
function go(path: string, replace: boolean) {
  // Reselecting the current workspace tab must not erase its filters or
  // append duplicate entries to browser history.
  if (
    !replace &&
    ((["/", "/map", "/tracker"].includes(path) && path === location.pathname) ||
      path === location.pathname + location.search + location.hash)
  ) {
    window.scrollTo({ top: 0, behavior: "instant" });
    return;
  }
  if (document.getElementById("directory-content")) {
    location[replace ? "replace" : "assign"](path);
    return;
  }
  history[replace ? "replaceState" : "pushState"](null, "", path);
  window.dispatchEvent(new PopStateEvent("popstate"));
  window.scrollTo({ top: 0, behavior: "instant" });
}
// Map and tracker are one mounted space (20 October 2026): the tracker overlay animates itself,
// so every route change is a plain history update.
export function navigate(path: string, replace = false) {
  go(path, replace);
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
    // A child's mount effect can navigate before this listener exists (signing in remounts
    // the workspace tree), so catch up once on attach.
    read();
    return () => window.removeEventListener("popstate", read);
  }, []);
  return route;
}
