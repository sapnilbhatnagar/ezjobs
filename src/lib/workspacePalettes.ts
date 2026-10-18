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
    id: "graphite",
    name: "Graphite",
    accent: "#303634",
    deep: "#1f2523",
    soft: "#f4f4f1",
    edge: "#d9d9d3",
    glow: "#93a398",
    description: "Polished and quietly confident",
  },
  {
    id: "forest",
    name: "Forest",
    accent: "#285646",
    deep: "#183e31",
    soft: "#edf3ee",
    edge: "#d9d9d3",
    glow: "#91ad9c",
    description: "Fresh and grounded",
  },
  {
    id: "olive",
    name: "Olive",
    accent: "#515b35",
    deep: "#343e21",
    soft: "#f0f2e6",
    edge: "#d9d9d3",
    glow: "#bdc59c",
    description: "Soft olive, calm natural light",
  },
  {
    id: "sand",
    name: "Sand",
    accent: "#5d5849",
    deep: "#3e3a30",
    soft: "#f3f0e8",
    edge: "#d9d9d3",
    glow: "#c9c1ab",
    description: "Warm stone, soft champagne glass",
  },
  {
    id: "orchid",
    name: "Orchid",
    accent: "#654768",
    deep: "#452c48",
    soft: "#f0e8f1",
    edge: "#d9d9d3",
    glow: "#c9b2cc",
    description: "Orchid glass, muted purple accents",
  },
] as const;
export type WorkspacePalette = (typeof workspacePalettes)[number]["id"];
const legacyPalettes: Record<string, WorkspacePalette> = {
  coral: "iris",
  papaya: "iris",
  mulberry: "iris",
  espresso: "iris",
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
