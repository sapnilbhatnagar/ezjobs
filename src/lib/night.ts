import { useSyncExternalStore } from "react";
import { themeKey as KEY } from "../../shared/theme";

// The day or night choice, shared by every page in this browser. index.html applies it before the
// first paint; the stylesheets follow the document's colour scheme.
const root = () => document.documentElement;
const isNight = () => root().dataset.theme === "night";

// A page cached before the setting existed has no choice applied yet.
try {
  if (localStorage.getItem(KEY) === "night") root().dataset.theme = "night";
} catch {
  /* Day theme. */
}

function apply(night: boolean) {
  if (night) root().dataset.theme = "night";
  else delete root().dataset.theme;
  window.dispatchEvent(new Event("ezjobs:theme"));
}

export function setNight(night: boolean) {
  try {
    localStorage.setItem(KEY, night ? "night" : "day");
  } catch {
    /* Keep the choice for this visit. */
  }
  apply(night);
}

function subscribe(changed: () => void) {
  const other = (event: StorageEvent) => {
    if (event.key === KEY || event.key === null) apply(event.newValue === "night");
  };
  window.addEventListener("ezjobs:theme", changed);
  window.addEventListener("storage", other);
  return () => {
    window.removeEventListener("ezjobs:theme", changed);
    window.removeEventListener("storage", other);
  };
}

export const useNight = () => useSyncExternalStore(subscribe, isNight, () => false);
