import { describe, expect, it, vi } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import { guidePaths } from "../../shared/analytics.ts";
import { announce, bingDays, BING_WAIT, count, EVERY, googleDay, learned, listsForBing, news, newsForGoogle, NOTICE_TO, tellBing, tellGoogle } from "./announce.ts";

describe("telling search engines about changes", () => {
  it("announces the largest lists, then new pages in order of use with a closed one after every third", () => {
    const known = new Set(["/jobs", "/jobs/remote", "/job/old"]), now = ["/job/free", "/jobs", "/jobs/remote", "/jobs/salaries", "/job/preview"];
    expect(news(known, now, ["/jobs/remote", "/jobs/gone"])).toEqual(["/jobs/remote", "/job/free", "/jobs/salaries", "/job/preview", "-/job/old"]);
    expect(news(new Set(now), now)).toEqual([]);
    expect(news(new Set(["/x", "/y", "/z"]), ["/a", "/b", "/c", "/d"])).toEqual(["/a", "/b", "/c", "-/x", "/d", "-/y", "-/z"]);
    expect(news(new Set(["/x"]), ["/a", "/b", "/c", "/d", "/e", "/f", "/g"])).toEqual(["/a", "/b", "/c", "-/x", "/d", "/e", "/f", "/g"]);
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
    expect(await announce(["/jobs"], (async () => new Response(null, { status: 429, headers: { "Retry-After": "86400" } })) as typeof fetch)).toEqual({ wait: 86400_000, failed: "HTTP 429" });
    expect(await announce(["/jobs"], reply(403))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 403" });
    expect(await announce(["/jobs"], (async () => { throw Error("offline"); }) as typeof fetch)).toEqual({ wait: 3600_000, failed: "offline" });
  });
});

describe("one engine refusing a notice", () => {
  it("respects an HTTP-date pause from IndexNow and Bing without shortening existing pauses", async () => {
    const now = Date.parse("2026-12-25T10:00:00Z");
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      const reply = (value: string) => (async () => new Response("", { status: 429, headers: { "Retry-After": value } })) as typeof fetch;
      const later = new Date(now + 12 * 3600_000).toUTCString();
      expect(await announce(["/jobs"], reply(later))).toEqual({ wait: 12 * 3600_000, failed: "HTTP 429" });
      expect(await tellBing(["/jobs"], "key", reply(later))).toEqual({ done: 0, wait: 12 * 3600_000, failed: "HTTP 429" });
      for (const value of [new Date(now - 3600_000).toUTCString(), "later", "0", "10"]) {
        expect((await announce(["/jobs"], reply(value))).wait).toBe(6 * 3600_000);
      }
    } finally { clock.mockRestore(); }
  });
  it("asks the next one, and stops at the first that takes it", async () => {
    const asked: string[] = [], reply = (...statuses: number[]) => (async (to: unknown) => { asked.push(String(to)); return new Response(null, { status: statuses[asked.length - 1] }); }) as typeof fetch;
    expect(await announce(["/jobs"], reply(202))).toEqual({ wait: EVERY });
    expect(asked).toEqual(NOTICE_TO.slice(0, 1));
    asked.length = 0;
    expect(await announce(["/jobs"], reply(429, 200))).toEqual({ wait: EVERY });
    expect(asked).toEqual(NOTICE_TO);
  });
});

