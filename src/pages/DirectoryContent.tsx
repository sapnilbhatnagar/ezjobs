// Direct visits already have server HTML. Internal navigation reuses that
// exact public document without replacing the app or its account controls.
import { useLayoutEffect, useRef, useState } from "react";
import { directoryPage } from "../lib/directoryPage";
import { track, subscribeAnalyticsConsent, getAnalyticsConsent } from "../lib/analytics";
import { navigate } from "../lib/navigation";

const metadata =
  'title,link[rel="canonical"],meta[name="description"],meta[name="robots"],meta[property^="og:"],script[type="application/ld+json"]';

export default function DirectoryContent({ path }: { path: string }) {
  const container = useRef<HTMLDivElement>(null);
  const [error, setError] = useState(false);
  useLayoutEffect(() => {
    const host = container.current!;
    const original = document.querySelector<HTMLElement>(
      "body > #directory-content",
    );
    const controller = new AbortController();
    const saved = [...document.head.querySelectorAll(metadata)];
    let inserted: Element[] = [];
    let unsubscribe: (() => void) | undefined;
    function show(content: HTMLElement) {
      host.replaceChildren(content);
      if (path.startsWith("/job/") && content.querySelector(".action")) {
        let recorded = false;
        const preview = () => {
          if (recorded || controller.signal.aborted || getAnalyticsConsent() !== "accepted") return;
          recorded = true;
          track("directory_preview", { locked: !!content.querySelector('a.action[href^="/?job="]') });
        };
        unsubscribe = subscribeAnalyticsConsent(preview);
        queueMicrotask(preview);
      }
      host.removeAttribute("aria-busy");
      if (!original) host.focus({ preventScroll: true });
    }
    async function load() {
      try {
        const html = await directoryPage(path, controller.signal);
        if (controller.signal.aborted) return;
        const page = new DOMParser().parseFromString(html, "text/html");
        const content = page.getElementById("directory-content");
        if (!content) throw Error();
        inserted = [...page.head.querySelectorAll(metadata)];
        saved.forEach((node) => node.remove());
        document.head.append(...inserted);
        show(content);
      } catch {
        if (!controller.signal.aborted) setError(true);
      }
    }
    if (original) show(original);
    else void load();
    return () => {
      controller.abort();
      unsubscribe?.();
      if (original) {
        // Keep the server markup available across StrictMode's setup replay.
        document.body.append(original);
        if (location.pathname !== path) {
          original.remove();
          for (const meta of document.querySelectorAll(
            'meta[name="description"],meta[property="og:description"]',
          )) {
            meta.setAttribute(
              "content",
              "Startup and tech jobs around the world, posted in the last 21 days and straight from each company’s careers page.",
            );
          }
          document
            .querySelectorAll(
              'meta[name="robots"],script[type="application/ld+json"]',
            )
            .forEach((n) => n.remove());
        }
      } else if (inserted.length) {
        inserted.forEach((node) => node.remove());
        document.head.append(...saved);
      }
    };
  }, [path]);

  return (
    <>
      <link rel="stylesheet" href="/directory.css" precedence="directory" />
      {error ? (
        <p role="alert">
          Unable to load jobs. <a href={path}>Try again</a>
        </p>
      ) : (
        <div
          ref={container}
          tabIndex={-1}
          aria-busy="true"
          className="directory-view"
          onClick={(e) => {
            const link = (e.target as Element).closest("a");
            if (link?.matches("a.action") && path.startsWith("/job/")) {
              if (link.target === "_blank") track("employer_visit", { surface: "directory" });
              else if (link.search.startsWith("?job=")) track("locked_role_clicked", { surface: "directory" });
            }
            if (
              !link ||
              link.origin !== location.origin ||
              link.target ||
              e.button ||
              e.metaKey ||
              e.ctrlKey ||
              e.shiftKey ||
              e.altKey ||
              link.pathname === path
            )
              return;
            if (
              link.pathname === "/" ||
              /^\/jobs?\//.test(link.pathname) ||
              link.pathname === "/jobs"
            ) {
              e.preventDefault();
              navigate(link.pathname + link.search + link.hash);
            }
          }}
        >
          <p role="status">Loading jobs…</p>
        </div>
      )}
    </>
  );
}
