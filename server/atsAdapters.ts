// Adapted from NextMove public ATS adapters after the authorised source review.
import { AsyncLocalStorage } from "node:async_hooks";
import { createHash, type Hash } from "node:crypto";
import { convert } from "html-to-text";
const requestScope = new AsyncLocalStorage<{
  signal: AbortSignal;
  digest: Hash;
  bodies: number;
}>();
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
}

/** An incomplete response can contribute rows but cannot close missing jobs. */
export type BoardJobs = SourcedJob[] & {
  complete?: boolean;
  problem?: string;
  /** SHA-256 over every response body the read returned. Equal fingerprints mean nothing changed. */
  fingerprint?: string;
};
function partial(jobs: SourcedJob[], problem: string): BoardJobs {
  return Object.assign(jobs, { complete: false, problem });
}
export function completeBoard(jobs: SourcedJob[]): boolean {
  return (jobs as BoardJobs).complete !== false;
}
export function validBoardSlug(provider: Provider, slug: string): boolean {
  if (provider === "workday") return workdayParts(slug) !== null;
  return /^[a-zA-Z0-9][a-zA-Z0-9_-]{0,119}$/.test(slug);
}

export type Provider =
  | "greenhouse"
  | "lever"
  | "ashby"
  | "workable"
  | "smartrecruiters"
  | "workday"
  | "recruitee"
  | "breezy";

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
  lever: (s) => `https://api.lever.co/v0/postings/${s}?mode=json`,
  ashby: (s) =>
    `https://api.ashbyhq.com/posting-api/job-board/${s}?includeCompensation=true`,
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
};

const UA = { "User-Agent": "EzJobs/1.0 (employer catalogue)" };

async function getJson(
  url: string,
  init?: RequestInit,
): Promise<unknown | null> {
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
      headers: { ...UA, ...init?.headers },
    });
    if (!r.ok) {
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
      if (size > 15000000) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
    const body = Buffer.concat(chunks);
    const scope = requestScope.getStore();
    if (scope) {
      scope.digest.update(url).update(body);
      scope.bodies++;
    }
    return JSON.parse(body.toString("utf8"));
  } catch (err) {
    console.error(`[sourcing] ${url} threw`, err);
    return null;
  }
}

export function stripHtml(html: string | null | undefined): string | null {
  if (!html) return null;
  const options = {
    wordwrap: false as const,
    selectors: [
      { selector: "a", options: { ignoreHref: true } },
      { selector: "img", format: "skip" },
    ],
  };
  let text = convert(html, options);
  if (/<\/?[a-z][^>]*>/i.test(text)) text = convert(text, options);
  return text.replace(/\u00a0/g, " ").trim() || null;
}

// --- Greenhouse -------------------------------------------------------------
async function greenhouse(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.greenhouse(slug))) as {
    jobs?: Array<Record<string, unknown>>;
  } | null;
  if (!data?.jobs) return null;
  return data.jobs.map((j) => ({
    externalId: `greenhouse:${j.id}`,
    title: String(j.title ?? ""),
    location: ((j.location as { name?: string })?.name ?? null) as
      string | null,
    workplace: null,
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
  }));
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
async function workable(slug: string): Promise<SourcedJob[] | null> {
  const data = (await getJson(PROVIDER_ENDPOINTS.workable(slug))) as {
    jobs?: Array<Record<string, unknown>>;
  } | null;
  if (!data?.jobs) return null;
  return data.jobs.map((j) => ({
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
  }));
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
    const mapped = data.content.map((j) => {
      const loc =
        (j.location as {
          city?: string;
          country?: string;
          remote?: boolean;
        }) ?? {};
      return {
        externalId: `smartrecruiters:${j.id}`,
        title: String(j.name ?? ""),
        location: [loc.city, loc.country].filter(Boolean).join(", ") || null,
        workplace: loc.remote ? "remote" : null,
        remote: loc.remote ?? null,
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
  return data.offers.map((j) => ({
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
  }));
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
};

/** Fetch all live postings for one company board. Null = board not found/error. */
export async function fetchBoard(
  provider: Provider,
  slug: string,
  signal: AbortSignal = AbortSignal.timeout(30000),
): Promise<BoardJobs | null> {
  if (!ADAPTERS[provider] || !validBoardSlug(provider, slug)) return null;
  const scope = { signal, digest: createHash("sha256"), bodies: 0 };
  const jobs = (await requestScope.run(scope, () =>
    ADAPTERS[provider](slug),
  )) as BoardJobs | null;
  // Only a read that actually returned bodies can vouch for "unchanged".
  if (jobs && scope.bodies > 0) jobs.fingerprint = scope.digest.digest("hex");
  return jobs;
}
