import { setTimeout as delay } from "node:timers/promises";
import { gzipSync } from "node:zlib";
import { afterEach, expect, it, vi } from "vitest";
import { saveSweepCheckpoint } from "./aggregate.ts";
import { request } from "./worldRequest.ts";

vi.mock("node:timers/promises", async (original) => ({
  ...await original<typeof import("node:timers/promises")>(),
  setTimeout: vi.fn(async () => {}),
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const checkpoint = gzipSync(JSON.stringify({ seen: { "workable:one": {} }, reads: [] }));
function runner(...outcomes: (number | Error)[]) {
  vi.stubEnv("ACTIONS_ID_TOKEN_REQUEST_URL", "https://identity.test/token");
  vi.stubEnv("ACTIONS_ID_TOKEN_REQUEST_TOKEN", "synthetic");
  let identities = 0;
  const writes: Request[] = [];
  vi.stubGlobal("fetch", async (url: string | URL, init: RequestInit) => {
    if (new URL(url).hostname === "identity.test")
      return Response.json({ value: "test-" + ++identities });
    writes.push(new Request(url, init));
    const outcome = outcomes.shift();
    if (outcome instanceof Error) throw outcome;
    return Response.json({}, { status: outcome ?? 500 });
  });
  return writes;
}

it("retries a failed review checkpoint with the same bytes and fresh workflow identity", async () => {
  const writes = runner(503, 200);
  await saveSweepCheckpoint("workable", checkpoint);
  expect(writes).toHaveLength(2);
  for (const [i, write] of writes.entries()) {
    expect(write.url).toBe("https://www.ezjobs.company/api/world?sweep=workable");
    expect(write.method).toBe("POST");
    expect(write.headers.get("authorization")).toBe("Bearer test-" + (i + 1));
    expect(await write.json()).toEqual({ data: checkpoint.toString("base64") });
  }
  expect(delay).toHaveBeenCalledExactlyOnceWith(3000);
});

it("stops after two brief waits and surfaces the final failure", async () => {
  const writes = runner(new DOMException("Timeout", "TimeoutError"), new TypeError("fetch failed"), 502, 200);
  await expect(saveSweepCheckpoint("workable", checkpoint)).rejects.toThrow("502");
  expect(writes).toHaveLength(3);
  expect(vi.mocked(delay).mock.calls).toEqual([[3000], [6000]]);
});

it.each([400, 401, 413, 429])("leaves a %i checkpoint response alone", async status => {
  const writes = runner(status, 200);
  await expect(saveSweepCheckpoint("workable", checkpoint)).rejects.toThrow(String(status));
  expect(writes).toHaveLength(1);
  expect(delay).not.toHaveBeenCalled();
});

it("rejects invalid, oversize or mixed board evidence before sending anything", async () => {
  const writes = runner(200);
  await expect(saveSweepCheckpoint("../current", checkpoint)).rejects.toThrow("Unknown sweep lane");
  await expect(saveSweepCheckpoint("workable", Buffer.alloc(3000001))).rejects.toThrow("Invalid sweep size");
  await expect(saveSweepCheckpoint("workable", Buffer.from("invalid"))).rejects.toThrow();
  await expect(saveSweepCheckpoint("lever", checkpoint)).rejects.toThrow("Invalid sweep state");
  expect(writes).toHaveLength(0);
});

it("does not send evidence or retry when GitHub denies the workflow identity", async () => {
  runner();
  const denied = vi.fn(async () => new Response(null, { status: 403 }));
  vi.stubGlobal("fetch", denied);
  await expect(saveSweepCheckpoint("workable", checkpoint)).rejects.toThrow("Runner identity unavailable");
  expect(denied).toHaveBeenCalledTimes(1);
  expect(delay).not.toHaveBeenCalled();
});

it("does not repeat an unrelated world index operation", async () => {
  const writes = runner(503, 200);
  await expect(request("?marketing=1", {})).rejects.toThrow("503");
  expect(writes).toHaveLength(1);
});
