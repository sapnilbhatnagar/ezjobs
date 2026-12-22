import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type CSSProperties,
} from "react";
import { createTheme, useTheme } from "@mui/material";
import { useNight } from "./night";
import { themed } from "./nightColours";
import {
  PALETTE_KEY,
  readClusterStyle,
  readWorkspacePalette,
  workspacePalettes,
  type ClusterStyle,
  type WorkspacePalette,
} from "./workspacePalettes";

export function useWorkspaceAppearance() {
  const parentTheme = useTheme();
  const [paletteId, setPaletteId] =
    useState<WorkspacePalette>(() => new URLSearchParams(location.search).get("theme") === "sunset" ? "sunset" : readWorkspacePalette());
  const [clusterStyle, setClusterStyle] =
    useState<ClusterStyle>(readClusterStyle);
  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === PALETTE_KEY || event.key === null)
        setPaletteId(readWorkspacePalette());
      if (event.key === "ezjobs.clusters.v2" || event.key === null)
        setClusterStyle(readClusterStyle());
    };
    // Map and tracker are mounted together, so a choice in one must reach the other in this tab too.
    const local = () => {
      setPaletteId(readWorkspacePalette());
      setClusterStyle(readClusterStyle());
    };
    window.addEventListener("storage", sync);
    window.addEventListener("ezjobs:appearance", local);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener("ezjobs:appearance", local);
    };
  }, []);
  const palette = workspacePalettes.find((p) => p.id === paletteId)!;
  const night = useNight();
  const theme = useMemo(
    () =>
      createTheme(parentTheme, {
        palette: {
          // Text buttons and links read the main colour, so a light fill hands MUI its deep
          // shade; contained buttons are painted with the fill in materials.css.
          primary: {
            main: themed(night, palette.ink, "text"),
            dark: themed(night, palette.deep, "text"),
            contrastText: palette.on,
          },
        },
      }),
    [parentTheme, palette, night],
  );
  const choosePalette = useCallback((id: WorkspacePalette) => {
    const url = new URL(location.href);
    if (url.searchParams.has("theme")) {
      url.searchParams.delete("theme");
      history.replaceState(history.state, "", url);
    }
    setPaletteId(id);
    try {
      localStorage.setItem(PALETTE_KEY, id);
    } catch {
      /* Keep the preference for this visit. */
    }
    window.dispatchEvent(new Event("ezjobs:appearance"));
  }, []);
  const chooseClusterStyle = useCallback((id: ClusterStyle) => {
    setClusterStyle(id);
    try {
      localStorage.setItem("ezjobs.clusters.v2", id);
    } catch {
      /* Keep the preference for this visit. */
    }
    window.dispatchEvent(new Event("ezjobs:appearance"));
  }, []);
  const style = {
    "--workspace-accent": palette.accent,
    "--workspace-deep": themed(night, palette.deep, "text"),
    "--workspace-soft": themed(night, palette.soft, "surface"),
    "--workspace-edge": themed(night, palette.edge, "line"),
    "--workspace-glow": palette.glow,
    "--workspace-fill": palette.fill,
    "--workspace-on": palette.on,
    // Accent-coloured text and outlines use the deep shade when the fill is light.
    "--workspace-ink": themed(night, palette.ink, "text"),
  } as CSSProperties;
  // Dialogs, menus and popovers render in a portal outside the page, so the palette also lives on
  // the document root; without it they fell back to Iris whatever theme was chosen.
  useEffect(() => {
    const root = document.documentElement.style;
    for (const [key, value] of Object.entries(style))
      root.setProperty(key, String(value));
  }, [paletteId, night]);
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
