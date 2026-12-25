import { lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Button, ThemeProvider, createTheme } from "@mui/material";
import {
  Activity,
  BriefcaseBusiness,
  ChartNoAxesColumn,
  LayoutDashboard,
  Megaphone,
  Rocket,
  Route,
  Coins,
  Sun,
  Moon,
  MapPin,
  PanelsTopLeft,
  Search,
  Ticket,
  Users,
  type LucideIcon,
} from "lucide-react";
import type { invoiceCheck } from "../../server/invoiceCheck";
import Brand from "../components/Brand";
import ProductControls from "../components/ProductControls";
import AdminPayments from "../components/AdminPayments";
import Spinner from "../components/Spinner";
import AdminVisitors, { MemberActivity, useActivity } from "../components/AdminActivity";
import AdminGrowth, { channels } from "../components/AdminGrowth";
import { ago } from "../lib/freshness";
import { useAccess } from "../lib/Access";
import { useAuth } from "../lib/Auth";
import { ReadError, useAdminPage, useAdminRead } from "../components/AdminData";
import { getBackend } from "../lib/backend";
import { AppLink } from "../lib/navigation";

import "../admin.css";

const AdminPlan = lazy(() => import("../components/AdminPlan"));
const AdminSources = lazy(() => import("../components/AdminSources"));
const AdminCities = lazy(() => import("../components/AdminCities"));
const AdminLaunches = lazy(() => import("../components/AdminLaunches"));
const menu: { group: string; items: [string, string, LucideIcon][] }[] = [
  {
    group: "Workspace",
    items: [
      ["growth", "Overview", LayoutDashboard],
      ["members", "Members", Users],
      ["payments", "Payments", Coins],
      ["activity", "Visitors", ChartNoAxesColumn],
      ["coupons", "Coupons", Ticket],
    ],
  },
  {
    group: "Acquisition",
    items: [
      ["plan", "Traffic plan", Route],
      ["marketing", "Marketing", Megaphone],
      ["launches", "Launches", Rocket],
      ...Object.entries(channels).map(([id, c]): [string, string, LucideIcon] => [id, c.name, c.icon]),
      ["growth-pages", "Search pages", PanelsTopLeft],
    ],
  },
  {
    group: "Operations",
    items: [
      ["operations", "System health", Activity],
      ["job-sources", "Job sources", BriefcaseBusiness],
      ["cities", "Cities", MapPin],
    ],
  },
];
const links = menu.flatMap((section) => section.items);
function currentView() {
  const hash = location.hash.slice(1);
  return links.find(([id]) => id === hash)?.[0] ?? (hash === "failing" ? hash : "growth");
}

export default function Admin() {
  const [light, setLight] = useState(() => {
    try { return localStorage.getItem("ezjobs.admin.paper") === "true"; } catch { return false; }
  });
  function toggle() {
    setLight(!light);
    try { localStorage.setItem("ezjobs.admin.paper", String(!light)); } catch { /* This visit only. */ }
  }
  const theme = useMemo(() => createTheme({
    palette: {
      mode: light ? "light" : "dark",
      primary: { main: light ? "#74572c" : "#dfc599" },
      background: { paper: light ? "#f6efe4" : "#23221f" },
    },
    typography: { fontFamily: "AdminSans, sans-serif", button: { textTransform: "none" } },
  }), [light]);
  const { user, loading } = useAuth();
  const access = useAccess();
  return (
    <ThemeProvider theme={theme}>
      <div className="admin-page" data-paper={light}>
        {loading || access.loading ? (
          <div className="admin-empty">
            <Spinner size={30} label="Checking administrator access" />
          </div>
        ) : user && access.admin ? (
          <Workspace key={user.id} light={light} toggle={toggle} />
        ) : (
          <main className="admin-empty">
            <Brand />
            <h1>Administrator access only</h1>
            <p>Sign in with the administrator account to continue.</p>
            <Button component={AppLink} href="/login" variant="contained">
              Sign in
            </Button>
          </main>
        )}
      </div>
    </ThemeProvider>
  );
}

