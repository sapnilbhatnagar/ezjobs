import type { GoTrueClient } from "@supabase/auth-js";
export const backendConfigured = Boolean(
  import.meta.env.VITE_SUPABASE_URL &&
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
);
let client: Promise<{ auth: GoTrueClient }> | undefined;
export function getBackend(): Promise<{ auth: GoTrueClient }> {
  if (!backendConfigured)
    return Promise.reject(
      new Error("Account services are not configured yet."),
    );
  return (client ??= import("@supabase/auth-js").then(({ AuthClient }) => ({
    auth: new AuthClient({
      url: `${import.meta.env.VITE_SUPABASE_URL}/auth/v1`,
      headers: { apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      flowType: "pkce",
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storageKey: "ezjobs.auth",
    }),
  })));
}
export class ServiceError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}
/** A queued action can outlive a login. Bind it to the original account
 * before taking the token, including after a sign-out in a different tab. */
export async function sessionFor(userId?: string) {
  const { auth } = await getBackend();
  const { data: { session } } = await auth.getSession();
  if (userId !== undefined && session?.user.id !== userId)
    throw new ServiceError("Your account changed. Sign in again to continue.", "42501");
  return session;
}
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
  userId?: string,
): Promise<T> {
  if (!/^ezjobs_[a-z_]+$/.test(name)) throw Error("Unknown account operation.");
  const session = await sessionFor(userId);
  const response = await fetch(
    `${import.meta.env.VITE_SUPABASE_URL}/rest/v1/rpc/${name}`,
    {
      method: "POST",
      keepalive: name === "ezjobs_set_analytics_consent",
      headers: {
        apikey: import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        "Content-Type": "application/json",
        ...(session ? { Authorization: `Bearer ${session.access_token}` } : {}),
      },
      body: JSON.stringify(args),
      signal: AbortSignal.timeout(15000),
    },
  );
  const data = await response.json();
  if (!response.ok)
    throw new ServiceError(
      data.message ?? "This change could not be saved.",
      data.code,
    );
  return data as T;
}
