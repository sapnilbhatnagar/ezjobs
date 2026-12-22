import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { createHash, randomBytes } from "node:crypto";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/admin";
import { googleScope } from "./searchOAuth";
import { searchReport } from "./searchConsole";
import { userRpc } from "./session";
import { serviceRpc } from "./serviceRpc";
import { readGoogleGrant, saveGoogleGrant } from "./worldStorage";

vi.mock("./session", () => ({
  sessionUser: async () => ({ id: "admin", authorization: "Bearer test" }),
  userRpc: vi.fn(async () => true), sameOrigin: () => true,
}));
vi.mock("./serviceRpc", () => ({serviceRpc: vi.fn(async () => ["admin"])}));
vi.mock("./worldStorage", () => ({
  readGoogleGrant: vi.fn(), saveGoogleGrant: vi.fn(async () => null),
  readSearchSnapshot: vi.fn(async () => null), saveGoogleResults: vi.fn(async () => null),
  readGoogleResults: vi.fn(async () => ({at:"2026-12-16T11:00:00Z",
    totals:{start:"2026-12-16",end:"2026-12-16",clicks:1,impressions:20,ctr:5,position:1}})),
  redditCheck: vi.fn(),
}));
const origin = "https://www.ezjobs.company";
const host = "www.ezjobs.company";
beforeEach(() => {
  vi.stubEnv("GSC_OAUTH",JSON.stringify({ client_id:"test-client",client_secret:"test-secret",key:randomBytes(32).toString("base64url") }));
  vi.stubGlobal("fetch",vi.fn());
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); });

async function request(method: string, view: string, cookie = "", from = origin) {
  const headers = new Map<string,string>();
  const res = { statusCode:0, setHeader:(key:string,value:string) => headers.set(key,value), end:vi.fn() };
  await handler({method, url:"/api/admin?view="+view,headers:{host,origin:from,cookie}} as IncomingMessage,
    res as unknown as ServerResponse);
  return {status:res.statusCode, headers, body:res.end.mock.calls[0]?.[0]};
}
async function start() {
  const response = await request("POST","google-connect");
  expect(response.status).toBe(200);
  const cookie = response.headers.get("Set-Cookie")!;
  expect(cookie).toContain("Secure; HttpOnly; SameSite=Lax");
  const url = new URL(JSON.parse(response.body).url);
  expect(url.origin).toBe("https://accounts.google.com");
  expect(url.searchParams.get("scope")).toBe(googleScope);
  expect(url.searchParams.get("redirect_uri")).toBe(origin+"/api/admin?view=google-return");
  expect(url.searchParams.get("access_type")).toBe("offline");
  expect(url.href).not.toContain("test-secret");
  return {cookie:cookie.split(";")[0],state:url.searchParams.get("state"),challenge:url.searchParams.get("code_challenge")};
}
it("requires a confirmed admin and a same-site POST", async () => {
  vi.mocked(userRpc).mockResolvedValueOnce(false);
  expect((await request("POST","google-connect")).status).toBe(403);
  expect((await request("GET","google-connect")).status).toBe(405);
  expect((await request("POST","google-connect","","https://example.net")).headers.has("Set-Cookie")).toBe(false);
});
it("rejects invalid state, missing cookies, cancelled flows and removed staff before exchange", async () => {
  const {cookie,state} = await start();
  const view = "google-return&code=test&state="+state;
  for (const [path,session] of [[view,""],[view+"bad",cookie],["google-return&error=access_denied&state="+state,cookie]]) {
    const result = await request("GET",path,session);
    expect(result.status).toBe(303);
    expect(result.headers.get("Location")).toMatch(/searchConnection=(failed|cancelled)#google$/);
  }
  vi.mocked(serviceRpc).mockResolvedValueOnce([]);
  expect((await request("GET",view,cookie)).headers.get("Location")).toContain("failed");
  expect(fetch).not.toHaveBeenCalled();
  expect(saveGoogleGrant).not.toHaveBeenCalled();
});
it("does not replace the grant for a different property or broader scope", async () => {
  for (const scope of [googleScope,googleScope+" extra"]) {
    const {cookie,state} = await start();
    vi.mocked(fetch).mockResolvedValueOnce(Response.json({access_token:"access",refresh_token:"refresh",scope}));
    if (scope===googleScope) vi.mocked(fetch).mockResolvedValueOnce(new Response("",{status:403}));
    const response=await request("GET","google-return&code=test&state="+state,cookie);
    expect(response.headers.get("Location")).toContain(scope===googleScope?"denied":"failed");
  }
  expect(saveGoogleGrant).not.toHaveBeenCalled();
});
it("verifies the property, seals the grant, refreshes it and preserves the last successful report if revoked", async () => {
  const {cookie,state,challenge} = await start();
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({access_token:"access",refresh_token:"refresh-value",scope:googleScope}))
    .mockResolvedValueOnce(Response.json({rows:[]}));
  const response=await request("GET","google-return&code=test&state="+state,cookie);
  expect(response.headers.get("Location")).toBe(origin+"/admin?searchConnection=connected#google");
  expect(response.headers.get("Set-Cookie")).toContain("Max-Age=0");
  const verifier = (vi.mocked(fetch).mock.calls[0][1]?.body as URLSearchParams).get("code_verifier")!;
  expect(createHash("sha256").update(verifier).digest("base64url")).toBe(challenge);
  const sealed = vi.mocked(saveGoogleGrant).mock.calls[0][0];
  expect(sealed).not.toContain("refresh-value");
  vi.mocked(readGoogleGrant).mockResolvedValue(sealed);
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({access_token:"new-access"}))
    .mockResolvedValueOnce(Response.json({rows:[{keys:["2026-12-20"],clicks:2,impressions:50,position:5}]}));
  const report=await searchReport();
  expect(report).toMatchObject({status:"connected",totals:{clicks:2},canConnect:true,lastSync:expect.any(String)});
  expect(JSON.stringify(report)).not.toContain("refresh-value");
  expect((vi.mocked(fetch).mock.calls[2][1]?.body as URLSearchParams).get("refresh_token")).toBe("refresh-value");
  vi.mocked(fetch).mockResolvedValueOnce(Response.json({error:"invalid_grant"},{status:400}));
  expect(await searchReport()).toMatchObject({status:"expired",totals:{clicks:1},lastSync:"2026-12-16T11:00:00Z"});
});
