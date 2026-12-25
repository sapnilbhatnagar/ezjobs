// Adapted from NextMove public ATS adapters after the authorised source review.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, type Hash } from "node:crypto";
import { Buffer } from "node:buffer";
import { compile } from "html-to-text";
const normalLimit = 15_000_000;
const requestScope = new AsyncLocalStorage<{
  signal: AbortSignal;
  offlineGreenhouse?: boolean;
  oversized?: boolean;
  digest: Hash;
  bodies: number;
  /** Requests sent so far in this read. */
  requests: number;
  onRateLimit?: () => void;
  throttled?: boolean;
  /** The version tag of the snapshot already held: the first request asks "changed since?". */
  ifNoneMatch?: string;
  /** The first response's version tag. */
  etag?: string;
  /** The provider answered 304: the feed is exactly as it was. */
  notModified?: boolean;
}>();
/** Providers whose whole board is one request and whose API answers conditional requests
 *  (checked 20 November 2026: Greenhouse, Ashby and Lever return 304 to If-None-Match). A 304
 *  costs almost no CPU, where a full read parses every job; Vercel's free tier pauses the site
 *  when collection uses more than its CPU allowance. Paged providers are left out: one
 *  unchanged page says nothing about the others. */
export const CONDITIONAL_PROVIDERS = new Set(["greenhouse", "ashby", "lever", "personio"]);
// Public employer feeds. Keep requests bounded and respect provider failures.

export interface SourcedJob {
  externalId: string;
  title: string;
  location: string | null;
  workplace: string | null;
  remote: boolean | null;
  salaryText: string | null;
  salaryMin: number | null;
  salaryMax: number | null;
  url: string | null;
  jdText: string | null;
  postedAt: string | null; // ISO
  postedPrecision?: "exact" | "day" | "unknown";
  salaryCurrency?: string | null;
  salaryInterval?: string | null;
  employmentType?: string | null;
  /** ISO country code, only when the feed states it as its own field. */
  country?: string | null;
  /** Sections the feed keeps apart from the description. Only the job index reads them. */
  moreText?: string;
  /** The feed gives the opening lines only, so what they leave out may still be in the advert. */
  partial?: boolean;
}

/** An incomplete response can contribute rows but cannot close missing jobs. */
export type BoardJobs = SourcedJob[] & {
  complete?: boolean;
  problem?: string;
  /** Larger than the scheduled collector can refresh. Review only. */
  oversized?: boolean;
  /** Total including other markets when only approved regions are hydrated. */
  boardTotal?: number;
  /** SHA-256 over every response body the read returned. Equal fingerprints mean nothing changed. */
  fingerprint?: string;
  /** The provider's version tag for this snapshot, when it sends one (conditional providers). */
  etag?: string;
  /** Asked with a version tag and told nothing changed: no jobs were read. */
  notModified?: boolean;
  /** The list has no advert text, so only a sample of adverts was read for review. */
  sampled?: boolean;
  /** The employer's name as the hiring system publishes it, when the feed carries one. */
  employer?: string;
};
/** Attach the feed's own employer name. Identity evidence for review, never an approval. */
function named(jobs: SourcedJob[], employer: unknown): BoardJobs {
  const name = typeof employer === "string" ? employer.replace(/\s+/g, " ").trim().slice(0, 180) : "";
  return name ? Object.assign(jobs, { employer: name }) : jobs;
}
function partial(jobs: SourcedJob[], problem: string): BoardJobs {
  return Object.assign(jobs, { complete: false, problem });
}
export function completeBoard(jobs: SourcedJob[]): boolean {
  return (jobs as BoardJobs).complete !== false;
}
export function validBoardSlug(provider: Provider, slug: string): boolean {
  if (provider === "lever" && slug.startsWith("eu/")) slug = slug.slice(3);
  if (provider === "ashby") return /^(?=.{1,120}$)[a-zA-Z0-9][a-zA-Z0-9_-]*(?:\.[a-zA-Z0-9_-]+)*$/.test(slug);
  if (provider === "workday") return workdayParts(slug) !== null;
  // A Teamtailor careers site is either its teamtailor.com subdomain or the employer's own host.
  if (provider === "teamtailor") return teamtailorHost(slug) !== null;
  if (provider === "personio") return personioHost(slug) !== null;
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(slug);
}

// Bind the public application URL to the tenant and role from the feed.
export function postingPath(provider: Provider, slug: string, externalId: string, url: URL) {
  if (
    !slug ||
    !validBoardSlug(provider, slug) ||
    url.protocol !== "https:" ||
    url.username ||
    url.password ||
    url.port ||
    !externalId.startsWith(provider + ":")
  )
    return;
  const id = externalId.slice(provider.length + 1);
  if (!/^[a-z0-9_-]{1,120}$/i.test(id)) return;
  const path = url.pathname.replace(/\/$/, "");
  switch (provider) {
    case "workable":
      if (url.hostname !== "apply.workable.com") return;
      if (path === "/j/" + id) return "short";
      if (path === "/" + slug + "/j/" + id) return "job";
      break;
    case "ashby":
      if (url.hostname === "jobs.ashbyhq.com" && path === "/" + slug + "/" + id)
        return "job";
      break;
    case "lever": {
      const eu = slug.startsWith("eu/");
      if (
        url.hostname === (eu ? "jobs.eu.lever.co" : "jobs.lever.co") &&
        path === "/" + (eu ? slug.slice(3) : slug) + "/" + id
      )
        return "job";
      break;
    }
    case "greenhouse":
      if (
        [
          "job-boards.greenhouse.io",
          "job-boards.eu.greenhouse.io",
          "boards.greenhouse.io",
        ].includes(url.hostname) &&
        path === "/" + slug + "/jobs/" + id
      )
        return "job";
      break;
    case "teamtailor":
      if (
        url.hostname === slug + ".teamtailor.com" &&
        (path === "/jobs/" + id || path.startsWith("/jobs/" + id + "-"))
      )
        return "job";
      break;
    case "personio":
      if (url.hostname === personioHost(slug) && path === "/job/" + id) return "job";
  }
}

