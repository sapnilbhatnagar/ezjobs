import { withBulkSlot } from "./bulk.ts";
import { regionalFeed, regionalTenants } from "./greenhouseRegions.ts";
import { professionalRole } from "../shared/jobScope.ts";
import { serviceRpc } from "./serviceRpc.ts";
export { serviceRpc } from "./serviceRpc.ts";
import { createHash, randomUUID } from "node:crypto";
import { abroad, COUNTRIES } from "./countries.ts";
import { cityNames, MAIN_CITIES, NEEDS_COUNTRY } from "./cityAliases.ts";
import {
  postingPath,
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
  /** The provider's version tag for that snapshot, as written by versionTag(). */
  feed_etag?: string | null;
  /** Exact employer labels approved independently of offices. */
  reviewed_regions?: Record<string, string>;
  locations: {
    office_id: string;
    city_id: string;
    name: string;
    country: string;
    country_code: string;
    enabled?: boolean;
  }[];
}
export const clean = (text: string) =>
  text
    .replace(/[\u2014\u2013]/g, ", ")
    .replace(/[\u2190-\u21ff\u2713\u2714\u2705]/g, "")
    .replace(/[ \t]+/g, " ")
    .trim();
// All of Greater London, not only listings that say "London" (user request 21 October 2026).
// Names found only in London: boroughs, the City and well known districts.
const LONDON_ONLY =
  /\b(?:greater london|city of london|shoreditch|canary wharf|clerkenwell|farringdon|king'?s cross|bloomsbury|fitzrovia|marylebone|holborn|aldgate|whitechapel|bermondsey|southwark|hackney|lambeth|wandsworth|hammersmith|battersea|vauxhall|brixton|covent garden|mayfair|old street|liverpool street|moorgate|tower hill|uxbridge|hounslow|heathrow|ealing|haringey|newham|dagenham|havering|hillingdon|redbridge|walthamstow|waltham forest|tower hamlets|wimbledon|romford|ilford|twickenham|peckham|euston|aldwych|blackfriars|london bridge|elephant and castle|nine elms|stratford city)\b/i;
// Names shared with places abroad count only beside a UK marker ("Richmond, UK" but not "Richmond, VA").
const LONDON_SHARED =
  /\b(?:richmond|kingston|greenwich|camden|chelsea|kensington|westminster|soho|stratford|docklands|sutton|harrow|brent|croydon|islington|lewisham|enfield|barnet|bexley|bromley|merton|woolwich|wembley|camberwell|clapham|putney|tottenham|notting hill|chiswick|paddington|white city|angel|barking|deptford)\b/i;
const UK_MARKER = /\b(?:united kingdom|uk|u\.k\.|gb|great britain|england)\b/i;
// Central and inner London postcodes: EC and WC districts, or a full London postcode.
const LONDON_POSTCODE =
  /\b(?:(?:EC|WC)[1-4][A-Z]?|(?:E|N|NW|SE|SW|W)[1-9][0-9]?[A-Z]?\s?[0-9][A-Z]{2})\b/;

// Towns elsewhere in England that share a London name.
const NOT_LONDON = /\b(?:sutton[- ]in[- ]ashfield|sutton coldfield|stratford[- ](?:upon|on)[- ]avon|kingston upon hull|richmond,? north yorkshire)\b/i;

/** Somewhere in Greater London, named or postcoded without the word London. */
export function inGreaterLondon(text: string) {
  if (NOT_LONDON.test(text)) return false;
  return (
    LONDON_ONLY.test(text) ||
    (LONDON_SHARED.test(text) && UK_MARKER.test(text)) ||
    LONDON_POSTCODE.test(text)
  );
}

const parts = (text: string) => text.split(/[;|\n/&]|\s+or\s+|\s+and\s+/i).map((p) => p.trim()).filter(Boolean);

// "1 Oxford St, Manchester" and "Oxford Street, London" name a street, not a city.
const STREET = "(?!\\s+(?:street|road|avenue|lane|circus)(?![\\p{L}\\p{N}])|\\s+(?:st|rd|ave)\\.?\\s*(?:$|[),;]))";
const namePattern = new Map<string, RegExp>();
/** The city's own name or another name listings use for it ("Bangalore", "München"), whole words.
 *  Accents are optional in the listing only where an alias says so. */
function cityPattern(place: Source["locations"][number]) {
  const key = `${place.city_id}|${place.name}`;
  let re = namePattern.get(key);
  if (!re) {
    const names = cityNames(place.city_id, place.name).map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    re = new RegExp(`(?<![\\p{L}\\p{N}])(?:${names.join("|")})(?![\\p{L}\\p{N}])${STREET}`, "iu");
    namePattern.set(key, re);
  }
  return re;
}

/** Whether a role's location names this office's city (London also by borough, district or
 *  postcode; other cities also by the names in cityAliases.ts), in its own country. Each part of a
 *  multi-place listing is judged on its own. */
export function matchesLocation(
  text: string | null,
  place: Source["locations"][number],
) {
  if (!text) return false;
  const named = cityPattern(place);
  const country = COUNTRIES[place.country_code]?.words;
  return parts(text).some((part) => {
    // Do not infer a borough from a different city with the same first word.
    let candidate = part;
    if (place.city_id === "london") candidate = part.replace(/\bnew\s+london\b/gi, "");
    if (place.city_id === "new-york")
      candidate = part.replace(/\b(?:brooklyn\s+(?:park|center)|manhattan\s+beach)\b/gi, "");
    const here = named.test(candidate) || (place.city_id === "london" && inGreaterLondon(candidate));
    // A name that is also a word counts only beside its country ("Split, Croatia").
    if (here && NEEDS_COUNTRY.has(place.city_id) && !(country && country.test(text))) return false;
    return here && !abroad(candidate, place.country_code);
  });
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
/** New intake and fresh metrics. Extended search can retain reconfirmed exact dates for 45 days. */
export const LISTED_DAYS = 21;
/** Bump when the rules that turn a feed into rows change, so unchanged feeds are re-read. */
const NORMALISER = "2026-12-17.multi-country";
/** A staged city can change the best home for a national role. Invalidate
 *  only the affected boards, including when a city becomes public. */
export function locationVersion(locations: Source["locations"], regions?: Source["reviewed_regions"]) {
  const hidden = locations.filter((p) => p.enabled === false).map((p) => p.office_id);
  if (regions) for (const [label, code] of Object.entries(regions)) hidden.push(JSON.stringify([label, code]));
  return hidden.length
    ? NORMALISER + "." + createHash("sha256").update(JSON.stringify(hidden.sort())).digest("hex").slice(0, 16)
    : NORMALISER;
}
/** A board's fingerprint covers its feed and the rules that read it. */
export const fingerprintFor = (feed: string, version = NORMALISER) =>
  createHash("sha256").update(`${version}:${feed}`).digest("hex");

/** A provider's version tag is stored with the rules and the fingerprint it was accepted
 *  under, so "nothing changed" (HTTP 304) is trusted only for the snapshot the database holds
 *  and only while the rules that read it are the same. */
export const versionTag = (fingerprint: string, etag: string, version = NORMALISER) => `${version}|${fingerprint}|${etag}`;
export function heldVersion(source: Pick<Source, "feed_hash" | "feed_etag">, version = NORMALISER) {
  const stored = source.feed_etag ?? "";
  const a = stored.indexOf("|"),
    b = stored.indexOf("|", a + 1);
  if (a < 0 || b < 0 || !source.feed_hash) return undefined;
  if (stored.slice(0, a) !== version || stored.slice(a + 1, b) !== source.feed_hash) return undefined;
  return stored.slice(b + 1) || undefined;
}

// Words that only say where in a country work happens, without naming a place.
const ANYWHERE =
  /\b(?:remote|hybrid|home[ -]?based|work from home|wfh|anywhere in|anywhere|flexible|country ?wide|nationwide|distributed)\b/gi;

/** "Remote, United Kingdom", "UK Remote", "Ireland": open to anyone in that country, so listed at
 *  the employer's office there (user decision 21 October 2026). "Manchester, United Kingdom"
 *  names a city and is not; neither is "Remote" without a country. One qualifying part of a
 *  multi-place listing is enough. */
export function countryWideRole(text: string | null, country: string) {
  const words = COUNTRIES[country]?.words;
  if (!text || !words) return false;
  return parts(text).some((raw) => {
    // "Northern Ireland" is the UK's, never Ireland's.
    const part = country === "IE" ? raw.replace(/\bnorthern ireland\b/gi, "") : raw;
    if (!words.test(part)) return false;
    // Country hints for city disambiguation include regions. Those regions
    // alone never imply eligibility across the whole country.
    if (country === "GB" && /\b(?:england|wales|scotland|northern ireland)\b/i.test(part)) return false;
    if (country === "CA" && /\b(?:ontario|qu[eé]bec|alberta|british columbia|ON|QC|BC|AB)\b/i.test(part)) return false;
    if (country === "AU" && /\b(?:new south wales|NSW)\b/i.test(part)) return false;
    const rest = part.replace(new RegExp(words.source, "gi"), " ").replace(ANYWHERE, " ");
    return !rest.replace(/[^a-z]+/gi, "");
  });
}
export const ukWideRole = (text: string | null) => countryWideRole(text, "GB");

/** Where else an employer hires, for the company sheet: the first place named by each role
 *  EzJobs does not list, counted and ranked. */
export function boardPlaces(jobs: SourcedJob[], listed: Set<string>, limit = 12) {
  const counts = new Map<string, number>();
  for (const job of jobs) {
    if (listed.has(job.externalId)) continue;
    const first = (job.location ?? "").split(/[;|\n]/)[0].trim();
    const place = first.split(",")[0].replace(/\s*\((?:remote|hybrid)\)\s*$/i, "").trim();
    if (!place || place.length > 60 || !/[a-z]/i.test(place)) continue;
    counts.set(place, (counts.get(place) ?? 0) + 1);
  }
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([place, count]) => ({ place, count }));
}

// Match the function before a market name or the word "research".
// Migration 118 repairs these same titles without invalidating every feed.
function sourceTeam(title: string) {
  if (/^(?=.*(?:security|infrastructure|analytics))(?=.*\baccount (?:executive|manager)s?\b)/i.test(title)) return "Operations";
  if (/^(?=.*machine learning)(?=.*\bproduct (?:managers?|management)\b)/i.test(title)) return "Product";
  if (/\b(?:machine learning (?:research|scientist)|(?:applied|research) scientist.*machine learning|head of machine learning|(?:software|quantitative|full[ -]?stack|front[ -]?end|back[ -]?end|python|java|low code|web|android|ios|mobile|salesforce) developers?|data (?:analysts?|architects?)|platform architects?|member of technical staff)\b/i.test(title)) return "Engineering";
  if (/engineer|data scien|analytics|security|infrastructure/i.test(title)) return "Engineering";
  if (/design|research/i.test(title)) return "Design";
  if (/product manager|product management/i.test(title)) return "Product";
  if (/marketing|brand|growth|communications/i.test(title)) return "Marketing";
  return "Operations";
}

// Country-only fallback for a reviewed employer with prior UK coverage.
// Never override an exact label, a mapped office or a staged city.
export const ukLabel = /^(?:[a-z][a-z .'-]{0,56}, (?:England, |Northern Ireland, |Scotland, |Wales, )?)?(?:United Kingdom|UK|GB)$/i;
export const ukTechTitle = /\b(?:(?:software|data|platform|security|site reliability|machine learning|ai|devops|cloud|infrastructure|systems|network|qa|full[ -]?stack|back[ -]?end|front[ -]?end) (?:engineer|developer|architect|analyst|scientist)|engineering manager|data pipeline engineer|machine learning research scientist|member of technical staff)\b/i;
export const ukConflict = /\b(?:nhs|excluding|except|outside|not|non|without|anywhere|worldwide|global|new south wales|australia|canada|ontario|united states|usa|india|germany|france|spain|new york|new london)\b/i;
function ukTechnologyRole(source: Source, job: SourcedJob, label: string) {
  if (!ukLabel.test(label) || ukConflict.test(label) || !ukTechTitle.test(clean(job.title).slice(0, 240)) ||
      /\bnhs\b/i.test(job.title + " " + source.company_name) || !job.url) return false;
  try {
    return !!postingPath(source.provider, source.slug, job.externalId, new URL(job.url));
  } catch {
    return false;
  }
}

export function normaliseSource(
  source: Source,
  jobs: SourcedJob[],
  now = new Date().toISOString(),
) {
  const result = [],
    seen = new Set<string>();
  // How many roles name each office's city: a country-wide role goes to the employer's busiest
  // office in that country, not whichever office happens to be listed first.
  // A board often repeats the same locations hundreds of times. Match each
  // distinct string once per board, but preserve its full weight when ranking offices.
  const countries = new Set(source.locations.map(p => p.country_code));
  const reviewedUK = countries.has("GB") || Object.values(source.reviewed_regions ?? {}).includes("GB");
  const counts = new Map<string | null, number>();
  for (const job of jobs) counts.set(job.location, (counts.get(job.location) ?? 0) + 1);
  const busy = new Map<string, number>();
  const places = new Map<string | null, { locations: Source["locations"]; scope: "city" | "country" }>();
  for (const [text, count] of counts) {
    const locations = source.locations.filter(place => matchesLocation(text, place));
    for (const place of locations) busy.set(place.office_id, (busy.get(place.office_id) ?? 0) + count);
    places.set(text, { locations, scope: "city" });
  }
  const home = (country: string) => {
    const offices = source.locations.filter((p) => p.country_code === country);
    const visible = offices.filter((p) => p.enabled !== false);
    const there = visible.length ? visible : offices;
    // The UK's country-wide roles are listed at the London office (21 October 2026).
    const london = there.find((p) => p.city_id === "london");
    if (london) return london;
    const main = MAIN_CITIES[country] ?? [];
    const rank = (p: (typeof there)[number]) => (main.includes(p.city_id) ? main.indexOf(p.city_id) : main.length);
    return [...there].sort((a, b) => (busy.get(b.office_id) ?? 0) - (busy.get(a.office_id) ?? 0) || rank(a) - rank(b))[0];
  };
  const homes = new Map<string, Source["locations"][number]>();
  for (const [text, entry] of places) {
    if (entry.locations.some((p) => p.enabled !== false)) continue;
    // A hidden city named alongside a national option must not remove an
    // existing public match. Preserve city-only matches for the launch gate.
    const national: Source["locations"] = [];
    for (const country of countries) {
      if (!countryWideRole(text, country)) continue;
      if (!homes.has(country)) homes.set(country, home(country));
      national.push(homes.get(country)!);
    }
    if (national.length && (!entry.locations.length || national.some((p) => p.enabled !== false))) {
      entry.locations = national;
      entry.scope = "country";
    }
  }
  for (const job of jobs) {
    if (!job.title?.trim() || !job.externalId?.trim() || /:(?:null|undefined)?$/.test(job.externalId.trim()))
      throw Error("incomplete_role_identity");
    const { locations, scope } = places.get(job.location)!;
    const label = clean(job.location ?? "");
    const region = !locations.length && label.length <= 500 && (source.reviewed_regions?.[label] ??
      (reviewedUK && ukTechnologyRole(source, job, label) ? "GB" : undefined));
    // This list never carries advert text. A reviewed place is enough here, and the text follows.
    const listOnly = source.provider === "smartrecruiters" && job.jdText === null && !!source.reviewed_regions?.[label];
    if (!locations.length) {
      if (!region || !/^[A-Z]{2}$/.test(region) || !label || !job.url?.startsWith("https://") ||
          job.postedPrecision === "unknown" || !job.postedAt || !Number.isFinite(Date.parse(job.postedAt)) ||
          Date.parse(job.postedAt) > Date.parse(now) ||
          Date.parse(job.postedAt) < Date.parse(now) - LISTED_DAYS * 86400000 ||
          !professionalRole(clean(job.title)) || (clean(job.jdText ?? "").length < 200 && !listOnly)) continue;
    }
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
    // Retain text from the first 21 days without converting the entire older feed.
    // Extended search requires a stored description and a recent board confirmation.
    const older = published != null && Date.parse(now) - Date.parse(published) > LISTED_DAYS * 86400000;
    const workplaceText = `${job.workplace ?? ""} ${job.location ?? ""}`;
    const workplace = /\bhybrid\b/i.test(workplaceText)
      ? "Hybrid"
      : job.remote === true || /\bremote\b/i.test(workplaceText)
        ? "Remote"
        : /on[ -]?site|onsite/i.test(workplaceText)
          ? "On-site"
          : "Not stated";
    const title = clean(job.title).slice(0, 240);
    const team = sourceTeam(title);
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
      location_label: label.slice(0, 500),
      office_ids: locations.map((p) => p.office_id),
      description: older ? "" : clean(job.jdText ?? "").slice(0, 60000),
      keep_text: older,
      search_text: clean(
        `${source.company_name} ${title} ${job.location ?? ""}`,
      ).slice(0, 1000),
      published_at: published ?? now,
      location_scope: region ? "regional" as const : scope,
      ...(region ? { listing_country: region } : {}),
      posted_precision: published
        ? (job.postedPrecision ?? "exact")
        : "unknown",
    });
  }
  return result;
}
export async function collectSources(options: CollectionOptions = {}) {
  const report = await withBulkSlot(options.local ? "expand" : "collect",
    () => collectBatch(options), options.rpc);
  return report ?? { claimed: 0, completed: 0, outcomes: [], ms: 0, deferred: true, stopped: true };
}

type CollectionOptions = {
    local?: boolean;
    limit?: number;
    budgetMs?: number;
    rpc?: typeof serviceRpc;
    concurrency?: number;
    /** Only these boards (an administrator's refresh); they must already be due. */
    ids?: string[];
};
async function collectBatch(options: CollectionOptions) {
  let stopped = false;
  const call = options.rpc ?? serviceRpc;
  const rpc: typeof serviceRpc = async (name, args, timeout) => {
    const start = Date.now();
    try {
      return await call(name, args, timeout);
    } catch (error) {
      // A quick version conflict still needs the existing full-read fallback.
      // A timeout must never trigger that more expensive second request.
      if (!(error instanceof Error && error.message === "source_rpc_ezjobs_touch_source_PT409"))
        stopped = true;
      throw error;
    } finally {
      const elapsed = Date.now() - start;
      if (options.local ? elapsed >= 1000 : elapsed > 4000) stopped = true;
    }
  };
  const started = Date.now(),
    deadline = started + (options.budgetMs ?? 45000),
    sources = await rpc<Source[]>("ezjobs_claim_sources", {
      p_limit: options.limit ?? 24,
      ...(options.ids ? { p_ids: options.ids } : {}),
    }),
    outcomes: {
      id: string;
      status: string;
      accepted?: number;
      error?: string;
    }[] = [];
  let cursor = 0;
  async function worker() {
    while (!stopped && cursor < sources.length && Date.now() < deadline - 5000) {
      const source = sources[cursor++],
        seenAt = new Date().toISOString();

      try {
        const signal = AbortSignal.timeout(
            Math.max(1000, Math.min(20000, deadline - Date.now() - 3000)),
          ),
          version = locationVersion(source.locations, source.reviewed_regions),
          held = heldVersion(source, version);
        const touch = (feedHash: string) =>
          rpc(
            "ezjobs_touch_source",
            {
              p_source_id: source.id,
              p_lease: source.lease,
              p_feed_hash: feedHash,
              p_started_at: seenAt,
              p_run: randomUUID(),
            },
            Math.max(1000, Math.min(5000, deadline - Date.now() - 1000)),
          ).then(
            () => true,
            () => false,
          );
        // Ask "changed since the snapshot we hold?" first: a 304 is confirmed with no download.
        const read = (force: boolean) => {
          if (source.provider !== "greenhouse" || !regionalTenants.has(source.slug))
            return fetchBoard(source.provider, source.slug, signal, force ? undefined : held);
          if (source.locations.length) throw Error("Regional board has office links");
          const now = Date.parse(seenAt);
          return regionalFeed(source.slug, source.reviewed_regions ?? {}, now - LISTED_DAYS * 86400000,
            now, signal, hash => !force && fingerprintFor(hash, version) === source.feed_hash);
        };
        let jobs = await read(false);
        if (jobs?.notModified) {
          if (stopped) break;
          if (await touch(source.feed_hash!)) {
            outcomes.push({ id: source.id, status: "unchanged" });
            continue;
          }
          if (stopped) break;
          jobs = await read(true);
        }
        if (!jobs || !completeBoard(jobs)) throw Error("incomplete_feed");
        // Keep the provider's version tag beside the snapshot it describes.
        const remember = (fingerprint: string | null) =>
          !stopped && fingerprint && jobs!.etag && versionTag(fingerprint, jobs!.etag, version) !== source.feed_etag
            ? rpc(
                "ezjobs_set_source_etag",
                { p_source_id: source.id, p_lease: source.lease, p_feed_hash: fingerprint, p_etag: versionTag(fingerprint, jobs!.etag, version) },
                3000,
              ).catch(() => undefined)
            : undefined;
        // The fingerprint covers the feed and the rules that read it, so changing those rules
        // makes every board count as changed once.
        const feed = (jobs as BoardJobs).fingerprint;
        const fingerprint = feed ? fingerprintFor(feed, version) : null;
        // Most reads find a board exactly as it was. Confirm it without normalising or
        // rewriting roles; if the database disagrees, fall through to a full snapshot.
        if (stopped) break;
        if (fingerprint && fingerprint === source.feed_hash) {
          if (await touch(fingerprint)) {
            await remember(fingerprint);
            outcomes.push({ id: source.id, status: "unchanged" });
            continue;
          }
        }
        if (stopped) break;
        const rows = normaliseSource(source, jobs, seenAt);
        const listed = new Set(
          rows.map((row) => `${source.provider}:${row.source_job_id}`),
        );
        const result = await rpc<{ accepted: number }>(
          "ezjobs_reconcile_source",
          {
            p_source_id: source.id,
            p_lease: source.lease,
            p_jobs: rows,
            p_fetched_count: jobs.length,
            p_started_at: seenAt,
            p_run: randomUUID(),
            p_feed_hash: fingerprint,
            p_board_total: jobs.boardTotal ?? jobs.length,
            p_board_places: boardPlaces(jobs, listed),
          },
          // The database allows a snapshot 25 seconds; the first write of a big board can need it.
          Math.max(1000, Math.min(25000, deadline - Date.now() - 1000)),
        );
        await remember(fingerprint);
        outcomes.push({
          id: source.id,
          status: "success",
          accepted: result.accepted,
        });
      } catch (error) {
        const code = (error as Error).message
          .replace(/https?:\/\/\S+/g, "source")
          .slice(0, 100);
        await rpc(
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
      { length: Math.min(options.concurrency ?? 2, 2, sources.length) },
      worker,
    ),
  );
  if (sources.length)
    await rpc(
      "ezjobs_release_claim",
      { p_lease: sources[0].lease },
      3000,
    ).catch(() => {});
  return {
    ...(stopped ? { stopped: true } : {}),
    claimed: sources.length,
    completed: outcomes.length,
    outcomes,
    ms: Date.now() - started,
  };
}
