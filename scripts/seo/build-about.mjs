// Static, crawlable first response. Share factual copy, video URLs and pricing
// with the interactive About route. No catalogue, identity or database reads.
import fs from "node:fs/promises";
import path from "node:path";
import { buildProduct } from "./build-product.mjs";
import {
  aboutAnswers,
  aboutIntro,
  aboutSchema,
  aboutTitle,
  aboutTours,
} from "../../src/lib/about.ts";

export async function buildAbout(output, manifest, escape) {
  const page = manifest["src/pages/Landing.tsx"];
  const index = await fs.readFile(path.join(output, "index.html"), "utf8");
  const title = index.match(/<title>([^<]+)<\/title>/)[1];
  const description = index.match(/name="description"\s+content="([^"]+)"/)[1];
  const styles = page.css
    .map((file) => `<link rel="stylesheet" href="/${file}">`)
    .join("");
  const videos = aboutTours
    .map(
      (tour) =>
        `<li><a href="/media/about/${tour.id}.mp4">${escape(tour.title)}</a> (12 seconds). ${escape(tour.text)} <a href="${tour.href}">${escape(tour.action)}</a></li>`,
    )
    .join("");
  const answers = aboutAnswers
    .map(
      ([question, answer]) =>
        `<details open><summary>${escape(question)}</summary><p>${escape(answer)}</p></details>`,
    )
    .join("");
  // The app replaces #root on mount. These links also work without scripts.
  const article = `<div class="jl about-page">
    <header class="jl-top"><a href="/">EzJobs</a><a href="/auto-apply">Auto Apply</a><a href="/jobs">Directory</a><a href="/pricing">Pricing</a></header>
    <main id="about-main">
      <script type="application/ld+json">${JSON.stringify(aboutSchema).replaceAll("<", "\\u003c")}</script>
      <section class="about-intro"><div class="about-opening">
        <span class="about-kicker">About EzJobs</span><h1>Jobs straight<br>from <em>employers.</em></h1>
        <p>${escape(aboutIntro)}</p><div class="about-actions"><a href="/">Browse jobs</a><a href="/map">Explore the map</a></div>
      </div><div><a class="about-screen" style="display:block" href="/media/about/map.mp4">
        <img src="/media/about/map.webp" width="1280" height="720" alt="Play the Bengaluru map walkthrough">
      </a><p>Recorded December 2026 · Example workspace</p></div></section>
      <section class="about-questions"><h2>What goes into a listing?</h2><div class="about-answers">${answers}</div></section>
      <h2>Video walkthroughs</h2><ol>${videos}</ol>
    </main></div>`;
  const result = index
    .replaceAll(title, escape(aboutTitle))
    .replaceAll(description, escape(aboutIntro))
    .replace(
      /(<link rel="canonical" href="|property="og:url" content=")[^"]+"/g,
      `$1${aboutSchema.url}"`,
    )
    .replace(
      "</head>",
      `${styles}<link rel="modulepreload" href="/${page.file}"></head>`,
    )
    .replace(
      /<div id="root">[\s\S]*?<\/div><\/div>/,
      () => `<div id="root">${article}</div>`,
    );
  if (!result.includes(article)) throw Error("Could not generate About");
  await fs.writeFile(path.join(output, "about.html"), result);
  await buildProduct(output, index, escape);
}
