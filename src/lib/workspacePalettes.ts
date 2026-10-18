export const workspacePalettes = [
  {
    id: "iris",
    name: "Iris",
    accent: "#62458b",
    deep: "#463064",
    soft: "#ede6f7",
    edge: "#d9d9d3",
    glow: "#c4b0e5",
    description: "Inspired by your Material reference",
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
