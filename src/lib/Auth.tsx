import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import type { User } from "@supabase/auth-js";
import { backendConfigured, getBackend } from "./backend";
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