function Workspace({ light, toggle }: { light: boolean; toggle: () => void }) {
  const access = useAccess();
  const [previewBusy, setPreviewBusy] = useState(false);
  const [view, setView] = useState(currentView);
  const heading = useRef<HTMLHeadingElement>(null);
  const previous = useRef(view);
  const active = view === "failing" ? "job-sources" : view;
  const [, title] = links.find(([id]) => id === active)!;
  useEffect(() => {
    const change = () => setView(currentView());
    window.addEventListener("hashchange", change);
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    document.title = title + " · EzJobs Admin";
    if (previous.current === view) return;
    previous.current = view;
    window.scrollTo({ top: 0, behavior: "instant" });
    heading.current?.focus({ preventScroll: true });
  }, [view, title]);
  return (
    <div className="admin-shell">
      <header className="admin-glass">
        <AppLink className="admin-logo" href="/" aria-label="EzJobs home">
          <img width="22" height="22" src="/ezjobs-mark.svg?v=gold-2" alt="" />EzJobs
        </AppLink>
        <ProductControls current="admin" appearance={
          <button className="admin-appearance" onClick={toggle} aria-label={light ? "Use night theme" : "Use parchment theme"}>
            {light ? <Moon size={16} /> : <Sun size={16} />}
          </button>
        } />
      </header>
      <aside className="admin-rail">
        <nav aria-label="Admin sections">
          {menu.map(({ group, items }) => (
            <div key={group} className="admin-group">
              <h2>{group}</h2>
              {items.map(([id, name, Symbol]) => (
                <a key={id} href={"#" + id} aria-current={active === id ? "page" : undefined}>
                  <Symbol size={18} aria-hidden="true" />
                  {name}
                </a>
              ))}
            </div>
          ))}
        </nav>
        <div className="admin-mode">
          <label htmlFor="preview-free">Your product view</label>
          <button
            id="preview-free"
            role="switch"
            aria-checked={!!access.preview_free}
            disabled={previewBusy}
            onClick={async () => {
              setPreviewBusy(true);
              try {
                await access.setPreview(!access.preview_free);
              } finally {
                setPreviewBusy(false);
              }
            }}
          >
            Free preview
            <i />
          </button>
          {access.error && <p role="alert">{access.error}</p>}
        </div>
      </aside>
      <main className="admin-main">
        <header className="admin-top">
          <span>{new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })}</span>
          <h1 tabIndex={-1} ref={heading}>{title}</h1>
        </header>
        <div className="admin-content">
          <AdminGrowth view={view} />
          <Suspense
            fallback={
              <div className="admin-empty">
                <Spinner size={24} label="Loading section" />
              </div>
            }
          >
            {active === "members" ? (
              <Members />
            ) : active === "payments" ? (
              <><AdminPayments /><InvoiceCheck /></>
            ) : active === "coupons" ? (
              <Coupons />
            ) : active === "activity" ? (
              <AdminVisitors />
            ) : active === "plan" ? (
              <AdminPlan />
            ) : active === "launches" ? (
              <AdminLaunches />
            ) : active === "cities" ? (
              <AdminCities />
            ) : active === "job-sources" ? (
              <AdminSources key={view} failing={view === "failing"} />
            ) : null}
          </Suspense>
        </div>
      </main>
    </div>
  );
}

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
const dateFormat = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric" });
const day = (iso: string | null) => iso ? dateFormat.format(new Date(iso)) : "None";
const daysLeft = (iso: string | null) => (iso ? Math.ceil((Date.parse(iso) - Date.now()) / 86400000) : null);

