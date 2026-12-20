/* Workspace colour system (reimagined 19 October 2026).
 *
 * Every theme is one seed: a hue and chroma in OKLCH, and a style. All role colours come from the
 * same lightness steps, so themes share one rhythm and none looks out of place beside the others
 * (the approach of Material 3 tonal palettes, in a perceptual space). Chrome stays white; colour
 * is spent only on the primary action, the current selection and small markers.
 *
 *   fill / accent  primary surfaces. Solid L 0.45, gradient L 0.50 to 0.55, or a light seed fill
 *   on             label on the fill: white, or the theme at L 0.27 on light fills
 *   ink            accent text, rings and outlines on white (L <= 0.48, at least 4.5:1)
 *   deep           text on soft containers (L 0.33)
 *   soft           selected chips and containers (L 0.962)
 *   glow           halos and soft shadows (L 0.82)
 */
type Seed = {
  id: string;
  name: string;
  description: string;
  hue: number;
  chroma: number;
  style: "solid" | "gradient" | "light";
  /** Exact brand fill, such as the Deliveroo tile teal or the EzJobs violet. */
  fillHex?: string;
  /** Second gradient stop's hue. */
  hue2?: number;
  lightness?: number;
  glowHex?: string;
  onHex?: string;
  inkHex?: string;
  deepHex?: string;
};
const seeds = [
  {
    id: "gold",
    name: "Antique gold",
    description: "Warm gold actions and parchment selections",
    hue: 79,
    chroma: 0.09,
    style: "light",
    fillHex: "#c4a574",
    onHex: "#211e18",
    inkHex: "#75562e",
    deepHex: "#533c1d",
    glowHex: "#d7bf95",
  },
  {
    id: "cyan",
    name: "Cyan",
    description:
      "Bright cyan actions, charcoal labels and light selections",
    hue: 196.8,
    chroma: 0.126,
    style: "light",
    fillHex: "#22d3ee",
    onHex: "#232326",
    inkHex: "#232326",
    deepHex: "#232326",
  },
  {
    id: "sunset",
    name: "Sunset",
    description: "Coral orange with warm peach selections",
    hue: 42,
    chroma: 0.17,
    style: "light",
    fillHex: "#ff702f",
    onHex: "#211710",
    inkHex: "#33271f",
    deepHex: "#2a211d",
  },
  {
    // Lagoon (user choice, 26 October 2026): the product's default theme, beside the e mark's
    // amber point. White labels on the fill measure 5.5:1.
    id: "lagoon",
    name: "Lagoon",
    description: "Deep lagoon teal, calm and clear",
    hue: 186.4,
    chroma: 0.086,
    style: "solid",
    fillHex: "#0f766e",
  },
  {
    // The EzJobs brand violet (user choice, 23 October 2026), the default until Lagoon.
    id: "brand",
    name: "EzJobs Violet",
    description: "The EzJobs brand violet, bright and clear",
    hue: 284.6,
    chroma: 0.181,
    style: "solid",
    fillHex: "#6352cc",
  },
  {
    id: "teal",
    name: "Teal",
    description: "Deliveroo teal, fresh and bright",
    hue: 180,
    chroma: 0.13,
    style: "light",
    fillHex: "#00ccbc",
  },
  {
    id: "iris",
    name: "Iris",
    description: "EzPost purple, deep violet actions",
    hue: 285,
    chroma: 0.17,
    style: "solid",
  },
  {
    id: "violet",
    name: "Violet",
    description: "Bright violet gradient",
    hue: 285,
    hue2: 293,
    chroma: 0.17,
    style: "gradient",
  },
  {
    id: "onyx",
    name: "Onyx",
    description: "Black lacquer with a champagne glow",
    hue: 285,
    chroma: 0.006,
    style: "solid",
    lightness: 0.22,
    glowHex: "#c8b07a",
  },
  {
    id: "ruby",
    name: "Ruby",
    description: "Ruby red gradient, warm and confident",
    hue: 25,
    hue2: 13,
    chroma: 0.17,
    style: "gradient",
  },
  {
    id: "ruby-light",
    name: "Light Ruby",
    description: "Soft ruby fills with deep ruby labels",
    hue: 22,
    chroma: 0.15,
    style: "light",
  },
  {
    id: "rose",
    name: "Rose",
    description: "Rose into coral",
    hue: 5,
    hue2: 18,
    chroma: 0.165,
    style: "gradient",
  },
  {
    id: "jade",
    name: "Jade",
    description: "Light jade with deep green labels",
    hue: 165,
    chroma: 0.09,
    style: "light",
    fillHex: "#9be7c6",
  },
] as const satisfies readonly Seed[];

