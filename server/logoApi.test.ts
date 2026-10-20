import { afterEach, describe, expect, it, vi } from "vitest";
import type { IncomingMessage, ServerResponse } from "node:http";
import handler from "../api/logo";
import { logoDomain } from "./logo";
afterEach(() => vi.unstubAllGlobals());
async function call(url: string) {
  const headers = new Map<string, string>();
  const res = {
    statusCode: 200,
    body: undefined as unknown,
    setHeader(k: string, v: string) {
      headers.set(k.toLowerCase(), v);
    },
    end(body: unknown) {
      this.body = body;
    },
  };
  await handler({ method: "GET", url, headers: {} } as IncomingMessage, res as unknown as ServerResponse);
  return { ...res, headers };
}
const PNG = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13];
const png = (bytes = 64) => new Response(new Uint8Array([...PNG, ...new Array(bytes).fill(0)]), { status: 200, headers: { "content-type": "binary/octet-stream" } });
describe("company logos (real marks instead of letters)", () => {
  it("reads a bare registrable host from a company website and refuses anything else", () => {
    expect(logoDomain("https://www.Monzo.com/careers")).toBe("monzo.com");
    expect(logoDomain("tomoro.ai")).toBe("tomoro.ai");
    for (const bad of ["", "javascript:alert(1)", "http://127.0.0.1", "https://localhost", "https://a b.com", "https://[::1]/"]) expect(logoDomain(bad)).toBeNull();
  });
  it("serves the first upstream image with a long shared cache", async () => {
    const fetch = vi.fn(async (_url: string) => png());
    vi.stubGlobal("fetch", fetch);
    const res = await call("/api/logo?domain=monzo.com");
    expect(res.statusCode).toBe(200);
    expect(res.headers.get("content-type")).toBe("image/png");
    expect(res.headers.get("cache-control")).toMatch(/s-maxage=\d{6,}/);
    expect(String(fetch.mock.calls[0]![0])).toContain("monzo.com");
  });
  it("falls back to the second source, then answers 404 so the card shows the initial", async () => {
    const fetch = vi.fn(async (url: string) => (url.includes("google") ? new Response("", { status: 404 }) : png()));
    vi.stubGlobal("fetch", fetch);
    expect((await call("/api/logo?domain=tomoro.ai")).statusCode).toBe(200);
    vi.stubGlobal("fetch", vi.fn(async () => new Response("", { status: 404 })));
    expect((await call("/api/logo?domain=tomoro.ai")).statusCode).toBe(404);
  });
  it("never fetches for an invalid domain or a non-image answer", async () => {
    const fetch = vi.fn(async (_url: string) => new Response("<html>", { status: 200, headers: { "content-type": "text/html" } }));
    vi.stubGlobal("fetch", fetch);
    expect((await call("/api/logo?domain=127.0.0.1")).statusCode).toBe(400);
    expect(fetch).not.toHaveBeenCalled();
    expect((await call("/api/logo?domain=example.com")).statusCode).toBe(404);
  });
});

describe("logos for companies whose website is a job board", () => {
  const page = (body: string) => new Response(body, { status: 200, headers: { "content-type": "text/html" } });
  const data = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "content-type": "application/json" } });
  it("uses the square logo an Ashby board publishes", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.startsWith("https://jobs.ashbyhq.com/granola") ? page('{"logoSquareImageUrl":"https://app.ashbyhq.com/api/images/org-theme-logo/a.png"}')
      : url.startsWith("https://app.ashbyhq.com/") ? png() : new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    const res = await call(`/api/logo?board=${encodeURIComponent("https://jobs.ashbyhq.com/granola")}`);
    expect(res.statusCode).toBe(200);
    expect(fetch.mock.calls.map((c) => String(c[0]))).toContain("https://app.ashbyhq.com/api/images/org-theme-logo/a.png");
  });
  it("uses Lever's header logo", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.startsWith("https://jobs.lever.co/outreach") ? page('<img alt="Outreach logo" src="https://lever-client-logos.s3.amazonaws.com/x.png">')
      : url.startsWith("https://lever-client-logos.s3.amazonaws.com/") ? png() : new Response("", { status: 404 })));
    expect((await call(`/api/logo?board=${encodeURIComponent("https://jobs.lever.co/outreach")}`)).statusCode).toBe(200);
  });
  it("falls back to the site an Ashby board names when it has no square logo", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.startsWith("https://jobs.ashbyhq.com/linear") ? page('{"publicWebsite":"https://linear.app/","logoWordmarkImageUrl":"https://app.ashbyhq.com/w.png"}')
      : url.includes("google.com/s2/favicons") && url.includes("linear.app") ? png() : new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    expect((await call(`/api/logo?board=${encodeURIComponent("https://jobs.ashbyhq.com/linear")}`)).statusCode).toBe(200);
  });
  it("accepts Lever logos from its regional image buckets", async () => {
    vi.stubGlobal("fetch", vi.fn(async (url: string) =>
      url.startsWith("https://jobs.lever.co/palantir") ? page('<img alt="Palantir Technologies logo" src="https://lever-client-logos.s3.us-west-2.amazonaws.com/p.png">')
      : url.startsWith("https://lever-client-logos.s3.us-west-2.amazonaws.com/") ? png() : new Response("", { status: 404 })));
    expect((await call(`/api/logo?board=${encodeURIComponent("https://jobs.lever.co/palantir")}`)).statusCode).toBe(200);
  });
  it("finds a Greenhouse company's own site from its job links when the board has no logo", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.startsWith("https://job-boards.greenhouse.io/") ? page('"logo":{"href":null,"url":null}')
      : url.startsWith("https://boards-api.greenhouse.io/v1/boards/duda/jobs") ? data({ jobs: [{ absolute_url: "https://www.duda.co/careers?gh_jid=1" }, { absolute_url: "https://www.duda.co/careers?gh_jid=2" }] })
      : url.includes("google.com/s2/favicons") && url.includes("duda.co") ? png() : new Response("", { status: 404 }));
    vi.stubGlobal("fetch", fetch);
    expect((await call(`/api/logo?board=${encodeURIComponent("https://job-boards.greenhouse.io/duda")}`)).statusCode).toBe(200);
  });
  it("never fetches a board outside the known job boards, or a logo outside their image hosts", async () => {
    const fetch = vi.fn(async (url: string) =>
      url.startsWith("https://jobs.ashbyhq.com/") ? page('{"logoSquareImageUrl":"https://evil.example/a.png"}') : png());
    vi.stubGlobal("fetch", fetch);
    expect((await call(`/api/logo?board=${encodeURIComponent("https://evil.example/x")}`)).statusCode).toBe(400);
    expect((await call(`/api/logo?board=${encodeURIComponent("https://jobs.ashbyhq.com/acme")}`)).statusCode).toBe(404);
    expect(fetch.mock.calls.map((c) => String(c[0]))).not.toContain("https://evil.example/a.png");
  });
});
