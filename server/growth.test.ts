import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/admin";
import { checkPage } from "../src/lib/checkPilot";
import { growthSummary } from "./growth";
import { userRpc } from "./session";

vi.mock("./session", () => ({
  sameOrigin: () => true,
  sessionUser: async () => ({ authorization: "Bearer synthetic" }),
  userRpc: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); vi.clearAllMocks(); });

it("blocks growth queries before any external read for non-admins", async () => {
  const get = vi.fn();
  vi.stubGlobal("fetch", get);
  vi.mocked(userRpc).mockResolvedValue(false);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler({method:"GET",url:"/api/admin?view=growth"} as IncomingMessage,res as unknown as ServerResponse);
  expect(res.statusCode).toBe(403);
  expect(res.setHeader).toHaveBeenCalledWith("Cache-Control","no-store");
  expect(get).not.toHaveBeenCalled();
});

it("separates referrals and fills quiet days",async () => {
  vi.stubEnv("SUPABASE_URL","https://example.test");
  vi.stubEnv("SUPABASE_SECRET_KEY","synthetic");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  const today = new Date().toISOString().slice(0,10);
  vi.stubGlobal("fetch",vi.fn(async (url:string, init: RequestInit) => {
    if (url.endsWith("/world-index-private/current.json"))
      return Response.json({created:Date.now(),stats:{candidates:17,enabled:8,successful:7}});
    if (url.includes("posthog.com")) {
      const query = JSON.parse(String(init.body)).query.query;
      return Response.json({results:query.includes("uniqExactIf") ?
        [["reddit",3,4,2,1,1,0,3,1],["bing",2,1,0,0,0,0,2,0]] : [["reddit",today,4],["bing",today,2]]});
    }
    throw Error();
  }));
  const {analytics,world}=await growthSummary();
  expect(world).toMatchObject({candidates:17,enabled:8,successful:7});
  if(analytics.status!=="connected") throw Error();
  expect(analytics.channels[0]).toMatchObject({source:"reddit",visitors:3,payments:1});
  expect(analytics.channels[0].daily).toHaveLength(14);
  expect(analytics.channels[0].daily.at(-1)?.views).toBe(4);
  expect(analytics.channels[1].visitors).toBe(0);
  expect(analytics.channels[2]).toMatchObject({source:"google",visitors:0});
  expect(analytics.channels[3]).toMatchObject({source:"bing",visitors:2});
  expect(analytics.channels[3].daily.at(-1)?.views).toBe(2);
  const queries=vi.mocked(fetch).mock.calls.filter(([url])=>String(url).includes("posthog.com")).map(([,init])=>JSON.parse(String(init?.body)).query.query);
  expect(queries).toHaveLength(2);
  for (const q of queries) expect(q).toContain("in ('reddit','chatgpt','google','bing')");
  expect(queries[1]).toContain("limit 56");
});

it("distinguishes missing credentials and query errors from zero visits", async () => {
  vi.stubGlobal("fetch",vi.fn().mockRejectedValue(Error()));
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","");
  expect((await growthSummary()).analytics.status).toBe("disconnected");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  expect((await growthSummary()).analytics.status).toBe("unavailable");
});

it("checks the public page without cookies and rejects incorrect canonicals", async () => {
  const path = "/jobs/united-kingdom/london/design";
  const read = vi.fn().mockResolvedValueOnce(new Response(
    `<title>37 jobs</title><link rel="canonical" href="https://www.ezjobs.company${path}"><a href="/job/real">`
  )).mockResolvedValueOnce(new Response('<title>37 jobs</title><a href="/job/real">'));
  vi.stubGlobal("fetch",read);
  const signal=new AbortController().signal;
  expect((await checkPage(path,signal)).roles).toBe(37);
  expect(read).toHaveBeenCalledWith(path,expect.objectContaining({credentials:"omit"}));
  expect((await checkPage(path,signal)).roles).toBeNull();
});

it.each([
  ["MISS", "cold", "Cold read"],
  ["MISS", "warm", "Warm snapshot"],
  ["BYPASS", "fallback", "Fallback"],
  ["HIT", "cold", "Edge cache"],
  ["STALE", "cold", "Stale edge"],
  ["", "cold", "Unknown"],
])("identifies %s and %s delivery without counting cached timings as cold",async (edge,source,label)=>{
  const headers = { "x-vercel-cache":edge, "x-ezjobs-snapshot":source };
  vi.stubGlobal("fetch",vi.fn().mockResolvedValue(new Response("",{headers})));
  expect((await checkPage("/jobs",new AbortController().signal)).delivery).toBe(label);
});
