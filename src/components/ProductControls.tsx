// The top-right controls, identical on Job List, Job Map and Tracker (founder, 9 December 2026:
// "the top nav is different in each view"): the product switch, colour, sound and the account,
// in one order, at one size, with one stylesheet.
import { useState, useEffect } from "react";
import { Popover } from "@mui/material";
import { Menu, Moon, Sun } from "lucide-react";
import { AppLink } from "../lib/navigation";
import { useAuth } from "../lib/Auth";
import { useAccess } from "../lib/Access";
import { setNight, useNight } from "../lib/night";
import { PRICING } from "../lib/accessRules";
import WorkspaceNav from "./WorkspaceNav";
import WorkspaceColourPicker from "./WorkspaceColourPicker";
import SoundToggle from "./SoundToggle";
import AccountPill from "./AccountPill";
import type { ClusterStyle, WorkspacePalette } from "../lib/workspacePalettes";
import "../product-controls.css";

export default function ProductControls({
  current,
  appearance,
  mapHref,
  listHref = "/?list=1",
  palette,
  onPalette,
  clusterStyle,
  onClusterStyle,
  onShortcuts,
}: ({
  current: "admin";
  appearance: React.ReactNode;
  palette?: never;
  onPalette?: never;
} | {
  appearance?: never;
  current: "list" | "directory" | "map" | "tracker" | "auto-apply" | "pricing" | "about";
  palette: WorkspacePalette;
  onPalette: (id: WorkspacePalette) => void;
}) & {
  mapHref?: string;
  listHref?: string;
  clusterStyle?: ClusterStyle;
  onClusterStyle?: (id: ClusterStyle) => void;
  onShortcuts?: () => void;
}) {
  const access = useAccess();
  const { user } = useAuth();
  const night = useNight();
  const [anchor, setAnchor] = useState<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!anchor) return;
    const close = () => setAnchor(null);
    window.addEventListener("popstate", close);
    const wide = matchMedia("(min-width: 1201px)");
    wide.addEventListener("change", close);
    return () => {
      window.removeEventListener("popstate", close);
      wide.removeEventListener("change", close);
    };
  }, [anchor]);
  const links = (
    <>
      <a href="/guides">Guides</a>
      <AppLink href="/about" aria-current={current === "about" ? "page" : undefined}>About</AppLink>
      <AppLink
        href="/pricing"
        aria-current={current === "pricing" ? "page" : undefined}
      >
        Pricing
      </AppLink>
      {!access.active && !access.loading && !access.admin && (
        <button
          type="button"
          className="pc-upgrade"
          onClick={() => {
            setAnchor(null);
            access.openPaywall();
          }}
        >
          Unlock all roles from £{PRICING[0].price.toFixed(2)}
        </button>
      )}
    </>
  );
  return (
    <div className="product-controls">
      <div className={current === "map" ? "map-workspace-nav" : undefined}>
        <WorkspaceNav current={current} mapHref={mapHref} listHref={listHref} />
      </div>
      <div className="pc-links">{links}</div>
      {current === "admin" ? appearance : <WorkspaceColourPicker
        value={palette}
        onChange={onPalette}
        clusterStyle={clusterStyle}
        onClusterStyleChange={onClusterStyle}
      />}
      {current !== "admin" && (
        <button type="button" className="theme-toggle" onClick={() => setNight(!night)} title={night ? "Use light theme" : "Use dark theme"} aria-label={night ? "Use light theme" : "Use dark theme"}>
          {night ? <Sun size={16} /> : <Moon size={16} />}
        </button>
      )}
      <SoundToggle />
      {!user && (
        <AppLink className="pc-sign" href="/login">
          Sign in
        </AppLink>
      )}
      <AccountPill onShortcuts={onShortcuts} />

      <button
        className="pc-menu"
        aria-label="More navigation"
        aria-haspopup="dialog"
        aria-expanded={!!anchor}
        onClick={(e) => setAnchor(e.currentTarget)}
      >
        <Menu size={16} />
      </button>
      <Popover
        slotProps={{
          paper: {
            role: "dialog",
            "aria-label": "Navigation",
            className: "pc-menu-paper",
          },
        }}
        anchorEl={anchor}
        open={!!anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
      >
        <nav
          className="pc-dropdown"
          aria-label="More pages"
          onClick={() => setAnchor(null)}
        >
          <AppLink href={mapHref ?? "/map"}>Job Maps</AppLink>
          <AppLink href={listHref}>Job List</AppLink>
          <AppLink href="/tracker">Job Tracker</AppLink>
          <AppLink href="/auto-apply" aria-current={current === "auto-apply" ? "page" : undefined}>Auto Apply</AppLink>
          <AppLink
            href="/jobs"
            aria-current={current === "directory" ? "page" : undefined}
          >
            Directory
          </AppLink>
          {links}
        </nav>
      </Popover>
    </div>
  );
}
