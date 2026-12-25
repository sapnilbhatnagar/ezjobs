import { createHmac } from "node:crypto";
import { expect, it, vi } from "vitest";
import { handlePoll } from "../supabase/functions/collect-feeds/handler.ts";
import { collectSources } from "./sourceWorker.ts";

const key = "a".repeat(64);
function signed(seconds = 0, secret = key, method = "POST") {
  const time = String(Math.floor(Date.now() / 1000) + seconds);
  return new Request("https://example.org/collect-feeds?limit=60", {
    method,
    headers: {
      "x-ezjobs-time": time,
      "x-ezjobs-signature": createHmac("sha256", secret).update(time).digest("hex"),
    },
  });
}

it("requires a fresh valid scheduler signature before touching any board", async () => {
  const collect = vi.fn();
  for (const request of [
    new Request("https://example.org", { method: "POST", headers: { Authorization: "Bearer user" } }),
    signed(-62), signed(62), signed(0, "b".repeat(64)), signed(0, key, "GET"),
  ]) {
    expect((await handlePoll(request, key, collect)).status).toBe(401);
  }
  expect((await handlePoll(signed(), undefined, collect)).status).toBe(401);
  expect(collect).not.toHaveBeenCalled();
});

it("reports aggregate outcomes without board IDs, leases or error strings", async () => {
  const response = await handlePoll(signed(), key, async () => ({
    claimed: 3, completed: 3, ms: 5,
    outcomes: [
      { id: "a", status: "unchanged" },
      { id: "b", status: "failed", error: "private" },
      { id: "c", status: "success" },
    ],
  }));
  expect(await response.json()).toEqual({
    claimed: 3, completed: 3, failed: 1, unchanged: 1, ms: 5,
  });
  expect(response.headers.get("cache-control")).toBe("no-store");
  const failed = await handlePoll(signed(), key, async () => { throw Error("private"); });
  expect(failed.status).toBe(503);
  expect(await failed.json()).toEqual({});
});

it("defers collection without an explicit slot grant", async () => {
  for (const grant of [false, null, "false", {}]) {
    const rpc = vi.fn().mockResolvedValue(grant);
    expect(await collectSources({ rpc })).toMatchObject({ deferred: true, claimed: 0 });
    expect(rpc).toHaveBeenCalledTimes(1);
  }
});

it("uses only the supplied database client and ignores URL options", async () => {
  const rpc = vi.fn().mockResolvedValueOnce(true).mockResolvedValueOnce([]).mockResolvedValueOnce(true);
  const response = await handlePoll(signed(), key, () => collectSources({ limit: 24, rpc }));
  expect(response.status).toBe(200);
  expect(rpc.mock.calls.map(([name]) => name)).toEqual(["ezjobs_bulk_slot", "ezjobs_claim_sources", "ezjobs_bulk_slot"]);
  expect(rpc.mock.calls[1][1]).toEqual({p_limit: 24});
});

it("caps optional detail work, respects provider throttling and prioritises primary polling", async () => {
  const { supplementDetails } = await import("../supabase/functions/collect-feeds/details.ts");
  const batch = {
    claimed: 2, completed: 2, ms: 5,
    outcomes: [
      { id: "smartrecruiters:acme", status: "unchanged" },
      { id: "smartrecruiters:other", status: "failed" },
    ],
  };
  const rpc = vi.fn().mockResolvedValue(Array(4).fill({ source_url: "https://jobs.smartrecruiters.com/acme/123" }));
  const fetch = vi.fn().mockResolvedValue(new Response("", { status: 429 }));
  vi.stubGlobal("fetch", fetch);
  try {
    await supplementDetails({ ...batch, ms: 31000 }, rpc);
    await supplementDetails({ ...batch, outcomes: [batch.outcomes[1]] }, rpc);
    expect(rpc).not.toHaveBeenCalled();
    expect(await supplementDetails(batch, rpc)).toBe(0);
    expect(rpc).toHaveBeenCalledExactlyOnceWith("ezjobs_pending_descriptions",
      { p_sources: ["smartrecruiters:acme"] }, 2500);
    expect(fetch).toHaveBeenCalledTimes(1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("releases an operator batch without fetching a board after a one-second database delay", async () => {
  vi.useFakeTimers();
  try {
    const rpc = vi.fn().mockImplementation(async (name: string) => {
      if (name !== "ezjobs_claim_sources") return true;
      vi.setSystemTime(Date.now() + 1000);
      return [{ id: "fixture", lease: "test" }];
    });
    const report = await collectSources({ local: true, rpc });
    expect(report).toMatchObject({ stopped: true, claimed: 1, completed: 0 });
    expect(rpc.mock.calls.map(([name]) => name)).toEqual([
      "ezjobs_bulk_slot", "ezjobs_claim_sources", "ezjobs_release_claim", "ezjobs_bulk_slot",
    ]);
  } finally {
    vi.useRealTimers();
  }
});
