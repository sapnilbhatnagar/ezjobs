import { useEffect, useRef, useState } from "react";
import { Bookmark, X } from "lucide-react";
import { AppLink } from "../lib/navigation";
import { DEFAULT_POSTED } from "../../shared/postingWindows";
import "./view-welcome.css";

const key = "ezjobs.view-intro.v1";
let dismissed = false;

// A direct search, saved link or sign-in return should open its destination.
function shouldWelcome() {
  if (dismissed || location.pathname !== "/" || location.hash) return false;
  // Don't interrupt a switch from Tracker, Maps or a shared search.
  const entry = performance.getEntriesByType("navigation")[0];
  if (entry && entry.name !== location.href) return false;
  for (const name of new URLSearchParams(location.search).keys()) {
    if (!/^(utm_.*|ref|gclid|fbclid)$/i.test(name)) return false;
  }
  try { return !localStorage.getItem(key); } catch { return true; }
}

function ListPreview() {
  return (
    <svg className="view-preview" viewBox="0 0 240 100" aria-hidden="true">
      {[0, 1, 2].map(i => (
        <g key={i} transform={`translate(22 ${10 + 28 * i})`}>
          <rect width="196" height="24" rx="4" fill="#fffdf9" stroke="#d8cbb6" />
          <rect x="7" y="5" width="14" height="14" rx="3" fill={["#b38a4e","#586f6a","#83786b"][i]} />
          <path d={`M29 9h${[88,65,80][i]} M29 15h${[51,76,44][i]}`} stroke="#847962" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M179 7h7v10l-3.5-2.5L179 17z" stroke="#88652f" fill={i === 0 ? "#ae8240" : "none"} />
        </g>
      ))}
    </svg>
  );
}

function MapPreview() {
  return (
    <svg className="view-preview" viewBox="0 0 240 100" aria-hidden="true">
      <path d="M-2 30H64L94 0M28 0V100M-5 80L70 40H232M75 100V0M123 100V0M167 100V0M200 100V0M153 0L240 85M0 56H240M0 14H240M100 87H240" fill="none" stroke="#fffdf9" strokeWidth="4" />
      <path d="M-4 97C52 101 50 52 92 58S150 89 172 57S164 18 246 22" fill="none" stroke="#9fbdbd" strokeWidth="12" />
      {[[57,27],[135,44],[205,62]].map(([x,y]) => (
        <g key={x} transform={`translate(${x} ${y})`}>
          <path d="M0 15C-3 10-10 4-10-2a10 10 0 0 1 20 0C10 4 3 10 0 15Z" fill="#916c34" stroke="#fffdf9" strokeWidth="2" />
          <circle cy="-2" r="3.5" fill="white" />
        </g>
      ))}
    </svg>
  );
}

export default function ViewWelcome({total, mapHref, focusList}: {
  total: number | null;
  mapHref: string;
  focusList: () => void;
}) {
  const [visible, setVisible] = useState(shouldWelcome);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const el = dialog.current;
    if (!visible || !el) return;
    el.showModal();
    return () => el.close();
  }, [visible]);

  function finish(list: boolean) {
    dismissed = true;
    try { localStorage.setItem(key, "1"); } catch { /* Keep the in-memory choice. */ }
    dialog.current?.close();
    setVisible(false);
    if (list) focusList();
  }

  if (!visible) return null;
  return (
    <dialog ref={dialog} className="view-welcome" aria-labelledby="welcome-title" aria-describedby="welcome-tracker"
      onCancel={e => { e.preventDefault(); finish(true); }}
      onClick={e => { if (e.target === e.currentTarget) finish(true); }}>
      <div className="welcome-paper">
        <div className="welcome-brand"><img src="/ezjobs-mark.svg?v=gold-2" alt="" />EzJobs</div>
        <h2 id="welcome-title">Choose how to explore jobs</h2>
        <p className="welcome-count" aria-live="polite">
          {total !== null && total > 0
            ? <><strong>{total.toLocaleString("en-GB")}</strong> open jobs worldwide · Last {DEFAULT_POSTED} days</>
            : "Choose a view. You can switch anytime."}
        </p>
        <div className="welcome-views">
          <button type="button" onClick={() => finish(true)}>
            <ListPreview />
            <strong>Job List view</strong>
            <span>Search by role, company or skill.</span>
          </button>
          <AppLink href={mapHref} onClick={() => finish(false)}>
            <MapPreview />
            <strong>Job Maps view</strong>
            <span>Explore employers by location.</span>
          </AppLink>
        </div>
        <p id="welcome-tracker"><Bookmark size={17} aria-hidden="true" /> <span>Save jobs in either view and follow your applications in <strong>Job Tracker</strong>.</span></p>
        <button type="button" className="welcome-close" aria-label="Close and browse the job list" onClick={() => finish(true)}><X size={19} /></button>
      </div>
    </dialog>
  );
}
