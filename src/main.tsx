import React from "react";
import { Ellipsis } from "lucide-react";
import ReactDOM from "react-dom/client";
import { CssBaseline, ThemeProvider, createTheme } from "@mui/material";
import SiteApp from "./SiteApp";
import "./styles.css";
import "./journey.css";
import "./editorial.css";
import "./workspace.css";
const theme = createTheme({
  palette: {
    primary: { main: "#c23855", contrastText: "#fff" },
    background: { default: "#fffbf7" },
    text: { primary: "#2d2d3a", secondary: "#6b6268" },
  },
  typography: {
    fontSize: 15,
    fontFamily:
      '-apple-system, BlinkMacSystemFont, "SF Pro Display", "Segoe UI", sans-serif',
    button: { textTransform: "none", fontWeight: 600 },
  },
  shape: { borderRadius: 18 },
  components: {
    MuiSelect: { defaultProps: { IconComponent: Ellipsis } },
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { borderRadius: 20, minHeight: 42 } },
    },
    MuiDialog: {
      styleOverrides: {
        paper: {
          borderRadius: 28,
          background: "rgba(255,255,255,.94)",
          backdropFilter: "blur(32px) saturate(1.7)",
          border: "1px solid rgba(255,255,255,.8)",
          boxShadow: "0 24px 90px rgba(20,34,55,.18),inset 0 1px 0 #fff",
        },
      },
    },
    MuiMenu: {
      styleOverrides: {
        paper: {
          borderRadius: 20,
          background: "rgba(255,255,255,.94)",
          backdropFilter: "blur(30px) saturate(1.8)",
          boxShadow: "0 12px 40px #362a2c26, inset 0 1px 0 #fff",
          border: "1px solid #ffffffbb",
          minWidth: 190,
        },
      },
    },
  },
});
ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ThemeProvider theme={theme}>
      <CssBaseline />
      <SiteApp />
    </ThemeProvider>
  </React.StrictMode>,
);
