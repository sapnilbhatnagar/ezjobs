import { useState } from "react";
import { rpc } from "../lib/backend";
import { ReadError, useAdminRead } from "./AdminData";
import Spinner from "./Spinner";

export interface Launch {
  id: string;
  name: string;
  url: string;
  status: keyof typeof labels;
  launch_on: string | null;
  note: string;
  revision: number;
  updated: string;
}
const labels = {
  live: "Live",
  scheduled: "Scheduled",
  review: "In review",
  founder: "Needs you",
  later: "Try later",
  badge: "Needs a badge",
  skipped: "Skipped",
};
type Status = Launch["status"];
const statuses = Object.keys(labels) as Status[];
const day = (value: string) => new Date(value).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "UTC" });

function Row({ item, saved }: { item: Launch; saved: (next: Launch) => void }) {
  const [draft, edit] = useState({ status: item.status, date: item.launch_on ?? "", note: item.note });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const changed = draft.status !== item.status || draft.date !== (item.launch_on ?? "") || draft.note.trim() !== item.note;
  async function save() {
    setBusy(true);
    setError("");
    try {
      saved(await rpc<Launch>("ezjobs_admin_launch_save", {
        p_id: item.id, p_revision: item.revision, p_status: draft.status, p_launch_on: draft.date || null, p_note: draft.note,
      }));
    } catch {
      setError("Not saved. Refresh to check for a newer version.");
      setBusy(false);
    }
  }
  return <tr>
    <td><strong><a href={item.url} target="_blank" rel="noreferrer">{item.name}</a></strong><span>Updated {day(item.updated)}</span></td>
    <td><select aria-label={"Status for " + item.name} value={draft.status} onChange={e => edit({ ...draft, status: e.target.value as Status })}>
      {statuses.map(s => <option key={s} value={s}>{labels[s]}</option>)}
    </select></td>
    <td><input type="date" aria-label={"Launch date for " + item.name} value={draft.date} onChange={e => edit({ ...draft, date: e.target.value })} /></td>
    <td>{item.status === "live" && <a href={item.url} target="_blank" rel="noreferrer">{item.url.replace(/^https:\/\/(www\.)?/, "")}</a>}</td>
    <td><input maxLength={300} title={draft.note} aria-label={"Note for " + item.name} value={draft.note} onChange={e => edit({ ...draft, note: e.target.value })} />
      {changed && <button type="button" disabled={busy} onClick={save}>{busy ? "Saving" : "Save"}</button>}
      {error && <span role="alert">{error}</span>}
    </td>
  </tr>;
}

export function LaunchTable({ items, saved }: { items: Launch[]; saved: (next: Launch) => void }) {
  const [filter, setFilter] = useState<Status | "all">("all");
  const count = (s: Status) => items.filter(i => i.status === s).length;
  const shown = items.filter(i => filter === "all" || i.status === filter)
    .sort((a, b) => statuses.indexOf(a.status) - statuses.indexOf(b.status));
  return <>
    <div className="admin-segment" role="group" aria-label="Filter launches">
      <button aria-pressed={filter === "all"} onClick={() => setFilter("all")}>All · {items.length}</button>
      {statuses.filter(s => count(s) || s === filter).map(s =>
        <button key={s} aria-pressed={filter === s} onClick={() => setFilter(s)}>{labels[s]} · {count(s)}</button>)}
    </div>
    <section className="admin-card marketing launches"><div className="admin-table-wrap"><table className="admin-table">
      <thead><tr><th>Site</th><th>Status</th><th>Launch date</th><th>EzJobs page</th><th>Note</th></tr></thead>
      <tbody>{shown.map(i => <Row key={i.id + i.revision} item={i} saved={saved} />)}</tbody>
    </table></div></section>
  </>;
}

export default function AdminLaunches() {
  const { data, error, reload } = useAdminRead<Launch[]>("ezjobs_admin_launches");
  const [edits, setEdits] = useState<Record<string, Launch>>({});
  if (error) return <ReadError error={error} retry={reload} />;
  if (!data) return <div className="admin-empty"><Spinner size={24} label="Loading launches" /></div>;
  const items = data.map(i => edits[i.id] && edits[i.id].revision > i.revision ? edits[i.id] : i);
  return <LaunchTable items={items} saved={next => setEdits({ ...edits, [next.id]: next })} />;
}