/** The host a Teamtailor board is read from: "acme" is acme.teamtailor.com, "careers.acme.com" is
 *  the employer's own careers site. Plain public hostnames only. */
export function teamtailorHost(slug: string): string | null {
  const s = slug.trim().toLowerCase();
  if (/^[a-z0-9][a-z0-9-]{0,62}$/.test(s)) return `${s}.teamtailor.com`;
  if (
    s.length <= 120 &&
    /^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,}$/.test(s) &&
    !/\.(?:local|internal|localhost|lan|home)$/.test(s)
  )
    return s;
  return null;
}

/** Personio serves a board from personio.de or personio.com. "com/acme" names the second. */
export function personioHost(slug: string): string | null {
  const m = /^(com\/)?([a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)$/.exec(slug);
  return m ? `${m[2]}.jobs.personio.${m[1] ? "com" : "de"}` : null;
}

export type Provider =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "workable"
  | "smartrecruiters"
  | "workday"
  | "recruitee"
  | "breezy"
  | "teamtailor"
  | "bamboohr"
  | "personio";

/** The three things a Workday endpoint needs, unpacked from one slug.
 *
 *  Every other vendor in this file is one company to one token. Workday is
 *  not: a tenant ("nvidia") can run several career sites ("NVIDIAExternalCareerSite",
 *  "nvidiaexternalcareersite") and Workday shards tenants across regional
 *  hosts (wd1, wd3, wd5, wd103). All three appear in the URL, so all three
 *  have to be stored, and the registry keeps them in one column as
 *  "tenant/site/host" rather than growing three columns only one vendor uses.
 *
 *  The host defaults to wd1 because that is the largest shard and a board
 *  added by hand from a careers link most often omits it. A wrong host fails
 *  loudly on the first poll rather than returning somebody else's jobs: the
 *  tenant is part of the path as well as the subdomain. */
export function workdayParts(
  slug: string,
): { tenant: string; site: string; host: string } | null {
  const parts = slug
    .split("/")
    .map((p) => p.trim())
    .filter(Boolean);
  if (parts.length < 2 || parts.length > 3) return null;
  const [tenant, site, host] = parts;
  if (!/^[a-z0-9-]+$/i.test(tenant) || !/^[a-z0-9_-]+$/i.test(site))
    return null;
  // A host that is not a wdN shard is somebody's typo, and guessing past it
  // would build a URL that 404s on every crawl forever.
  if (host && !/^wd\d+$/.test(host)) return null;
  return { tenant, site, host: host ?? "wd1" };
}

/** The exact feed URL each provider is polled at, given a board slug.
 *
 *  Declared once and used by both the adapters below and the admin console,
 *  which lists the URL every portal is pulled from. A console that built its
 *  own copy of these strings would drift from what is actually requested, and
 *  a URL you cannot trust is worse than no URL at all. */
export const PROVIDER_ENDPOINTS: Record<Provider, (slug: string) => string> = {
  greenhouse: (s) =>
    `https://boards-api.greenhouse.io/v1/boards/${s}/jobs?content=true`,
  lever: (s) => s.startsWith("eu/")
    ? `https://api.eu.lever.co/v0/postings/${s.slice(3)}?mode=json`
    : `https://api.lever.co/v0/postings/${s}?mode=json`,
  // The OpenAI board exceeds the response budget with optional compensation
  // tiers. The adapter never imports those tiers as verified annual ranges.
  ashby: (s) =>
    `https://api.ashbyhq.com/posting-api/job-board/${s}${s === "openai" ? "" : "?includeCompensation=true"}`,
  workable: (s) =>
    `https://apply.workable.com/api/v1/widget/accounts/${s}?details=true`,
  smartrecruiters: (s) =>
    `https://api.smartrecruiters.com/v1/companies/${s}/postings?limit=100`,
  // Workday is the one vendor whose slug is not a single token: a tenant can
  // run several career sites, on several regional hosts, and all three parts
  // are needed to name an endpoint. See workdayParts below.
  workday: (s) => {
    const p = workdayParts(s);
    return p
      ? `https://${p.tenant}.${p.host}.myworkdayjobs.com/wday/cxs/${p.tenant}/${p.site}/jobs`
      : "";
  },
  recruitee: (s) => `https://${s}.recruitee.com/api/offers/`,
  breezy: (s) => `https://${s}.breezy.hr/json`,
  teamtailor: (s) => `https://${teamtailorHost(s)}/jobs.rss`,
  bamboohr: (s) => `https://${s}.bamboohr.com/careers/list`,
  personio: (s) => `https://${personioHost(s)}/xml?language=en`,
};

const UA = { "User-Agent": "EzJobs/1.0 (employer catalogue)" };

async function getJson(
  url: string,
  init?: RequestInit,
): Promise<unknown | null> {
  const body = await getBody(url, init);
  if (!body) return null;
  try {
    return JSON.parse(body.toString("utf8"));
  } catch (err) {
    console.error(`[sourcing] ${url} returned invalid JSON`, err);
    return null;
  }
}

async function getBody(
  url: string,
  init?: RequestInit,
): Promise<Buffer | null> {
  const scope = requestScope.getStore();
  if (scope?.throttled) return null;
  const first = scope ? scope.requests++ === 0 : false;
  const conditional = first && scope?.ifNoneMatch ? { "If-None-Match": scope.ifNoneMatch } : undefined;
  try {
    const r = await fetch(url, {
      ...init,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.any([
        AbortSignal.timeout(12000),
        ...(init?.signal ? [init.signal] : []),
        ...(requestScope.getStore() ? [requestScope.getStore()!.signal] : []),
      ]),
      headers: { ...UA, ...init?.headers, ...conditional },
    });
    if (r.status === 304 && conditional && scope) {
      await r.body?.cancel().catch(() => undefined);
      scope.notModified = true;
      return null;
    }
    if (first && scope && r.ok) scope.etag = r.headers.get("etag") ?? undefined;
    if (!r.ok) {
      if (r.status === 429 && scope) {
        scope.throttled = true;
        scope.onRateLimit?.();
      }
      await r.body?.cancel().catch(() => undefined);
      console.error(`[sourcing] ${url} responded ${r.status} ${r.statusText}`);
      return null;
    }
    const reader = r.body?.getReader();
    if (!reader) return null;
    const chunks: Uint8Array[] = [];
    let size = 0;
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > (scope?.offlineGreenhouse ? 64_000_000 : normalLimit)) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    if (scope && size > normalLimit) scope.oversized = true;
    const body = Buffer.concat(chunks);
    if (scope) {
      scope.digest.update(url).update(body);
      scope.bodies++;
    }
    return body;
  } catch (err) {
    console.error(`[sourcing] ${url} threw`, err);
    return null;
  }
}

