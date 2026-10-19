// Premium set chosen 19 October 2026. Every accent carries white labels at WCAG AA or better.
export const workspacePalettes = [
  {
    id: "iris",
    name: "Iris",
    accent: "#62458b",
    deep: "#463064",
    soft: "#ede6f7",
    edge: "#d9d9d3",
    glow: "#c4b0e5",
    description: "Lilac glass, deep violet accents",
  },
  {
    id: "onyx",
    name: "Onyx",
    accent: "#1d1c20",
    deep: "#111013",
    soft: "#f1f0ec",
    edge: "#d9d9d3",
    glow: "#c8b07a",
    description: "Black lacquer with a champagne-gold glow",
  },
  {
    id: "emerald",
    name: "Emerald",
    accent: "#17604a",
    deep: "#0e4334",
    soft: "#e8f2ed",
    edge: "#d9d9d3",
    glow: "#8fc4ac",
    description: "Racing green, polished and calm",
  },
  {
    id: "aubergine",
    name: "Aubergine",
    accent: "#4a2a50",
    deep: "#331b38",
    soft: "#f3eaf2",
    edge: "#d9d9d3",
    glow: "#c6a8ca",
    description: "Dark plum velvet with soft lilac glass",
  },
  {
    id: "champagne",
    name: "Champagne",
    accent: "#76603c",
    deep: "#544328",
    soft: "#f6f1e6",
    edge: "#d9d9d3",
    glow: "#dcc9a3",
    description: "Brushed gold on warm white",
  },
  {
    id: "magenta",
    name: "Magenta",
    accent: "#741a6e",
    deep: "#531150",
    soft: "#f8e8f2",
    edge: "#d9d9d3",
    glow: "#dca6d6",
    description: "Deep berry magenta, fashion-house bold",
  },
] as const;
export type WorkspacePalette = (typeof workspacePalettes)[number]["id"];
const legacyPalettes: Record<string, WorkspacePalette> = {
  coral: "iris",
  papaya: "iris",
  mulberry: "iris",
  espresso: "iris",
  graphite: "onyx",
  forest: "emerald",
  olive: "emerald",
  sand: "champagne",
  orchid: "aubergine",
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
  { id: "glass", name: "White glass", description: "Clear liquid glass, charcoal counts" },
  { id: "tinted", name: "Tinted glass", description: "Glass washed with your colour" },
  { id: "solid", name: "Solid colour", description: "Filled discs in your accent" },
  { id: "density", name: "By role count", description: "Busier places fill with more colour" },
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