async function adminFetch(method: "GET" | "POST", body?: unknown, view?: "invoices") {
  const { auth } = await getBackend();
  const token = (await auth.getSession()).data.session?.access_token;
  if (!token) throw Error("Sign in to continue.");
  const response = await fetch(view ? "/api/admin?view=" + view : "/api/admin", {
    method,
    signal: method === "GET" ? AbortSignal.timeout(20000) : undefined,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw Error(data.error ?? "Admin services could not be reached.");
  return data;
}

function Coupons() {
  const [coupons, setCoupons] = useState<Coupon[] | null>(null),
    [couponError, setCouponError] = useState(""),
    [busy, setBusy] = useState(""),
    [form, setForm] = useState({
      code: "",
      kind: "percent",
      value: "20",
      duration: "once",
      months: "3",
      max: "",
      expires: "",
    });

  function load() {
    setCouponError("");
    adminFetch("GET")
      .then((d) => setCoupons(d.coupons))
      .catch((e) => setCouponError((e as Error).message));
  }
  useEffect(load, []);

  async function createCoupon(e: React.FormEvent) {
    e.preventDefault();
    setBusy("create");
    setCouponError("");
    try {
      const value = Number(form.value);
      const { coupon } = await adminFetch("POST", {
        action: "create",
        code: form.code,
        ...(form.kind === "percent" ? { percent_off: value } : { amount_off: Math.round(value * 100) }),
        duration: form.duration,
        ...(form.duration === "repeating" ? { duration_in_months: Number(form.months) } : {}),
        ...(form.max ? { max_redemptions: Number(form.max) } : {}),
        ...(form.expires ? { expires_at: new Date(form.expires + "T23:59:59").toISOString() } : {}),
      });
      setCoupons((c) => [coupon, ...(c ?? [])]);
      setForm((f) => ({ ...f, code: "", max: "", expires: "" }));
    } catch (err) {
      setCouponError((err as Error).message);
    } finally {
      setBusy("");
    }
  }
  async function toggleCoupon(coupon: Coupon) {
    setBusy(coupon.id);
    setCouponError("");
    try {
      const { coupon: next } = await adminFetch("POST", {
        action: coupon.active ? "deactivate" : "activate",
        id: coupon.id,
      });
      setCoupons((list) => list?.map((c) => (c.id === next.id ? next : c)) ?? null);
    } catch (err) {
      setCouponError((err as Error).message);
    } finally {
      setBusy("");
    }
  }

  return (
    <section className="admin-card" aria-labelledby="coupons-title">
      <div className="admin-card-head">
        <h2 id="coupons-title">
          <Ticket size={18} /> Coupon codes
        </h2>
      </div>
      <form className="coupon-form" onSubmit={createCoupon}>
        <label>Code
          <input required maxLength={40} pattern="[A-Za-z0-9_\-]{3,40}" value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })} />
          <small>Members type this at checkout</small>
        </label>
        <label>Discount
          <select value={form.kind} onChange={(e) => setForm({ ...form, kind: e.target.value })}>
            <option value="percent">Percentage off</option>
            <option value="amount">Pounds off</option>
          </select>
        </label>
        <label>{form.kind === "percent" ? "Percent" : "Pounds"}
          <input type="number" required value={form.value} min={form.kind === "percent" ? 1 : 0.01}
            max={form.kind === "percent" ? 100 : 1000} step={form.kind === "percent" ? 1 : 0.01}
            onChange={(e) => setForm({ ...form, value: e.target.value })} />
        </label>
        <label>Applies to
          <select value={form.duration} onChange={(e) => setForm({ ...form, duration: e.target.value })}>
            <option value="once">First payment</option>
            <option value="repeating">Several months</option>
            <option value="forever">Every payment</option>
          </select>
        </label>
        {form.duration === "repeating" && (
          <label>Months
            <input type="number" required value={form.months} min={1} max={36}
              onChange={(e) => setForm({ ...form, months: e.target.value })} />
          </label>
        )}
        <label>Use limit
          <input type="number" min={1} max={100000} value={form.max}
            onChange={(e) => setForm({ ...form, max: e.target.value })} />
          <small>Optional</small>
        </label>
        <label>Expires
          <input type="date" value={form.expires} onChange={(e) => setForm({ ...form, expires: e.target.value })} />
          <small>Optional</small>
        </label>
        <Button type="submit" variant="contained" disabled={!!busy || coupons === null}>
          {busy === "create" ? <Spinner size={16} label="Creating coupon" /> : "Create coupon"}
        </Button>
      </form>
      {couponError && (coupons === null ? <ReadError error={couponError} retry={load} /> :
        <p role="alert" className="paywall-error">
          {couponError}
        </p>
      )}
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
            <Button size="small" variant="outlined" disabled={!!busy} onClick={() => void toggleCoupon(c)}>
              {busy === c.id ? "Updating" : c.active ? "Pause" : "Resume"}
            </Button>
          </article>
        ))}
      </div>
    </section>
  );
}

