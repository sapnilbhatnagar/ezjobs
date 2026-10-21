import { serviceRpc } from "./serviceRpc.ts";
export { serviceRpc } from "./serviceRpc.ts";
import { createHash, randomUUID } from "node:crypto";
import {
  fetchBoard,
  completeBoard,
  type BoardJobs,
  type Provider,
  type SourcedJob,
} from "./atsAdapters.ts";
export interface Source {
  id: string;
  provider: Provider;
  slug: string;
  company_id: string;
  company_name: string;
  website: string;
  lease: string;
  /** Fingerprint of the last accepted snapshot; a matching read needs no rewrite. */
  feed_hash?: string | null;
  locations: {
    office_id: string;
    city_id: string;
    name: string;
    country: string;
    country_code: string;
  }[];
}
const clean = (text: string) =>
  text
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/[\u2190-\u21ff\u2713\u2714\u2705]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
export function matchesLocation(
  text: string | null,
  place: Source["locations"][number],
) {
  if (!text) return false;
  // New London is a separate city. Keep East London, a valid UK district,
  // unless the feed explicitly identifies a different country/state.
  const candidate =
    place.city_id === "london" ? text.replace(/\bnew\s+london\b/gi, "") : text;
  const escaped = place.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  if (!new RegExp(`\\b${escaped}\\b`, "i").test(candidate)) return false;
  if (
    place.city_id === "london" &&
    /\blondon\s*[,;]?\s*(?:ontario|canada|ohio|kentucky|south africa)\b|\blondon\s*,\s*(?:ON|OH|KY|ZA)(?=\s*[,;]|\s*$)/i.test(
      candidate,
    )
  )
    return false;
  return true;
}
function sourceUrl(
  value: string | null,
  source: Source,
  rawId: string,
): string {
  if (!value) throw Error("missing_role_url");
  const url = new URL(value);
  // URLs come from this verified employer's official ATS feed. Custom career
  // domains are legitimate; the URL is an outbound link, never a fetch target.
  if (url.protocol !== "https:") {
    if (source.provider === "greenhouse" && /^\d+$/.test(rawId))
      return `https://job-boards.greenhouse.io/${source.slug}/jobs/${rawId}`;
    throw Error("invalid_role_url");
  }
  if (
    url.username ||
    url.password ||
    url.port ||
    !/[a-z0-9-]+\.[a-z]{2,}$/i.test(url.hostname) ||
    /\.(local|internal|localhost)$/i.test(url.hostname)
  )
    throw Error("invalid_role_url");
  return url.href;
}
export function normaliseSource(
  source: Source,
  jobs: SourcedJob[],
  now = new Date().toISOString(),
) {
  const result = [],
    seen = new Set<string>();
  for (const job of jobs) {
    if (!job.title?.trim() || !job.externalId?.trim())
      throw Error("incomplete_role_identity");
    const locations = source.locations.filter((place) =>
      matchesLocation(job.location, place),
    );
    if (!locations.length) continue;
    if (seen.has(job.externalId)) throw Error("duplicate_role_identity");
    seen.add(job.externalId);
    const rawId = job.externalId.replace(
      new RegExp(`^${source.provider}:`),
      "",
    );
    const legacy =
      source.provider === "greenhouse" &&
      ["monzo", "deliveroo"].includes(source.slug);
    const id = legacy
      ? `greenhouse-${source.slug}-${rawId}`
      : `${source.provider}-${source.company_id.slice(0, 80)}-${createHash(
          "sha256",
        )
          .update(source.id + ":" + rawId)
          .digest("hex")
          .slice(0, 24)}`;
    const published =
      job.postedAt &&
      Number.isFinite(Date.parse(job.postedAt)) &&
      Date.parse(job.postedAt) <= Date.parse(now)
        ? new Date(job.postedAt).toISOString()
        : null;
    const workplaceText = `${job.workplace ?? ""} ${job.location ?? ""}`;
    const workplace = /\bhybrid\b/i.test(workplaceText)
      ? "Hybrid"
      : job.remote === true || /\bremote\b/i.test(workplaceText)
        ? "Remote"
        : /on[ -]?site|onsite/i.test(workplaceText)
          ? "On-site"
          : "Not stated";
    const title = clean(job.title).slice(0, 240),
      classify = title.toLowerCase();
    const team = /engineer|data scien|analytics|security|infrastructure/.test(
      classify,
    )
      ? "Engineering"
      : /design|research/.test(classify)
        ? "Design"
        : /product manager|product management/.test(classify)
          ? "Product"
          : /marketing|brand|growth|communications/.test(classify)
            ? "Marketing"
            : "Operations";
    // Salary filters are annual. Keep only explicitly annual GBP ranges here;
    // daily/hourly/unknown compensation is left on the source description.
    const annual =
      job.salaryCurrency === "GBP" &&
      ["per-year", "year", "annual", "annually"].includes(
        job.salaryInterval ?? "",
      ) &&
      typeof job.salaryMin === "number" &&
      job.salaryMin >= 10000 &&
      job.salaryMin <= 2000000;
    result.push({
      id,
      source_job_id: rawId,
      source_url: sourceUrl(job.url, source, rawId),
      title,
      team,
      department: "",
      workplace,
      seniority: /senior|staff|principal|lead|head of|director/i.test(title)
        ? "Senior"
        : "Not stated",
      salary_min: annual ? Math.round(job.salaryMin!) : null,
      salary_max:
        annual && job.salaryMax != null && job.salaryMax >= job.salaryMin!
          ? Math.round(job.salaryMax)
          : null,
      currency: annual ? "GBP" : null,
      location_label: clean(job.location ?? "").slice(0, 500),
      office_ids: locations.map((p) => p.office_id),
      description: clean(job.jdText ?? "").slice(0, 60000),
      search_text: clean(
        `${source.company_name} ${title} ${job.location ?? ""}`,
      ).slice(0, 1000),
      published_at: published ?? now,
      posted_precision: published
        ? (job.postedPrecision ?? "exact")
        : "unknown",
    });
  }
  return result;
}
export async function collectSources(
  options: { limit?: number; budgetMs?: number; concurrency?: number } = {},
) {
  const started = Date.now(),
    deadline = started + (options.budgetMs ?? 45000),
    sources = await serviceRpc<Source[]>("ezjobs_claim_sources", {
      p_limit: options.limit ?? 24,
    }),
    outcomes: {
      id: string;
      status: string;
      accepted?: number;
      error?: string;
    }[] = [];
  let cursor = 0;
  const handled = new Set<string>();
  async function worker() {
    while (cursor < sources.length && Date.now() < deadline - 5000) {
      const source = sources[cursor++],
        seenAt = new Date().toISOString();
      handled.add(source.id);
      try {
        const signal = AbortSignal.timeout(
            Math.max(1000, Math.min(20000, deadline - Date.now() - 3000)),
          ),
          jobs = await fetchBoard(source.provider, source.slug, signal);
        if (!jobs || !completeBoard(jobs)) throw Error("incomplete_feed");
        const fingerprint = (jobs as BoardJobs).fingerprint ?? null;
        // Most reads find a board exactly as it was. Confirm it without normalising or
        // rewriting roles; if the database disagrees, fall through to a full snapshot.
        if (fingerprint && fingerprint === source.feed_hash) {
          const confirmed = await serviceRpc(
            "ezjobs_touch_source",
            {
              p_source_id: source.id,
              p_lease: source.lease,
              p_feed_hash: fingerprint,
              p_started_at: seenAt,
              p_run: randomUUID(),
            },
            Math.max(1000, Math.min(5000, deadline - Date.now() - 1000)),
          ).then(
            () => true,
            () => false,
          );
          if (confirmed) {
            outcomes.push({ id: source.id, status: "unchanged" });
            continue;
          }
        }
        const rows = normaliseSource(source, jobs, seenAt);
        const result = await serviceRpc<{ accepted: number }>(
          "ezjobs_reconcile_source",
          {
            p_source_id: source.id,
            p_lease: source.lease,
            p_jobs: rows,
            p_fetched_count: jobs.length,
            p_started_at: seenAt,
            p_run: randomUUID(),
            p_feed_hash: fingerprint,
          },
          Math.max(1000, Math.min(10000, deadline - Date.now() - 1000)),
        );
        outcomes.push({
          id: source.id,
          status: "success",
          accepted: result.accepted,
        });
      } catch (error) {
        const code = (error as Error).message
          .replace(/https?:\/\/\S+/g, "source")
          .slice(0, 100);
        await serviceRpc(
          "ezjobs_finish_source",
          { p_source_id: source.id, p_lease: source.lease, p_error: code },
          3000,
        ).catch(() => {});
        outcomes.push({ id: source.id, status: "failed", error: code });
      }
    }
  }
  await Promise.all(
    Array.from(
      { length: Math.min(options.concurrency ?? 4, sources.length) },
      worker,
    ),
  );
  if (sources.length)
    await serviceRpc(
      "ezjobs_release_claim",
      { p_lease: sources[0].lease },
      3000,
    ).catch(() => {});
  return {
    claimed: sources.length,
    completed: outcomes.length,
    outcomes,
    ms: Date.now() - started,
  };
}
