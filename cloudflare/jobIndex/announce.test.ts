import { describe, expect, it, vi } from "vitest";
import { generateKeyPairSync } from "node:crypto";
import { guidePaths } from "../../shared/analytics.ts";
import { resultPages, resultRevision } from "../../shared/searchPilot.ts";
import { announce, bingAnswerDates, bingDays, BING_WAIT, count, dailyLists, EVERY, INDEX_INTERVAL, googleDay, learned, listsForBing, news, newsForGoogle, NOTICE_TO, tellBing, tellGoogle } from "./announce.ts";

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
  it("retains only undelivered daily reminders during a same-day rebuild", () => {
    const live = ["/jobs/tech", "/jobs/remote", "/jobs/france"], closed = "/jobs/spain", known = new Set([live[0], live[1], closed]);
    const ix = { pages: new Map(live.map((path) => [path, [30, 5, 1]])) } as never;
    const previous = [live[0], closed, live[1], live[2]], state = { listed: "2026-12-20", sent: 1, daily: 3 };
    const daily = dailyLists(ix, known, state.listed, previous, state);
    expect(news(known, live, daily.paths)).toEqual([live[1], live[2], "-" + closed]);
    expect(dailyLists(ix, known, state.listed, previous, { ...state, sent: 3 }).paths).toEqual([]);
    expect(dailyLists(ix, known, "2026-12-21", previous, state).paths).toEqual([live[1], live[0]]);
  });
  it("skips unchanged lists across days and only drops a pending notice once delivered", () => {
    const paths = ["/jobs/tech", "/jobs/remote", "/jobs/germany", "/jobs/france", "/jobs/spain"];
    const pages = new Map(paths.map(path => [path, [30, 5, 1]])), ix = { pages } as never, known = new Set(paths);
    const first = dailyLists(ix, known, "2026-12-24", [], null);
    const sent = { listed: "2026-12-24", sent: 5, daily: 5, dailyStats: first.stats };
    expect(first.paths).toEqual(paths);
    expect(dailyLists(ix, known, "2026-12-25", paths, sent).paths).toEqual([]);
    expect(dailyLists(ix, known, "2026-12-25", paths, { ...sent, sent: 4 }).paths).toEqual([paths[4]]);
    pages.set(paths[0], [31, 5, 1]);
    pages.set(paths[1], [30, 6, 1]);
    pages.set(paths[2], [30, 5, 2]);
    expect(dailyLists(ix, known, "2026-12-25", paths, sent).paths).toEqual(paths.slice(0, 3));
  });
  it("counts each day on its own and keeps yesterday's total for the daily report", () => {
    const first = count({ day: "", today: 0, yesterday: 0 }, "2026-12-22", 60);
    expect(count(first, "2026-12-22", 60)).toEqual({ day: "2026-12-22", today: 120, yesterday: 0 });
    expect(count(first, "2026-12-23", 0)).toEqual({ day: "2026-12-23", today: 0, yesterday: 60 });
    expect(count(first, "2026-12-25", 0)).toEqual({ day: "2026-12-25", today: 0, yesterday: 0 });
  });
  it("sends full addresses of this site once, and slows down when asked", async () => {
    const sent: URL[] = [];
    const reply = (status: number) => (async (input: URL | string, init?: RequestInit) => {
      expect(init?.method).toBe("GET");
      expect(init?.body).toBeUndefined();
      sent.push(new URL(input));
      return new Response(null, { status });
    }) as typeof fetch;
    expect(await announce("/jobs/remote", reply(202))).toEqual({ wait: INDEX_INTERVAL });
    expect(await announce("-/job/old", reply(200))).toEqual({ wait: INDEX_INTERVAL });
    expect(sent.map(url => url.searchParams.getAll("url"))).toEqual([["https://www.ezjobs.company/jobs/remote"], ["https://www.ezjobs.company/job/old"]]);
    for (const { searchParams } of sent) {
      expect(searchParams.get("key")).toMatch(/^[a-f0-9]{32}$/);
      expect(searchParams.get("keyLocation")).toBe("https://www.ezjobs.company/" + searchParams.get("key") + ".txt");
    }
    expect(await announce("/jobs", reply(429))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 429" });
    expect(await announce("/jobs", (async () => new Response(null, { status: 429, headers: { "Retry-After": "86400" } })) as typeof fetch)).toEqual({ wait: 86400_000, failed: "HTTP 429" });
    expect(await announce("/jobs", reply(403))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 403" });
    expect(await announce("/jobs", (async () => { throw Error("offline"); }) as typeof fetch)).toEqual({ wait: 3600_000, failed: "Request failed" });
  });
});

