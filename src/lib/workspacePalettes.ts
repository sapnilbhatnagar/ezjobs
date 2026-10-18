export const workspacePalettes = [
  {
    id: "coral",
    name: "Coral",
    accent: "#c23855",
    deep: "#9e2943",
    soft: "#fff0f3",
    edge: "#e7bbc5",
    glow: "#fa526f",
    description: "The EzJobs original",
  },
  {
    id: "papaya",
    name: "Papaya",
    accent: "#b83b26",
    deep: "#92301f",
    soft: "#fff2e9",
    edge: "#e8bfa8",
    glow: "#f57448",
    description: "A little sunshine",
  },
  {
    id: "mulberry",
    name: "Mulberry",
    accent: "#a43865",
    deep: "#82274e",
    soft: "#fbeef4",
    edge: "#dfb6c7",
    glow: "#dc6c96",
    description: "Rich and playful",
  },
] as const;
export type WorkspacePalette = (typeof workspacePalettes)[number]["id"];
export function readWorkspacePalette(): WorkspacePalette {
  try {
    const value = localStorage.getItem("ezjobs.palette");
    return workspacePalettes.find((p) => p.id === value)?.id ?? "coral";
  } catch {
    return "coral";
  }
}
