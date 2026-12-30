import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it } from "vitest";
import { browseViews } from "../../shared/browseMarkets";

const head = readFileSync("index.html", "utf8").match(/<script>([\s\S]+?)<\/script>/)![1];
function reads(path: string) {
  const urls: string[] = [];
  runInNewContext(head, {
    window: {}, document: {documentElement:{classList:{add(){}}}},
    location: new URL(path, "https://www.ezjobs.company"), URLSearchParams, AbortSignal,
    setTimeout() {},
    fetch(url: string) { urls.push(url); return Promise.resolve({ok:false}); },
  });
  return urls;
}
it("starts only the fixed public market, even on referral links", () => {
  for (const [view, { city, tech_only }] of browseViews) {
    const route = (city === "world" ? "" : city.startsWith("country:") ? "country=" + city.slice(8) + "&" : "city=" + city + "&") + (tech_only ? "" : "industry=all&");
    expect(reads("/?list=1&" + route + "utm_source=private")).toEqual([
      "https://ezjobs-public.sapnilbhatnagar07.workers.dev/" + view,
      `https://ezjobs-index.sapnilbhatnagar07.workers.dev/roles?city=${encodeURIComponent(city)}${tech_only ? "&tech_only=true" : ""}&sort=recent&facets=true&limit=40`,
      "https://ezjobs-public.sapnilbhatnagar07.workers.dev/cities",
    ]);
  }
  for (const path of ["/?country=XX","/?city=other","/?q=private","/?country=GB&work=Remote","/admin","/#reset"])
    expect(reads(path)).toEqual([]);
});
