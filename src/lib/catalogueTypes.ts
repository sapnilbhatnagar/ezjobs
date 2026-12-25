import { placeName } from "../../shared/placeName";
import type { Company, Job } from "../data/companies";
export interface CatalogueRole {
  locked?: boolean;
  id: string;
  title: string;
  team: string;
  department: string;
  workplace: Job["workplace"];
  seniority: string;
  salary_min: number | null;
  salary_max: number | null;
  currency: string | null;
  published_at: string;
  posted_precision?: string;
  /** "country" when the posting names no city but the whole country (or remote in it). */
  location_scope?: "city" | "country" | "regional";
  listing_country?: string | null;
  first_seen_at?: string;
  source_url: string;
  fetched_at: string;
  status?: "open" | "closed";
  location_label?: string;
  excerpt: string;
  description?: string | null;
  company: {
    id: string;
    name: string;
    website: string;
    careers_url?: string | null;
    sponsor?: { name: string; town: string | null; rating: string | null; routes: string[] | null } | null;
    industry: string;
    stage: string;
    size: string;
    description: string;
    brand_color: string;
    brand_ink: string;
    mark: string;
  };
  offices: {
    id: string;
    city_id: string;
    area: string;
    lat: number;
    lng: number;
    location_precision: string;
  }[];
}
/** What a company sheet knows about the whole employer (see ezjobs.company_summary). */
export interface CompanySummary {
  company_id: string;
  /** Open roles in the city, any age. */
  open: number;
  /** Of those, posted in the last 21 days. */
  fresh: number;
  /** Everything the employer's own board lists, all locations. */
  board_total: number | null;
  places: { place: string; count: number }[];
}
export interface CataloguePage {
  items: CatalogueRole[];
  total: number;
  next_cursor: { score: number; id: string } | null;
  company_summary?: CompanySummary | null;
  /** Companies the matching roles come from (migration 045). */
  companies?: number;
  /** Matching dated roles posted in the last 24 hours (migration 045). */
  today?: number;
  facets?: { posted: Record<string, number>; work: Record<string, number>; hours?: Record<number, number>; /** The same roles in technology and in every industry. */ industry?: { tech?: number; all?: number } } | null;
}
// A national role may share a real office with city roles for discovery.
// Neither that association nor a region label supplies a map position.
export function canMapJob(company: Pick<Company, "lat" | "lng" | "locationPrecision">, job: Pick<Job, "locationScope">) {
  return job.locationScope !== "country" && job.locationScope !== "regional" &&
    company.locationPrecision !== "regional" && Number.isFinite(company.lat) &&
    Number.isFinite(company.lng) && Math.abs(company.lat) <= 85 && Math.abs(company.lng) <= 180;
}

// Approximate city pins are for browsing, never distance or area filters.
export function canMeasureDistance(company: Company, job?: Job) {
  return company.locationPrecision !== "city" &&
    (job ? canMapJob(company, job) : company.jobs.some(role => canMapJob(company, role)));
}

// Personal pins count only eligible saved or tracked jobs at this office.
export function personalMapCompanies(companies: Company[], jobIds?: Set<string>): Company[] {
  return companies.flatMap((company) => {
    const jobs = company.jobs.filter((job) => (!jobIds || jobIds.has(job.id)) && canMapJob(company, job));
    return jobs.length ? [{ ...company, jobs, roleCount: jobs.length }] : [];
  });
}

export function asCompanies(roles: CatalogueRole[], city?: string): Company[] {
  const groups = new Map<string, Company>();
  for (const role of roles) {
    const office = role.offices.find((o) => o.city_id === city) ?? role.offices[0];
    if (!office && !(role.location_scope === "regional" && role.listing_country && role.location_label)) continue;
    // The workspace groups by presentation ID. Never group regional roles
    // under another posting's location or assign them map coordinates.
    const key = office?.id ?? "regional:" + role.id;
    let company = groups.get(key);
    if (!company) {
      company = {
        id: key,
        name: role.company.name,
        mark: role.company.mark,
        color: role.company.brand_color,
        ink: role.company.brand_ink,
        city: office?.city_id ?? "",
        lat: office?.lat ?? Number.NaN,
        lng: office?.lng ?? Number.NaN,
        area: office?.area ?? placeName(role.location_label!),
        industry: role.company.industry,
        stage: role.company.stage,
        size: role.company.size,
        description: role.company.description,
        website: role.company.website,
        careersUrl: role.company.careers_url ?? undefined,
        sponsor: role.company.sponsor?.name
          ? { ...role.company.sponsor, routes: role.company.sponsor.routes ?? [] }
          : undefined,
        jobs: [],
        canonicalId: role.company.id,
        locationPrecision: office?.location_precision ?? "regional",
      };
      groups.set(company.id, company);
    }
    company.jobs.push({
      id: role.id,
      companyId: role.company.id,
      title: role.title,
      team: role.team as Job["team"],
      workplace: role.workplace,
      salary: (role.salary_min ?? 0) / 1000,
      seniority: role.seniority,
      postedKnown: role.posted_precision !== "unknown",
      days:
        role.posted_precision === "unknown"
          ? Number.MAX_SAFE_INTEGER
          : Math.max(
              0,
              Math.floor(
                (Date.now() - Date.parse(role.published_at)) / 86400000,
              ),
            ),
      postedAt: role.posted_precision === "unknown" ? undefined : role.published_at,
      firstSeenAt: role.first_seen_at,
      locationScope: role.location_scope,
      salaryMin: role.salary_min,
      salaryMax: role.salary_max,
      currency: role.currency,
      live: true,
      status: role.status ?? "open",
      posting: {
        title: role.title,
        team: role.team as Job["team"],
        url: role.source_url,
        checkedAt: role.fetched_at.slice(0, 10),
        location: placeName(role.location_label ?? "") || company.area,
        summary: role.excerpt,
        responsibilities: [],
        requirements: [],
        fullDescription: role.description ?? undefined,
      },
    });
  }
  return [...groups.values()];
}
