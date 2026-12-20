// Render the public briefs from the built Vite document. These pages never
// fetch inventory or embed personal state, application URLs or checkout links.
import fs from "node:fs/promises";
import path from "node:path";
import { PRICING } from "../../src/lib/accessRules.ts";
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
  const intro = {
    "/": `<h1>Jobs worldwide from employer career pages</h1>
      <p>Start with the <a href="/jobs">job directory</a> to browse by location, employer or team. Check <a href="/jobs/remote">remote jobs</a> for restrictions on where you can work.</p>
      <p>With JavaScript enabled, search Job List by title, employer or skill. Filter by workplace and date, then open a role to review its requirements.</p>`,
    "/map": `<h1>Explore hiring with Job Maps</h1>
      <p>Enable JavaScript to choose a city, zoom into a group of pins and compare open roles by employer. City pins are approximate. Area searches use only offices with a known location.</p>
      <p>Jobs advertised across a region or country can appear without a pin. Browse <a href="/jobs">jobs by location</a> or check <a href="/jobs/remote">remote jobs</a> for eligibility.</p>`,
    "/pricing": `<h1>Choose your job search pass</h1>
      <p>Preview every job for free. Selected roles also include free saving, tracking and direct applications. A pass unlocks all descriptions and employer application links.</p>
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
      <h2>How to read a listing</h2>
      <p>Job List and Job Maps show up to 45 days of jobs. Roles first spotted without an employer date appear for up to 21 days. <strong>Posted</strong> gives the employer’s original date. <strong>Spotted</strong> gives the date EzJobs first saw a role when the employer supplied no date.</p>
      ${route === "/pricing" ? "" : `<p>Preview every role for free. Selected jobs include a free application link. The <a href="/pricing">£${PRICING[0].price.toFixed(2)} weekly pass</a> opens all descriptions and employer links and renews every week until you cancel.</p>`}
    </main>`;
    const html = index
      .replaceAll(home.title, escape(page.title))
      .replaceAll(home.description, escape(page.description))
      .replace(/(<link rel="canonical" href="|property="og:url" content=")[^"]+"/g,
        `$1https://www.ezjobs.company${route}"`)
      .replace(/<main class="product-brief">[\s\S]*?<\/main>/, () => brief);
    if (!html.includes(brief) || !html.includes(`content="${escape(page.description)}"`))
      throw Error("Could not render product page " + route);
    await fs.writeFile(path.join(output, (route.slice(1) || "index") + ".html"), html);
  }
}
