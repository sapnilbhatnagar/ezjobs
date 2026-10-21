// Free access (20 October 2026, revised): one company in four is open, with its name, logo and
// half of its roles. Every other company is a numbered lock on the map. The choices are stable
// hashes of ids, so the same companies and roles stay open across devices, filters and reloads,
// and the catalogue proxy and the app agree without sharing state.
export const COMPANY_SHARE = 4;
export const ROLE_SHARE = 2;

export function fnv1a(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/** Ids the proxy has already masked for a free viewer. */
export const isMaskedId = (id: string) => id.startsWith("lk-");
export const isOpenCompany = (companyId: string) =>
  !!companyId && !isMaskedId(companyId) && fnv1a(`company:${companyId}`) % COMPANY_SHARE === 0;
export const isOpenRole = (roleId: string, companyId: string) =>
  isOpenCompany(companyId) && !isMaskedId(roleId) && fnv1a(`role:${roleId}`) % ROLE_SHARE === 0;
/** The number a locked company is shown under, for example "Company #418". */
export const lockNumber = (companyId: string) => {
  const masked = /^lk-(\d+)-/.exec(companyId);
  return masked ? Number(masked[1]) : 1 + (fnv1a(`number:${companyId}`) % 999);
};
const mask = (id: string) => `lk-${fnv1a(`mask:${id}`).toString(36)}`;

type Role = Record<string, unknown> & {
  id?: unknown;
  company?: Record<string, unknown> & { id?: unknown };
  offices?: (Record<string, unknown> & { id?: unknown })[];
};
/** What a free viewer may receive for one role. A locked company loses everything that
 *  identifies it (name, logo, website, ids, role titles and links); its pins keep only a place,
 *  a team and listed pay. A locked role in an open company loses its link and text. */
export function redactRole<T extends Role>(role: T): T {
  const companyId = role.company?.id;
  if (typeof role.id !== "string" || typeof companyId !== "string") return role;
  if (!isOpenCompany(companyId)) {
    const n = lockNumber(companyId);
    return {
      ...role,
      id: mask(role.id),
      title: "Locked role",
      source_url: "",
      excerpt: "",
      description: null,
      location_label: "",
      locked: true,
      company: {
        id: `lk-${n}-${fnv1a(`mask:${companyId}`).toString(36)}`,
        name: `Company #${n}`,
        website: "",
        industry: "",
        stage: "",
        size: "",
        description: "",
        brand_color: "#f5f5f5",
        brand_ink: "#9e9e9e",
        mark: "#",
        locked: true,
      },
      offices: (role.offices ?? []).map((o) => ({
        ...o,
        id: typeof o.id === "string" ? mask(o.id) : o.id,
      })),
    };
  }
  if (!isOpenRole(role.id, companyId))
    return { ...role, source_url: "", excerpt: "", description: null, locked: true };
  return role;
}

export function redactPage(text: string) {
  const data = JSON.parse(text);
  // A locked company's sheet never opens, so its board summary stays private too.
  if (
    data?.company_summary &&
    !isOpenCompany(String(data.company_summary.company_id ?? ""))
  )
    data.company_summary = null;
  if (Array.isArray(data?.items))
    data.items = data.items.map((item: Record<string, unknown>) => {
      if (!item || typeof item.job !== "object" || !item.job) return redactRole(item);
      const job = item.job as Role;
      const locked = typeof job.company?.id === "string" && !isOpenCompany(job.company.id);
      return {
        ...item,
        job: redactRole(job),
        office_id: locked && typeof item.office_id === "string" ? mask(item.office_id) : item.office_id,
      };
    });
  else if (Array.isArray(data)) return JSON.stringify(data.map(redactRole));
  return JSON.stringify(data);
}

export const PRICING = [
  {
    id: "weekly",
    label: "Weekly",
    price: 3.99,
    days: 7,
    note: "Try a focused week of applying",
  },
  {
    id: "monthly",
    label: "Monthly",
    price: 11.99,
    days: 30,
    note: "The steady search",
    popular: true,
  },
  {
    id: "quarterly",
    label: "Quarterly",
    price: 27.99,
    days: 91,
    note: "Best value for a full move",
  },
] as const;
export type PlanId = (typeof PRICING)[number]["id"];

export const perDay = (plan: (typeof PRICING)[number]) =>
  Math.round((plan.price / plan.days) * 100);
/** Saving against paying monthly for the same period, as a whole percentage. */
export const savingVsMonthly = (plan: (typeof PRICING)[number]) =>
  Math.max(
    0,
    Math.round((1 - plan.price / ((11.99 / 30) * plan.days)) * 100),
  );
