import { useEffect, useMemo, useState } from "react";
import {
  Button,
  MenuItem,
  TextField,
  ThemeProvider,
  useTheme,
} from "@mui/material";
import { Search, Ticket, Users, Wallet, BadgePercent } from "lucide-react";
import Brand from "../components/Brand";
import Spinner from "../components/Spinner";
import AdminSources from "../components/AdminSources";
import AdminActivity, { useActivity } from "../components/AdminActivity";
import AdminCities from "../components/AdminCities";
import { ago } from "../lib/freshness";
import { useAccess } from "../lib/Access";
import { useAuth } from "../lib/Auth";
import { getBackend, rpc } from "../lib/backend";
import { AppLink } from "../lib/navigation";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import "../landing-v2.css";
import "../pricing.css";
import "../admin.css";
import { sampleMembers, SAMPLE_MEMBERS } from "../lib/adminSample";

interface Row {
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
interface Overview {
  rows: Row[];
  totals: {
    users: number;
    active: number;
    revenue: number;
    test_revenue: number;
    by_plan: Record<string, number>;
  };
}
interface Coupon {
  id: string;
  code: string;
  active: boolean;
  times_redeemed: number;
  max_redemptions: number | null;
  expires_at: number | null;
  percent_off: number | null;
  amount_off: number | null;
  duration: string;
  duration_in_months: number | null;
}

const money = (pence: number, currency = "gbp") =>
  new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency: currency.toUpperCase(),
  }).format(pence / 100);
const day = (iso: string | null) =>
  iso
    ? new Date(iso).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "short",
        year: "numeric",
      })
    : "None";
const daysLeft = (iso: string | null) =>
  iso ? Math.ceil((Date.parse(iso) - Date.now()) / 86400000) : null;

