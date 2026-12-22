import { describe, expect, it } from "vitest";
import { announce, count, EVERY, learned, news } from "./announce.ts";

describe("telling search engines about changes", () => {
  it("announces the largest lists, then new pages in order of use, then closed ones", () => {
    const known = new Set(["/jobs", "/jobs/remote", "/job/old"]), now = ["/job/free", "/jobs", "/jobs/remote", "/jobs/salaries", "/job/preview"];
    expect(news(known, now, ["/jobs/remote", "/jobs/gone"])).toEqual(["/jobs/remote", "/job/free", "/jobs/salaries", "/job/preview", "-/job/old"]);
    expect(news(new Set(now), now)).toEqual([]);
  });
  it("remembers only what was delivered, so an interrupted queue continues after the next index", () => {
    const told = ["/jobs", "/job/old"], queue = ["/job/a", "-/job/old", "/job/b"], known = learned(told, queue, 2);
    expect([...known]).toEqual(["/jobs", "/job/a"]);
    expect(news(known, ["/job/a", "/job/b", "/jobs"])).toEqual(["/job/b"]);
  });
  it("counts each day on its own and keeps yesterday's total for the daily report", () => {
    const first = count({ day: "", today: 0, yesterday: 0 }, "2026-12-22", 60);
    expect(count(first, "2026-12-22", 60)).toEqual({ day: "2026-12-22", today: 120, yesterday: 0 });
    expect(count(first, "2026-12-23", 0)).toEqual({ day: "2026-12-23", today: 0, yesterday: 60 });
    expect(count(first, "2026-12-25", 0)).toEqual({ day: "2026-12-25", today: 0, yesterday: 0 });
  });
  it("sends full addresses of this site once, and slows down when asked", async () => {
    let body: { host: string; urlList: string[] } | undefined;
    const reply = (status: number) => (async (_: unknown, init?: RequestInit) => { body = JSON.parse(String(init!.body)); return new Response(null, { status }); }) as typeof fetch;
    expect(await announce(["/jobs/remote", "-/job/old"], reply(202))).toEqual({ wait: EVERY });
    expect(body).toMatchObject({ host: "www.ezjobs.company", urlList: ["https://www.ezjobs.company/jobs/remote", "https://www.ezjobs.company/job/old"] });
    expect(await announce(["/jobs"], reply(429))).toEqual({ wait: 3600_000, failed: "HTTP 429" });
    expect(await announce(["/jobs"], reply(403))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 403" });
    expect(await announce(["/jobs"], (async () => { throw Error("offline"); }) as typeof fetch)).toEqual({ wait: 3600_000, failed: "offline" });
  });
});
