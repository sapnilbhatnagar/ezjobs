import {
  createContext,
  useContext,
  useEffect,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from "react";
import type { User } from "@supabase/auth-js";
import { backendConfigured, getBackend, rpc } from "./backend";
import { getAnalyticsConsent, setAnalyticsUser, subscribeAnalyticsConsent } from "./analytics";
import { consentVersion } from "../../shared/analytics";
// Preserve order when Accept and Reject are clicked while a request is in flight.
let consentWrite = Promise.resolve();
interface AuthState {
  user: User | null;
  loading: boolean;
  configured: boolean;
  error: string;
  signOut: () => Promise<void>;
}
const Context = createContext<AuthState | null>(null);
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null),
    [loading, setLoading] = useState(backendConfigured),
    [error, setError] = useState("");
  const consent = useSyncExternalStore(subscribeAnalyticsConsent, getAnalyticsConsent);
  useEffect(() => {
    if (loading) return;
    setAnalyticsUser(user?.id ?? null);
    if (!user || consent === "pending") return;
    const write = () => {
      consentWrite = consentWrite.catch(() => {}).then(async () => {
        await rpc("ezjobs_set_analytics_consent", { p_accepted: consent === "accepted", p_version: consentVersion }, user.id);
      }).catch(() => {});
    };
    write();
    window.addEventListener("online", write);
    return () => window.removeEventListener("online", write);
  }, [user?.id, loading, consent]);
  useEffect(() => {
    if (!backendConfigured) return;
    let active = true,
      unsubscribe: undefined | (() => void);
    getBackend()
      .then(async (client) => {
        if (!active) return;
        const { data } = client.auth.onAuthStateChange((_event, session) => {
          if (active) {
            setUser(session?.user ?? null);
            setLoading(false);
          }
        });
        unsubscribe = () => data.subscription.unsubscribe();
        const result = await client.auth.getSession();
        if (active) {
          setUser(result.data.session?.user ?? null);
          setLoading(false);
          if (result.error)
            setError(
              "Your session could not be restored. Please sign in again.",
            );
        }
      })
      .catch(() => {
        if (active) {
          setError("Account services could not be reached.");
          setLoading(false);
        }
      });
    return () => {
      active = false;
      unsubscribe?.();
    };
  }, []);
  return (
    <Context.Provider
      value={{
        user,
        loading,
        configured: backendConfigured,
        error,
        signOut: async () => {
          const { error } = await (await getBackend()).auth.signOut();
          if (error) throw error;
          setUser(null);
        },
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useAuth() {
  const state = useContext(Context);
  if (!state) throw Error("Auth provider is missing");
  return state;
}
