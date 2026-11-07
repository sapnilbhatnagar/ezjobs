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
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  if (!/^ezjobs_[a-z_]+$/.test(name)) throw Error("Unknown account operation.");
  const { auth } = await getBackend(),
    {
      data: { session },
    } = await auth.getSession();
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