describe("one engine refusing a notice", () => {
  it("respects an HTTP-date pause from IndexNow and Bing without shortening existing pauses", async () => {
    const now = Date.parse("2026-12-25T10:00:00Z");
    const clock = vi.spyOn(Date, "now").mockReturnValue(now);
    try {
      const reply = (value: string) => (async () => new Response("", { status: 429, headers: { "Retry-After": value } })) as typeof fetch;
      const later = new Date(now + 12 * 3600_000).toUTCString();
      expect(await announce("/jobs", reply(later))).toEqual({ wait: 12 * 3600_000, failed: "HTTP 429" });
      expect(await tellBing(["/jobs"], "key", reply(later))).toEqual({ done: 0, wait: 12 * 3600_000, failed: "HTTP 429" });
      for (const value of [new Date(now - 3600_000).toUTCString(), "later", "0", "10", "9000000000000"]) {
        expect((await announce("/jobs", reply(value))).wait).toBe(6 * 3600_000);
      }
    } finally { clock.mockRestore(); }
  });
  it("asks the next one, and stops at the first that takes it", async () => {
    const asked: string[] = [], reply = (...statuses: number[]) => (async (to: unknown) => { asked.push(String(to).split("?")[0]); return new Response(null, { status: statuses[asked.length - 1] }); }) as typeof fetch;
    expect(await announce("/jobs", reply(202))).toEqual({ wait: INDEX_INTERVAL });
    expect(asked).toEqual(NOTICE_TO.slice(0, 1));
    asked.length = 0;
    expect(await announce("/jobs", reply(503, 200))).toEqual({ wait: INDEX_INTERVAL });
    expect(asked).toEqual(NOTICE_TO);
    asked.length = 0;
    expect(await announce("/jobs", reply(429, 200))).toEqual({ wait: 6 * 3600_000, failed: "HTTP 429" });
    expect(asked).toEqual(NOTICE_TO.slice(0, 1));
    expect(INDEX_INTERVAL).toBe(4 * 60_000);
  });
});