// Compile selectors once per worker, lazily so unchanged feeds pay nothing.
let convertDescription: ReturnType<typeof compile> | undefined;
export function stripHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const convert = convertDescription ??= compile({
    wordwrap: false,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
    ],
  });
  let text = convert(html);
  if (/<\/?[a-z][^>]*>/i.test(text)) text = convert(text);
  return text.replace(/\u00a0/g, " ").trim() || null;
}

// --- Greenhouse -------------------------------------------------------------
// The regional collector requests a complete metadata list, then individual changed jobs.
// Only the fixed public provider endpoint is used, never a URL from the feed.
export async function greenhouseRead(slug: string, id?: number, signal?: AbortSignal, onRateLimit?: () => void) {
  if (!validBoardSlug("greenhouse", slug) ||
      (id !== undefined && (!Number.isSafeInteger(id) || id <= 0))) throw Error("Invalid Greenhouse ID");
  const base = PROVIDER_ENDPOINTS.greenhouse(slug).split("?")[0];
  const url = id === undefined ? base : base + "/" + id;
  if (!onRateLimit) return getJson(url, { signal });
  return requestScope.run({ signal: signal ?? AbortSignal.timeout(12000), digest: createHash("sha256"), bodies: 0, requests: 0,
    onRateLimit, offlineGreenhouse: true }, () => getJson(url));
}

async function greenhouse(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.greenhouse(slug))) as {
    jobs?: Array<Record<string, unknown>>;
  } | null;
  if (!data?.jobs) return null;
  return named(data.jobs.map(greenhouseJob), data.jobs[0]?.company_name);
}

// Some boards use the location field for work mode. Only a posting-specific
// location can replace it. Department names and company offices are not evidence.
function postingLocation(job: Record<string, unknown>, label: string | null) {
  if (typeof label !== "string" || !label.split(";").every(x => /^(hybrid|distributed|in-office|remote|on-site)$/i.test(x.trim())) ||
      !Array.isArray(job.metadata)) return null;
  const fields = job.metadata.filter(m => m?.name === "Job Posting Location");
  if (fields.length !== 1) return null;
  const raw = fields[0].value;
  const places: unknown[] = Array.isArray(raw) ? raw : [raw];
  if (!places.length || places.some(p => typeof p !== "string" || !p.trim())) return null;
  const result = [...new Set(places.map(p => (p as string).trim()))].join("; ");
  return result.length <= 500 ? result : null;
}

export function greenhouseJob(j: Record<string, unknown>): SourcedJob {
  const label = (j.location as { name?: string })?.name ?? null;
  const places = postingLocation(j, label);
  return {
    externalId: `greenhouse:${j.id}`,
    title: String(j.title ?? ""),
    location: places ?? label,
    workplace: places ? label : null,
    remote: null,
    salaryText: null,
    salaryMin: null,
    salaryMax: null,
    url: (j.absolute_url as string) ?? null,
    get jdText() {
      return stripHtml(j.content as string);
    },
    // first_published is the true original posting date; updated_at bumps on
    // any edit (typo fix, salary tweak), which would falsely re-freshen an
    // old listing under the age filters.
    postedAt: (j.first_published as string) ?? null,
  };
}

