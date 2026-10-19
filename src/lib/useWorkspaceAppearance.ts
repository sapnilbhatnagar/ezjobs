import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { createTheme, useTheme } from "@mui/material";
import {
  readClusterStyle,
  readWorkspacePalette,
  workspacePalettes,
  type ClusterStyle,
  type WorkspacePalette,
} from "./workspacePalettes";

export function useWorkspaceAppearance() {
  const parentTheme = useTheme();
  const [paletteId, setPaletteId] =
    useState<WorkspacePalette>(readWorkspacePalette);
  const [clusterStyle, setClusterStyle] =
    useState<ClusterStyle>(readClusterStyle);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === "ezjobs.palette" || event.key === null)
        setPaletteId(readWorkspacePalette());
      if (event.key === "ezjobs.clusters" || event.key === null)
        setClusterStyle(readClusterStyle());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const palette = workspacePalettes.find((p) => p.id === paletteId)!;
  const theme = useMemo(
    () =>
      createTheme(parentTheme, {
        palette: {
          // Text buttons and links read the main colour, so a light fill hands MUI its deep
          // shade; contained buttons are painted with the fill in materials.css.
          primary: {
            main: palette.on === "#ffffff" ? palette.accent : palette.deep,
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
  const chooseClusterStyle = useCallback((id: ClusterStyle) => {
    setClusterStyle(id);
    try {
      localStorage.setItem("ezjobs.clusters", id);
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
    "--workspace-fill": palette.fill,
    "--workspace-on": palette.on,
    // Accent-coloured text and outlines use the deep shade when the fill is light.
    "--workspace-ink": palette.on === "#ffffff" ? palette.accent : palette.deep,
  } as CSSProperties;
  return {
    paletteId,
    palette,
    theme,
    style,
    choosePalette,
    clusterStyle,
    chooseClusterStyle,
  };
}
