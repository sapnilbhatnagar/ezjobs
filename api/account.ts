import type { IncomingMessage, ServerResponse } from "node:http";
import { json, readObject } from "../server/http.ts";
import { keepRole } from "../server/keepRole.ts";
import { stopJobAlert } from "../server/jobAlerts.ts";
import { sameOrigin, sessionUser } from "../server/session.ts";
/** POST {"keep": id} stores one job index role for the signed-in person who is saving it. */
async function keep(req: IncomingMessage, res: ServerResponse) {
  if (!sameOrigin(req)) return json(res, 403, { error: "Open your EzJobs account to continue." });
  try {
    const { keep: id } = await readObject(req), user = await sessionUser(req);
    if (!user) return json(res, 401, { error: "Sign in to save roles." });
    const { status, error } = await keepRole(id, user.id, user.authorization);
    return json(res, status, error ? { error } : { kept: true });
  } catch (error) {
    const message = (error as Error).message;
    if (message.endsWith("_PT429")) return json(res, 429, { error: "Too many roles were saved today. Try again tomorrow." });
    return json(res, error instanceof SyntaxError || message === "invalid_body" ? 400 : 503, { error: "This role could not be saved. Please retry." });
  }
}
export default async function handler(
  req: IncomingMessage,
  res: ServerResponse,
) {
  const stop = new URL(req.url ?? "/", "https://www.ezjobs.company").searchParams.get("stop");
  if (stop !== null) return stopJobAlert(req, res, stop);
  if (req.method === "POST") return keep(req, res);
  if (req.method !== "DELETE") {
    json(res, 405, { error: "Use POST or DELETE." });
    return;
  }
  const url = process.env.SUPABASE_URL,
    pub = process.env.SUPABASE_PUBLISHABLE_KEY,
    secret = process.env.SUPABASE_SECRET_KEY,
    authorization = req.headers.authorization;
  if (!url || !pub || !secret) {
    json(res, 503, { error: "Account services are being configured." });
    return;
  }
  if (
    !authorization ||
    !/^Bearer [A-Za-z0-9._-]{20,8192}$/.test(authorization)
  ) {
    json(res, 401, { error: "Sign in before deleting your account." });
    return;
  }
  if (req.headers.origin) {
    try {
      if (new URL(req.headers.origin).host !== req.headers.host) {
        json(res, 403, { error: "Open your EzJobs account to continue." });
        return;
      }
    } catch {
      json(res, 403, { error: "Open your EzJobs account to continue." });
      return;
    }
  }
  try {
    const body = await readObject(req);
    if (
      body.confirmation !== "DELETE" ||
      typeof body.password !== "string" ||
      body.password.length < 1 ||
      body.password.length > 128 ||
      Object.keys(body).some((k) => !["confirmation", "password"].includes(k))
    ) {
      json(res, 400, {
        error: "Enter your password and type DELETE to confirm.",
      });
      return;
    }
    const identity = await fetch(url + "/auth/v1/user", {
      headers: { apikey: pub, Authorization: authorization },
      signal: AbortSignal.timeout(5000),
    });
    if (!identity.ok) {
      json(res, 401, { error: "Sign in again before deleting your account." });
      return;
    }
    const user = await identity.json();
    if (
      !/^[a-f0-9-]{36}$/.test(user.id ?? "") ||
      typeof user.email !== "string"
    ) {
      json(res, 401, { error: "Your account could not be verified." });
      return;
    }
    if (
      Array.isArray(user.factors) &&
      user.factors.some(
        (factor: { status?: string }) => factor.status === "verified",
      )
    ) {
      let assurance = "";
      try {
        assurance = JSON.parse(
          Buffer.from(
            authorization.slice(7).split(".")[1],
            "base64url",
          ).toString("utf8"),
        ).aal;
      } catch {}
      if (assurance !== "aal2") {
        json(res, 403, {
          error: "Verify your second factor before deleting this account.",
        });
        return;
      }
    }
    const verified = await fetch(url + "/auth/v1/token?grant_type=password", {
      method: "POST",
      headers: { apikey: pub, "Content-Type": "application/json" },
      body: JSON.stringify({ email: user.email, password: body.password }),
      signal: AbortSignal.timeout(6000),
    });
    if (!verified.ok) {
      json(res, verified.status === 429 ? 429 : 403, {
        error:
          verified.status === 429
            ? "Please wait before trying your password again."
            : "The password did not match. Your account is unchanged.",
      });
      return;
    }
    const session = await verified.json();
    if (session.user?.id !== user.id) {
      json(res, 403, { error: "Your account could not be verified." });
      return;
    }
    const deletion = await fetch(url + "/auth/v1/admin/users/" + user.id, {
      method: "DELETE",
      headers: {
        apikey: secret,
        Authorization: "Bearer " + secret,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ should_soft_delete: false }),
      signal: AbortSignal.timeout(6000),
    });
    if (!deletion.ok) {
      json(res, 503, {
        error: "Your account could not be deleted. Please retry.",
      });
      return;
    }
    json(res, 200, { deleted: true });
  } catch (error) {
    json(
      res,
      error instanceof SyntaxError ||
        (error as Error).message === "invalid_body"
        ? 400
        : 503,
      {
        error:
          error instanceof SyntaxError ||
          (error as Error).message === "invalid_body"
            ? "Check the confirmation fields."
            : "Account services could not be reached. Please retry.",
      },
    );
  }
}