// --- Lever --------------------------------------------------------------------
async function lever(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.lever(slug))) as Array<
    Record<string, unknown>
  > | null;
  if (!Array.isArray(data)) return null;
  return data.map((j) => {
    const cat = (j.categories as Record<string, string>) ?? {};
    return {
      externalId: `lever:${j.id}`,
      title: String(j.text ?? ""),
      location: cat.location ?? null,
      workplace: (j.workplaceType as string) ?? cat.commitment ?? null,
      remote: (j.workplaceType as string) === "remote" ? true : null,
      salaryText: null,
      salaryMin: ((j.salaryRange as { min?: number })?.min ?? null) as
        number | null,
      salaryMax: ((j.salaryRange as { max?: number })?.max ?? null) as
        number | null,
      salaryCurrency:
        (j.salaryRange as { currency?: string })?.currency ?? null,
      salaryInterval:
        (j.salaryRange as { interval?: string })?.interval ?? null,
      employmentType: cat.commitment ?? null,
      url: (j.hostedUrl as string) ?? null,
      get jdText() {
        return stripHtml(
          (j.descriptionPlain as string) ?? (j.description as string),
        );
      },
      // Lever employers put requirements, visa rules and pay here.
      get moreText() {
        const lists = Array.isArray(j.lists) ? (j.lists as { text?: string; content?: string }[]) : [];
        return [...lists.map((l) => `${l.text ?? ""}\n${stripHtml(l.content) ?? ""}`), stripHtml((j.additionalPlain as string) ?? (j.additional as string)) ?? ""].join("\n").trim();
      },
      postedAt: j.createdAt
        ? new Date(j.createdAt as number).toISOString()
        : null,
    };
  });
}

// --- Ashby ----------------------------------------------------------------------
/** Every city an Ashby posting is open to, not just the first one.
 *
 *  A role open to two offices carries one in `location` and the rest in
 *  `secondaryLocations`, and reading only the first quietly drops the role for
 *  everyone who searches the others. Measured across seven boards in this
 *  product's own catalogue: 26 of 728 postings name London ONLY in
 *  secondaryLocations, 16 of them at one employer. Those were being dropped by
 *  the geography gate as Amsterdam or San Francisco roles.
 *
 *  Joined with "; " because that is what Greenhouse already emits natively for
 *  the same thing ("Lausanne; London"), so every consumer downstream is
 *  already reading that shape. geoEligible tests for a chosen city before it
 *  rejects an unchosen one, so "Amsterdam; London" is correctly eligible for a
 *  London candidate rather than rejected as Dutch. */
export function ashbyLocations(j: Record<string, unknown>): string | null {
  const secondary = Array.isArray(j.secondaryLocations)
    ? (j.secondaryLocations as Array<Record<string, unknown>>)
        .map((s) => (typeof s?.location === "string" ? s.location : null))
        .filter((s): s is string => Boolean(s))
    : [];
  const all = [
    typeof j.location === "string" ? j.location : null,
    ...secondary,
  ].filter((s): s is string => Boolean(s));
  // Deduplicated: a posting listing its primary office again as a secondary
  // would otherwise render as "London; London".
  const unique = [...new Set(all.map((s) => s.trim()))].filter(Boolean);
  return unique.length ? unique.join("; ") : null;
}

/** Ashby's own word for how a role is worked. Was ignored entirely, so every
 *  hybrid and on-site posting arrived with a null workplace and only fully
 *  remote ones said anything at all. */
export function ashbyWorkplace(j: Record<string, unknown>): string | null {
  const t = typeof j.workplaceType === "string" ? j.workplaceType : null;
  if (t) return t;
  return j.isRemote ? "remote" : null;
}

async function ashby(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.ashby(slug))) as {
    jobs?: Array<Record<string, unknown>>;
  } | null;
  if (!data?.jobs) return null;
  return data.jobs
    .filter((j) => j.isListed !== false)
    .map((j) => {
      const comp =
        (j.compensation as {
          compensationTierSummary?: string;
        }) ?? {};
      return {
        externalId: `ashby:${j.id}`,
        title: String(j.title ?? ""),
        location: ashbyLocations(j),
        workplace: ashbyWorkplace(j),
        remote: (j.isRemote as boolean) ?? null,
        salaryText: comp.compensationTierSummary ?? null,
        salaryMin: null,
        salaryMax: null,
        url: (j.jobUrl as string) ?? (j.applyUrl as string) ?? null,
        get jdText() {
          return (
            stripHtml(j.descriptionHtml as string) ??
            (j.descriptionPlain as string) ??
            null
          );
        },
        postedAt: (j.publishedAt as string) ?? null,
      };
    });
}

// --- Workable ---------------------------------------------------------------------
// The Workable widget repeats a shortcode once per location. Only merge
// otherwise identical postings. Conflicting identities must fail closed.
export function mergeWorkableLocations(jobs: SourcedJob[]) {
  const unique = new Map<string, SourcedJob>();
  for (const job of jobs) {
    if(!/^workable:[a-zA-Z0-9_-]+$/.test(job.externalId) || /:(undefined|null)$/.test(job.externalId)) throw Error("incomplete_role_identity");
    const first = unique.get(job.externalId);
    if (!first) { unique.set(job.externalId,job); continue; }
    if ((Object.keys(job) as (keyof SourcedJob)[]).some(key=>key!=="location" && first[key]!==job[key]))
      throw Error("duplicate_role_identity");
    const locations = new Set([...(first.location?.split("; ") ?? []), job.location].filter(Boolean));
    unique.set(job.externalId,{...first,location:[...locations].join("; ") || null});
  }
  return [...unique.values()];
}