function InvoiceCheck() {
  const [report, setReport] = useState<Awaited<ReturnType<typeof invoiceCheck>>>();
  const [checking, setChecking] = useState(false);
  const [failed, setFailed] = useState(false);
  async function check() {
    setChecking(true);
    setFailed(false);
    try {
      setReport(await adminFetch("GET", undefined, "invoices"));
    } catch {
      setFailed(true);
    } finally {
      setChecking(false);
    }
  }
  return (
    <section className="admin-card">
      <div className="panel-title">
        <h2>Stripe invoice check</h2>
        <Button variant="outlined" size="small" disabled={checking} onClick={check}>
          {checking ? "Checking invoices" : "Check Stripe"}
        </Button>
      </div>
      <p>
        Compare the last five non-staff payments with live Stripe invoices. This checks gross payments only.
        Refunds and future renewals are excluded.
      </p>
      {failed && <p role="alert">Stripe check failed. Retry or check your admin session.</p>}
      {report && (
        <p role="status">
          <strong>
            {report.total
              ? report.matched + " of " + report.total + " invoices matched"
              : "No eligible payments"}
          </strong>
          {" · " + report.different + " discrepancies · " + report.unavailable + " unavailable · "}
          {new Date(report.checkedAt).toLocaleString("en-GB", { timeZone: "UTC" })} UTC
        </p>
      )}
    </section>
  );
}

function Members() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"all" | "paying" | "free">("all");
  const { data: overview, error, reload } = useAdminRead<Overview>(
    "ezjobs_admin_overview",
    { p_search: query.trim(), p_limit: 500, p_offset: 0 },
    query.trim(),
  );
  const { activity, error: activityError, retry: retryActivity } = useActivity();
  const rows = useMemo(
    () =>
      (overview?.rows ?? []).filter((r) =>
        filter === "all" ? true : filter === "paying" ? r.active : !r.active,
      ),
    [overview, filter],
  );
  const { visible, pager, resetPage } = useAdminPage(rows, "Member");

  return (
    <>
      {overview && (
        <div className="admin-kpis">
          <article className="admin-card">
            <span>Registered</span>
            <strong>{overview.totals.users}</strong>
            <small>All accounts</small>
          </article>
          <article className="admin-card">
            <span>Active plans</span>
            <strong>{overview.totals.active}</strong>
            <small>
              {Object.entries(overview.totals.by_plan)
                .map(([p, n]) => n + " " + p)
                .join(", ") || "Includes trials"}
            </small>
          </article>
          <article className="admin-card">
            <span>Recorded receipts</span>
            <strong>{money(overview.totals.revenue)}</strong>
            <small>Gross · live invoices</small>
          </article>
          <article className="admin-card">
            <span>Matching members</span>
            <strong>{rows.length}</strong>
            <small>Up to 500 results</small>
          </article>
        </div>
      )}
      <InvoiceCheck />
      {activityError && <ReadError error={activityError} retry={retryActivity} />}
      {activity && <MemberActivity activity={activity} />}
      <section className="admin-card" aria-labelledby="members-title">
        <div className="admin-card-head">
          <h2 id="members-title">Member directory</h2>
          <div className="admin-tools">
            <div className="admin-search">
              <Search size={16} />
              <input
                aria-label="Search members by email"
                placeholder="Search email"
                value={query}
                maxLength={120}
                onChange={(e) => { resetPage(); setQuery(e.target.value); }}
              />
            </div>
            <div className="admin-segment" role="group" aria-label="Show members">
              {(["all", "paying", "free"] as const).map((f) => (
                <button key={f} aria-pressed={filter === f} onClick={() => { resetPage(); setFilter(f); }}>
                  {f === "all" ? "Everyone" : f === "paying" ? "Active plan" : "Free"}
                </button>
              ))}
            </div>
          </div>
        </div>
        {pager}
        {error ? (
          <ReadError error={error} retry={reload} />
        ) : !overview ? (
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
                {visible.map((r) => {
                  const left = daysLeft(r.current_period_end);
                  return (
                    <tr key={r.id}>
                      <td>
                        <strong>{r.email}</strong>
                        <span>
                          {r.confirmed ? "Confirmed" : "Unconfirmed"} · last in {day(r.last_sign_in_at)}
                        </span>
                      </td>
                      <td>{day(r.created_at)}</td>
                      <td>
                        {(() => {
                          const a = activity?.members[r.id];
                          if (!a) return activity || activityError ? "Unavailable" : "...";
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
                        <strong>{money(r.paid_total, r.paid_currency ?? "gbp")}</strong>
                        <span>
                          {r.payments
                            ? `${r.payments} payment${r.payments === 1 ? "" : "s"} · last ${day(r.last_paid_at)}`
                            : "No payments"}
                        </span>
                      </td>
                      <td>
                        {r.plan === "lifetime" && r.active ? (
                          <strong>Lifetime</strong>
                        ) : r.current_period_end ? (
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
    </>
  );
}
