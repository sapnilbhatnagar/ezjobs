import { useRef, useState } from "react";
import {
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
} from "@mui/material";
import { Laptop, Star, X } from "lucide-react";
import { companies } from "../data/companies";
import {
  createShortlistLink,
  priorityFor,
  type Priorities,
  type ShortlistSnapshot,
} from "../lib/shortlist";

export default function ShortlistTransfer({
  open,
  saved,
  priorities,
  incoming,
  onClose,
  onImport,
}: {
  open: boolean;
  saved: string[];
  priorities: Priorities;
  incoming: ShortlistSnapshot | null;
  onClose: () => void;
  onImport: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const [manualCopy, setManualCopy] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const ids = incoming?.saved || saved;
  const ranks = incoming?.priorities || priorities;
  const topCount = ids.filter((id) => priorityFor(id, ranks) === "top").length;
  const link = saved.length
    ? createShortlistLink(
        location.origin + location.pathname,
        saved,
        priorities,
      )
    : "";
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="xs"
      className="transfer-dialog"
    >
      <DialogTitle className="dialog-title">
        {incoming ? "Bring your shortlist here" : "Continue on the web"}
        <IconButton aria-label="Close shortlist transfer" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <div className="handoff-symbol">
          <Laptop size={28} />
        </div>
        <h2 className="handoff-title">
          Discover anywhere.
          <br />
          Take the next step here.
        </h2>
        <p>
          {incoming
            ? "Add the roles in this link to this browser, ready for a closer look."
            : "Send yourself this link and open it on a computer to bring your shortlist into the web experience."}
        </p>
        <div className="handoff-summary">
          <strong>
            {ids.length}
            <span>saved {ids.length === 1 ? "role" : "roles"}</span>
          </strong>
          <strong>
            <Star size={18} />
            {topCount}
            <span>top {topCount === 1 ? "pick" : "picks"}</span>
          </strong>
        </div>
        {incoming ? (
          <>
            <div className="import-role-list">
              {companies
                .flatMap((company) =>
                  company.jobs
                    .filter((job) => ids.includes(job.id))
                    .map((job) => (
                      <div key={job.id}>
                        <strong>{job.title}</strong>
                        <span>
                          {company.name} · {company.area}
                        </span>
                      </div>
                    )),
                )
                .slice(0, 4)}
              {ids.length > 4 && (
                <small>Plus {ids.length - 4} more roles</small>
              )}
            </div>
            <p className="handoff-note">
              Your existing saved roles are kept. Priorities from this link
              update any matching roles.
            </p>
          </>
        ) : (
          <>
            <label className="handoff-link">
              Your shortlist link
              <input
                ref={input}
                readOnly
                value={link}
                onFocus={(event) => event.currentTarget.select()}
              />
            </label>
            <p className="handoff-note">
              This link contains a snapshot of your saved roles and priorities.
              Later changes stay in each browser. Account sync will follow in a
              future version.
            </p>
            <p role="status" className="copy-status">
              {copied
                ? "Link copied. Open it on your computer to continue."
                : manualCopy
                  ? "Select and copy the link above."
                  : ""}
            </p>
          </>
        )}
      </DialogContent>
      <DialogActions className="transfer-actions">
        {incoming ? (
          <Button variant="contained" onClick={onImport}>
            Add roles to shortlist
          </Button>
        ) : (
          <Button
            variant="contained"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(link);
                setCopied(true);
                setManualCopy(false);
              } catch {
                input.current?.focus();
                input.current?.select();
                setManualCopy(true);
              }
            }}
          >
            {copied ? "Copy again" : "Copy shortlist link"}
          </Button>
        )}
      </DialogActions>
    </Dialog>
  );
}
