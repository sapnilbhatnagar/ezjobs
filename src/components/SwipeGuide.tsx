import { useState } from "react";
import { Button, Dialog, DialogActions, DialogContent, DialogTitle, IconButton } from "@mui/material";
import { Bookmark, Clock3, Laptop, X } from "lucide-react";

const COACH_KEY = "ezjobs.swipe-coach.v1";

/** Whether the one-time swipe coach still has to appear on this browser. */
export function useSwipeCoach() {
  const [pending, setPending] = useState(() => {
    try {
      return localStorage.getItem(COACH_KEY) !== "seen";
    } catch {
      return false;
    }
  });
  const dismiss = () => {
    setPending(false);
    try {
      localStorage.setItem(COACH_KEY, "seen");
    } catch {
      /* It shows again next visit. */
    }
  };
  return [pending, dismiss] as const;
}

/** A short tip above the first role, shown once. The card beside it demonstrates both swipes. */
export function SwipeCoach({ onDone, onGuide }: { onDone: () => void; onGuide: () => void }) {
  return (
    <div className="swipe-coach" role="note">
      <p>
        <strong>Swipe right to apply on web.</strong> Swipe left to keep a role for later.
      </p>
      <span>
        <button onClick={onGuide}>Show me</button>
        <button onClick={onDone}>Got it</button>
      </span>
    </div>
  );
}

/** The replayable guide: a finite demonstration and the same actions in words. */
export function SwipeGuide({ open, onClose }: { open: boolean; onClose: () => void }) {
  const [take, setTake] = useState(0);
  return (
    <Dialog open={open} onClose={onClose} fullWidth maxWidth="xs" className="swipe-guide-dialog">
      <DialogTitle className="dialog-title">
        Save here, apply on the web
        <IconButton aria-label="Close swipe guide" onClick={onClose}>
          <X size={20} />
        </IconButton>
      </DialogTitle>
      <DialogContent>
        <div className="swipe-demo" key={take} aria-hidden="true">
          <div className="swipe-demo-under is-right">
            <Laptop size={16} /> Apply on web
          </div>
          <div className="swipe-demo-under is-left">
            Later <Clock3 size={16} />
          </div>
          <div className="swipe-demo-card">
            <span className="swipe-demo-logo" />
            <span className="swipe-demo-lines">
              <i />
              <i />
            </span>
            <span className="swipe-demo-actions">
              <Bookmark size={15} />
              <b>Apply on web</b>
            </span>
          </div>
          <span className="swipe-demo-finger" />
        </div>
        <dl className="swipe-legend">
          <div>
            <dt>
              <Laptop size={16} aria-hidden="true" /> Swipe right
            </dt>
            <dd>
              Apply on web. The role is saved and added to your tracker at Prioritised, ready for the
              application on the web.
            </dd>
          </div>
          <div>
            <dt>
              <Clock3 size={16} aria-hidden="true" /> Swipe left
            </dt>
            <dd>Later. The role stays saved. Notes, stages and follow-ups in your tracker are kept.</dd>
          </div>
          <div>
            <dt>
              <Bookmark size={16} aria-hidden="true" /> No swiping needed
            </dt>
            <dd>
              Use Save and Apply on web on every card, or the Right and Left arrow keys on a role title.
              Short or mostly vertical drags change nothing.
            </dd>
          </div>
        </dl>
      </DialogContent>
      <DialogActions>
        <Button onClick={() => setTake((n) => n + 1)}>Play again</Button>
        <Button variant="contained" onClick={onClose}>
          Done
        </Button>
      </DialogActions>
    </Dialog>
  );
}
