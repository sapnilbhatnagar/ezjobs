// Free access shows one role in ten. The choice is a stable hash of the role id,
// so the same roles stay open across devices, filters and reloads, and the
// catalogue proxy and the app agree without sharing state.
export const FREE_SHARE = 10;

export function fnv1a(text: string) {
  let hash = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    hash ^= text.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export const isOpenRole = (roleId: string) =>
  fnv1a(roleId) % FREE_SHARE === 0;

/** Strips what a locked role would let someone act on: the employer link and text. */
export function redactRole<T extends Record<string, unknown>>(role: T): T {
  if (typeof role.id !== "string" || isOpenRole(role.id)) return role;
  return {
    ...role,
    source_url: "",
    excerpt: "",
    description: null,
    locked: true,
  };
}

export function redactPage(text: string) {
  const data = JSON.parse(text);
  if (Array.isArray(data?.items))
    data.items = data.items.map((item: Record<string, unknown>) =>
      item && typeof item.job === "object" && item.job
        ? { ...item, job: redactRole(item.job as Record<string, unknown>) }
        : redactRole(item),
    );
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
