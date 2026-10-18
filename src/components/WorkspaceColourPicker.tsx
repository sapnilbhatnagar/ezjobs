import { useId, useState, type CSSProperties } from "react";
import { IconButton, Popover, Tooltip } from "@mui/material";
import { Palette, X } from "lucide-react";
import {
  workspacePalettes,
  type WorkspacePalette,
} from "../lib/workspacePalettes";

export default function WorkspaceColourPicker({
  value,
  onChange,
}: {
  value: WorkspacePalette;
  onChange: (id: WorkspacePalette) => void;
}) {
  const [anchor, setAnchor] = useState<HTMLElement | null>(null);
  const id = useId();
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
        >
          <header>
            <div>
              <h2 id={`${id}-title`}>Make it yours</h2>
              <p>A little colour for your workspace.</p>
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
                    "--choice-accent": p.accent,
                    "--choice-soft": p.soft,
                  } as CSSProperties
                }
              >
                <span className="workspace-colour-preview" aria-hidden="true">
                  <i />
                  <span>
                    <b />
                    <b />
                    <b />
                  </span>
                  <b className="colour-preview-dot" />
                </span>
                <span className="workspace-colour-name">
                  <i />
                  {p.name}
                </span>
                <small>{value === p.id ? "Selected" : "Preview"}</small>
              </button>
            ))}
          </div>
          <p className="workspace-colour-note" role="status">
            {workspacePalettes.find((p) => p.id === value)?.description}. Saved
            for this browser, across your map and tracker.
          </p>
        </section>
      </Popover>
    </>
  );
}
