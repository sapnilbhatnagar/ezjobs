import type { CSSProperties } from "react";
import { createTheme, type Theme } from "@mui/material";
import { workspacePalettes } from "./workspacePalettes";

// The landing and login pages wear the default Teal theme (19 October 2026), whatever a
// person has chosen inside the workspace.
const teal = workspacePalettes.find((p) => p.id === "teal")!;
export const tealVars = {
  "--workspace-accent": teal.accent,
  "--workspace-fill": teal.fill,
  "--workspace-on": teal.on,
  "--workspace-ink": teal.ink,
  "--workspace-deep": teal.deep,
  "--workspace-soft": teal.soft,
  "--workspace-glow": teal.glow,
} as CSSProperties;
export const tealTheme = (parent: Theme) =>
  createTheme(parent, {
    palette: {
      primary: { main: teal.ink, dark: teal.deep, contrastText: "#fff" },
      text: { primary: "#1d1d1f", secondary: "#5f5e5a" },
    },
  });
