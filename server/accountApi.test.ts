import { afterEach, describe, it, expect, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/account";
import { careersPage } from "./keepRole";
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

describe("saving a role from the job index", () => {
  const id = "acme-x0123456789ab", person = { id: owner, email: "a@example.invalid" };
  const role = { id, title: "Data Analyst", listing_country: "DE", source_url: "https://jobs.lever.co/acme/123", company: { id: "acme", name: "Acme", mark: "AC", website: "" } };
  const post = (body: unknown = { keep: id }, extra: Record<string, unknown> = {}) => call(body, { method: "POST", ...extra });
  const network = (index: Response, stored: Response = Response.json({ kept: true })) => vi.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/auth/v1/user") ? Response.json(person) : url.includes("workers.dev") ? index : stored);
  it("reads the role from the index with the caller's own sign-in and stores it for them alone", async () => {
    const fetch = network(Response.json(role));
    vi.stubGlobal("fetch", fetch);
    expect((await post()).statusCode).toBe(200);
    const [, index, store] = fetch.mock.calls;
    expect(index[0]).toBe(`https://ezjobs-index.sapnilbhatnagar07.workers.dev/role/${id}?access=full`);
    expect((index[1]!.headers as Record<string, string>).Authorization).toBe("Bearer synthetic-test-token-123456789");
    expect(JSON.parse(store[1]!.body as string)).toMatchObject({ p_user: owner, p_role: { id, country_name: "Germany", company: { id: "acme", website: "https://jobs.lever.co/acme" } } });
  });
  it.each([
    ["a locked role", Response.json({ ...role, locked: true, source_url: "" }), 402],
    ["a role that has gone", new Response("{}", { status: 404 }), 404],
    ["an index that is down", new Response("", { status: 503 }), 503],
    ["an answer for another role", Response.json({ ...role, id: "other-x0123456789ab" }), 503],
  ])("stores nothing for %s", async (_what, index, status) => {
    const fetch = network(index);
    vi.stubGlobal("fetch", fetch);
    expect((await post()).statusCode).toBe(status);
    expect(fetch.mock.calls.some(([url]) => url.includes("/rpc/"))).toBe(false);
  });
  it("refuses strangers, other sites and other identities before reading the index", async () => {
    const fetch = vi.fn(async () => new Response("{}", { status: 401 }));
    vi.stubGlobal("fetch", fetch);
    expect((await post()).statusCode).toBe(401);
    expect((await post(undefined, { headers: { "content-type": "application/json", host: "ezjobs.example", origin: "https://evil.example" } })).statusCode).toBe(403);
    vi.stubGlobal("fetch", network(Response.json(role)));
    for (const bad of ["greenhouse-acme-1", "../x", 5]) expect((await post({ keep: bad })).statusCode).toBe(400);
  });
  it("explains the daily limit", async () => {
    vi.stubGlobal("fetch", network(Response.json(role), Response.json({ code: "PT429" }, { status: 429 })));
    expect((await post()).statusCode).toBe(429);
  });
  it("links a company to its own careers page, never to a hiring system's home page", () => {
    expect(careersPage("https://jobs.lever.co/ea/123")).toBe("https://jobs.lever.co/ea");
    expect(careersPage("https://ats.rippling.com/fr/ea/jobs/1")).toBe("https://ats.rippling.com/ea");
    expect(["https://jobs.lever.co/acme/1", "https://ats.rippling.com/en-GB/acme/jobs/1", "https://careers.acme.example/job/1", "https://acme.bamboohr.com/careers/9"].map(careersPage))
      .toEqual(["https://jobs.lever.co/acme", "https://ats.rippling.com/acme", "https://careers.acme.example", "https://acme.bamboohr.com"]);
  });
});
