import type { IncomingMessage } from "node:http";

export interface SessionUser {
  id: string;
  email: string;
  authorization: string;
}

const bearer = /^Bearer [A-Za-z0-9._-]{20,8192}$/;

/** Resolves the caller from their Supabase access token, or null. */
export async function sessionUser(
  req: IncomingMessage,
): Promise<SessionUser | null> {
  const url = process.env.SUPABASE_URL,
    pub = process.env.SUPABASE_PUBLISHABLE_KEY,
    authorization = req.headers.authorization;
  if (!url || !pub || !authorization || !bearer.test(authorization))
    return null;
  const response = await fetch(url + "/auth/v1/user", {
    headers: { apikey: pub, Authorization: authorization },
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) return null;
  const user = await response.json();
  if (!/^[a-f0-9-]{36}$/.test(user.id ?? "") || typeof user.email !== "string")
    return null;
  return { id: user.id, email: user.email, authorization };
}

/** Calls a public RPC as the signed-in caller, so row security and auth.uid() apply. */
export async function userRpc<T>(
  authorization: string,
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const url = process.env.SUPABASE_URL,
    pub = process.env.SUPABASE_PUBLISHABLE_KEY;
  if (!url || !pub) throw Error("account_service_not_configured");
  const response = await fetch(`${url}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: pub,
      Authorization: authorization,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
    signal: AbortSignal.timeout(5000),
  });
  if (!response.ok) throw Error(`user_rpc_${name}_${response.status}`);
  return (await response.json()) as T;
}

export interface Entitlement {
  admin: boolean;
  active: boolean;
  plan: string | null;
  status: string | null;
  current_period_end: string | null;
  cancel_at_period_end: boolean;
  preview_free?: boolean;
}

/** Whether the bearer of this token may see every role. Fails closed. */
export async function hasFullAccess(authorization?: string) {
  if (!authorization || !bearer.test(authorization)) return false;
  try {
    return (
      await userRpc<Entitlement>(authorization, "ezjobs_entitlement")
    ).active === true;
  } catch {
    return false;
  }
}

/** The public site origin used for Stripe return URLs. */
export function siteOrigin(req: IncomingMessage) {
  const origin = req.headers.origin;
  if (origin && sameOrigin(req)) return new URL(origin).origin;
  return process.env.SITE_URL ?? "https://www.ezjobs.company";
}

export function sameOrigin(req: IncomingMessage) {
  if (!req.headers.origin) return true;
  try {
    const host = new URL(req.headers.origin).host;
    return (
      host === req.headers.host ||
      (process.env.NODE_ENV !== "production" &&
        /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host))
    );
  } catch {
    return false;
  }
}