async function workable(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.workable(slug))) as {
    jobs?: Array<Record<string, unknown>>;
    name?: string;
  } | null;
  if (!data?.jobs) return null;
  return named(mergeWorkableLocations(data.jobs.map((j): SourcedJob => ({
    externalId: `workable:${j.shortcode ?? j.id}`,
    title: String(j.title ?? ""),
    location:
      [(j.city as string) ?? "", (j.country as string) ?? ""]
        .filter(Boolean)
        .join(", ") || null,
    workplace: (j.workplace as string) ?? (j.telecommuting ? "remote" : null),
    remote: (j.telecommuting as boolean) ?? null,
    salaryText: null,
    salaryMin: null,
    salaryMax: null,
    url: (j.url as string) ?? (j.application_url as string) ?? null,
    get jdText() {
      return stripHtml(j.description as string);
    },
    postedAt: (j.published_on as string) ?? null,
    postedPrecision: /^\d{4}-\d{2}-\d{2}$/.test(String(j.published_on ?? ""))
      ? "day"
      : j.published_on
        ? "exact"
        : "unknown",
  }))), data.name);
}

// --- SmartRecruiters ---------------------------------------------------------------
async function smartrecruiters(slug: string): Promise<BoardJobs | null> {
  const out: SourcedJob[] = [];
  const deadline = Date.now() + 60000;
  for (let offset = 0; offset < 20000; offset += 100) {
    if (Date.now() >= deadline)
      return partial(out, "Board time budget reached");
    const url = new URL(PROVIDER_ENDPOINTS.smartrecruiters(slug));
    if (offset) url.searchParams.set("offset", String(offset));
    const data = (await getJson(url.toString())) as {
      content?: Array<Record<string, unknown>>;
      totalFound?: number;
    } | null;
    if (!Array.isArray(data?.content))
      return offset ? partial(out, "A later page failed") : null;
    if (!offset) named(out, (data.content[0]?.company as { name?: string } | undefined)?.name);
    const mapped = data.content.map((j) => {
      const loc =
        (j.location as {
          city?: string;
          country?: string;
          remote?: boolean;
          hybrid?: boolean;
        }) ?? {};
      return {
        externalId: `smartrecruiters:${j.id}`,
        title: String(j.name ?? ""),
        location: [loc.city, loc.country].filter(Boolean).join(", ") || null,
        country: loc.country?.toUpperCase() ?? null,
        workplace: loc.hybrid === true ? "hybrid" : loc.remote === true ? "remote" : null,
        remote: loc.hybrid === true ? false : loc.remote ?? null,
        salaryText: null,
        salaryMin: null,
        salaryMax: null,
        url: `https://jobs.smartrecruiters.com/${slug}/${j.id}`,
        jdText: null, // detail requires a second call per job; title+location enough for quick score
        postedAt: (j.releasedDate as string) ?? null,
      };
    });
    out.push(...mapped);
    if (typeof data.totalFound === "number" && out.length >= data.totalFound)
      return out;
    if (data.content.length < 100) {
      return typeof data.totalFound === "number" && out.length < data.totalFound
        ? partial(out, "Board returned fewer rows than its total")
        : out;
    }
  }
  return partial(out, "Board pagination limit reached");
}

// --- Workday ------------------------------------------------------------------
/** Workday's posting date, which is a sentence rather than a date.
 *
 *  The list endpoint returns "Posted Today", "Posted Yesterday", "Posted 3
 *  Days Ago" or "Posted 30+ Days Ago", and nothing else. There is no ISO date
 *  anywhere in the response, so this is the only posting age available without
 *  a second request per job.
 *
 *  Resolved against `now` rather than read off the clock inside the function,
 *  so a test can pin it and so every posting in one crawl pass shares one
 *  reference point. The "30+" case deliberately returns exactly 30 days rather
 *  than null: the age filters treat null as unknown and let it through, and a
 *  role Workday itself calls a month old is the one case we can be sure is
 *  stale. */
export function workdayPostedAt(
  postedOn: string | null | undefined,
  now: Date = new Date(),
): string | null {
  if (!postedOn) return null;
  const text = postedOn.toLowerCase();
  const days = /today|just posted/.test(text)
    ? 0
    : /yesterday/.test(text)
      ? 1
      : Number(text.match(/(\d+)\+?\s*day/)?.[1] ?? NaN);
  if (!Number.isFinite(days)) return null;
  return new Date(now.getTime() - days * 86400000).toISOString();
}

/** Workday caps `limit` at 20 per request on most tenants and ignores a larger
 *  value, so a board of any size has to be paged. Five pages is a hundred
 *  roles, which is the same ceiling SmartRecruiters is polled at, and it keeps
 *  one enormous employer from spending a whole crawl budget by itself. */
const WORKDAY_PAGE = 20;
const WORKDAY_MAX_PAGES = 1000;

