// Palettes, 19 October 2026. Iris is built on the EzPost tile purple (#a5a0f9). Ruby, Rose, Jade
// and Violet are the user's prioritised Theme Studio picks, with gradient stops deepened so white
// labels stay at WCAG AA. `fill` paints primary surfaces; `on` is the label colour on that fill.
export const workspacePalettes = [
  {
    id: "iris",
    name: "Iris",
    accent: "#49379e",
    deep: "#332178",
    soft: "#eeeeff",
    edge: "#d9d9d3",
    glow: "#a5a0f9",
    fill: "#49379e",
    on: "#ffffff",
    description: "EzPost purple glass, deep violet accents",
  },
  {
    id: "onyx",
    name: "Onyx",
    accent: "#1d1c20",
    deep: "#111013",
    soft: "#f1f0ec",
    edge: "#d9d9d3",
    glow: "#c8b07a",
    fill: "#1d1c20",
    on: "#ffffff",
    description: "Black lacquer with a champagne-gold glow",
  },
  {
    id: "ruby",
    name: "Ruby",
    accent: "#bd3838",
    deep: "#721216",
    soft: "#fef0ee",
    edge: "#d9d9d3",
    glow: "#f2a7a4",
    fill: "linear-gradient(135deg, #bd3838, #c53a57)",
    on: "#ffffff",
    description: "Ruby red gradient, warm and confident",
  },
  {
    id: "rose",
    name: "Rose",
    accent: "#b83962",
    deep: "#701034",
    soft: "#feeff2",
    edge: "#d9d9d3",
    glow: "#f0a6b6",
    fill: "linear-gradient(135deg, #b83962, #c63f4f)",
    on: "#ffffff",
    description: "Rose into coral, soft and bold",
  },
  {
    id: "jade",
    name: "Jade",
    accent: "#9be7c6",
    deep: "#024c35",
    soft: "#ecf5f0",
    edge: "#d9d9d3",
    glow: "#a1c8b6",
    fill: "#9be7c6",
    on: "#012619",
    description: "Light jade buttons with deep green labels",
  },
  {
    id: "violet",
    name: "Violet",
    accent: "#6353c5",
    deep: "#3a267e",
    soft: "#f1f0fd",
    edge: "#d9d9d3",
    glow: "#b9b4fb",
    fill: "linear-gradient(135deg, #6353c5, #7859cf)",
    on: "#ffffff",
    description: "Bright violet gradient with periwinkle glass",
  },
] as const;
export type WorkspacePalette = (typeof workspacePalettes)[number]["id"];
const legacyPalettes: Record<string, WorkspacePalette> = {
  coral: "iris",
  papaya: "iris",
  mulberry: "iris",
  espresso: "iris",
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
export function readWorkspacePalette(): WorkspacePalette {
  try {
    const value = localStorage.getItem("ezjobs.palette");
    return (
      workspacePalettes.find((p) => p.id === value)?.id ??
      legacyPalettes[value ?? ""] ??
      "iris"
    );
  } catch {
    return "iris";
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
    const value = localStorage.getItem("ezjobs.clusters");
    return clusterStyles.find((c) => c.id === value)?.id ?? "glass";
  } catch {
    return "glass";
  }
}
