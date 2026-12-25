import { expect, it } from "vitest";
import { guidePaths } from "../../shared/analytics.ts";
import { site } from "../../shared/marketing.ts";
import { checkGuideArticle, checkGuideLinks, guideDates } from "./guideDiscovery.ts";

const day = "2026-12-25", path = guidePaths[0];
const entry = (route: string) => `<url><loc>${site}${route}</loc><lastmod>${day}</lastmod></url>`;
const xml = "<urlset>" + ["/guides", ...guidePaths].map(entry).join("") + "</urlset>";
it("requires each published guide once with an actual revision date", () => {
  expect(guideDates(xml, day).get(path)).toBe(day);
  for (const broken of [xml.slice(0, -3), xml.replace(entry(path), ""), xml.replace(entry(path), entry(path).repeat(2)),
    xml.replace(site, "https://example.org"), xml.replace(day, "2026-02-31"), xml.replace(day, "2026-12-26")])
    expect(() => guideDates(broken, day)).toThrow();
});
it("requires all exact guide links on the homepage, in the index and in the assistant directory", () => {
  for (const source of ["/", "/guides", "/llms.txt"] as const) {
    const text = guidePaths.map(route => source === "/llms.txt" ? `[Guide](${site}${route})` : `<a href="${route}">Guide</a>`).join("");
    checkGuideLinks(text, source);
    expect(() => checkGuideLinks(text.replace(path, path + "-old"), source)).toThrow(path);
  }
});
it("matches the visible date, article identity and sitemap without accepting a generic app page", () => {
  const graph = { "@graph": [{ "@type": "Article", mainEntityOfPage: site + path, dateModified: day, headline: "Location", abstract: "Where to look" }] };
  const html = `<script type="application/ld+json">${JSON.stringify(graph)}</script><article><time datetime="${day}">Today</time><h2>Examples</h2></article>`;
  checkGuideArticle(html, path, day);
  for (const broken of [html.replace(day, "2026-12-23"), html.replace("datetime", "title"), html.replace(path, "/"), "<main></main>"])
    expect(() => checkGuideArticle(broken, path, day)).toThrow(path);
});
