// Panels the reader can broaden or compress (founder request, 6 December 2026, second revision).
// Each handle is a focusable separator: drag it, or use the arrow keys (Shift for bigger steps),
// Home and End for the narrowest and widest, Enter or a double click to go back to the default.
// Widths are kept in this browser. The filters column can also be hidden altogether.
const KEY = "ezjobs.proto.panes";
const LIMITS = {
  rail: { min: 200, max: 380, def: 252 },
  map: { min: 320, max: 1400, def: null }, // default: 46% of the window, as the founder asked
  panel: { min: 320, max: 680, def: 400 }, // the results panel beside the full map
};
const RESULTS_MIN = 380;

function stored() {
  try {
    return JSON.parse(localStorage.getItem(KEY) ?? "{}") ?? {};
  } catch {
    return {};
  }
}
const state = { rail: null, map: null, panel: null, railHidden: false, ...stored() };
const save = () => {
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* The widths last for this visit. */
  }
};

const mapDefault = () => Math.round(Math.min(900, Math.max(460, innerWidth * 0.46)));
/** The widest a pane may be right now, so the role list always keeps a readable column. */
function bounds(which) {
  const L = LIMITS[which];
  const rail = state.railHidden ? 0 : width("rail");
  if (which === "map") return { min: L.min, max: Math.max(L.min, Math.min(L.max, innerWidth - rail - RESULTS_MIN)) };
  if (which === "rail") return { min: L.min, max: Math.max(L.min, Math.min(L.max, innerWidth - RESULTS_MIN - (docked() ? width("map") : 0))) };
  return { min: L.min, max: Math.max(L.min, Math.min(L.max, innerWidth - 360)) };
}
const docked = () => matchMedia("(min-width: 1280px)").matches;
export function width(which) {
  const L = LIMITS[which];
  const raw = state[which] ?? (which === "map" ? mapDefault() : L.def);
  return Math.round(Math.max(L.min, Math.min(L.max, raw)));
}

export function applyPanes() {
  const root = document.documentElement;
  const clampTo = (which) => {
    const b = bounds(which);
    return Math.max(b.min, Math.min(b.max, width(which)));
  };
  root.style.setProperty("--rail-w", `${clampTo("rail")}px`);
  root.style.setProperty("--map-w", `${clampTo("map")}px`);
  root.style.setProperty("--panel-w", `${clampTo("panel")}px`);
  document.body.classList.toggle("rail-hidden", state.railHidden);
  for (const el of document.querySelectorAll("[data-pane]")) {
    const which = el.dataset.pane;
    const b = bounds(which);
    el.setAttribute("aria-valuemin", String(b.min));
    el.setAttribute("aria-valuemax", String(b.max));
    el.setAttribute("aria-valuenow", String(clampTo(which)));
    el.setAttribute("aria-valuetext", `${clampTo(which)} pixels wide`);
  }
}

export function setRailHidden(hidden) {
  state.railHidden = hidden;
  save();
  applyPanes();
}
export const railHidden = () => state.railHidden;

/** Wire every [data-pane] separator. `onResize` runs once per frame while dragging. */
export function wirePanes(onResize) {
  let frame = 0;
  const changed = () => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(() => {
      applyPanes();
      onResize?.();
    });
  };
  for (const el of document.querySelectorAll("[data-pane]")) {
    const which = el.dataset.pane;
    // The map and the panel grow when dragged towards the other side.
    const sign = which === "map" ? -1 : 1;
    el.addEventListener("pointerdown", (e) => {
      if (e.button !== 0) return;
      e.preventDefault();
      el.setPointerCapture(e.pointerId);
      const x0 = e.clientX,
        w0 = width(which);
      document.body.classList.add("is-resizing");
      const move = (m) => {
        const b = bounds(which);
        state[which] = Math.max(b.min, Math.min(b.max, w0 + sign * (m.clientX - x0)));
        changed();
      };
      const up = () => {
        el.removeEventListener("pointermove", move);
        el.removeEventListener("pointerup", up);
        el.removeEventListener("pointercancel", up);
        document.body.classList.remove("is-resizing");
        save();
        changed();
      };
      el.addEventListener("pointermove", move);
      el.addEventListener("pointerup", up);
      el.addEventListener("pointercancel", up);
    });
    el.addEventListener("dblclick", () => {
      state[which] = null;
      save();
      changed();
    });
    el.addEventListener("keydown", (e) => {
      const b = bounds(which);
      const step = e.shiftKey ? 64 : 16;
      let next = null;
      if (e.key === "ArrowLeft") next = width(which) - sign * step;
      else if (e.key === "ArrowRight") next = width(which) + sign * step;
      else if (e.key === "Home") next = b.min;
      else if (e.key === "End") next = b.max;
      else if (e.key === "Enter") next = null;
      else return;
      e.preventDefault();
      state[which] = next === null ? null : Math.max(b.min, Math.min(b.max, next));
      save();
      changed();
    });
  }
  addEventListener("resize", changed);
  applyPanes();
}
