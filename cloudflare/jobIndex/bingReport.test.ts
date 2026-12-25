import { expect, it } from "vitest";
import { bingDays } from "./announce.ts";

it("keeps Bing's reported errors, status codes and exclusions separate, including real zeroes", async () => {
  const send = (async (url: string) => Response.json({ d: url.includes("GetCrawlStats") ? [{
    Date: "/Date(1798099200000)/", InIndex: 62, CrawledPages: 84, CrawlErrors: 34, BlockedByRobotsTxt: 17, Code4xx: 17, Code5xx: 0,
  }] : [] })) as typeof fetch;
  expect(await bingDays("test", send)).toMatchObject([{
    held: 62, opened: 84, errors: 34, robots: 17, http4xx: 17, http5xx: 0,
  }]);
});
