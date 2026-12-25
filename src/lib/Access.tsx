import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./Auth";
import { backendConfigured, getBackend, rpc } from "./backend";
import { isMaskedId, isOpenRole, type PlanId } from "./accessRules";
import { navigate } from "./navigation";
import { track, trackCheckoutCompleted } from "./analytics";
import { analyticsPlan } from "../../shared/analytics";

const Paywall = lazy(() => import("../components/Paywall"));

export interface Entitlement {
  admin: boolean;
  active: boolean;
  plan: PlanId | null;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  /** Administrators only: viewing the product as a Free member for testing. */
  preview_free?: boolean;
}
interface AccessState extends Entitlement {
  loading: boolean;
  /** Whether a role is readable on the current plan. */
  canOpen: (job: { id: string; companyId?: string }) => boolean;
  /** Whether a company's name, logo and roles are shown on the current plan. */
  companyOpen: (companyId?: string) => boolean;
  openPaywall: (reason?: string, roleId?: string) => void;
  checkout: (plan: PlanId) => Promise<void>;
  manageBilling: () => Promise<void>;
  /** Administrators only: switch between the Free and full product. */
  setPreview: (free: boolean) => Promise<void>;
  refresh: () => Promise<void>;
  busy: PlanId | "portal" | null;
  error: string;
  /** Set once after returning from a successful Checkout. */
  celebrate: boolean;
  dismissCelebration: () => void;
}
const free: Entitlement = {
  admin: false,
  active: false,
  plan: null,
  status: null,
  current_period_end: null,
  cancel_at_period_end: false,
  preview_free: false,
};
const Context = createContext<AccessState | null>(null);

// A plan chosen before signing in. It survives the login page, email confirmation
// (whose redirect must stay an exact allowlisted URL, so it cannot carry ?plan=) and
// reloads, and resumes checkout as soon as there is a session.
const PENDING = "ezjobs.pending-plan";
const PENDING_MS = 24 * 3600 * 1000;
function pendingCheckout(): {plan: PlanId; roleId?: string} | null {
  try {
    const value = JSON.parse(localStorage.getItem(PENDING) ?? "null");
    if (
      value &&
      ["weekly", "monthly", "quarterly", "lifetime"].includes(value.plan) &&
      Date.now() - value.at < PENDING_MS
    )
      return value;
  } catch {}
  return null;
}
export function pendingPlan(): PlanId | null {
  return pendingCheckout()?.plan ?? null;
}
function setPending(plan: PlanId | null, roleId?: string) {
  try {
    if (plan) localStorage.setItem(PENDING, JSON.stringify({ plan, roleId, at: Date.now() }));
    else localStorage.removeItem(PENDING);
  } catch {}
}

