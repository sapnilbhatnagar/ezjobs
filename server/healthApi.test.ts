import { afterEach, describe, it, expect, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/health";
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
async function call(token = "") {
  vi.stubEnv("CRON_SECRET", "operator-test-key");
  vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
  vi.stubEnv("SUPABASE_SECRET_KEY", "server-test-key");
  const headers = new Map<string, string>(),
    res = {
      statusCode: 200,
      body: "",
      setHeader(k: string, v: string) {
        headers.set(k, v);
      },
      end(text: string) {
        this.body = text;
      },
    };
  await handler(
    { method: "GET", headers: { authorization: token } } as IncomingMessage,
    res as unknown as ServerResponse,
  );
  return { ...res, headers };
}
describe("protected operational health", () => {
  it("denies missing and invalid operator access without hitting the database", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const token of ["", "Bearer incorrect"])
      expect((await call(token)).statusCode).toBe(401);
    expect(fetch).not.toHaveBeenCalled();
  });
  it("returns health without caching any operational response", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          Response.json({ status: "ok", sources: { due: 0 } }),
        ),
    );
    const result = await call("Bearer operator-test-key");
    expect(result.statusCode).toBe(200);
    expect(result.headers.get("Cache-Control")).toBe("no-store");
  });
  it("signals degraded dependencies and timeouts with 503", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(Response.json({ status: "degraded" })),
    );
    expect((await call("Bearer operator-test-key")).statusCode).toBe(503);
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(Error("unavailable")));
    expect((await call("Bearer operator-test-key")).statusCode).toBe(503);
  });
});
