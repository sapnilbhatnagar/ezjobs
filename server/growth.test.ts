import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/admin";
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

it("separates referrals, fills quiet days and checks only canonical pages",async () => {
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  const today = new Date().toISOString().slice(0,10);
  vi.stubGlobal("fetch",vi.fn(async (url:string, init: RequestInit) => {
    if (url.includes("posthog.com")) {
      const query = JSON.parse(String(init.body)).query.query;
      return Response.json({results:query.includes("uniqExactIf") ?
        [["reddit",3,4,2,1,1,0,3,1]] : [["reddit",today,4]]});
    }
    if (init.headers) throw Error();
    if (url.endsWith("/design")) return new Response("missing",{status:404});
    return new Response(`<title>37 jobs</title><link rel="canonical" href="${url}"><a href="/job/real">`);
  }));
  const {analytics,pages}=await growthSummary();
  expect(pages.filter(p=>p.roles===37)).toHaveLength(4);
  expect(pages[0].roles).toBeNull();
  if(analytics.status!=="connected") throw Error();
  expect(analytics.channels[0]).toMatchObject({source:"reddit",visitors:3,payments:1});
  expect(analytics.channels[0].daily).toHaveLength(14);
  expect(analytics.channels[0].daily.at(-1)?.views).toBe(4);
  expect(analytics.channels[1].visitors).toBe(0);
});

it("distinguishes missing credentials and query errors from zero visits", async () => {
  vi.stubGlobal("fetch",vi.fn().mockRejectedValue(Error()));
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","");
  expect((await growthSummary()).analytics.status).toBe("disconnected");
  vi.stubEnv("POSTHOG_PERSONAL_API_KEY","synthetic");
  expect((await growthSummary()).analytics.status).toBe("unavailable");
});
