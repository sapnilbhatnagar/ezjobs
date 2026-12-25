import { beforeEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { serviceRpc } from "./serviceRpc";

vi.mock("./serviceRpc", () => ({ serviceRpc: vi.fn() }));
function pack(r: import("./discovery").Entry) {
  return [r.id, r.title, r.company_id, r.name, r.team, r.workplace, r.published_at,
    r.posted_precision, r.location_scope, null, null, null, true, r.cities];
}

const rpc = vi.mocked(serviceRpc);
beforeEach(() => {
  vi.resetModules();
  rpc.mockReset();
});

async function request(path = "/jobs") {
  const { default: handler } = await import("../api/discovery");
  const res = { statusCode: 200, setHeader: vi.fn(), end: vi.fn() };
  await handler(
    { method: "GET", url: "/api/discovery?page=" + path } as IncomingMessage,
    res as unknown as ServerResponse,
  );
  return {
    status: res.statusCode,
    body: res.end.mock.calls[0][0],
    headers: res.setHeader,
  };
}

it("shares a single retry for simultaneous cold directory requests", async () => {
  const cities = [
    { id: "berlin", label: "Berlin", country: "Germany", country_code: "DE" },
  ];
  const rows = [
    {
      id: "role-1",
      company_id: "one",
      title: "Engineer",
      team: "Engineering",
      name: "Example",
      cities: ["berlin"],
      published_at: new Date().toISOString(),
      workplace: "Hybrid",
      posted_precision: "exact",
      location_scope: "city",
    },
  ];
  rpc.mockResolvedValueOnce(null)
    .mockRejectedValueOnce(Error("source_rpc_ezjobs_public_directory_57014"))
    .mockResolvedValueOnce(cities)
    .mockResolvedValueOnce(rows.map(pack));
  const results = await Promise.all([request(), request()]);
  for (const result of results) {
    expect(result.status).toBe(200);
    expect(result.body).toContain("/job/role-1");
  }
  expect(results[0].headers).toHaveBeenCalledWith("X-EzJobs-Snapshot","cold");
  expect(results[1].headers).toHaveBeenCalledWith("X-EzJobs-Snapshot","shared");
  expect((await request()).headers).toHaveBeenCalledWith("X-EzJobs-Snapshot","warm");
  expect(rpc).toHaveBeenCalledTimes(4);
});

it("retains navigation on failure and never retries a permissions error", async () => {
  rpc.mockRejectedValue(Error("source_rpc_ezjobs_job_page_403"));
  const result = await request("/job/one");
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(result.status).toBe(503);
  expect(result.headers).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(result.headers).toHaveBeenCalledWith("Retry-After", "60");
  expect(result.headers).not.toHaveBeenCalledWith("X-Robots-Tag", "noindex");
  expect(result.body).not.toMatch(/noindex|JobPosting|in a minute|class="action"/);
  expect(result.body).toContain("/directory-app.js");
  expect(result.body).toContain('rel="canonical" href="https://www.ezjobs.company/job/one"');
  expect(result.body).toContain('href="/?job=one">Open in Job List');
  expect(result.body).toContain('href="/job/one">Try again');
});

it("does not retry expired listings or present them as live jobs", async () => {
  rpc.mockResolvedValue(null);
  const result = await request("/job/gone");
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(result.status).toBe(404);
  expect(result.body).toContain('content="noindex"');
  expect(result.body).not.toMatch(/JobPosting|\?job=|class="action"/);
  expect(result.body).toContain('href="/jobs">Browse current roles');
});

it("continues beyond the old ceiling with exact timestamp and id cursors",async()=>{
  const requests:Record<string,unknown>[]=[];
  rpc.mockImplementation(async(name,args)=>{
    if(name==="ezjobs_directory_snapshot") return null;
    if(name==="ezjobs_directory_cities") return [{id:"berlin",label:"Berlin",country:"Germany",country_code:"DE"}];
    const offset=requests.length*12000;
    requests.push(args);
    return Array.from({length:offset?100:12000},(_,i)=>({
      id:"r-"+(offset+i),company_id:"c-"+i,title:"Developer",team:"Engineering",workplace:"Hybrid",name:"Example",cities:["berlin"],
      published_at:new Date(Date.now()-60000).toISOString().replace(/\.\d+Z$/,".123456Z"),posted_precision:"exact",location_scope:"city",
    })).map(pack);
  });
  const response=await request("/jobs/page/202");
  expect(response.status).toBe(200);
  expect(response.body).toContain("/job/r-12099");
  expect(requests[1]).toMatchObject({p_after:"r-11999",p_asof:requests[0].p_asof,p_before:expect.stringContaining(".123456Z")});
});

it("does not repeat a timed-out read or cache the failure", async () => {
  rpc.mockRejectedValueOnce(new DOMException("aborted", "TimeoutError"))
    .mockResolvedValueOnce(null);
  const failed = await request("/job/one");
  expect(failed.status).toBe(503);
  expect(failed.headers).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(rpc).toHaveBeenCalledTimes(1);
  expect((await request("/job/one")).status).toBe(404);
});

it("briefly serves a complete snapshot on timeout without extending expired roles or caching misses", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  try {
    const start = Date.now();
    const role = { company_id: "c", title: "Developer", team: "Engineering", workplace: "Hybrid",
      name: "Example", cities: ["berlin"], posted_precision: "exact", location_scope: "city" };
    rpc.mockResolvedValueOnce(null).mockResolvedValueOnce([
      { ...role, id: "current", published_at: new Date(start).toISOString() },
      { ...role, id: "expiring", published_at: new Date(start - 21 * 86400000 + 60000).toISOString() },
    ].map(pack)).mockResolvedValueOnce([{ id: "berlin", label: "Berlin", country: "Germany", country_code: "DE" }]);
    expect((await request()).body).toContain("/job/expiring");
    vi.setSystemTime(start + 601000);
    rpc.mockRejectedValue(new DOMException("aborted", "TimeoutError"));
    const result = await request("/jobs-sitemap.xml");
    expect(result.status).toBe(200);
    expect(result.body).toContain("/job/current");
    expect(result.body).not.toContain("/job/expiring");
    expect(result.headers).toHaveBeenCalledWith("X-EzJobs-Snapshot","fallback");
    expect(result.headers).toHaveBeenCalledWith("Cache-Control", "no-store");
    expect((await request("/jobs/unknown")).status).toBe(503);
    expect((await request()).status).toBe(200);
    expect(rpc).toHaveBeenCalledTimes(6);
    vi.setSystemTime(start + 1201000);
    expect((await request()).status).toBe(503);
  } finally {
    vi.useRealTimers();
  }
});