/** OKLCH to sRGB hex, reducing chroma until the colour fits the sRGB gamut. */
export function oklch(l: number, c: number, h: number): string {
  const rad = (h * Math.PI) / 180;
  for (let chroma = Math.max(0, c); ; chroma -= 0.002) {
    const a = chroma * Math.cos(rad),
      b = chroma * Math.sin(rad);
    const lms = [
      (l + 0.3963377774 * a + 0.2158037573 * b) ** 3,
      (l - 0.1055613458 * a - 0.0638541728 * b) ** 3,
      (l - 0.0894841775 * a - 1.291485548 * b) ** 3,
    ];
    const rgb = [
      4.0767416621 * lms[0] - 3.3077115913 * lms[1] + 0.2309699292 * lms[2],
      -1.2684380046 * lms[0] + 2.6097574011 * lms[1] - 0.3413193965 * lms[2],
      -0.0041960863 * lms[0] - 0.7034186147 * lms[1] + 1.707614701 * lms[2],
    ];
    if (chroma <= 0 || rgb.every((v) => v >= -0.0005 && v <= 1.0005))
      return (
        "#" +
        rgb
          .map((v) => {
            v = Math.min(1, Math.max(0, v));
            v = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055;
            return Math.round(v * 255)
              .toString(16)
              .padStart(2, "0");
          })
          .join("")
      );
  }
}
function build<S extends Seed>(seed: S) {
  const { hue: h, chroma: c } = seed;
  const tone = (l: number, chroma = c) => oklch(l, chroma, h);
  const light = seed.style === "light";
  const stops =
    seed.style === "gradient"
      ? [tone(0.5), oklch(0.55, c * 1.03, seed.hue2 ?? h)]
      : [
          light
            ? (seed.fillHex ?? tone(0.87, c * 0.5))
            : ("fillHex" in seed && seed.fillHex) ||
              tone(seed.lightness ?? 0.45),
        ];
  return {
    id: seed.id as S["id"],
    name: seed.name,
    description: seed.description,
    accent: stops[0],
    fill:
      stops.length > 1
        ? `linear-gradient(135deg, ${stops.join(", ")})`
        : stops[0],
    stops,
    on: seed.onHex ?? (light ? tone(0.27, Math.min(c, 0.08)) : "#ffffff"),
    ink: seed.inkHex ?? (light ? tone(0.46, c * 0.85) : stops[0]),
    deep: seed.deepHex ?? tone(0.33, c * 0.85),
    soft: tone(0.962, Math.min(c * 0.18, 0.03)),
    edge: "#dcdce1",
    glow: seed.glowHex ?? tone(0.82, c * 0.55),
  };
}
export const workspacePalettes = seeds.map(build);
export const defaultPalette = "gold";
export type WorkspacePalette = (typeof seeds)[number]["id"];
const legacyPalettes: Record<string, WorkspacePalette> = {
  coral: "ruby-light",
  papaya: "ruby-light",
  mulberry: "rose",
  espresso: "onyx",
  graphite: "onyx",
  forest: "jade",
  olive: "jade",
  sand: "onyx",
  orchid: "iris",
  emerald: "jade",
  aubergine: "iris",
  champagne: "onyx",
  magenta: "rose",
};
// The storage key moved to v2 when Teal became the default (19 October 2026), to v3 when the
// EzJobs violet did (23 October 2026), v4 for Lagoon and v5 for Pink and v6 for Cyan (26 October 2026),
// so every workspace starts on the user’s current brand colour.
export const PALETTE_KEY = "ezjobs.palette.v6";
export function readWorkspacePalette(): WorkspacePalette {
  try {
    const value = localStorage.getItem(PALETTE_KEY);
    return (
      workspacePalettes.find((p) => p.id === value)?.id ??
      legacyPalettes[value ?? ""] ??
      defaultPalette
    );
  } catch {
    return defaultPalette;
  }
}

// Map cluster bubbles. White liquid glass is the default; the others take the workspace colour.
export const clusterStyles = [
  {
    id: "glass",
    name: "White glass",
    description: "Clear liquid glass, charcoal counts",
  },
  {
    id: "tinted",
    name: "Tinted glass",
    description: "Glass washed with your colour",
  },
  {
    id: "solid",
    name: "Solid colour",
    description: "Filled discs in your accent",
  },
  {
    id: "density",
    name: "By role count",
    description: "Busier places fill with more colour",
  },
] as const;
export type ClusterStyle = (typeof clusterStyles)[number]["id"];
export function readClusterStyle(): ClusterStyle {
  try {
    const value = localStorage.getItem("ezjobs.clusters.v2");
    return clusterStyles.find((c) => c.id === value)?.id ?? "glass";
  } catch {
    return "glass";
  }
}
