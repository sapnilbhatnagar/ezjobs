import {
  createContext,
  lazy,
  Suspense,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useAuth } from "./Auth";
import { backendConfigured, getBackend, rpc } from "./backend";
import { isOpenRole, type PlanId } from "./accessRules";
import { navigate } from "./navigation";

const Paywall = lazy(() => import("../components/Paywall"));

export interface Entitlement {
  admin: boolean;
  active: boolean;
  plan: PlanId | null;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
}
interface AccessState extends Entitlement {
  loading: boolean;
  /** Whether a role is readable on the current plan. */
  canOpen: (roleId: string) => boolean;
  openPaywall: (reason?: string) => void;
  checkout: (plan: PlanId) => Promise<void>;
  manageBilling: () => Promise<void>;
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
};
const Context = createContext<AccessState | null>(null);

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
  return data as { url?: string; status?: string; payment_status?: string };
}

export function AccessProvider({ children }: { children: ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [state, setState] = useState<Entitlement>(free),
    [loading, setLoading] = useState(backendConfigured),
    [paywall, setPaywall] = useState<{ open: boolean; reason?: string }>({
      open: false,
    }),
    [busy, setBusy] = useState<AccessState["busy"]>(null),
    [error, setError] = useState(""),
    [celebrate, setCelebrate] = useState(false);

  const refresh = useCallback(async () => {
    if (!user) {
      setState(free);
      setLoading(false);
      return;
    }
    try {
      setState({ ...free, ...(await rpc<Entitlement>("ezjobs_entitlement")) });
    } catch {
      setState(free);
    } finally {
      setLoading(false);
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
      .catch(() => undefined)
      .then(refresh)
      .then(() => setCelebrate(true));
  }, [authLoading, user?.id]);

  const checkout = useCallback(
    async (plan: PlanId) => {
      setError("");
      if (!user) {
        navigate(`/login?mode=signup&plan=${plan}`);
        return;
      }
      setBusy(plan);
      try {
        const { url } = await billingRequest({ action: "checkout", plan });
        if (url) location.assign(url);
      } catch (e) {
        setError((e as Error).message);
        setBusy(null);
      }
    },
    [user?.id],
  );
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
        canOpen: (id) => full || isOpenRole(id),
        openPaywall: (reason) => setPaywall({ open: true, reason }),
        checkout,
        manageBilling,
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
