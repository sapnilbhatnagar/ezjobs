// Render the public briefs from the built Vite document. These pages never
// fetch inventory or embed personal state, application URLs or checkout links.
import fs from "node:fs/promises";
import path from "node:path";
import { PRICING } from "../../src/lib/accessRules.ts";
import { featuredMarkets, launchSites, popularSearches } from "../../shared/searchPilot.ts";
import { productMeta } from "../../src/lib/productMeta.ts";

const period = { weekly: "week", monthly: "month", quarterly: "3 months" };
const links = {
  "/": "Job List",
  "/jobs": "Job directory",
  "/jobs/remote": "Remote jobs",
  "/map": "Job Maps",
  "/pricing": "Pricing",
  "/about": "About EzJobs",
};

export async function buildProduct(output, index, escape) {
  const home = productMeta["/"];
  const prices = PRICING.map(plan =>
    `<li>${escape(plan.label)} · £${plan.price.toFixed(2)} every ${period[plan.id]}</li>`
  ).join("");
  const anchors = (list) => list.map(([href, label]) => `<a href="${href}">${escape(label)}</a>`).join(" ");
  const markets = anchors(featuredMarkets), popular = anchors(popularSearches);
  const intro = {
    "/": `<h1>Jobs worldwide from employer career pages</h1>
      <p>Start with the <a href="/jobs">job directory</a> to browse by location, employer or team. Check <a href="/jobs/remote">remote jobs</a> for restrictions on where you can work.</p>
      <p>With JavaScript enabled, search Job List by title, employer or skill. Filter by workplace and date, then open a role to review its requirements.</p>`,
    "/map": `<h1>Explore hiring with Job Maps</h1>
      <p>Choose a city, zoom in with the numbered pins and select an employer to see its jobs. Use Find jobs to search by job title or keyword. You can read job previews without leaving the map. The interactive map requires JavaScript.</p>
      <h2>What do the numbers mean?</h2>
      <p>World view counts jobs or employers. Numbers on city pins count employers in a group. City locations are approximate. A job can appear in several cities. Area searches use only offices with a known location.</p>
      <p>Jobs advertised across a region or country can appear without a pin. Browse <a href="/jobs">jobs by location</a> or check <a href="/jobs/remote">remote jobs</a> for eligibility.</p>`,
    "/pricing": `<h1>Choose your job search pass</h1>
      <p>Preview every job for free. Selected roles also include free saving, tracking and direct applications. A pass opens every employer application link. Read each full description here or on the employer’s page.</p>
      <ul>${prices}</ul>
      <p>Each pass renews at the full pass price until you cancel. Enable JavaScript to choose a pass and continue to Stripe checkout.</p>`,
  };
  for (const [route, body] of Object.entries(intro)) {
    const page = productMeta[route];
    const nav = Object.entries(links).filter(([href]) => href !== route)
      .map(([href, label]) => `<a href="${href}">${label}</a>`).join(" ");
    const brief = `<main class="product-brief">
      <nav aria-label="EzJobs">${nav}</nav>
      ${body}
      ${route === "/pricing" ? "" : `<h2>Recent hiring by location</h2><nav aria-label="Recent jobs">${markets}</nav>
      ${route === "/" ? `<h2>Popular job searches</h2><nav aria-label="Popular job searches">${popular}</nav>` : ""}
      <p>The Directory covers the past 21 days. Each collection shows the employers with the most listings, free application availability and dates from employer career feeds.</p>`}
      <h2>How to read a listing</h2>
      <p>Job List and Job Maps show up to 45 days of jobs. Roles first spotted without an employer date appear for up to 21 days. <strong>Posted</strong> gives the employer’s original date. <strong>Spotted</strong> gives the date EzJobs first saw a role when the employer supplied no date.</p>
      ${route === "/pricing" ? "" : `<p>Preview every role for free. Selected jobs include a free application link. The <a href="/pricing">£${PRICING[0].price.toFixed(2)} weekly pass</a> opens every employer link and renews every week until you cancel.</p>`}
      ${route === "/" ? `<p>EzJobs on launch sites ${launchSites.map(([href, name]) => `<a href="${href}" target="_blank" rel="noopener">${name}</a>`).join(" ")}</p>` : ""}
    </main>`;
    const site = "https://www.ezjobs.company/";
    const schema = {
      "@context": "https://schema.org",
      "@type": route === "/" ? "WebSite" : "WebPage",
      name: route === "/" ? "EzJobs" : page.title,
      url: site + route.slice(1),
      description: page.description,
      publisher: { "@id": site + "#organization" },
    };
    const html = index
      .replaceAll(home.title, escape(page.title))
      .replaceAll(home.description, escape(page.description))
      .replace(/(<link rel="canonical" href="|property="og:url" content=")[^"]+"/g,
        `$1https://www.ezjobs.company${route}"`)
      .replace("</head>", () => `<script type="application/ld+json">${JSON.stringify(schema).replaceAll("<", "\\u003c")}</script></head>`)
      .replace(/<main class="product-brief">[\s\S]*?<\/main>/, () => brief);
    if (!html.includes(brief) || !html.includes(`content="${escape(page.description)}"`))
      throw Error("Could not render product page " + route);
    await fs.writeFile(path.join(output, (route.slice(1) || "index") + ".html"), html);
  }
}
