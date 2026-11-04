// A soft light that follows the pointer over controls and cards (4 November 2026, user request:
// no underlines on hover; show where the cursor is with a light glow instead). One passive
// pointer listener for the whole page sets --gx and --gy on the element under the pointer; CSS
// draws the glow (src/workspace-daylight.css). Only for fine pointers that can hover; keyboard
// focus keeps its own visible ring.
export const GLOW_TARGETS = [
  ".workspace-nav > a",
  ".company-card",
  ".job-result",
  ".cp-role",
  ".cp-chip",
  ".results-mode button",
  ".search-filters",
  ".location-select",
  ".header-right > button",
  ".map-controls .MuiIconButton-root",
  ".traverse-dock",
  ".free-banner",
  ".product-header-end > *",
  ".tracker-view-buttons > button",
  ".tracker-stage-overview > *",
  ".feed-new",
].join(",");

let installed = false;
export function installHoverGlow() {
  if (installed || typeof window === "undefined" || typeof matchMedia !== "function") return;
  installed = true;
  if (!matchMedia("(hover: hover) and (pointer: fine)").matches) return;
  let current: HTMLElement | null = null;
  let frame = 0,
    x = 0,
    y = 0;
  const paint = () => {
    frame = 0;
    if (!current) return;
    const r = current.getBoundingClientRect();
    current.style.setProperty("--gx", `${(x - r.left).toFixed(0)}px`);
    current.style.setProperty("--gy", `${(y - r.top).toFixed(0)}px`);
  };
  addEventListener(
    "pointermove",
    (e) => {
      const target = e.target instanceof Element ? (e.target.closest(GLOW_TARGETS) as HTMLElement | null) : null;
      if (target !== current) {
        current?.style.removeProperty("--gx");
        current?.style.removeProperty("--gy");
        current = target;
      }
      if (!current) return;
      x = e.clientX;
      y = e.clientY;
      if (!frame) frame = requestAnimationFrame(paint);
    },
    { passive: true },
  );
}