async function workday(slug: string): Promise<SourcedJob[] | null> {
  const parts = workdayParts(slug);
  if (!parts) return null;
  const endpoint = PROVIDER_ENDPOINTS.workday(slug);
  const out: SourcedJob[] = [];
  const deadline = Date.now() + 60000;

  for (let page = 0; page < WORKDAY_MAX_PAGES; page++) {
    if (Date.now() >= deadline)
      return partial(out, "Board time budget reached");
    const data = (await getJson(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify({
        appliedFacets: {},
        limit: WORKDAY_PAGE,
        offset: page * WORKDAY_PAGE,
        searchText: "",
      }),
    })) as {
      jobPostings?: Array<Record<string, unknown>>;
      total?: number;
    } | null;

    // A first page that fails is an unreachable board; a later page that fails
    // is a partial answer, and returning what we already have beats throwing
    // away four pages of real roles.
    if (!Array.isArray(data?.jobPostings))
      return page === 0 ? null : partial(out, "A later page failed");

    for (const j of data.jobPostings) {
      const path = typeof j.externalPath === "string" ? j.externalPath : null;
      out.push({
        // bulletFields carries the requisition id, which is what a candidate
        // sees on the posting and what survives a title change.
        externalId: `workday:${parts.tenant}:${parts.site}:${
          (Array.isArray(j.bulletFields) ? j.bulletFields[0] : null) ??
          path ??
          j.title
        }`,
        title: String(j.title ?? ""),
        location: (j.locationsText as string) ?? null,
        workplace: null,
        remote: /remote/i.test(String(j.locationsText ?? "")) || null,
        salaryText: null,
        salaryMin: null,
        salaryMax: null,
        url: path
          ? `https://${parts.tenant}.${parts.host}.myworkdayjobs.com/${parts.site}${path}`
          : null,
        // The list endpoint carries no description at all; reading one costs a
        // request per job, which is not a trade a market-wide crawl can make.
        jdText: null,
        postedAt: workdayPostedAt(j.postedOn as string),
        postedPrecision: "day",
      });
    }
    if (typeof data.total === "number" && out.length >= data.total) return out;
    if (data.jobPostings.length < WORKDAY_PAGE) {
      return typeof data.total === "number" && out.length < data.total
        ? partial(out, "Board returned fewer rows than its total")
        : out;
    }
  }
  return partial(out, "Board pagination limit reached");
}

// --- Recruitee ------------------------------------------------------------------
async function recruitee(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.recruitee(slug))) as {
    offers?: Array<Record<string, unknown>>;
  } | null;
  if (!data?.offers) return null;
  return named(data.offers.map((j) => ({
    externalId: `recruitee:${j.id}`,
    title: String(j.title ?? ""),
    // `location` is already "City, Country" when the offer sets one; the
    // city/country pair is the fallback for offers that only set the parts.
    location:
      (j.location as string) ||
      [j.city, j.country].filter(Boolean).join(", ") ||
      null,
    workplace: j.remote ? "remote" : null,
    remote: (j.remote as boolean) ?? null,
    salaryText: null,
    salaryMin: null,
    salaryMax: null,
    url: (j.careers_url as string) ?? (j.careers_apply_url as string) ?? null,
    // Requirements are a separate HTML field and are where the must-haves the
    // fitment scorer reads actually live, so both halves go in.
    get jdText() {
      return (
        [stripHtml(j.description as string), stripHtml(j.requirements as string)]
          .filter(Boolean)
          .join("\n\n") || null
      );
    },
    postedAt: (j.published_at as string) ?? null,
  })), data.offers[0]?.company_name);
}

// --- Breezy HR --------------------------------------------------------------------
async function breezy(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.breezy(slug))) as Array<
    Record<string, unknown>
  > | null;
  if (!Array.isArray(data)) return null;
  return data.map((j) => {
    const loc =
      (j.location as {
        name?: string;
        city?: string;
        country?: { name?: string };
        is_remote?: boolean;
      }) ?? {};
    return {
      externalId: `breezy:${j._id ?? j.id ?? j.friendly_id}`,
      title: String(j.name ?? ""),
      location:
        loc.name ||
        [loc.city, loc.country?.name].filter(Boolean).join(", ") ||
        null,
      workplace: loc.is_remote ? "remote" : null,
      remote: loc.is_remote ?? null,
      salaryText: null,
      salaryMin: null,
      salaryMax: null,
      url: (j.url as string) ?? null,
      get jdText() {
        return stripHtml(j.description as string);
      },
      postedAt: (j.published_date as string) ?? null,
    };
  });
}

// --- Teamtailor -------------------------------------------------------------------
const XML_ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " " };
export function numericEntity(reference: string, code: string) {
  const value = code[0].toLowerCase() === "x" ? parseInt(code.slice(1), 16) : Number(code);
  return value > 0 && value <= 0x10ffff && (value < 0xd800 || value > 0xdfff) ? String.fromCodePoint(value) : reference;
}
export function decodeXml(text: string): string {
  const cdata = /^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/.exec(text);
  if (cdata) return cdata[1];
  return text.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (whole, code: string) =>
    code[0] === "#"
      ? numericEntity(whole, code.slice(1))
      : Object.hasOwn(XML_ENTITIES, code.toLowerCase()) ? XML_ENTITIES[code.toLowerCase()] : whole,
  );
}
const xmlTag = (xml: string, tag: string) => {
  const m = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i").exec(xml);
  return m ? decodeXml(m[1]).trim() : null;
};

/** One Teamtailor careers site, from its public RSS feed: title, description, original publish
 *  date, link, remote status and every location (city and country) of each open job. */
