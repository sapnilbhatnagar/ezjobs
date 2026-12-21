import { useEffect, useRef, useState } from "react";
import { getBackend, rpc } from "../lib/backend";

// Keep protected reads local to the mounted view. Key the result by its exact
// filters so an older response can never re-enable actions on the wrong row.
export function useAdminRead<T>(name: string | null, args: Record<string, unknown> = {}, search = "") {
  const params = JSON.stringify(args);
  const key = name + params;
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; revision: number; data?: T; error?: string }>();
  const lastSearch = useRef(search);
  useEffect(() => {
    if (!name) return;
    let active = true;
    const read = () => {
      lastSearch.current = search;
      rpc<T>(name, JSON.parse(params)).then(
        (data) => { if (active) setResult({ key, revision, data }); },
        (e) => { if (active) setResult({ key, revision, error: e?.message || "Report unavailable." }); },
      );
    };
    // Open immediately. Only typing a new search needs a delay.
    let timer: ReturnType<typeof setTimeout> | undefined;
    if (search && search !== lastSearch.current) timer = setTimeout(read, 200);
    else read();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [name, key, params, search, revision]);
  const current = result?.key === key && result.revision === revision ? result : undefined;
  return {
    data: result?.key === key ? result.data : undefined,
    error: current?.error,
    loading: !!name && !current,
    reload: () => setRevision((n) => n + 1),
  };
}

export function ReadError({ error, retry }: { error: string; retry: () => void }) {
  return (
    <p role="alert" className="admin-read-error">
      {error}
      <button type="button" className="admin-action" onClick={retry}>Retry</button>
    </p>
  );
}

// Page already-bounded reports locally so filters still cover the whole result.
export function useAdminPage<T>(rows: T[], label: string) {
  const [page, setPage] = useState(0);
  const size = 25;
  const last = Math.max(0, Math.ceil(rows.length / size) - 1);
  const current = Math.min(page, last);
  const start = current * size;
  return {
    visible: rows.slice(start, start + size),
    resetPage: () => setPage(0),
    pager: last > 0 && (
      <nav className="monitor-controls admin-pager" aria-label={label + " pages"}>
        <span aria-live="polite">{start + 1} to {Math.min(start + size, rows.length)} of {rows.length}</span>
        <div>
          <button disabled={!current} onClick={() => setPage(current - 1)}>Previous</button>
          <button disabled={current === last} onClick={() => setPage(current + 1)}>Next</button>
        </div>
      </nav>
    ),
  };
}

export const PROVIDERS = [
  ["greenhouse", "Greenhouse"],
  ["ashby", "Ashby"],
  ["lever", "Lever"],
  ["smartrecruiters", "SmartRecruiters"],
  ["workable", "Workable"],
  ["workday", "Workday"],
  ["teamtailor", "Teamtailor"],
  ["bamboohr", "BambooHR"],
  ["recruitee", "Recruitee"],
  ["personio", "Personio"],
  ["breezy", "Breezy"],
] as const;
export const providerName = (id: string) => PROVIDERS.find(([p]) => p === id)?.[1] ?? id;

export async function sourcesFetch(body: Record<string, unknown>) {
  const { auth } = await getBackend();
  const token = (await auth.getSession()).data.session?.access_token;
  const response = await fetch("/api/sources", {
    method: "POST",
    headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? "Job sources could not be reached.");
  return data;
}
