import { useId, useState, type CSSProperties } from "react";
import { IconButton, Popover } from "@mui/material";
import Tooltip from "./Tooltip";
import { Palette, X } from "lucide-react";
import {
  clusterStyles,
  workspacePalettes,
  type ClusterStyle,
  type WorkspacePalette,
} from "../lib/workspacePalettes";

export default function WorkspaceColourPicker({
  value,
  onChange,
  clusterStyle,
  onClusterStyleChange,
}: {
  value: WorkspacePalette;
  onChange: (id: WorkspacePalette) => void;
  /** Only the map shows clusters, so the tracker leaves these out. */
  clusterStyle?: ClusterStyle;
  onClusterStyleChange?: (id: ClusterStyle) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const id = useId();
  // The popover is portalled outside the workspace shell, so it carries the colour itself.
  const current =
    workspacePalettes.find((p) => p.id === value) ?? workspacePalettes[0];
  return (
    <>
      <Tooltip title="Workspace colours">
        <IconButton
          className="palette-toggle glass"
          aria-label="Choose workspace colour"
          aria-haspopup="dialog"
          aria-expanded={!!anchor}
          aria-controls={anchor ? id : undefined}
          onClick={(e) => setAnchor(e.currentTarget)}
        >
          <Palette size={20} />
        </IconButton>
      </Tooltip>
      <Popover
        open={!!anchor}
        anchorEl={anchor}
        onClose={() => setAnchor(null)}
        anchorOrigin={{ vertical: "bottom", horizontal: "right" }}
        transformOrigin={{ vertical: "top", horizontal: "right" }}
        slotProps={{ paper: { className: "workspace-colour-panel" } }}
      >
        <section
          role="dialog"
          aria-modal="true"
          aria-labelledby={`${id}-title`}
          id={id}
          style={
            {
              "--workspace-accent": current.accent,
              "--workspace-deep": current.deep,
              "--workspace-soft": current.soft,
              "--workspace-glow": current.glow,
              "--workspace-fill": current.fill,
              "--workspace-on": current.on,
              "--workspace-ink": current.ink,
            } as CSSProperties
          }
        >
          <header>
            <div>
              <h2 id={`${id}-title`}>Make it yours</h2>
              <p>One accent for your actions. Everything around it stays neutral.</p>
            </div>
            <IconButton
              aria-label="Close workspace colours"
              onClick={() => setAnchor(null)}
            >
              <X size={18} />
            </IconButton>
          </header>
          <div
            className="workspace-colour-grid"
            role="group"
            aria-label="Workspace colours"
          >
            {workspacePalettes.map((p) => (
              <button
                key={p.id}
                aria-label={`${p.name} workspace`}
                aria-pressed={value === p.id}
                onClick={() => onChange(p.id)}
                style={
                  {
                    "--choice-fill": p.fill,
                    "--choice-on": p.on,
                    "--choice-soft": p.soft,
                    "--choice-deep": p.deep,
                  } as CSSProperties
                }
              >
                <span className="workspace-colour-scene" aria-hidden="true">
                  <i className="scene-bubble">12</i>
                  <i className="scene-primary">Top pick</i>
                  <i className="scene-chip">Saved</i>
                </span>
                <span className="workspace-colour-name">
                  <i />
                  {p.name}
                </span>
                <small>{value === p.id ? "Selected" : p.description}</small>
              </button>
            ))}
          </div>
          {clusterStyle && onClusterStyleChange && (
            <>
              <h3 className="workspace-colour-subhead" id={`${id}-clusters`}>
                Map clusters
              </h3>
              <div
                className="cluster-style-grid"
                role="group"
                aria-labelledby={`${id}-clusters`}
              >
                {clusterStyles.map((c) => (
                  <button
                    key={c.id}
                    aria-pressed={clusterStyle === c.id}
                    aria-label={`${c.name}. ${c.description}`}
                    onClick={() => onClusterStyleChange(c.id)}
                  >
                    <span
                      className="cluster-style-preview"
                      data-style={c.id}
                      aria-hidden="true"
                    >
                      <i>4</i>
                      <i>12</i>
                    </span>
                    <span>{c.name}</span>
                  </button>
                ))}
              </div>
            </>
          )}
          <p className="workspace-colour-note" role="status">
            {current.description}. Saved
            for this browser, across your map and tracker.
          </p>
        </section>
      </Popover>
    </>
  );
}
