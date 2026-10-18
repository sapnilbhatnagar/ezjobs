import { useCallback, useMemo, useState, type CSSProperties } from "react";
import { createTheme, useTheme } from "@mui/material";
import {
  readWorkspacePalette,
  workspacePalettes,
  type WorkspacePalette,
} from "./workspacePalettes";

export function useWorkspaceAppearance() {
  const parentTheme = useTheme();
  const [paletteId, setPaletteId] =
    useState<WorkspacePalette>(readWorkspacePalette);
  const palette = workspacePalettes.find((p) => p.id === paletteId)!;
  const theme = useMemo(
    () =>
      createTheme(parentTheme, {
        palette: {
          primary: {
            main: palette.accent,
            dark: palette.deep,
            contrastText: "#fff",
          },
        },
      }),
    [parentTheme, palette],
  );
  const choosePalette = useCallback((id: WorkspacePalette) => {
    setPaletteId(id);
    try {
      localStorage.setItem("ezjobs.palette", id);
    } catch {
      /* Keep the preference for this visit. */
    }
  }, []);
  const style = {
    "--workspace-accent": palette.accent,
    "--workspace-deep": palette.deep,
    "--workspace-soft": palette.soft,
    "--workspace-edge": palette.edge,
    "--workspace-glow": palette.glow,
  } as CSSProperties;
  return { paletteId, palette, theme, style, choosePalette };
}
