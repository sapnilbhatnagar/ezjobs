import type { CSSProperties } from "react";
import { createTheme, type Theme } from "@mui/material";
import { defaultPalette, workspacePalettes } from "./workspacePalettes";

// Public marketing pages use the default palette independently of workspace preferences.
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
      text: { primary: "#1d1d1f", secondary: "#6e6e73" },
    },
  });