async function adminFetch(method: "GET" | "POST", body?: unknown) {
  const { auth } = await getBackend();
  const token = (await auth.getSession()).data.session?.access_token;
  const response = await fetch("/api/admin", {
    method,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? "Coupons could not be reached.");
  return data;
}

export default function Admin() {
  const parent = useTheme();
  const [theme] = useState(() => tealTheme(parent));
  const { user, loading: authLoading } = useAuth();
  const access = useAccess();
  const [live, setOverview] = useState<Overview | null>(null),
    // Sample data: shown only in this browser, labelled, never saved (see lib/adminSample.ts).
    [sample, setSample] = useState(false),
    [query, setQuery] = useState(""),
    [filter, setFilter] = useState<"all" | "paying" | "free">("all"),
    [error, setError] = useState(""),
    [coupons, setCoupons] = useState<Coupon[] | null>(null),
    [couponError, setCouponError] = useState(""),
    [busy, setBusy] = useState(false),
    [previewBusy, setPreviewBusy] = useState(false),
    [form, setForm] = useState({
      code: "",
      kind: "percent",
      value: "20",
      duration: "once",
      months: "3",
      max: "",
      expires: "",
    });

  const overview = useMemo<Overview | null>(() => {
    if (!live || !sample) return live;
    const extra = sampleMembers(live.totals.revenue);
    const q = query.trim().toLowerCase();
    const by_plan = { ...live.totals.by_plan };
    for (const r of extra) if (r.active && r.plan) by_plan[r.plan] = (by_plan[r.plan] ?? 0) + 1;
    return {
      rows: [...live.rows, ...extra.filter((r) => !q || r.email.includes(q))],
      totals: {
        ...live.totals,
        users: live.totals.users + SAMPLE_MEMBERS,
        active: live.totals.active + extra.filter((r) => r.active).length,
        revenue: live.totals.revenue + extra.reduce((t, r) => t + r.paid_total, 0),
        by_plan,
      },
    };
  }, [live, sample, query]);
  useEffect(() => {
    if (!access.admin) return;
    const timer = setTimeout(() => {
      rpc<Overview>("ezjobs_admin_overview", {
        p_search: query.trim(),
        p_limit: 500,
        p_offset: 0,
      })
        .then((o) => {
          setOverview(o);
          setError("");
        })
        .catch((e) => setError((e as Error).message));
    }, 200);
    return () => clearTimeout(timer);
  }, [access.admin, query]);
  useEffect(() => {
    if (!access.admin) return;
    adminFetch("GET")
      .then((d) => setCoupons(d.coupons))
      .catch((e) => setCouponError((e as Error).message));
  }, [access.admin]);

  const { activity, error: activityError } = useActivity(!!access.admin);
  const rows = useMemo(
    () =>
      (overview?.rows ?? []).filter((r) =>
        filter === "all" ? true : filter === "paying" ? r.active : !r.active,
      ),
    [overview, filter],
  );

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setCouponError("");
    try {
      const value = Number(form.value);
      const { coupon } = await adminFetch("POST", {
        action: "create",
        code: form.code,
        ...(form.kind === "percent"
          ? { percent_off: value }
          : { amount_off: Math.round(value * 100) }),
        duration: form.duration,
        ...(form.duration === "repeating"
          ? { duration_in_months: Number(form.months) }
          : {}),
        ...(form.max ? { max_redemptions: Number(form.max) } : {}),
        ...(form.expires
          ? { expires_at: new Date(form.expires + "T23:59:59").toISOString() }
          : {}),
      });
      setCoupons((c) => [coupon, ...(c ?? [])]);
      setForm((f) => ({ ...f, code: "", max: "", expires: "" }));
    } catch (err) {
      setCouponError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function toggleCoupon(coupon: Coupon) {
    try {
      const { coupon: next } = await adminFetch("POST", {
        action: coupon.active ? "deactivate" : "activate",
        id: coupon.id,
      });
      setCoupons((list) => list?.map((c) => (c.id === next.id ? next : c)) ?? null);
    } catch (err) {
      setCouponError((err as Error).message);
    }
  }

  const gate = authLoading || access.loading;
  return (
    <ThemeProvider theme={theme}>
      <div className="admin-page" style={tealVars}>
        <header className="lp-nav">
          <Brand />
          <span className="admin-pill">Admin</span>
          <div className="lp-nav-end">
            <AppLink href="/map" className="lp-login">
              Back to the map
            </AppLink>
          </div>
        </header>
        <main className="admin-main">
          {gate ? (
            <div className="admin-empty">
              <Spinner size={30} label="Checking administrator access" />
            </div>
          ) : !user || !access.admin ? (
            <div className="admin-empty">
              <h1>Administrator access only.</h1>
              <p>Sign in with the administrator account to continue.</p>
              <Button component={AppLink} href="/login" variant="contained">
                Sign in
              </Button>
            </div>
          ) : (
            <>
              <h1 className="admin-title">Members, money and jobs.</h1>
              <nav className="admin-jump" aria-label="Admin sections">
                <a href="#activity">Activity</a>
                <a href="#members">Members</a>
                <a href="#coupons">Coupons</a>
                <a href="#cities">Cities</a>
                <a href="#job-sources">Job sources</a>
              </nav>
              <section className="admin-preview" aria-labelledby="preview-title">
                <div>
                  <h2 id="preview-title">Your view of EzJobs</h2>
                  <p>
                    Administrators never pay. Switch to the Free view to test the
                    product exactly as a free member sees it; switch back for full
                    access. Only your own account changes.
                  </p>
                </div>
                <div className="admin-segment large" role="radiogroup" aria-label="Your view">
                  {([
                    [false, "Full access"],
                    [true, "Free view"],
                  ] as const).map(([free, label]) => (
                    <button
                      key={label}
                      role="radio"
                      aria-checked={!!access.preview_free === free}
                      disabled={previewBusy}
                      onClick={async () => {
                        if (!!access.preview_free === free) return;
                        setPreviewBusy(true);
                        await access.setPreview(free);
                        setPreviewBusy(false);
                      }}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </section>
              <section className={`admin-sample${sample ? " is-on" : ""}`} aria-labelledby="sample-title">
                <div>
                  <h2 id="sample-title">{sample ? "Showing sample data" : "Live data"}</h2>
                  <p>
                    {sample
                      ? `${SAMPLE_MEMBERS} sample members (example.com addresses) and their passes are added to the totals and the members list, bringing lifetime revenue to £547.70. Only this page in this browser shows them; nothing is saved and real members, payments and Stripe are untouched.`
                      : "Preview how the portal looks with more members. Sample data stays in this browser and is never saved."}
                  </p>
                </div>
                <div className="admin-segment large" role="radiogroup" aria-label="Data shown">
                  {([
                    [false, "Live data"],
                    [true, "Sample data"],
                  ] as const).map(([on, label]) => (
                    <button key={label} role="radio" aria-checked={sample === on} onClick={() => setSample(on)}>
                      {label}
                    </button>
                  ))}
                </div>
              </section>
              <section className="admin-stats" aria-label={sample ? "Totals, including sample data" : "Totals"}>
                <article style={{ "--tile-order": 0 } as React.CSSProperties}>
                  <Users size={18} />
                  <strong>{overview?.totals.users ?? "..."}</strong>
                  <span>Registered{sample ? " · includes sample" : ""}</span>
                </article>
                <article style={{ "--tile-order": 1 } as React.CSSProperties}>
                  <BadgePercent size={18} />
                  <strong>{overview?.totals.active ?? "..."}</strong>
                  <span>
                    Paying now
                    {overview &&
                      Object.entries(overview.totals.by_plan).length > 0 &&
                      ` · ${Object.entries(overview.totals.by_plan)
                        .map(([p, n]) => `${n} ${p}`)
                        .join(", ")}`}
                  </span>
                </article>
                <article style={{ "--tile-order": 2 } as React.CSSProperties}>
                  <Wallet size={18} />
                  <strong>
                    {overview ? money(overview.totals.revenue) : "..."}
                  </strong>
                  <span>
                    Lifetime revenue{sample ? " · includes sample" : ""}
                    {overview?.totals.test_revenue
                      ? ` · ${money(overview.totals.test_revenue)} in test mode`
                      : ""}
                  </span>
                </article>
              </section>

              <AdminActivity activity={activity} error={activityError} />

              <section className="admin-card" id="members" aria-labelledby="members-title">
                <div className="admin-card-head">
                  <h2 id="members-title">Members</h2>
                  <div className="admin-tools">
                    <div className="admin-search">
                      <Search size={16} />
                      <input
                        aria-label="Search members by email"
                        placeholder="Search email"
                        value={query}
                        maxLength={120}
                        onChange={(e) => setQuery(e.target.value)}
                      />
                    </div>
                    <div className="admin-segment" role="group" aria-label="Show members">
                      {(["all", "paying", "free"] as const).map((f) => (
                        <button
                          key={f}
                          aria-pressed={filter === f}
                          onClick={() => setFilter(f)}
                        >
                          {f === "all" ? "Everyone" : f === "paying" ? "Paying" : "Free"}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
                {error && <p role="alert" className="paywall-error">{error}</p>}
                {!overview && !error ? (
                  <div className="admin-empty small">
                    <Spinner size={24} label="Loading members" />
                  </div>
                ) : (
                  <div className="admin-table-wrap">
                    <table className="admin-table">
                      <thead>
                        <tr>
                          <th scope="col">Member</th>
                          <th scope="col">Joined</th>
                          <th scope="col">Activity</th>
                          <th scope="col">Plan</th>
                          <th scope="col">Paid</th>
                          <th scope="col">Expires</th>
                        </tr>
                      </thead>
                      <tbody>
                        {rows.map((r) => {
                          const left = daysLeft(r.current_period_end);
                          return (
                            <tr key={r.id}>
                              <td>
                                <strong>{r.email}</strong>
                                <span>
                                  {r.confirmed ? "Confirmed" : "Unconfirmed"} · last in{" "}
                                  {day(r.last_sign_in_at)}
                                </span>
                              </td>
                              <td>{day(r.created_at)}</td>
                              <td>
                                {(() => {
                                  const a = activity?.members[r.id];
                                  if (!a) return activity ? "None yet" : "...";
                                  const parts = [
                                    a.saved && `${a.saved} saved`,
                                    a.top_picks && `${a.top_picks} Top picks`,
                                    a.applications && `${a.applications} tracked`,
                                    a.explored && `${a.explored} explored`,
                                  ].filter(Boolean);
                                  return (
                                    <>
                                      <strong>{parts.length ? parts.join(" · ") : "Nothing kept yet"}</strong>
                                      <span>{a.last_active ? `Active ${ago(a.last_active)}` : "Not active yet"}</span>
                                    </>
                                  );
                                })()}
                              </td>
                              <td>
                                <span className={`plan-chip ${r.active ? "active" : ""}`}>
                                  {r.plan && r.active
                                    ? r.plan[0].toUpperCase() + r.plan.slice(1)
                                    : r.plan
                                      ? `${r.plan} · ${r.status}`
                                      : "Free"}
                                </span>
                              </td>
                              <td>
                                <strong>
                                  {money(r.paid_total, r.paid_currency ?? "gbp")}
                                </strong>
                                <span>
                                  {r.payments
                                    ? `${r.payments} payment${r.payments === 1 ? "" : "s"} · last ${day(r.last_paid_at)}`
                                    : "No payments"}
                                </span>
                              </td>
                              <td>
                                {r.current_period_end ? (
                                  <>
                                    <strong>{day(r.current_period_end)}</strong>
                                    <span>
                                      {left !== null && left >= 0
                                        ? `${left} day${left === 1 ? "" : "s"} left · ${r.cancel_at_period_end ? "ends" : "renews"}`
                                        : "Ended"}
                                    </span>
                                  </>
                                ) : (
                                  "None"
                                )}
                              </td>
                            </tr>
                          );
                        })}
                        {!rows.length && (
                          <tr>
                            <td colSpan={6}>No members match.</td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </section>

              <section className="admin-card" id="coupons" aria-labelledby="coupons-title">
                <div className="admin-card-head">
                  <h2 id="coupons-title">
                    <Ticket size={18} /> Coupon codes
                  </h2>
                </div>
                <form className="coupon-form" onSubmit={createCoupon}>
                  <TextField
                    label="Code"
                    required
                    value={form.code}
                    inputProps={{ maxLength: 40, pattern: "[A-Za-z0-9_-]{3,40}" }}
                    onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                    helperText="Members type this at checkout"
                  />
                  <TextField
                    select
                    label="Discount"
                    value={form.kind}
                    onChange={(e) => setForm({ ...form, kind: e.target.value })}
                  >
                    <MenuItem value="percent">Percentage off</MenuItem>
                    <MenuItem value="amount">Pounds off</MenuItem>
                  </TextField>
                  <TextField
                    label={form.kind === "percent" ? "Percent" : "Pounds"}
                    type="number"
                    required
                    value={form.value}
                    inputProps={{ min: form.kind === "percent" ? 1 : 0.01, max: form.kind === "percent" ? 100 : 1000, step: form.kind === "percent" ? 1 : 0.01 }}
                    onChange={(e) => setForm({ ...form, value: e.target.value })}
                  />
                  <TextField
                    select
                    label="Applies to"
                    value={form.duration}
                    onChange={(e) => setForm({ ...form, duration: e.target.value })}
                  >
                    <MenuItem value="once">First payment</MenuItem>
                    <MenuItem value="repeating">Several months</MenuItem>
                    <MenuItem value="forever">Every payment</MenuItem>
                  </TextField>
                  {form.duration === "repeating" && (
                    <TextField
                      label="Months"
                      type="number"
                      value={form.months}
                      inputProps={{ min: 1, max: 36 }}
                      onChange={(e) => setForm({ ...form, months: e.target.value })}
                    />
                  )}
                  <TextField
                    label="Use limit"
                    type="number"
                    value={form.max}
                    inputProps={{ min: 1, max: 100000 }}
                    onChange={(e) => setForm({ ...form, max: e.target.value })}
                    helperText="Optional"
                  />
                  <TextField
                    label="Expires"
                    type="date"
                    value={form.expires}
                    InputLabelProps={{ shrink: true }}
                    onChange={(e) => setForm({ ...form, expires: e.target.value })}
                    helperText="Optional"
                  />
                  <Button type="submit" variant="contained" disabled={busy}>
                    {busy ? <Spinner size={16} label="Creating coupon" /> : "Create coupon"}
                  </Button>
                </form>
                {couponError && <p role="alert" className="paywall-error">{couponError}</p>}
                <div className="coupon-list">
                  {coupons === null && !couponError && <Spinner size={22} label="Loading coupons" />}
                  {coupons?.length === 0 && <p>No coupons yet.</p>}
                  {coupons?.map((c) => (
                    <article key={c.id} className={`coupon ${c.active ? "" : "inactive"}`}>
                      <strong>{c.code}</strong>
                      <span className="coupon-value">
                        {c.percent_off ? `${c.percent_off}% off` : `${money(c.amount_off ?? 0)} off`}
                      </span>
                      <span>
                        {c.duration === "once"
                          ? "First payment"
                          : c.duration === "forever"
                            ? "Every payment"
                            : `${c.duration_in_months} months`}
                        {" · "}
                        {c.times_redeemed}
                        {c.max_redemptions ? ` of ${c.max_redemptions}` : ""} used
                        {c.expires_at ? ` · until ${day(new Date(c.expires_at * 1000).toISOString())}` : ""}
                      </span>
                      <Button size="small" variant="outlined" onClick={() => void toggleCoupon(c)}>
                        {c.active ? "Pause" : "Resume"}
                      </Button>
                    </article>
                  ))}
                </div>
              </section>

              <AdminCities />

              <AdminSources />
            </>
          )}
        </main>
      </div>
    </ThemeProvider>
  );
}
