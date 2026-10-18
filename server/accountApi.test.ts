import { afterEach, describe, it, expect, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/account";
const owner = "10000000-0000-4000-8000-000000000001";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
async function call(
  body: unknown = { password: "test-password", confirmation: "DELETE" },
  extra: Record<string, unknown> = {},
) {
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("SUPABASE_PUBLISHABLE_KEY", "public-key");
  vi.stubEnv("SUPABASE_SECRET_KEY", "server-key");
  const headers = new Map<string, string>(),
    response = {
      statusCode: 200,
      body: "",
      setHeader(k: string, v: string) {
        headers.set(k, v);
      },
      end(value: string) {
        this.body = value;
      },
    };
  await handler(
    {
      method: "DELETE",
      headers: {
        authorization: "Bearer synthetic-test-token-123456789",
        "content-type": "application/json",
        host: "ezjobs.example",
      },
      body,
      ...extra,
    } as unknown as IncomingMessage,
    response as unknown as ServerResponse,
  );
  return { ...response, headers };
}
describe("self-service account deletion", () => {
  it("requires an authenticated request and never caches responses", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const result = await call(undefined, {
      headers: { "content-type": "application/json" },
    });
    expect(result.statusCode).toBe(401);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects other-user targets, missing confirmation and oversized bodies before auth work", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const body of [
      {
        password: "test-password",
        confirmation: "DELETE",
        user_id: "another-owner",
      },
      { password: "test-password", confirmation: "delete" },
      { password: "x".repeat(3000), confirmation: "DELETE" },
    ])
      expect((await call(body)).statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("rejects a different browser origin", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const result = await call(undefined, {
      headers: {
        authorization: "Bearer synthetic-test-token-123456789",
        "content-type": "application/json",
        host: "ezjobs.example",
        origin: "https://other.example",
      },
    });
    expect(result.statusCode).toBe(403);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("does not bypass an enrolled second factor", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValue(
        Response.json({
          id: owner,
          email: "test@example.invalid",
          factors: [{ status: "verified" }],
        }),
      );
    vi.stubGlobal("fetch", fetch);
    expect((await call()).statusCode).toBe(403);
    expect(fetch).toHaveBeenCalledTimes(1);
  });
  it("keeps the account if password verification fails", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ id: owner, email: "test@example.invalid" }),
      )
      .mockResolvedValueOnce(new Response("{}", { status: 400 }));
    vi.stubGlobal("fetch", fetch);
    expect((await call()).statusCode).toBe(403);
    expect(fetch).toHaveBeenCalledTimes(2);
    expect(
      fetch.mock.calls.some(
        ([url, init]) =>
          String(url).includes("/admin/") && init.method === "DELETE",
      ),
    ).toBe(false);
  });
  it("checks the reauthenticated identity before using admin deletion", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ id: owner, email: "test@example.invalid" }),
      )
      .mockResolvedValueOnce(Response.json({ user: { id: "another-owner" } }));
    vi.stubGlobal("fetch", fetch);
    expect((await call()).statusCode).toBe(403);
    expect(fetch).toHaveBeenCalledTimes(2);
  });
  it("deletes only the verified caller after a matching password check", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(
        Response.json({ id: owner, email: "test@example.invalid" }),
      )
      .mockResolvedValueOnce(Response.json({ user: { id: owner } }))
      .mockResolvedValueOnce(Response.json({}));
    vi.stubGlobal("fetch", fetch);
    const result = await call();
    expect(result.statusCode).toBe(200);
    expect(JSON.parse(result.body)).toEqual({ deleted: true });
    expect(fetch.mock.calls[2][0]).toBe(
      "https://project.supabase.co/auth/v1/admin/users/" + owner,
    );
    expect(fetch.mock.calls[0][1].headers.apikey).toBe("public-key");
    expect(fetch.mock.calls[2][1].headers.apikey).toBe("server-key");
  });
});
