import React from "react";
import ReactDOM from "react-dom/client";
import {
  CssBaseline,
  ThemeProvider,
  createTheme,
  GlobalStyles,
} from "@mui/material";
import {
  actions,
  cssDesignTokens,
  displayFont,
  surfaces,
} from "./lib/designTokens";
import { useNight } from "./lib/night";
import { themed } from "./lib/nightColours";
import SiteApp, { opening } from "./SiteApp";
import { workspacePath } from "./lib/cityAtlas";
import { initialiseAnalytics } from "./lib/analytics";
import "./styles.css";
import "./journey.css";
import "./editorial.css";
import "./workspace.css";
import "./materials.css";
import "./billing.css";
import "./folio.css";
import "./experience.css";
initialiseAnalytics(workspacePath);
// A release replaces the app's files, so a page opened before it can ask for one that has gone, which
// would leave a blank screen. Load the new version once, and never while the connection is down.
window.addEventListener("vite:preloadError", () => {
  try {
    if (!navigator.onLine || Date.now() - Number(sessionStorage.getItem("ezjobs.reloaded")) < 60_000) return;
    sessionStorage.setItem("ezjobs.reloaded", String(Date.now()));
    location.reload();
  } catch {
    /* Without storage a second failure could reload for ever. */
  }
});
// Keep the select indicator in the shell so page icons can load with their routes.
function SelectDots({ className }: { className?: string }) {
  return (
    <svg className={className} aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="currentColor">
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="12" r="2" />
      <circle cx="19" cy="12" r="2" />
    </svg>
  );
}

const themeFor = (night: boolean) => createTheme({
  palette: {
    mode: night ? "dark" : "light",
    primary: {
      main: themed(night, actions.primary, "text"),
      dark: themed(night, actions.hover, "text"),
      contrastText: actions.on,
    },
    background: { default: night ? "#191816" : surfaces.canvas, paper: themed(night, surfaces.paper, "surface") },
    text: { primary: themed(night, surfaces.ink, "text"), secondary: themed(night, surfaces.secondary, "text") },
  },
  typography: {
    fontSize: 15,
    fontFamily:
      displayFont,
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: { borderRadius: 18 },
  components: {
    MuiSelect: { defaultProps: { IconComponent: SelectDots } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 20, minHeight: 42 } },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 28,
          background: themed(night, "rgba(255,255,255,.94)", "surface"),
          backdropFilter: "blur(32px) saturate(1.7)",
          border: `1px solid ${themed(night, "rgba(255,255,255,.8)", "line")}`,
          boxShadow: `0 24px 90px rgba(24,24,22,.16),inset 0 1px 0 ${themed(night, "#fff", "shadow")}`,
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
          background: themed(night, "rgba(255,255,255,.94)", "surface"),
          backdropFilter: "blur(30px) saturate(1.8)",
          boxShadow: `0 12px 40px #20202024, inset 0 1px 0 ${themed(night, "#fff", "shadow")}`,
          border: `1px solid ${themed(night, "#ffffffbb", "line")}`,
          minWidth: 190,
        },
      },
    },
  },
});
const themes = { day: themeFor(false), night: themeFor(true) };
const tokens = {
  day: <GlobalStyles styles={{ ":root": cssDesignTokens(false) }} />,
  night: <GlobalStyles styles={{ ":root": cssDesignTokens(true) }} />,
};
function Root() {
  const mode = useNight() ? "night" : "day";
  return (
    <ThemeProvider theme={themes[mode]}>
      {tokens[mode]}
      <CssBaseline />
      <SiteApp />
    </ThemeProvider>
  );
}
void opening.then(() =>
  ReactDOM.createRoot(document.getElementById("root")!).render(
    <React.StrictMode>
      <Root />
    </React.StrictMode>,
  ),
);
