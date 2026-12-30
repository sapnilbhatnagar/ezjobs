import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";
import { isWorldMap } from "./cityAtlas";
import { indexEdge, indexQuery } from "./jobIndex";
import { publicEdge } from "./publicRead";

const script = readFileSync("index.html", "utf8").match(
  /<script>([^]*?ezJobsFirst[^]*?)<\/script>/,
)![1];

it.each([
  "/",
  "/?utm_source=bing",
  "/?list=1",
  "/?industry=all",
  "/?country=de",
  "/?q=personal",
  "/?job=1",
  "/login",
  "/pricing",
  "/about",
  "/auto-apply",
  "/tracker",
  "/map",
  "/map?utm_test=a&focus=london",
  "/map?focus=london&posted=7",
  "/map?market=NZ",
  "/map?market=NZ&industry=all",
  "/map?city=london",
  "/map#private",
])("starts only the matching anonymous reads for %s", async (path) => {
  const location = new URL(path, "https://www.ezjobs.company");
  const fetch = vi.fn(async (url: string, _init: RequestInit) =>
    Response.json({ url }),
  );
  const window: Window = {} as Window;
  const add = vi.fn();
  runInNewContext(script, {
    document: { documentElement: { classList: { add } } },
    window,
    location,
    URLSearchParams,
    AbortSignal,
    Response,
    fetch,
    setTimeout: vi.fn(),
  });
  expect(add).toHaveBeenCalledWith("js");
  const list = { "/?list=1": ["tech-recent", "world"], "/?industry=all": ["recent", "world"], "/?country=de": ["tech-germany", "country:DE"] }[path];
  const urls = isWorldMap(location.pathname, location.search, location.hash)
    ? [publicEdge + "/map"]
    : list
      ? [publicEdge + "/" + list[0], indexEdge + "/roles?" + indexQuery({ city: list[1], tech_only: list[0].startsWith("tech-") || undefined, sort: "recent", facets: true, limit: 40 }), publicEdge + "/cities"]
      : [];
  expect(fetch.mock.calls.map(([url]) => url)).toEqual(urls);
  for (const [url, init] of fetch.mock.calls) {
    expect(init).toMatchObject({
      credentials: "omit",
      referrerPolicy: "no-referrer",
      redirect: "error",
    });
    const result = await window.ezJobsFirst?.get(url.split("/").at(-1)!);
    const body = await result?.json();
    expect(body).toEqual({ url });
    expect(await result?.json()).toBe(body);
  }
});
