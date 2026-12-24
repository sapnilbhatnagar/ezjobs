import { useEffect, useRef, useState } from "react";
import { Mail } from "lucide-react";
import { useAuth } from "../lib/Auth";
import { rpc } from "../lib/backend";
import { holdAlert, takeAlert, type Followed } from "../lib/jobAlert";
import { navigate } from "../lib/navigation";

/** Follow the search on screen by email, once a week. A guest signs up first and comes back to the same search. */
export default function JobAlert({ label, ask }: { label: string; ask: string }) {
  const { user } = useAuth();
  const [mine, setMine] = useState<Followed[]>([]), [busy, setBusy] = useState(false), [error, setError] = useState("");
  const here = mine.find((a) => a.ask === ask);
  const last = useRef(0);
  async function change(name: string, args: Record<string, unknown>) {
    const turn = ++last.current;
    setBusy(true); setError("");
    try { const now = await rpc<Followed[]>(name, args); if (turn === last.current) setMine(now); }
    catch (e) { if (turn === last.current && name !== "ezjobs_job_alerts") setError((e as Error).message); }
    if (turn === last.current) setBusy(false);
  }
  const follow = () => change("ezjobs_save_job_alert", { p_label: label, p_ask: ask, p_search: location.search });
  useEffect(() => {
    if (user) void change("ezjobs_job_alerts", {}); else setMine([]);
  }, [user?.id]);
  // Back from signing up. The place loads a moment after the page, so this waits for the same search.
  useEffect(() => {
    if (user && takeAlert(ask)) void follow(); else setError("");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, ask]);
  return (
    <>
      <button type="button" className="jl-saved" aria-pressed={!!here} disabled={busy} onClick={() => {
        if (here) void change("ezjobs_remove_job_alert", { p_id: here.id });
        else if (user) void follow();
        else { holdAlert(ask); navigate("/login?mode=signup"); }
      }}>
        <Mail size={14} aria-hidden="true" />
        {here ? "Weekly email is on" : "Email me new jobs"}
      </button>
      <span role="status" className="jl-alert">{error || (here ? "New jobs for this search, once a week. Press again to stop." : "")}</span>
    </>
  );
}
