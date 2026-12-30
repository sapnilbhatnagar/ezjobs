// All employers and job previews are public. A deterministic share decides which
// roles include a full description and application link. A wider share must be a
// divisor of the earlier one, so a role that was free stays free.
export const COMPANY_SHARE = 4;
export const ROLE_SHARE = 2;
/** Search engines list the catalogue's own roles, and Google's job results take only free ones.
 * So every role at one employer in two is free there. Wider index roles keep the first share. */
export const LISTED_SHARE = 2;
const wideId = /-x[0-9a-f]{12}$/;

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
  !!companyId && !isMaskedId(companyId) && !isMaskedId(roleId) &&
  (wideId.test(roleId)
    ? isOpenCompany(companyId) && fnv1a(`role:${roleId}`) % ROLE_SHARE === 0
    : fnv1a(`company:${companyId}`) % LISTED_SHARE === 0);
/** The number a locked company is shown under, for example "Company #418". */
export const lockNumber = (companyId: string) => {
  const masked = /^lk-(\d+)-/.exec(companyId);
  return masked ? Number(masked[1]) : 1 + (fnv1a(`number:${companyId}`) % 999);
};
type Role = Record<string, unknown> & {
  id?: unknown;
  company?: Record<string, unknown> & { id?: unknown };
};
/** Show the same title, employer and location everywhere. The public preview
 * lives at /job/:id. Only a free application includes an outbound link here. */
export function redactRole<T extends Role>(role: T): T {
  const companyId = role.company?.id;
  if (typeof role.id === "string" && typeof companyId === "string" && isOpenRole(role.id, companyId)) return role;
  return { ...role, source_url: "", excerpt: "", description: null, locked: true };
}

export function redactPage(text: string) {
  const data = JSON.parse(text);
  if (Array.isArray(data?.items))
    data.items = data.items.map((item: Record<string, unknown>) =>
      item.job ? { ...item, job: redactRole(item.job as Role) } : redactRole(item));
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
/** One payment, no renewal. A launch offer: the server stops selling it at the date or the number, whichever comes first. */
export const LIFETIME = { id: "lifetime", label: "Lifetime", price: 39, seats: 100, closes: "2027-02-01T00:00:00Z" } as const;
export const WEEKLY_OFFER = `£${PRICING[0].price.toFixed(2)} a week for all roles. Renews until you cancel.`;
export const PASS_BENEFIT = "Unlock the employer application link and read the full description here or on the employer’s site.";

export const PASSES = [...PRICING, LIFETIME] as const;
export const lifetimeOpen = (now = Date.now()) => now < Date.parse(LIFETIME.closes);
export type PlanId = (typeof PRICING)[number]["id"] | typeof LIFETIME.id;

export const perDay = (plan: (typeof PRICING)[number]) =>
  Math.round((plan.price / plan.days) * 100);
/** Saving against paying monthly for the same period, as a whole percentage. */
export const savingVsMonthly = (plan: (typeof PRICING)[number]) =>
  Math.max(
    0,
    Math.round((1 - plan.price / ((11.99 / 30) * plan.days)) * 100),
  );