export function teamtailorJobs(xml: string): SourcedJob[] {
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) ?? [];
  return items.map((item) => {
    const places = (item.match(/<tt:location>[\s\S]*?<\/tt:location>/gi) ?? [])
      .map((loc) => [xmlTag(loc, "tt:city") || xmlTag(loc, "tt:name"), xmlTag(loc, "tt:country")].filter(Boolean).join(", "))
      .filter(Boolean);
    const remote = (xmlTag(item, "remoteStatus") ?? "").toLowerCase();
    const link = xmlTag(item, "link");
    const id = /\/jobs\/(\d+)/.exec(link ?? "")?.[1] ?? xmlTag(item, "guid") ?? link ?? "";
    const published = xmlTag(item, "pubDate");
    const description = xmlTag(item, "description");
    return {
      externalId: `teamtailor:${id}`,
      title: xmlTag(item, "title") ?? "",
      location: [...new Set(places)].join("; ") || (remote === "fully" ? "Remote" : null),
      workplace: remote === "fully" ? "remote" : remote === "hybrid" ? "hybrid" : remote === "none" ? "on-site" : null,
      remote: remote === "fully" ? true : remote ? false : null,
      salaryText: null,
      salaryMin: null,
      salaryMax: null,
      url: link,
      get jdText() {
        return stripHtml(description);
      },
      postedAt: published && !Number.isNaN(Date.parse(published)) ? new Date(published).toISOString() : null,
      employmentType: xmlTag(item, "tt:department"),
    };
  });
}

async function teamtailor(slug: string): Promise<SourcedJob[] | null> {
  const host = teamtailorHost(slug);
  if (!host) return null;
  // An employer's own careers host must resolve to the public internet.
  if (!host.endsWith(".teamtailor.com")) {
    const { publicUrl } = await import("./boardDetect.ts");
    if (!(await publicUrl(`https://${host}`).then(() => true, () => false))) return null;
  }
  const body = await getBody(PROVIDER_ENDPOINTS.teamtailor(slug), {
    headers: { Accept: "application/rss+xml, application/xml" },
  });
  if (!body) return null;
  const xml = body.toString("utf8");
  // A careers site that is not Teamtailor's (or an error page) has no RSS channel.
  if (!/<rss[\s>]/i.test(xml) || !/<channel>/i.test(xml) || !/<\/channel>\s*<\/rss>/i.test(xml)) return null;
  return named(teamtailorJobs(xml), xmlTag(xml.split(/<item>/i)[0], "title"));
}

// --- BambooHR -----------------------------------------------------------------------
/** BambooHR's list carries no dates or descriptions, so each listed job's detail is read too:
 *  only jobs in countries EzJobs covers (or with no country), at most 200, four at a time. */
const BAMBOO_DETAILS = 200;
const BAMBOO_COUNTRIES = /united kingdom|^uk$|^gb$|england|scotland|wales|ireland|united states|^usa?$/i;
export function bamboohrLocation(j: Record<string, unknown>): string | null {
  const ats = (j.atsLocation ?? {}) as Record<string, string | null>;
  const loc = (j.location ?? {}) as Record<string, string | null>;
  const parts = ats.city || ats.country ? [ats.city, ats.state ?? ats.province, ats.country] : [loc.city, loc.state, loc.addressCountry];
  const named = parts.filter((p): p is string => Boolean(p && p.trim())).map((p) => p.trim());
  // "Dublin, Dublin, Ireland" names the county after the city; say each place once.
  return named.filter((p, i) => named.findIndex((q) => q.toLowerCase() === p.toLowerCase()) === i).join(", ") || null;
}
const BAMBOO_WORKPLACE: Record<string, string> = { "0": "on-site", "1": "remote", "2": "hybrid" };

async function bamboohr(slug: string): Promise<SourcedJob[] | null> {
  const list = (await getJson(PROVIDER_ENDPOINTS.bamboohr(slug))) as {
    result?: Array<Record<string, unknown>>;
  } | null;
  if (!list || !Array.isArray(list.result)) return null;
  const rows = list.result;
  const wanted = rows
    .map((j, i) => ({ i, country: String(((j.atsLocation ?? {}) as Record<string, unknown>).country ?? "") }))
    .filter((r) => !r.country || BAMBOO_COUNTRIES.test(r.country))
    .map((r) => r.i);
  const reading = wanted.slice(0, BAMBOO_DETAILS);
  const details: (Record<string, unknown> | null)[] = new Array(rows.length).fill(null);
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(4, reading.length) }, async () => {
      while (next < reading.length) {
        const i = reading[next++];
        const d = (await getJson(`https://${slug}.bamboohr.com/careers/${encodeURIComponent(String(rows[i].id))}/detail`)) as {
          result?: { jobOpening?: Record<string, unknown> };
        } | null;
        details[i] = d?.result?.jobOpening ?? null;
      }
    }),
  );
  const jobs = rows.map((j, i) => {
    const d = details[i] ?? {};
    const type = String(d.locationType ?? j.locationType ?? "");
    const posted = typeof d.datePosted === "string" ? d.datePosted : null;
    return {
      externalId: `bamboohr:${j.id}`,
      title: String(j.jobOpeningName ?? d.jobOpeningName ?? ""),
      location: bamboohrLocation(Object.keys(d).length ? { ...j, ...d } : j),
      workplace: BAMBOO_WORKPLACE[type] ?? (j.isRemote ? "remote" : null),
      remote: type === "1" || j.isRemote === true ? true : type ? false : null,
      salaryText: typeof d.compensation === "string" ? d.compensation : null,
      salaryMin: null,
      salaryMax: null,
      url: (d.jobOpeningShareUrl as string) ?? `https://${slug}.bamboohr.com/careers/${j.id}`,
      get jdText() {
        return stripHtml(d.description as string);
      },
      postedAt: posted,
      postedPrecision: posted && /^\d{4}-\d{2}-\d{2}$/.test(posted) ? ("day" as const) : posted ? ("exact" as const) : ("unknown" as const),
      employmentType: (j.employmentStatusLabel as string) ?? null,
    };
  });
  // Without every wanted detail the board is still usable, but cannot close roles it failed to read.
  if (wanted.length > reading.length) return partial(jobs, "Board detail limit reached");
  if (reading.some((i) => details[i] === null)) return partial(jobs, "Some job details could not be read");
  return jobs;
}