describe("giving Bing lists directly", () => {
  const answers = ["/auto-apply", "/guides", ...guidePaths.slice().reverse(), "/map", "/about", "/pricing"];
  const dates = Object.fromEntries(["/", ...answers].map((path) => [path, "2026-10-24"]));
  const bing = (daily: number, monthly: number, status = 200) => { const sent: string[][] = []; return { sent, send: (async (at: unknown, init?: RequestInit) => {
    if (String(at).includes("GetUrlSubmissionQuota")) return Response.json({ d: { DailyQuota: daily, MonthlyQuota: monthly } });
    expect(String(at)).toBe("https://ssl.bing.com/webmaster/api.svc/json/SubmitUrlBatch?apikey=secret");
    const body = JSON.parse(String(init!.body)); expect(body.siteUrl).toBe("https://www.ezjobs.company/"); sent.push(body.urlList);
    return Response.json({ d: null }, { status });
  }) as typeof fetch }; };
  const paths = Array.from({ length: 300 }, (_, n) => "/jobs/" + n);
  it("gives Bing up to eight previously unseen answer pages after home, newest guides first", async () => {
    const ix = { pages: new Map([["/jobs/tech", [25, 1, 1]]]) } as never;
    const next = (told: Set<string>) => listsForBing(ix, told, dates, dates);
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
  it("takes each kind of question in turn, linked lists then technology, and leaves out what Bing has", () => {
    const pages = new Map(Object.entries({ "/jobs/spain": 900, "/jobs/tech": 500, "/jobs/visa-sponsorship": 40, "/jobs/visa-sponsorship/tech": 20, "/jobs/remote": 300, "/jobs/germany/english-speaking": 30, "/jobs/internships": 10, "/jobs/company/acme": 999, "/jobs/france": 800 }).map(([path, size]) => [path, [size, 1, 1]]));
    expect(listsForBing({ pages } as never, new Set(["/jobs/france"]), dates, {})[0]).toBe("/");
    expect(listsForBing({ pages } as never, new Set(["/", "/jobs/france", ...answers]), dates, dates)).toEqual(["/jobs/visa-sponsorship", "/jobs/germany/english-speaking", "/jobs/remote", "/jobs/internships", "/jobs/tech", "/jobs/visa-sponsorship/tech", "/jobs/spain"]);
  });
  it("sends each published revision once, including employers, without displacing changed guides", () => {
    const [employer, missing, role] = resultPages, guide = answers[0];
    expect(new Set(resultPages).size).toBe(resultPages.length);
    expect(resultPages.every(path => /^\/jobs\/[a-z0-9/-]+$/.test(path) && !path.includes("/page/"))).toBe(true);
    const ix = { pages: new Map([role, "/jobs/tech", "/jobs/company/other", employer].map(path => [path, [100, 10, 1]])) } as never;
    const told = new Set(["/", ...answers, role]), old = { ...dates, [guide]: "2026-09-01" };
    const queue = listsForBing(ix, told, dates, old);
    expect(queue).toEqual([guide, employer, role, "/jobs/tech"]);
    expect(queue).not.toContain(missing);
    told.add(employer);
    const partial = { ...dates, [employer]: resultRevision };
    expect(listsForBing(ix, told, null, partial)).toEqual([role, "/jobs/tech"]);
    expect(listsForBing(ix, told, dates, { ...partial, [role]: resultRevision })).toEqual(["/jobs/tech"]);
  });
  it("shares the same Bing allowance with eligible research and skips downloads and accepted pages", async () => {
    const guide = "/jobs/remote/worldwide", study = "/jobs/statistics/english-speaking-jobs", week = "/jobs/hiring-report/2026-12-14";
    const ix = { pages: new Map([["/jobs/remote/france", [800, 50, 1]], [guide, [34, 8, 1]]]) } as never;
    const told = new Set(["/", ...answers, "/jobs/statistics"]);
    const next = () => listsForBing(ix, told, dates, dates, ["/jobs/statistics", study, study + "/csv", study, week, guide, "/admin"]);
    expect(next()).toEqual([guide, study, "/jobs/remote/france", week]);
    const quota = bing(2, 50);
    const { done } = await tellBing(next(), "secret", quota.send);
    expect(done).toBe(2);
    expect(quota.sent).toEqual([[guide, study].map(path => "https://www.ezjobs.company" + path)]);
    for (const path of next().slice(0, done)) told.add(path);
    expect(next()).toEqual(["/jobs/remote/france", week]);
  });
  it("reads only allowlisted published dates, refusing broken or incomplete sitemaps", async () => {
    const url = "https://www.ezjobs.company", rows = ["/", ...answers].map(path => `<url><loc>${url + path}</loc><lastmod>2026-10-24</lastmod></url>`);
    const read = (xml: string) => bingAnswerDates((async (at: unknown, init?: RequestInit) => {
      expect([at, init?.redirect, init?.headers]).toEqual([url + "/sitemap.xml", "manual", undefined]);
      return new Response(xml);
    }) as typeof fetch);
    const whole = "<urlset>" + rows.join("\n") + '<url><loc>https://elsewhere.test/guides</loc><lastmod>2026-10-26</lastmod></url></urlset>';
    expect(await read(whole)).toEqual(dates);
    const redirected = new Response(whole, { status: 302, headers: { Location: url + "/other.xml" } });
    expect(await bingAnswerDates(async () => redirected)).toBeNull();
    for (const invalid of [whole.slice(0, -10), whole.replace(rows[0], ""), whole.replace(url, "https://example.org"), whole.replace(rows[1], rows[0]), whole.replace("2026-10-24", "2026-02-31"), whole.replace("2026-10-24", "2999-10-24")])
      expect(await read(invalid)).toBeNull();
    expect(await bingAnswerDates((async () => { throw Error("offline"); }) as typeof fetch)).toBeNull();
  });
  it("prioritises only newer guide revisions and keeps sending job lists during sitemap outages", () => {
    const ix = { pages: new Map([["/jobs/tech", [25, 1, 1]]]) } as never;
    const told = new Set(["/", ...answers]), first = answers[2], second = answers[9];
    const updates = { ...dates, [first]: "2026-11-01", [second]: "2026-12-01", [answers[4]]: "2026-09-01" };
    expect(listsForBing(ix, told, updates, dates)).toEqual([second, first, "/jobs/tech"]);
    expect(listsForBing(ix, told, null, dates)).toEqual(["/jobs/tech"]);
    expect(listsForBing(ix, told, updates, { ...dates, [second]: updates[second] })).toEqual([first, "/jobs/tech"]);
  });
  it("renews only dated product pages, remembering home once after migration", () => {
    const ix = { pages: new Map() } as never, told = new Set(["/", ...answers]);
    const earlier = { ...dates };
    delete earlier["/"];
    expect(listsForBing(ix, told, null, earlier)).toEqual([]);
    expect(listsForBing(ix, told, dates, earlier)).toEqual(["/"]);
    const latest = { ...dates, "/": "2026-11-02", "/map": "2026-11-01", "/login": "2026-11-03" };
    expect(listsForBing(ix, told, latest, dates)).toEqual(["/", "/map"]);
    expect(listsForBing(ix, told, latest, latest)).toEqual([]);
  });
  it("never treats missing quota or errors inside a 200 response as acceptance", async () => {
    const good = { d: { DailyQuota: 100, MonthlyQuota: 100 } };
    for (const [quota, reply] of [[{ ErrorCode: 3 }, {}], [{ d: { DailyQuota: null, MonthlyQuota: 100 } }, {}], [good, { ErrorCode: 5 }], [good, { d: null, ErrorCode: 4 }]]) {
      const answer = await tellBing(paths, "secret", (async (url: unknown) => Response.json(String(url).includes("Quota") ? quota : reply)) as typeof fetch);
      expect(answer).toMatchObject({ done: 0, wait: BING_WAIT, failed: expect.stringMatching(/^Invalid Bing/) });
    }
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