it("serves a published snapshot with one read and reapplies the live age cutoff", async () => {
  const row = { company_id: "example", name: "Example", title: "Designer", team: "Design",
    cities: ["berlin"], location_scope: "city", workplace: "Hybrid", posted_precision: "exact" };
  rpc.mockResolvedValueOnce({
    version: new Date().toISOString(), parts: 1,
    cities: [{ id: "berlin", label: "Berlin", country: "Germany", country_code: "DE" }],
    rows: [pack({ ...row, id: "active", published_at: new Date().toISOString() }),
      pack({ ...row, id: "expired", published_at: "2020-01-01" })],
  });
  const result = await request();
  expect(result.body).toContain("/job/active");
  expect(result.body).not.toContain("/job/expired");
  expect(rpc).toHaveBeenCalledExactlyOnceWith("ezjobs_directory_snapshot", { p_version: null, p_part: 0 }, 3000);
});

it("discards incomplete generations and reads a complete live snapshot", async () => {
  const row = pack({ company_id: "ex", name: "Example", title: "Designer", team: "Design",
    cities: ["berlin"], location_scope: "city", workplace: "Hybrid", posted_precision: "exact",
    id: "current", published_at: new Date().toISOString() });
  const cities = [{ id: "berlin", label: "Berlin", country: "Germany", country_code: "DE" }];
  const previous = { version: new Date().toISOString(), parts: 2, cities,
    rows: Array.from({ length: 12000 }, (_, i) => ["old-" + i, ...row.slice(1)]) };
  rpc.mockResolvedValueOnce(previous).mockResolvedValueOnce(null)
    .mockResolvedValueOnce([row]).mockResolvedValueOnce(cities);
  const result = await request();
  expect(result.body).toContain("/job/current");
  expect(result.body).not.toContain("/job/old-");
  expect(rpc.mock.calls[1][1]).toEqual({ p_version: previous.version, p_part: 1 });
});