// --- Personio -------------------------------------------------------------------------
/** One Personio careers site, from its public XML feed. Offices are employer wording and usually a
 *  bare city, so the location stays exactly as advertised and a country is resolved in review. */
export function personioJobs(xml: string, slug: string): SourcedJob[] {
  return (xml.match(/<position>[\s\S]*?<\/position>/gi) ?? []).map((item) => {
    const body = /<jobDescriptions>[\s\S]*<\/jobDescriptions>/i.exec(item)?.[0] ?? "";
    const head = item.replace(body, "");
    const id = xmlTag(head, "id") ?? "";
    const offices = [...head.matchAll(/<office>([\s\S]*?)<\/office>/gi)].map((m) => decodeXml(m[1]).trim()).filter(Boolean);
    const posted = xmlTag(head, "createdAt");
    return {
      externalId: `personio:${id}`,
      title: xmlTag(head, "name") ?? "",
      location: [...new Set(offices)].join("; ") || null,
      workplace: null,
      remote: null,
      salaryText: null,
      salaryMin: null,
      salaryMax: null,
      // The feed can advertise a custom careers domain. The provider's own page always exists.
      url: `https://${personioHost(slug)}/job/${id}`,
      get jdText() {
        return (body.match(/<jobDescription>[\s\S]*?<\/jobDescription>/gi) ?? [])
          .map((part) => [stripHtml(xmlTag(part, "name")), stripHtml(xmlTag(part, "value"))].filter(Boolean).join("\n"))
          .filter(Boolean)
          .join("\n\n") || null;
      },
      postedAt: posted && !Number.isNaN(Date.parse(posted)) ? new Date(posted).toISOString() : null,
      employmentType: xmlTag(head, "employmentType"),
    };
  });
}

async function personio(slug: string): Promise<SourcedJob[] | null> {
  const read = async (url: string) => {
    const xml = (await getBody(url, { headers: { Accept: "text/xml, application/xml" } }))?.toString("utf8");
    return xml && /<workzag-jobs\b[^>]*>/i.test(xml) && /<\/workzag-jobs>|<workzag-jobs\b[^>]*\/>/i.test(xml) ? xml : null;
  };
  const english = await read(PROVIDER_ENDPOINTS.personio(slug));
  if (!english) return null;
  const jobs = personioJobs(english, slug);
  // Every role is listed in both feeds. One written only in the employer's own language has an
  // empty English body, so take that text from the default feed instead of dropping the role.
  if (jobs.some((j) => !j.jdText)) {
    const original = await read(`https://${personioHost(slug)}/xml`);
    if (!original) return partial(jobs, "Original language text could not be read");
    const texts = new Map(personioJobs(original, slug).map((j) => [j.externalId, j]));
    for (const job of jobs) {
      const other = texts.get(job.externalId);
      if (!job.jdText && other)
        Object.defineProperty(job, "jdText", { enumerable: true, get: () => other.jdText });
    }
  }
  return named(jobs, xmlTag(english, "subcompany"));
}

export const ADAPTERS: Record<
  Provider,
  (slug: string) => Promise<SourcedJob[] | null>
> = {
  greenhouse,
  lever,
  ashby,
  workable,
  smartrecruiters,
  workday,
  recruitee,
  breezy,
  teamtailor,
  bamboohr,
  personio,
};

/** Fetch all live postings for one company board. Null = board not found/error. */
export async function fetchBoard(
  provider: Provider,
  slug: string,
  signal: AbortSignal = AbortSignal.timeout(30000),
  /** The version tag of the snapshot already held (conditional providers only). */
  ifNoneMatch?: string,
  onRateLimit?: () => void,
  mode?: "offline-discovery",
): Promise<BoardJobs | null> {
  if (!Object.hasOwn(ADAPTERS, provider) || !validBoardSlug(provider, slug)) return null;
  const scope: Parameters<typeof requestScope.run>[0] = {
    signal,
    offlineGreenhouse: mode === "offline-discovery" && provider === "greenhouse",
    digest: createHash("sha256"),
    bodies: 0,
    requests: 0,
    onRateLimit,
    ifNoneMatch: ifNoneMatch && CONDITIONAL_PROVIDERS.has(provider) ? ifNoneMatch : undefined,
  };
  // Refresh only these boards on their next poll, even if the feed bytes match.
  if (provider === "smartrecruiters") scope.digest.update("hybrid-v1:");
  const jobs = (await requestScope.run(scope, () =>
    ADAPTERS[provider](slug),
  )) as BoardJobs | null;
  if (scope.throttled) return null;
  if (scope.notModified) return Object.assign([] as SourcedJob[], { notModified: true });
  // Only a read that actually returned bodies can vouch for "unchanged".
  if (jobs && scope.oversized) jobs.oversized = true;
  if (jobs && scope.bodies > 0) jobs.fingerprint = scope.digest.digest("hex");
  // A tag on the first feed cannot confirm a second, original-language feed.
  if (jobs && scope.bodies === 1 && scope.etag && CONDITIONAL_PROVIDERS.has(provider)) jobs.etag = scope.etag;
  return jobs;
}