describe("giving Bing lists directly", () => {
  const bing = (daily: number, monthly: number, status = 200) => { const sent: string[][] = []; return { sent, send: (async (at: unknown, init?: RequestInit) => {
    if (String(at).includes("GetUrlSubmissionQuota")) return Response.json({ d: { DailyQuota: daily, MonthlyQuota: monthly } });
    expect(String(at)).toBe("https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlBatch?apikey=secret");
    const body = JSON.parse(String(init!.body)); expect(body.siteUrl).toBe("https://www.ezjobs.company/"); sent.push(body.urlList);
    return new Response("{}", { status });
  }) as typeof fetch }; };
  const paths = Array.from({ length: 300 }, (_, n) => "/jobs/" + n);
  it("gives Bing up to eight previously unseen answer pages after home, newest guides first", async () => {
    const ix = { pages: new Map([["/jobs/tech", [25, 1, 1]]]) } as never;
    const next = (told: Set<string>) => listsForBing(ix, told, () => true);
    const answers = ["/auto-apply", "/guides", ...guidePaths.slice().reverse()];
    const first = next(new Set());
    expect(first).toEqual(["/", ...answers.slice(0, 8), "/jobs/tech"]);
    // A short quota leaves the unsubmitted part of the batch eligible.
    const { done } = await tellBing(first, "secret", bing(4, 100).send);
    const told = new Set(first.slice(0, done));
    expect(next(told)).toEqual([...answers.slice(3, 11), "/jobs/tech"]);
    for (let n = 3; n < answers.length; n += 8) {
      const batch = next(told);
      expect(batch.filter(path => !path.startsWith("/jobs/"))).toEqual(answers.slice(n, n + 8));
      for (const path of batch) told.add(path);
    }
    expect(next(told)).toEqual([]);
  });
  it("takes each kind of question in turn, technology first, and leaves out what Bing has", () => {
    const pages = new Map(Object.entries({ "/jobs/spain": 900, "/jobs/tech": 500, "/jobs/visa-sponsorship": 40, "/jobs/visa-sponsorship/tech": 20, "/jobs/remote": 300, "/jobs/germany/english-speaking": 30, "/jobs/internships": 10, "/jobs/company/acme": 999, "/jobs/france": 800 }).map(([path, size]) => [path, [size, 1, 1]]));
    expect(listsForBing({ pages } as never, new Set(["/jobs/france"]), (path) => path.endsWith("/tech"))[0]).toBe("/");
    expect(listsForBing({ pages } as never, new Set(["/", "/jobs/france", "/auto-apply", "/guides", ...guidePaths]), (path) => path.endsWith("/tech"))).toEqual(["/jobs/visa-sponsorship/tech", "/jobs/germany/english-speaking", "/jobs/remote", "/jobs/internships", "/jobs/tech", "/jobs/visa-sponsorship", "/jobs/spain"]);
  });
  it("sends no more than Bing still takes today and this month", async () => {
    for (const [daily, monthly, done] of [[100, 700, 100], [100, 40, 40], [5000, 9000, 100], [0, 700, 0], [100, 0, 0]]) {
      const { sent, send } = bing(daily, monthly);
      expect(await tellBing(paths, "secret", send)).toEqual({ done, wait: BING_WAIT });
      expect(sent.flat()).toEqual(paths.slice(0, done).map((path) => "https://www.ezjobs.company" + path));
    }
  });
  it("counts nothing after a refusal and never repeats the key", async () => {
    expect(await tellBing(paths, "secret", bing(100, 700, 400).send)).toEqual({ done: 0, wait: BING_WAIT, failed: "HTTP 400" });
    expect(await tellBing(paths, "secret", (async (at: unknown) => { throw Error("Failed at " + at); }) as typeof fetch)).toEqual({ done: 0, wait: BING_WAIT, failed: "Bing could not be reached" });
  });
});

describe("reading Bing's own figures", () => {
  const at = (day: string) => `/Date(${Date.parse(day + "T08:00:00Z")}-0800)/`;
  it("joins what Bing holds with what it showed, day by day", async () => {
    const send = (async (url: unknown) => Response.json({ d: String(url).includes("GetCrawlStats") ? [{ Date: at("2026-12-23"), InIndex: 59, CrawledPages: 31, InLinks: 1 }, { Date: at("2026-12-22"), InIndex: 58, CrawledPages: 21, InLinks: 1 }] : [{ Date: at("2026-12-22"), Impressions: 4, Clicks: 1 }] })) as typeof fetch;
    expect(await bingDays("secret", send)).toEqual([{ date: "2026-12-22", held: 58, opened: 21, links: 1, shown: 4, clicks: 1 }, { date: "2026-12-23", held: 59, opened: 31, links: 1 }]);
  });
  it("gives nothing after a refusal or an answer it cannot read", async () => {
    for (const send of [async () => new Response("", { status: 500 }), async () => Response.json({ ErrorCode: 3 }), async () => { throw Error("secret"); }]) expect(await bingDays("secret", send as typeof fetch)).toBeNull();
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
