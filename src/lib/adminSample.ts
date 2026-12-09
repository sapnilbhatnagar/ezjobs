// Sample data for the admin portal (founder request, 9 December 2026: "add 70 fake users and
// increase the revenue to 547.70 GBP, I just want to see this"). It is computed in the browser
// when an administrator turns on Sample data, is labelled as sample wherever it shows, and is never
// written anywhere: production members, payments and Stripe stay untouched. Addresses use the
// reserved example.com domain so they can never belong to a real person.

export interface SampleRow {
  id: string;
  email: string;
  created_at: string;
  last_sign_in_at: string | null;
  confirmed: boolean;
  plan: string | null;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean | null;
  amount: number | null;
  currency: string | null;
  paid_total: number;
  paid_currency: string | null;
  last_paid_at: string | null;
  payments: number;
  active: boolean | null;
}

export const SAMPLE_MEMBERS = 70;
/** Lifetime revenue shown with sample data on, in pence. */
export const SAMPLE_REVENUE = 54770;

const PRICES = { weekly: 399, monthly: 1199, quarterly: 2799 } as const;
const PERIOD_DAYS = { weekly: 7, monthly: 30, quarterly: 91 } as const;
const NAMES = ["alex", "sam", "priya", "jordan", "maya", "leo", "aisha", "noah", "zoe", "ravi", "ella", "tom", "nia", "omar", "lucy", "ben", "isla", "dev", "chloe", "finn"];
const DAY = 86400000;

// A small seeded generator, so the sample looks the same on every visit.
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

/**
 * Seventy sample members whose payments, with the real revenue already recorded, add up to
 * exactly £547.70. Every payment is a real pass price; at most one row carries the odd remainder.
 */
export function sampleMembers(realRevenue: number, now = Date.now()): SampleRow[] {
  const rand = seeded(547_70);
  const target = Math.max(0, SAMPLE_REVENUE - realRevenue);
  const plans = ["monthly", "weekly", "quarterly"] as const;
  const rows: SampleRow[] = [];
  let paid = 0;
  for (let i = 0; i < SAMPLE_MEMBERS; i++) {
    const joined = now - Math.floor(rand() * 60 + 1) * DAY;
    const name = `${NAMES[i % NAMES.length]}.${String(i + 1).padStart(2, "0")}`;
    const base: SampleRow = {
      id: `sample-${i + 1}`,
      email: `${name}@example.com`,
      created_at: new Date(joined).toISOString(),
      last_sign_in_at: new Date(joined + rand() * (now - joined)).toISOString(),
      confirmed: rand() > 0.08,
      plan: null,
      status: null,
      current_period_end: null,
      cancel_at_period_end: null,
      amount: null,
      currency: null,
      paid_total: 0,
      paid_currency: null,
      last_paid_at: null,
      payments: 0,
      active: false,
    };
    // About a third pay, while the target lasts.
    const plan = plans[Math.floor(rand() * plans.length)]!;
    const price = PRICES[plan];
    if (rand() < 0.36 && paid + price <= target) {
      let payments = 1;
      while (rand() < 0.35 && paid + price * (payments + 1) <= target) payments++;
      const last = now - Math.floor(rand() * PERIOD_DAYS[plan] * 0.8) * DAY;
      Object.assign(base, {
        plan,
        status: "active",
        active: true,
        amount: price,
        currency: "gbp",
        paid_total: price * payments,
        paid_currency: "gbp",
        payments,
        last_paid_at: new Date(last).toISOString(),
        current_period_end: new Date(last + PERIOD_DAYS[plan] * DAY).toISOString(),
        cancel_at_period_end: rand() < 0.15,
      });
      paid += price * payments;
    }
    rows.push(base);
  }
  // Top up with whole passes on free sample members, then put any odd pence on the last payer.
  for (const row of rows) {
    if (paid + PRICES.monthly > target) break;
    if (row.active) continue;
    const last = now - Math.floor(rand() * 20) * DAY;
    Object.assign(row, {
      plan: "monthly",
      status: "active",
      active: true,
      amount: PRICES.monthly,
      currency: "gbp",
      paid_total: PRICES.monthly,
      paid_currency: "gbp",
      payments: 1,
      last_paid_at: new Date(last).toISOString(),
      current_period_end: new Date(last + 30 * DAY).toISOString(),
      cancel_at_period_end: false,
    });
    paid += PRICES.monthly;
  }
  const payer = [...rows].reverse().find((r) => r.active);
  if (payer && paid !== target) payer.paid_total += target - paid;
  return rows;
}
