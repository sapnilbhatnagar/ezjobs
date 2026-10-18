import { convert } from "html-to-text";
export type Board = "monzo" | "deliveroo";
const companies = { monzo: "Monzo", deliveroo: "Deliveroo" };
const clean = (s: string) =>
  s
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/[\u2190-\u21ff\u2713\u2714\u2705]/g, "")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
export interface IngestRole {
  id: string;
  source_job_id: string;
  source_url: string;
  title: string;
  team: string;
  department: string;
  workplace: string;
  seniority: string;
  location_label: string;
  description: string;
  search_text: string;
  published_at: string;
}
export function normaliseFeed(
  board: Board,
  feed: unknown,
  now = new Date().toISOString(),
): { jobs: IngestRole[]; fetched: number } {
  if (
    !feed ||
    typeof feed !== "object" ||
    !Array.isArray((feed as { jobs?: unknown }).jobs)
  )
    throw Error("invalid_feed");
  const input = feed as { jobs: unknown[]; meta?: { total?: number } };
  if (
    input.jobs.length > 10000 ||
    (input.meta?.total !== undefined && input.meta.total !== input.jobs.length)
  )
    throw Error("incomplete_feed");
  const jobs: IngestRole[] = [],
    seen = new Set<string>();
  for (const value of input.jobs) {
    if (!value || typeof value !== "object") throw Error("invalid_job");
    const item = value as Record<string, unknown>,
      location = (item.location as { name?: unknown })?.name;
    if (typeof location !== "string" || !/\blondon\b/i.test(location)) continue;
    if (
      !Number.isSafeInteger(item.id) ||
      typeof item.title !== "string" ||
      typeof item.content !== "string" ||
      item.content.length > 500000
    )
      throw Error("invalid_job");
    const id = String(item.id);
    if (seen.has(id)) throw Error("duplicate_source_id");
    seen.add(id);
    const expected = `https://job-boards.greenhouse.io/${board}/jobs/${id}`;
    if (typeof item.absolute_url !== "string") throw Error("invalid_source");
    const source = new URL(item.absolute_url);
    if (
      !["job-boards.greenhouse.io", "boards.greenhouse.io"].includes(
        source.hostname,
      ) ||
      source.protocol !== "https:" ||
      source.pathname !== `/${board}/jobs/${id}`
    )
      throw Error("invalid_source");
    // Some Greenhouse boards return escaped HTML. Decode through the HTML parser,
    // then convert again so the UI receives plain text, never executable markup.
    let text = convert(item.content, {
      wordwrap: false,
      selectors: [
        { selector: "a", options: { ignoreHref: true } },
        { selector: "img", format: "skip" },
      ],
    });
    if (/<\/?[a-z][^>]*>/i.test(text))
      text = convert(text, {
        wordwrap: false,
        selectors: [
          { selector: "a", options: { ignoreHref: true } },
          { selector: "img", format: "skip" },
        ],
      });
    const description = clean(text).slice(0, 60000),
      title = clean(item.title).slice(0, 240);
    const departments = Array.isArray(item.departments)
      ? item.departments
          .map((d) =>
            typeof d === "object" && d && "name" in d ? String(d.name) : "",
          )
          .join(", ")
      : "";
    const classification = `${title} ${departments}`.toLowerCase();
    const team = /engineer|data scien|analytics|security|infrastructure/.test(
      classification,
    )
      ? "Engineering"
      : /design|research/.test(classification)
        ? "Design"
        : /product manager|product management/.test(classification)
          ? "Product"
          : /marketing|brand|growth|communications/.test(classification)
            ? "Marketing"
            : "Operations";
    const workplace = /\bhybrid\b/i.test(location)
      ? "Hybrid"
      : /\bremote\b/i.test(location)
        ? "Remote"
        : "Not stated";
    const published =
      typeof item.first_published === "string"
        ? item.first_published
        : typeof item.updated_at === "string"
          ? item.updated_at
          : now;
    if (!Number.isFinite(Date.parse(published))) throw Error("invalid_date");
    jobs.push({
      id: `greenhouse-${board}-${id}`,
      source_job_id: id,
      source_url: expected,
      title,
      team,
      department: clean(departments).slice(0, 300),
      workplace,
      seniority: /senior|staff|principal|lead|head of|director/i.test(title)
        ? "Senior"
        : "Not stated",
      location_label: clean(location).slice(0, 500),
      description,
      search_text: clean(
        `${companies[board]} London ${title} ${departments} ${location}`,
      ).slice(0, 65000),
      published_at: new Date(published).toISOString(),
    });
  }
  if (jobs.length > 2000) throw Error("batch_too_large");
  return { jobs, fetched: input.jobs.length };
}
export async function fetchBoard(board: Board) {
  const response = await fetch(
    `https://boards-api.greenhouse.io/v1/boards/${board}/jobs?content=true`,
    {
      signal: AbortSignal.timeout(20000),
      headers: { Accept: "application/json" },
    },
  );
  if (!response.ok) throw Error(`source_http_${response.status}`);
  const reader = response.body?.getReader();
  if (!reader) throw Error("empty_source");
  const parts: Uint8Array[] = [];
  let length = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    length += value.byteLength;
    if (length > 15000000) {
      await reader.cancel();
      throw Error("source_too_large");
    }
    parts.push(value);
  }
  return normaliseFeed(
    board,
    JSON.parse(Buffer.concat(parts).toString("utf8")),
  );
}
export async function ingestBoard(board: Board) {
  const started = new Date().toISOString(),
    batch = await fetchBoard(board),
    url = process.env.SUPABASE_URL,
    key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw Error("ingestion_not_configured");
  const response = await fetch(`${url}/rest/v1/rpc/ezjobs_ingest`, {
    method: "POST",
    headers: { apikey: key, "Content-Type": "application/json" },
    body: JSON.stringify({
      p_board: board,
      p_jobs: batch.jobs,
      p_fetched_count: batch.fetched,
      p_started_at: started,
      p_run: crypto.randomUUID(),
    }),
    signal: AbortSignal.timeout(25000),
  });
  if (!response.ok) {
    const error = await response.json();
    throw Error(`ingestion_rejected_${error.code ?? response.status}`);
  }
  return (await response.json()) as {
    accepted: number;
    closed: number;
    fetched: number;
  };
}