export async function billingRequest(body: Record<string, unknown>) {
  const { auth } = await getBackend();
  const {
    data: { session },
  } = await auth.getSession();
  if (!session) throw Error("Sign in to continue.");
  const response = await fetch("/api/billing", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${session.access_token}`,
    },
    body: JSON.stringify(body),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok)
    throw Error(data.error ?? "Payments could not be reached. Please retry.");
  return data as { url?: string; return_key?: string; portal?: boolean; status?: string; payment_status?: string; analytics?: { plan: string; price: number; currency: string; receipt: string; occurred_at?: string } | null };
}

export function AccessProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  return <AccountAccess key={user?.id ?? "guest"}>{children}</AccountAccess>;
}

function AccountAccess({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<Entitlement>(free),
    [loading, setLoading] = useState(backendConfigured),
    [paywall, setPaywall] = useState<{ open: boolean; reason?: string; roleId?: string }>({
      open: false,
    }),
    [busy, setBusy] = useState<AccessState["busy"]>(null),
    [error, setError] = useState(""),
    [returnRole, setReturnRole] = useState(""),
    [celebrate, setCelebrate] = useState(false);

  const generation = useRef(0);
  const refresh = useCallback(async () => {
    const current = ++generation.current;
    if (!user) {
      setState(free);
      setLoading(false);
      return;
    }
    try {
      const entitlement = await rpc<Entitlement>("ezjobs_entitlement", {}, user.id);
      if (generation.current === current) setState({ ...free, ...entitlement });
    } catch {
      if (generation.current === current) setState(free);
    } finally {
      if (generation.current === current) setLoading(false);
    }
  }, [user?.id]);

  useEffect(() => {
    if (authLoading) return;
    void refresh();
  }, [authLoading, refresh]);

  // Returning from Checkout: confirm the session, then unlock immediately.
  useEffect(() => {
    if (authLoading || !user) return;
    const params = new URLSearchParams(location.search);
    const session = params.get("session_id");
    if (params.get("checkout") !== "success" || !session) return;
    params.delete("checkout");
    params.delete("session_id");
    history.replaceState(
      null,
      "",
      location.pathname + (params.size ? `?${params}` : "") + location.hash,
    );
    void billingRequest({ action: "sync", session_id: session })
      .then(async (result) => {
        if (result.analytics) {
          const { receipt, occurred_at, ...properties } = result.analytics;
          trackCheckoutCompleted(properties, receipt, occurred_at);
        }
        await refresh();
        if (result.status === "complete") {
          try {
            const key = "ezjobs.return." + result.return_key;
            const id = sessionStorage.getItem(key);
            sessionStorage.removeItem(key);
            if (result.return_key && id && /^[a-z0-9-]{1,180}$/.test(id)) setReturnRole(id);
          } catch { /* Optional navigation state. */ }
          setCelebrate(true);
        }
      })
      .catch(() => { void refresh(); });
  }, [authLoading, user?.id]);

  // Restore only the matching owner-verified checkout. The catalogue still
  // rechecks the entitlement and the role before displaying any full detail.
  useEffect(() => {
    if (!returnRole || !state.active || celebrate) return;
    setReturnRole("");
    navigate("/?job=" + returnRole, true);
  }, [returnRole, state.active, celebrate]);

  const checkout = useCallback(
    async (plan: PlanId, resumed = false, roleId = paywall.roleId) => {
      if (!resumed) track("pass_clicked", { plan: analyticsPlan(plan), currency: "GBP" });
      setError("");
      if (!user) {
        // Close the plans sheet first, so the sign-in page is never hidden behind it.
        setPending(plan, roleId);
        setPaywall({ open: false });
        navigate(`/login?mode=signup&plan=${plan}`);
        return;
      }
      setPending(null);
      if (state.admin) {
        setError(
          "Administrators already have full access. Switch between Free and full in the admin portal.",
        );
        return;
      }
      setBusy(plan);
      try {
        const { url, portal, return_key } = await billingRequest({ action: "checkout", plan });
        if (url) {
          if (!portal) track("checkout_started", { plan: analyticsPlan(plan), currency: "GBP" });
          if (!portal && return_key && roleId) {
            try { sessionStorage.setItem("ezjobs.return." + return_key, roleId); } catch {}
          }
          location.assign(url);
        }
      } catch (e) {
        setError((e as Error).message);
        setBusy(null);
      }
    },
    [user?.id, state.admin, paywall.roleId],
  );
  // Signed in with a plan still waiting: carry straight on to checkout.
  useEffect(() => {
    if (authLoading || !user || loading) return;
    const pending = pendingCheckout();
    if (!pending) return;
    setPending(null);
    if (state.active) return;
    setPaywall({ open: false });
    void checkout(pending.plan, true, pending.roleId);
  }, [authLoading, user?.id, loading, checkout]);

  // Any route change closes the sheet; returning from Stripe with Back clears a stuck spinner.
  useEffect(() => {
    const close = () => setPaywall({ open: false });
    const restored = (e: PageTransitionEvent) => {
      if (e.persisted) setBusy(null);
    };
    window.addEventListener("popstate", close);
    window.addEventListener("pageshow", restored);
    return () => {
      window.removeEventListener("popstate", close);
      window.removeEventListener("pageshow", restored);
    };
  }, []);

  const manageBilling = useCallback(async () => {
    setError("");
    setBusy("portal");
    try {
      const { url } = await billingRequest({ action: "portal" });
      if (url) location.assign(url);
    } catch (e) {
      setError((e as Error).message);
      setBusy(null);
    }
  }, []);

  const full = state.active || !backendConfigured;
  return (
    <Context.Provider
      value={{
        ...state,
        active: full,
        loading,
        // Illustrative example roles carry no company id and stay open.
        canOpen: (job) => full || !job.companyId || isOpenRole(job.id, job.companyId),
        companyOpen: (companyId) => full || !companyId || !isMaskedId(companyId),
        openPaywall: (reason, roleId) => setPaywall({ open: true, reason, roleId }),
        checkout,
        manageBilling,
        setPreview: async (free) => {
          setError("");
          try {
            await rpc("ezjobs_admin_set_preview", { p_free: free });
            await refresh();
          } catch (e) {
            setError((e as Error).message);
          }
        },
        refresh,
        busy,
        error,
        celebrate,
        dismissCelebration: () => setCelebrate(false),
      }}
    >
      {children}
      {(paywall.open || celebrate) && (
        <Suspense fallback={null}>
          <Paywall
            open={paywall.open}
            reason={paywall.reason}
            celebrate={celebrate}
            onClose={() => {
              setPaywall({ open: false });
              setCelebrate(false);
            }}
          />
        </Suspense>
      )}
    </Context.Provider>
  );
}

export function useAccess() {
  const state = useContext(Context);
  if (!state) throw Error("Access provider is missing");
  return state;
}
