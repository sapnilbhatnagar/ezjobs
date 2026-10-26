import type { CSSProperties } from "react";
import { createTheme, type Theme } from "@mui/material";
import { defaultPalette, workspacePalettes } from "./workspacePalettes";

// The landing, login and pricing pages wear the default theme (EzJobs Pink since 26 October 2026,
// Lagoon and EzJobs Violet before it), whatever a person has chosen inside the workspace.
const teal = workspacePalettes.find((p) => p.id === defaultPalette)!;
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
      primary: { main: teal.ink, dark: teal.deep, contrastText: teal.on },
      text: { primary: "#1d1d1f", secondary: "#5f5e5a" },
    },
  });
