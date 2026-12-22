// Night values for the colours the product already uses. Each colour keeps its hue and moves to the
// lightness its job needs on a dark page, so one stylesheet serves both themes. The build applies
// this to every stylesheet (scripts/nightTheme.ts); components use `themed` for colours set in code.
export type ColourJob = "surface" | "text" | "line" | "shadow";

type Lch = { l: number; c: number; h: number; a: number };
const linear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const gamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function read(colour: string): Lch | null {
  const text = colour.trim().toLowerCase();
  let rgb: number[], a = 1;
  if (text === "white") rgb = [1, 1, 1];
  else if (text === "black") rgb = [0, 0, 0];
  else if (/^#(?:[\da-f]{3,4}|[\da-f]{6}|[\da-f]{8})$/.test(text)) {
    let hex = text.slice(1);
    if (hex.length < 5) hex = [...hex].map((d) => d + d).join("");
    const parts = hex.match(/../g)!.map((d) => parseInt(d, 16) / 255);
    rgb = parts.slice(0, 3);
    a = parts[3] ?? 1;
  } else {
    const parts = text.match(/^rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:\s*[,/]\s*([\d.]+)(%?))?\s*\)$/);
    if (!parts) return null;
    rgb = parts.slice(1, 4).map((v) => Number(v) / 255);
    if (parts[4]) a = Number(parts[4]) / (parts[5] ? 100 : 1);
  }
  const [r, g, b] = rgb.map(linear);
  const x = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const y = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const z = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const p = 1.9779984951 * x - 2.428592205 * y + 0.4505937099 * z;
  const q = 0.0259040371 * x + 0.7827717662 * y - 0.808675766 * z;
  return { l: 0.2104542553 * x + 0.793617785 * y - 0.0040720468 * z, c: Math.hypot(p, q), h: Math.atan2(q, p), a };
}

function write({ l, c, h, a }: Lch): string {
  for (let chroma = c; ; chroma -= 0.004) {
    const p = Math.max(chroma, 0) * Math.cos(h), q = Math.max(chroma, 0) * Math.sin(h);
    const x = (l + 0.3963377774 * p + 0.2158037573 * q) ** 3;
    const y = (l - 0.1055613458 * p - 0.0638541728 * q) ** 3;
    const z = (l - 0.0894841775 * p - 1.291485548 * q) ** 3;
    const rgb = [
      4.0767416621 * x - 3.3077115913 * y + 0.2309699292 * z,
      -1.2684380046 * x + 2.6097574011 * y - 0.3413193965 * z,
      -0.0041960863 * x - 0.7034186147 * y + 1.707614701 * z,
    ];
    if (chroma > 0 && rgb.some((v) => v < -0.0005 || v > 1.0005)) continue;
    const parts = rgb.map((v) => gamma(Math.min(1, Math.max(0, v))));
    if (a < 1) parts.push(a);
    return "#" + parts.map((v) => Math.round(v * 255).toString(16).padStart(2, "0")).join("");
  }
}

// Neutrals take the warm tint of the Admin night theme.
const warm = (l: number, a: number): Lch => ({ l, c: 0.007, h: 1.45, a });

export function nightColour(colour: string, job: ColourJob): string {
  const from = read(colour);
  if (!from || from.a === 0) return colour;
  const { l, c, h, a } = from, neutral = c < 0.022;
  const at = (to: number, chroma = c) => write(neutral ? warm(to, a) : { l: to, c: chroma, h, a });
  switch (job) {
    case "surface":
      // Tints of black over a page become tints of white. Heavy ones are backdrops and stay dark.
      if (l < 0.4 && a < 0.35) return write(warm(0.95, a));
      if (l >= 0.985) return write(warm(0.256, a));
      if (l >= 0.82) return at(0.305, Math.min(c, 0.035));
      if (l >= 0.7) return at(0.4, Math.min(c, 0.08));
      if (l < 0.4) return at(0.37);
      return colour;
    case "text":
      if (l >= 0.7) return colour;
      return at(l < 0.36 ? 0.945 : 0.945 - (l - 0.36) * 0.62, Math.min(c, 0.11));
    case "line":
      if (l < 0.4) return a < 0.5 ? write(warm(0.95, Math.min(1, a * 1.2))) : at(0.85);
      if (l >= 0.7) return at(0.36, Math.min(c, 0.05));
      return at(0.68);
    case "shadow":
      // A light edge would glow on a dark surface. Dark shadows work in both themes.
      return l > 0.7 ? write(warm(0.95, a * 0.07)) : colour;
  }
}

/** The colour for the theme in use, for values set in code. */
export const themed = (night: boolean, colour: string, job: ColourJob) => (night ? nightColour(colour, job) : colour);

const literal = /#[\da-f]{3,8}\b|\brgba?\([^()]*\)|\b(?:white|black)\b/gi;

function jobOf(property: string): ColourJob | null {
  const name = property.toLowerCase();
  if (name.startsWith("--")) {
    if (/shadow|lift/.test(name)) return "shadow";
    if (/(?:^|-)on(?:-|$)/.test(name)) return null;
    if (/line|hair|edge|rim|ring/.test(name)) return "line";
    if (/fill|bg|surface|canvas|paper|soft|glass/.test(name)) return "surface";
    if (/ink|text|muted|secondary|accent|deep|dark|stage|gold|-t\d/.test(name)) return "text";
    return "surface";
  }
  if (/shadow|^filter$/.test(name)) return "shadow";
  if (/^background/.test(name)) return "surface";
  if (/^(?:border|outline|column-rule|text-decoration|scrollbar)/.test(name)) return "line";
  if (/^(?:color|fill|stroke|caret-color|-webkit-text-fill-color)$/.test(name)) return "text";
  return null;
}

// A white label needs dark ink at night when its fill is a text colour, because those turn light.
const turnsLight = /^var\(--(?!workspace-accent)[\w-]*(?:gold|ink|deep|accent|jl-fill|text-1)/;

/**
 * Rewrites one value to named colours and records each name with its day and night value.
 * Returns null when the value holds nothing that changes. `fill` is the background beside a label.
 */
export function nameColours(property: string, value: string, names: Map<string, [string, string]>, fill = ""): string | null {
  const job = jobOf(property);
  if (!job || /url\(/i.test(value)) return null;
  const name = (colour: string, as: ColourJob) => {
    const label = property === "color" && turnsLight.test(fill) && /^(?:#fff(?:fff)?|white)$/i.test(colour);
    const night = label ? "#211e18" : nightColour(colour, as);
    if (night === colour) return colour;
    const key = "--" + (label ? "b" : as[1]) + colour.toLowerCase().replace(/[^\da-z]+/g, "_").replace(/^_|_$/g, "");
    names.set(key, [colour, night]);
    return `var(${key})`;
  };
  // A shadow with no blur is a drawn edge.
  const layers = job === "shadow" ? value.split(/,(?![^(]*\))/) : [value];
  const next = layers.map((layer) => layer.replace(literal, (colour) =>
    name(colour, job === "shadow" && /(?:^|\s)0 0 0 [\d.]+px/.test(layer) ? "line" : job))).join(",");
  return next === value ? null : next;
}
