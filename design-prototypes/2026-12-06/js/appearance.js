// Themes for the workspace (6 December 2026, second revision): the founder asked for liquid glass,
// overlays and nice themes. Four independent choices, kept in this browser only:
// - Colour: the product's own palettes (src/lib/workspacePalettes.ts, values computed from its
//   seeds), Cyan by default. Colour is only for primary actions, selections and small markers.
// - Look: Daylight (white and #f5f5f7, charcoal text) or Night (Apple's dark greys, white text).
// - Glass: Clear, Frosted or Solid, for floating chrome only. Reading surfaces stay solid, and
//   the system's reduced-transparency setting always wins.
// - Map: Light, Streets or Satellite.
export const PALETTES = [
  { id: "cyan", name: "Cyan", fill: "#22d3ee", on: "#232326", ink: "#0e7490", soft: "#e2f8f8", glow: "#5ee6f7" },
  { id: "lagoon", name: "Lagoon", fill: "#0f766e", on: "#ffffff", ink: "#0f766e", soft: "#e8f6f4", glow: "#a2cfc9" },
  { id: "brand", name: "EzJobs Violet", fill: "#6352cc", on: "#ffffff", ink: "#6352cc", soft: "#f1f1ff", glow: "#bdbcff" },
  { id: "teal", name: "Teal", fill: "#00ccbc", on: "#002e27", ink: "#03675a", soft: "#e3f8f3", glow: "#90d4c6" },
  { id: "iris", name: "Iris", fill: "#503ead", on: "#ffffff", ink: "#503ead", soft: "#f1f1ff", glow: "#bdbcff" },
  { id: "jade", name: "Jade", fill: "#9be7c6", on: "#002f1f", ink: "#26654d", soft: "#e9f6f0", glow: "#a7cfbc" },
  { id: "onyx", name: "Onyx", fill: "#1a1a1d", on: "#ffffff", ink: "#1a1a1d", soft: "#f2f2f3", glow: "#c8b07a" },
];
// On Night, ink colours that would be too dark to read on #1c1c1f use the palette's glow instead.
const NIGHT_INK = { cyan: "#67e8f9", lagoon: "#5eead4", brand: "#b4abff", teal: "#5eead4", iris: "#b4abff", jade: "#9be7c6", onyx: "#e5d3a8" };
export const LOOKS = [
  { id: "daylight", name: "Daylight" },
  { id: "night", name: "Night" },
];
export const GLASS = [
  { id: "clear", name: "Clear" },
  { id: "frosted", name: "Frosted" },
  { id: "solid", name: "Solid" },
];
export const BASEMAPS = [
  { id: "light", name: "Light" },
  { id: "streets", name: "Streets" },
  { id: "satellite", name: "Satellite" },
];

const KEY = "ezjobs.proto.appearance";
const DEFAULTS = { palette: "cyan", look: "daylight", glass: "frosted", basemap: "light" };
function read() {
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}");
    return {
      palette: PALETTES.some((p) => p.id === v.palette) ? v.palette : DEFAULTS.palette,
      look: LOOKS.some((p) => p.id === v.look) ? v.look : DEFAULTS.look,
      glass: GLASS.some((p) => p.id === v.glass) ? v.glass : DEFAULTS.glass,
      basemap: BASEMAPS.some((p) => p.id === v.basemap) ? v.basemap : DEFAULTS.basemap,
    };
  } catch {
    return { ...DEFAULTS };
  }
}
export const appearance = read();
const listeners = new Set();
export const onAppearance = (fn) => listeners.add(fn);

export function applyAppearance() {
  const root = document.documentElement;
  const p = PALETTES.find((x) => x.id === appearance.palette) ?? PALETTES[0];
  const night = appearance.look === "night";
  root.dataset.theme = appearance.look;
  root.dataset.glass = appearance.glass;
  root.style.setProperty("--ws-fill", p.fill);
  root.style.setProperty("--ws-on", p.on);
  root.style.setProperty("--ws-ink", night ? NIGHT_INK[p.id] : p.ink);
  root.style.setProperty("--ws-soft", night ? "rgba(255,255,255,0.08)" : p.soft);
  root.style.setProperty("--ws-glow", p.glow);
  // The theme colour for the browser's own chrome.
  let meta = document.querySelector('meta[name="theme-color"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "theme-color";
    document.head.append(meta);
  }
  meta.content = night ? "#111113" : "#ffffff";
}

export function setAppearance(change) {
  const before = { ...appearance };
  Object.assign(appearance, change);
  try {
    localStorage.setItem(KEY, JSON.stringify(appearance));
  } catch {
    /* The choice lasts for this visit. */
  }
  applyAppearance();
  for (const fn of listeners) fn(appearance, before);
}

/** The Appearance panel's contents (rendered into a popover by app.js). */
export function appearanceHtml() {
  const radio = (group, list, value, label) => `
    <fieldset class="ap-group">
      <legend>${label}</legend>
      <div class="ap-seg" role="radiogroup" aria-label="${label}">
        ${list.map((o) => `<button type="button" role="radio" data-ap="${group}" data-value="${o.id}" aria-checked="${value === o.id}" tabindex="${value === o.id ? 0 : -1}">${o.name}</button>`).join("")}
      </div>
    </fieldset>`;
  return `
    <div class="ap">
      <h2 class="ap-title" id="pop-title">Appearance</h2>
      <fieldset class="ap-group">
        <legend>Colour</legend>
        <div class="ap-swatches" role="radiogroup" aria-label="Colour">
          ${PALETTES.map(
            (p) => `<button type="button" role="radio" class="ap-swatch" data-ap="palette" data-value="${p.id}" aria-checked="${appearance.palette === p.id}" tabindex="${appearance.palette === p.id ? 0 : -1}" style="--sw:${p.fill}">
              <i aria-hidden="true"></i><span>${p.name}</span></button>`,
          ).join("")}
        </div>
      </fieldset>
      ${radio("look", LOOKS, appearance.look, "Look")}
      ${radio("glass", GLASS, appearance.glass, "Glass")}
      ${radio("basemap", BASEMAPS, appearance.basemap, "Map")}
      <p class="ap-note">Saved in this browser. Your system’s reduced transparency and reduced motion settings always win.</p>
    </div>`;
}

applyAppearance();
