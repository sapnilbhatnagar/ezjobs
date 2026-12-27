import { afterEach, expect, it, vi } from "vitest";
import { searchReport, searchTotals } from "./searchConsole";
import { readGoogleResults, readSearchSnapshot } from "./worldStorage";
import { generateKeyPairSync } from "node:crypto";

vi.mock("./worldStorage", () => ({ readSearchSnapshot: vi.fn(), readGoogleResults: vi.fn(async () => null), saveGoogleResults: vi.fn(async () => null) }));
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.resetAllMocks(); });

const rows = [
  { keys: ["2026-12-20"], clicks: 2, impressions: 75, position: 4 },
  { keys: ["2026-12-19"], clicks: 1, impressions: 25, position: 8 },
];
it("weights position by impressions and reports the actual dates", () => {
  expect(searchTotals(rows)).toEqual({ start: "2026-12-19", end: "2026-12-20",
    clicks: 3, impressions: 100, position: 5, ctr: 3 });
  expect(searchTotals([])).toBeNull();
  expect(() => searchTotals([{ ...rows[0], impressions: -1 }])).toThrow();
});
it("keeps the dated report separate from an empty or disconnected result", async () => {
  vi.stubEnv("GSC_SERVICE_ACCOUNT", "");
  vi.mocked(readSearchSnapshot).mockResolvedValue(null);
  const request = vi.fn();
  vi.stubGlobal("fetch", request);
  expect(await searchReport()).toMatchObject({status: "disconnected", totals: null, coverage: null});
  expect(request).not.toHaveBeenCalled();
});
it("selects the latest complete saved period without labelling an export as an API sync", async () => {
  vi.stubEnv("GSC_SERVICE_ACCOUNT", "");
  vi.stubEnv("GSC_OAUTH", "");
  const at = "2026-12-26T22:00:00Z", totals = searchTotals(rows)!;
  const coverage = { date: "2026-12-25", indexed: 20, excluded: 7 };
  const exported = { start: "2026-12-19", end: "2026-12-25", clicks: 9, impressions: 300, position: 6 };
  vi.mocked(readSearchSnapshot).mockResolvedValue({ ...coverage, performance: exported });
  for (const saved of [totals, null]) {
    vi.mocked(readGoogleResults).mockResolvedValue({ at, totals: saved });
    expect(await searchReport()).toMatchObject({ status: "disconnected", coverage, totals: { ...exported, ctr: 3 }, lastSync: null });
  }
  for (const end of [exported.end, "2026-12-26"]) {
    vi.mocked(readGoogleResults).mockResolvedValue({ at, totals: { ...totals, end } });
    expect(await searchReport()).toMatchObject({ coverage, totals: { ...totals, end }, lastSync: at });
  }
});
it("uses read-only access and falls back only on failure", async () => {
  const key = generateKeyPairSync("rsa", {modulusLength: 2048}).privateKey.export({format:"pem", type:"pkcs8"});
  vi.stubEnv("GSC_SERVICE_ACCOUNT", JSON.stringify({client_email:"reader@example.test", private_key:key}));
  const coverage = { date:"2026-12-10", indexed:4, excluded:3 };
  vi.mocked(readSearchSnapshot).mockResolvedValue({...coverage,
    performance:{start:"2026-12-01",end:"2026-12-02",clicks:1,impressions:5,position:2}});
  let result = new Response("",{status:403});
  const request = vi.fn(async (url:string, init:RequestInit) => {
    if (url === "https://oauth2.googleapis.com/token") return Response.json({access_token:"test"});
    return result;
  });
  vi.stubGlobal("fetch",request);
  expect(await searchReport()).toMatchObject({ status:"denied", coverage, totals:{ clicks:1, ctr:20 } });
  const jwt = (request.mock.calls[0][1].body as URLSearchParams).get("assertion")!;
  expect(JSON.parse(Buffer.from(jwt.split(".")[1],"base64url").toString()).scope).toBe("https://www.googleapis.com/auth/webmasters.readonly");
  expect(request.mock.calls[1][0]).toContain(encodeURIComponent("https://www.ezjobs.company/"));
  expect(JSON.parse(String(request.mock.calls[1][1].body))).toMatchObject({rowLimit:28,dimensions:["date"],dataState:"final"});
  result = Response.json({rows:[]});
  expect(await searchReport()).toMatchObject({ status:"connected", totals:null, coverage });
  result = Response.json({rows});
  expect(await searchReport()).toMatchObject({status:"connected",totals:searchTotals(rows),coverage});
  result = new Response("",{status:500});
  expect(await searchReport()).toMatchObject({status:"unavailable",totals:{clicks:1}});
});
