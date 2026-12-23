import { createHmac } from "node:crypto";
import { expect, it, vi } from "vitest";
import { handleBrowse } from "../supabase/functions/public-browse/handler.ts";

const key = "a".repeat(64);
function request(view = "recent", signedView = view, age = 0) {
  const time = String(Math.floor(Date.now() / 1000) - age);
  return new Request("https://example.org/public-browse?access=full&limit=500", {
    method: "POST",
    headers: {
      "x-ezjobs-time": time,
      "x-ezjobs-view": view,
      "x-ezjobs-signature": createHmac("sha256", key).update(signedView + ":" + time).digest("hex"),
    },
    body: '{"access":"full","p_options":{"limit":500}}',
  });
}
it("refuses a missing, expired or wrong-view signature before calling Supabase", async () => {
  const rpc = vi.fn();
  for (const r of [new Request("https://example.org/"), request("admin"),
    request("map", "recent"), request("recent", "recent", 65)]) {
    expect((await handleBrowse(r, key, rpc)).status).toBe(401);
  }
  expect((await handleBrowse(request(), undefined, rpc)).status).toBe(401);
  expect((await handleBrowse(request(), "b".repeat(64), rpc)).status).toBe(401);
  expect(rpc).not.toHaveBeenCalled();
});
it("asks for technology roles only in the views named for them", async () => {
  const rpc = vi.fn(async () => null);
  for (const view of ["tech-uk", "uk"]) await handleBrowse(request(view), key, rpc);
  const uk = { city: "country:GB", query: "", sort: "recent", limit: 40, facets: true };
  expect(rpc.mock.calls).toEqual([["ezjobs_search", { p_options: { ...uk, tech_only: true } }], ["ezjobs_search", { p_options: uk }]]);
  expect((await handleBrowse(request("tech-map"), key, rpc)).status).toBe(401);
});
it("never caches a malformed or full response and ignores caller options", async () => {
  const full = { id: "role", company: { id: "org" }, description: "private details" };
  for (const payload of [null, {}, { items: [{ job: full }] }, { items: [full] },
    { items: Array(41).fill({ id: "role", company: { id: "org" } }) }]) {
    const rpc = vi.fn(async () => payload);
    const result = await handleBrowse(request(), key, rpc);
    expect(rpc).toHaveBeenCalledWith("ezjobs_search", {
      p_options: { city: "world", query: "", sort: "recent", limit: 40, facets: true },
    });
    expect(result.status).toBe(503);
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect(await result.json()).toEqual({});
  }
  const map = await handleBrowse(request("map"), key, async () => ({ items: [full] }));
  expect(map.status).toBe(503);
});
