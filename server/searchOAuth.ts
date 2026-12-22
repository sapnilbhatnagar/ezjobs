import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import { EncryptJWT, jwtDecrypt } from "jose";
import { serviceRpc } from "./serviceRpc.ts";
import { readGoogleGrant, saveGoogleGrant } from "./worldStorage.ts";

export const googleScope = "https://www.googleapis.com/auth/webmasters.readonly";
export const tokenUrl = "https://oauth2.googleapis.com/token";
const origin = "https://www.ezjobs.company";
const redirect = origin + "/api/admin?view=google-return";
const cookie = "__Host-ezjobs-gsc";
const header = { alg: "dir", enc: "A256GCM" };
const nonce = () => randomBytes(32).toString("base64url");

function config() {
  const { client_id, client_secret, key } = JSON.parse(process.env.GSC_OAUTH || "{}");
  if (!client_id || !client_secret || !key) throw Error("google_configuration");
  return { client_id, client_secret, key: Buffer.from(key, "base64url") };
}

function setFlow(res: ServerResponse, value: string) {
  res.setHeader("Set-Cookie", `${cookie}=${value}; Max-Age=${value ? 600 : 0}; Path=/; Secure; HttpOnly; SameSite=Lax`);
}

// Called only after the normal confirmed administrator check.
export async function startGoogle(req: IncomingMessage, res: ServerResponse, user: string) {
  if (req.headers.origin !== origin || req.headers.host !== "www.ezjobs.company") throw Error("google_origin");
  const { client_id, key } = config();
  const verifier = nonce(), state = nonce();
  const flow = await new EncryptJWT({ verifier }).setProtectedHeader(header).setAudience("gsc-start")
    .setSubject(user).setJti(state).setIssuedAt().setExpirationTime("10m").encrypt(key);
  setFlow(res, flow);
  const params = new URLSearchParams({
    client_id, redirect_uri: redirect, scope: googleScope, response_type: "code", access_type: "offline",
    prompt: "select_account consent", state, code_challenge_method: "S256",
    code_challenge: createHash("sha256").update(verifier).digest("base64url"),
  });
  return { url: "https://accounts.google.com/o/oauth2/v2/auth?" + params };
}

async function exchange(fields: Record<string, string>, signal: AbortSignal) {
  const { client_id, client_secret } = config();
  const response = await fetch(tokenUrl, {
    method: "POST", signal, redirect: "error",
    body: new URLSearchParams({ client_id, client_secret, ...fields }),
  });
  const data = await response.json();
  if (!response.ok) throw Error(data.error === "invalid_grant" ? "google_expired" : "google_token");
  if (!data.access_token || (data.scope && data.scope !== googleScope)) throw Error("google_scope");
  return data;
}

export async function googleAccess(signal: AbortSignal): Promise<string | null> {
  const sealed = await readGoogleGrant();
  if (!sealed) return null;
  const { client_id, key } = config();
  const { payload } = await jwtDecrypt(sealed, key, { audience: "gsc-refresh", issuer: client_id });
  if (typeof payload.refresh !== "string") throw Error("google_expired");
  const data = await exchange({ refresh_token: payload.refresh, grant_type: "refresh_token" }, signal);
  return data.access_token;
}

// The Google redirect has no Supabase bearer. Bind it to the initiating browser,
// recheck the initiating admin and test the exact property before replacing a grant.
export async function finishGoogle(req: IncomingMessage, res: ServerResponse,
  verifyProperty: (token: string, signal: AbortSignal) => Promise<unknown>) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  let result = "failed";
  try {
    const params = new URL(req.url!, origin).searchParams;
    const flow = req.headers.cookie?.split(/;\s*/).find(part => part.startsWith(cookie + "="))?.slice(cookie.length + 1);
    if (req.headers.host !== "www.ezjobs.company" || !flow) throw Error("google_flow");
    const { client_id, key } = config();
    const { payload } = await jwtDecrypt(flow, key, { audience: "gsc-start", requiredClaims: ["exp", "jti", "sub"] });
    if (payload.jti !== params.get("state") || !payload.sub || typeof payload.verifier !== "string") throw Error("google_state");
    setFlow(res, "");
    if (params.has("error")) {
      result = "cancelled";
    } else {
      const code = params.get("code");
      if (!code || code.length > 2048) throw Error("google_code");
      const admins = await serviceRpc<string[]>("ezjobs_analytics_staff", {}, 3500);
      if (!admins.includes(payload.sub)) throw Error("google_admin");
      const signal = AbortSignal.timeout(9000);
      const data = await exchange({ code, code_verifier: payload.verifier, grant_type: "authorization_code", redirect_uri: redirect }, signal);
      if (!data.refresh_token || data.scope !== googleScope) throw Error("google_grant");
      await verifyProperty(data.access_token, signal);
      const sealed = await new EncryptJWT({ refresh: data.refresh_token }).setProtectedHeader(header)
        .setIssuer(client_id).setAudience("gsc-refresh").setIssuedAt().encrypt(key);
      await saveGoogleGrant(sealed);
      result = "connected";
    }
  } catch (error) {
    if (error instanceof Error && error.message === "google_search_403") result = "denied";
  }
  res.statusCode = 303;
  res.setHeader("Location", origin + "/admin?searchConnection=" + result + "#google");
  res.end();
}
