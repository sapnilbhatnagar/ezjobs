import { beforeEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import { serviceRpc } from "./serviceRpc";

vi.mock("./serviceRpc", () => ({ serviceRpc: vi.fn() }));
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
  rpc
    .mockRejectedValueOnce(Error("source_rpc_ezjobs_public_directory_57014"))
    .mockResolvedValueOnce(cities)
    .mockResolvedValueOnce(rows);
  const results = await Promise.all([request(), request()]);
  for (const result of results) {
    expect(result.status).toBe(200);
    expect(result.body).toContain("/job/role-1");
  }
  expect(rpc).toHaveBeenCalledTimes(3);
});

it("retains navigation on failure and never retries a permissions error", async () => {
  rpc.mockRejectedValue(Error("source_rpc_ezjobs_job_page_403"));
  const result = await request("/job/one");
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(result.status).toBe(503);
  expect(result.headers).toHaveBeenCalledWith("Cache-Control", "no-store");
  expect(result.body).toContain("/directory-app.js");
  expect(result.body).toContain('href="/job/one">Try again');
});

it("does not retry expired listings or present them as live jobs", async () => {
  rpc.mockResolvedValue(null);
  const result = await request("/job/gone");
  expect(rpc).toHaveBeenCalledTimes(1);
  expect(result.status).toBe(404);
  expect(result.body).toContain('content="noindex"');
  expect(result.body).not.toContain("JobPosting");
  expect(result.body).toContain('href="/jobs">Browse current roles');
});

it("continues beyond the old ceiling with exact timestamp and id cursors",async()=>{
  const requests:Record<string,unknown>[]=[];
  rpc.mockImplementation(async(name,args)=>{
    if(name==="ezjobs_geographies") return [{id:"berlin",label:"Berlin",country:"Germany",country_code:"DE"}];
    const offset=requests.length*8000;
    requests.push(args);
    return Array.from({length:offset?4100:8000},(_,i)=>({
      id:"r-"+(offset+i),company_id:"c-"+i,title:"Developer",team:"Engineering",workplace:"Hybrid",name:"Example",cities:["berlin"],
      published_at:new Date(Date.now()-60000).toISOString().replace(/\.\d+Z$/,".123456Z"),posted_precision:"exact",location_scope:"city",
    }));
  });
  const response=await request("/jobs/page/202");
  expect(response.status).toBe(200);
  expect(response.body).toContain("/job/r-12099");
  expect(requests[1]).toMatchObject({p_after:"r-7999",p_asof:requests[0].p_asof,p_before:expect.stringContaining(".123456Z")});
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
