// The top-right controls, identical on Job List, Job Map and Tracker (founder, 9 December 2026:
// "the top nav is different in each view"): the product switch, colour, sound and the account,
// in one order, at one size, with one stylesheet.
import WorkspaceNav from "./WorkspaceNav";
import WorkspaceColourPicker from "./WorkspaceColourPicker";
import SoundToggle from "./SoundToggle";
import AccountPill from "./AccountPill";
import type { ClusterStyle, WorkspacePalette } from "../lib/workspacePalettes";
import "../product-controls.css";

export default function ProductControls({
  current,
  mapHref,
  palette,
  onPalette,
  clusterStyle,
  onClusterStyle,
  onShortcuts,
  onAbout,
}: {
  current: "list" | "map" | "tracker";
  mapHref?: string;
  palette: WorkspacePalette;
  onPalette: (id: WorkspacePalette) => void;
  clusterStyle?: ClusterStyle;
  onClusterStyle?: (id: ClusterStyle) => void;
  onShortcuts?: () => void;
  onAbout?: () => void;
}) {
  return (
    <div className="product-controls">
      <div className={current === "map" ? "map-workspace-nav" : undefined}>
        <WorkspaceNav current={current} mapHref={mapHref} />
      </div>
      <WorkspaceColourPicker
        value={palette}
        onChange={onPalette}
        clusterStyle={clusterStyle}
        onClusterStyleChange={onClusterStyle}
      />
      <SoundToggle />
      <AccountPill onShortcuts={onShortcuts} onAbout={onAbout} />
    </div>
  );
}
