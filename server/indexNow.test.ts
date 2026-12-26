import { afterEach, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/admin";
import { blockedForSearch, batchLimit, directoryChanges, notifyIndexNow } from "./indexNow";
import { userRpc } from "./session";
import { studyPath } from "../shared/workPatterns";

const site = "https://www.ezjobs.company";
vi.mock("./session", () => ({
  sameOrigin: () => true,
  sessionUser: async () => ({ authorization: "Bearer synthetic" }),
  userRpc: vi.fn(),
}));
afterEach(() => { vi.unstubAllGlobals(); vi.clearAllMocks(); });

async function request(path: string, admin = true, method = "POST") {
  vi.mocked(userRpc).mockResolvedValue(admin);
  const res = { statusCode: 0, end: vi.fn(), setHeader: vi.fn() };
  await handler({ method, url: "/api/admin?view=indexnow", headers: { "content-type": "application/json" },
    body: { path } } as unknown as IncomingMessage, res as unknown as ServerResponse);
  return res;
}

it("requires a verified admin POST and rejects arbitrary links before fetching", async () => {
  const read = vi.fn();
  vi.stubGlobal("fetch", read);
  expect((await request(studyPath, false)).statusCode).toBe(403);
  expect((await request(studyPath, true, "GET")).statusCode).toBe(405);
  for (const path of ["/admin", "/?q=secret", "//example.org", "/guides/invented", "/job/unknown"])
    expect((await request(path)).statusCode).toBe(400);
  expect(read).not.toHaveBeenCalled();
});

it.each(["valid", "noindex", "canonical", "ownership", "rate limit"])("checks the actual public page and key before notification · %s", async mode => {
  const read = vi.fn(async (url: string, init: RequestInit) => {
    expect(init.redirect).toBe("error");
    if (url === site + studyPath) return new Response(`<h1>Study</h1><link rel="canonical" href="${site + (mode === "canonical" ? "/" : studyPath)}">`,
      { headers: mode === "noindex" ? { "x-robots-tag": "noindex" } : {} });
    if (url.endsWith(".txt")) return new Response(mode === "ownership" ? "invalid" : url.slice(site.length + 1, -4));
    expect(url).toBe("https://api.indexnow.org/indexnow");
    expect(JSON.parse(String(init.body)).urlList).toEqual([site + studyPath]);
    return new Response("", { status: mode === "rate limit" ? 429 : 202 });
  });
  vi.stubGlobal("fetch", read);
  const res = await request(studyPath);
  expect(res.statusCode).toBe(mode === "valid" ? 200 : 503);
  if (mode === "valid") expect(JSON.parse(res.end.mock.calls[0][0])).toEqual({ status: 202 });
  expect(read).toHaveBeenCalledTimes(["valid", "rate limit"].includes(mode) ? 3 : 2);
});

it("validates the full delta before splitting and retains the mass removal guard", async () => {
  const hub = site + "/jobs";
  const urls = [hub, ...Array.from({ length: batchLimit + 2 }, (_, n) => site + "/job/" + n)];
  const { added, removed } = directoryChanges([hub], urls);
  expect(added.length).toBe(10002);
  expect(removed).toEqual([]);
  expect(() => directoryChanges(urls, urls.slice(0, 6000))).toThrow("20%");
  expect(() => directoryChanges([], [...urls, "https://example.org/job/1"])).toThrow();
  expect(() => directoryChanges([], [...urls, hub])).toThrow();
  await expect(notifyIndexNow(added)).rejects.toThrow("Invalid URL batch");
});

it("checks named crawler rules irrespective of attribute order and ignores ordinary copy", () => {
  expect(blockedForSearch('<meta name="description" content="None of these jobs require a CV">')).toBe(false);
  expect(blockedForSearch('<meta name="robots" content="index,follow">')).toBe(false);
  expect(blockedForSearch('<meta name="robots" content="max-snippet:-1, max-image-preview:large">')).toBe(false);
  expect(blockedForSearch('<meta name="GPTBot" content="noindex">')).toBe(false);
  for (const tag of [
    '<meta name="robots" content="none">',
    "<META CONTENT='nofollow, NOINDEX' NAME='bingbot'>",
    "<meta name=googlebot content=nosnippet>",
    '<meta name="googlebot" content="index, max-snippet: 0">',
    '<meta name="OAI-SearchBot" content="noindex">',
    '<meta content="nosnippet" name="ChatGPT-User">',
  ]) expect(blockedForSearch(tag)).toBe(true);
});
