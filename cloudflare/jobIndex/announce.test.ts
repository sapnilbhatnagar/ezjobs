import { describe, expect, it } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import { announce, count, EVERY, googleDay, learned, news, newsForGoogle, tellGoogle } from "./announce.ts";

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
    expect(await announce(["/jobs"], reply(429))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 429" });
    expect(await announce(["/jobs"], reply(403))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 403" });
    expect(await announce(["/jobs"], (async () => { throw Error("offline"); }) as typeof fetch)).toEqual({ wait: 3600_000, failed: "offline" });
  });
});

describe("telling Google about job pages", () => {
  it("offers new jobs, and after every third one a job that closed", () => {
    const told = new Set(["/job/a", "/job/gone-1", "/job/gone-2"]), open = (path: string) => !path.includes("gone");
    expect(newsForGoogle(told, ["/job/a", "/job/b", "/job/c", "/job/d", "/job/e"], open)).toEqual(["/job/b", "/job/c", "/job/d", "-/job/gone-1", "/job/e", "-/job/gone-2"]);
    expect(newsForGoogle(new Set(), Array.from({ length: 900 }, (_, n) => "/job/" + n), open)).toHaveLength(200);
  });
  it("counts the day in California, where the allowance starts again", () => {
    expect(googleDay(Date.parse("2026-12-24T07:59:00Z"))).toBe("2026-12-23");
    expect(googleDay(Date.parse("2026-12-24T08:00:00Z"))).toBe("2026-12-24");
  });
  const { privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048, publicKeyEncoding: { type: "spki", format: "pem" }, privateKeyEncoding: { type: "pkcs8", format: "pem" } });
  const credentials = JSON.stringify({ client_email: "robot@example.test", private_key: privateKey });
  const google = (statuses: number[]) => { const asked: { url: string; type: string }[] = []; return { asked, send: (async (at: unknown, init?: RequestInit) => {
    if (String(at).startsWith("https://www.ezjobs.company/api/discovery?page=/job/")) return new Response("", { status: String(at).includes("open") ? 200 : 404 });
    if (String(at).includes("oauth2")) return Response.json({ access_token: "for-an-hour" });
    expect([String(at), new Headers(init!.headers).get("authorization")]).toEqual(["https://indexing.googleapis.com/v3/urlNotifications:publish", "Bearer for-an-hour"]);
    asked.push(JSON.parse(String(init!.body)));
    return new Response("{}", { status: statuses[asked.length - 1] ?? 200 });
  }) as typeof fetch }; };
  it("says which page opened and which closed, and goes on past a page Google does not take", async () => {
    const { asked, send } = google([200, 400, 200]);
    expect(await tellGoogle(["/job/a", "/job/odd", "-/job/still-open", "-/job/old"], credentials, send)).toEqual({ done: 4, wait: EVERY });
    expect(asked).toEqual([{ url: "https://www.ezjobs.company/job/a", type: "URL_UPDATED" }, { url: "https://www.ezjobs.company/job/odd", type: "URL_UPDATED" }, { url: "https://www.ezjobs.company/job/old", type: "URL_DELETED" }]);
  });
  it("stops at the daily limit or a refusal and keeps the rest for later", async () => {
    expect(await tellGoogle(["/job/a", "/job/b", "/job/c"], credentials, google([200, 429]).send)).toEqual({ done: 1, wait: 6 * 3600_000, failed: "HTTP 429" });
    expect(await tellGoogle(["/job/a"], credentials, (async () => new Response("", { status: 401 })) as typeof fetch)).toMatchObject({ done: 0, failed: "google_token_401" });
    for (const broken of ["secret-words", JSON.stringify({ client_email: "robot@example.test", private_key: "secret-words" })]) expect(await tellGoogle(["/job/a"], broken, google([]).send)).toMatchObject({ done: 0, failed: "google_key_unreadable" });
  });
});
