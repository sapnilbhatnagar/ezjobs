// Render the public briefs from the built Vite document. These pages never embed personal state,
// application URLs or checkout links. The one figure they carry is the index's own dated total.
import fs from "node:fs/promises";
import path from "node:path";
import { LIFETIME, PRICING } from "../../src/lib/accessRules.ts";
import { guidePaths } from "../../shared/analytics.ts";
import { site } from "../../shared/marketing.ts";
import { featuredMarkets } from "../../shared/searchPilot.ts";
import { listedOn } from "../../shared/listedOn.ts";
import { searchGroups } from "../../shared/siteLinks.ts";
import { families } from "../../shared/jobIndex/titles.ts";
import { INDEX } from "../../server/keepRole.ts";
import { distinct, product } from "../../src/lib/about.ts";
import { productMeta } from "../../src/lib/productMeta.ts";

const period = { weekly: "week", monthly: "month", quarterly: "3 months" };
const links = {
  "/map": "Job Maps",
  "/?list=1": "Job List",
  "/auto-apply": "Auto Apply",
  "/jobs": "Job directory",
  "/jobs/remote": "Remote jobs",
  "/": "EzJobs home",
  "/pricing": "Pricing",
  "/about": "About EzJobs",
};

const listed = /At \d\d:\d\d UTC on \d{1,2} \w+ \d{4}, the Directory listed [\d,]+ professional roles(?: at [\d,]+ employers)? posted or first spotted in the previous 21 days\./;
/** How much the index holds today. When it does not answer, the sentence already on the site stays, because it carries its own
 *  date. A build never waits for either or guesses. */
async function size() {
  const read = async (at) => (await fetch(at, { signal: AbortSignal.timeout(8000) })).text();
  try {
    const { fresh, freshEmployers, at } = JSON.parse(await read(INDEX + "/status"));
    if (Number.isSafeInteger(fresh) && fresh > 1000 && Number.isFinite(Date.parse(at))) {
      const day = new Date(at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
      // Older Workers only have the 45-day employer total.
      const firms = Number.isSafeInteger(freshEmployers) && freshEmployers > 0 && freshEmployers <= fresh
        ? ` at ${freshEmployers.toLocaleString("en-GB")} employers` : "";
      return ` At ${new Date(at).toISOString().slice(11, 16)} UTC on ${day}, the Directory listed ${fresh.toLocaleString("en-GB")} professional roles${firms} posted or first spotted in the previous 21 days.`;
    }
  } catch { /* The site's own sentence follows. */ }
  try { const said = listed.exec(await read("https://www.ezjobs.company/")); return said ? " " + said[0] : ""; } catch { return ""; }
}

/** The lists worth a link from the homepage, from the live index (cloudflare/jobIndex/front.ts). The app reads the same file, so people
 *  and search engines get the same links. Without an answer the last release's file stands in, and then the short list alone. */
async function lists() {
  // The time makes Cloudflare ask the index itself. A copy kept from the minutes after a Worker release can still say "not found".
  for (const at of [INDEX + "/front?at=" + Date.now(), "https://www.ezjobs.company/lists.json"]) try {
    const read = await fetch(at, { signal: AbortSignal.timeout(8000) }), found = read.ok ? await read.json() : [];
    if (Array.isArray(found) && found.length && found.every(([title, links]) => typeof title === "string" && links.every(([href, label]) => /^\/jobs[a-z0-9/-]*$/.test(href) && typeof label === "string"))) return found;
  } catch { /* The next one follows. */ }
  return [];
}

export async function buildProduct(output, index, escape) {
  const home = productMeta["/"];
  const prices = PRICING.map(plan =>
    `<li>${escape(plan.label)} · £${plan.price.toFixed(2)} every ${period[plan.id]}</li>`
  ).join("");
  const anchors = (list) => list.map(([href, label]) => `<a href="${href}">${escape(label)}</a>`).join(" ");
  const markets = anchors(featuredMarkets), groups = searchGroups.map(([title, list]) => `<h2>${escape(title)}</h2><nav aria-label="${escape(title)}">${anchors(list)}</nav>`).join("\n      ");
  const every = await lists();
  await Promise.all([
    fs.writeFile(path.join(output, "lists.json"), JSON.stringify(every)),
    fs.writeFile(path.join(output, "browse-links.json"), JSON.stringify({ searchGroups, more: every })),
  ]);
  // Share only title slugs that have a public list in this release. Reuse
  // the homepage snapshot so this never triggers another index request.
  const paths = new Set(every.flatMap(([, links]) => links.map(([href]) => href)));
  const roles = new Map();
  for (const { group, slug } of families) {
    if (!paths.has("/jobs/role/" + slug)) continue;
    if (!roles.has(group)) roles.set(group, []);
    roles.get(group).push(slug);
  }
  // Keep the assistant directory aligned with the public navigation, even if
  // the live role lists could not be fetched during a build.
  const guideLinks = searchGroups.flatMap(([, links]) => links.filter(([href]) => href.startsWith("/guides/")));
  const pages = new Set(guideLinks.map(([href]) => href));
  if (guideLinks.length !== pages.size || pages.size !== guidePaths.length || guidePaths.some(href => !pages.has(href)))
    throw Error("Guide links must match the published routes");
  const guide = await fs.readFile(new URL("../../public/llms.txt", import.meta.url), "utf8");
  const linksToGuides = guideLinks.map(([href, title]) => `- [${title}](${site}${href})`);
  const lines = [...roles].map(([group, slugs]) => "- " + group + ": " + slugs.sort().join(", "));
  const byRole = roles.size ? "\n## Job titles by field\n\nUse these titles after https://www.ezjobs.company/jobs/role/ to find a list across all industries. Check the live list for its date and count. Country and remote lists may cover fewer titles.\n\n" +
    lines.join("\n") + "\n" : "";
  await fs.writeFile(path.join(output, "llms.txt"), guide + "\n## Job search guides and research\n\n" +
    linksToGuides.join("\n") + "\n" + byRole);
  const folded = every.length ? `<h2>Browse every kind of job</h2>
      ${every.map(([title, list]) => `<details><summary>${escape(title)}</summary><nav aria-label="${escape(title)}">${anchors(list)}</nav></details>`).join("\n      ")}` : "";
  const intro = {
    "/": `<h1>Tech and startup jobs from employer career pages</h1>
      <p>${escape(product)}${await size()}</p>
      <p>Start with the <a href="/jobs">job directory</a> to browse by location, employer or team. EzJobs opens on the worldwide job map. Switch to Job List to search by title, employer or skill, filter by workplace and date, then open a role to review its requirements. <a href="/guides/job-search-alerts">Try a search and set up a weekly job email</a>.</p>
      <h2>Does EzJobs only list tech jobs?</h2>
      <p>No. Job List opens on technology roles at any employer, plus sales, marketing, operations and other roles at technology companies and startups. Choose All industries to see every professional role.</p>
      <h2>Which remote jobs can I do from my country?</h2>
      <p>Start with <a href="/jobs/remote">remote jobs</a>. A listing’s location and the places you can work from can differ. Compare jobs listed in <a href="/jobs/united-kingdom/remote">the UK</a> or <a href="/jobs/united-states/remote">the US</a> with roles open to people in <a href="/jobs/remote/canada">Canada</a>, <a href="/jobs/remote/india">India</a> or <a href="/jobs/remote/worldwide">any country</a>. Check <a href="/guides/remote-job-checklist">location, office visits and working hours</a> before applying.</p>
      <h2>Where can I find jobs advertised in English in Europe?</h2>
      <p>Browse <a href="/jobs/europe/english-speaking">European job adverts in English</a> by country and role. An employer may require a second language. <a href="/guides/english-speaking-jobs-europe">Compare two adverts from the same employer</a> or check the <a href="/jobs/statistics/english-speaking-jobs">country and city figures</a>.</p>`,
    "/map": `<h1>Explore hiring with Job Maps</h1>
      <p>Choose a city, zoom in with the numbered pins and select an employer to see its jobs. Use Find jobs to search by job title or keyword. You can read job previews without leaving the map. The interactive map requires JavaScript.</p>
      <h2>What do the numbers mean?</h2>
      <p>World view counts jobs or employers. Numbers on city pins count employers in a group. City locations are approximate. A job can appear in several cities. Area searches use only offices with a known location.</p>
      <p>Jobs advertised across a region or country can appear without a pin. Browse <a href="/jobs">jobs by location</a> or use the <a href="/guides/remote-job-checklist">remote job checklist</a> to check where you can work.</p>`,
    "/auto-apply": `<h1>Auto Apply</h1>
      <p>Prepare one application at a time. Drop your CV onto the page or choose a file. Pick a saved role, browse recent jobs or search by title or employer. You can start with either the CV or the job.</p>
      <h2>What does Auto Apply fill in?</h2>
      <p>EzJobs reads your name, email and phone number from your CV. Review and edit the details, then answer the employer’s questions. Nothing is sent automatically. You can also <a href="/guides/cv-keywords">compare words in your CV and the posting</a> before filling in the form.</p>
      <h2>Which applications can I send here?</h2>
      <p>EzJobs checks the employer’s current form. On supported Recruitee jobs, choose Send application to submit directly to the employer. The <a href="/tracker">Job Tracker</a> updates after confirmation. For other jobs, finish on the employer’s site.</p>
      <h2>Where does my CV go?</h2>
      <p>Your browser reads PDF, DOCX and TXT files up to 5 MB. Attach a PDF or DOCX to apply. EzJobs does not store a copy. Enable JavaScript to choose your CV and a role. <a href="/privacy">Read about privacy</a>.</p>`,
    "/pricing": `<h1>Choose your job search pass</h1>
      <p>Preview every job for free. Selected roles also include free saving, tracking and direct applications. A pass opens every employer application link. Read each full description here or on the employer’s page.</p>
      <ul>${prices}</ul>
      <p>Use the application link to submit on the employer’s site. Weekly, monthly and quarterly passes renew until you cancel through Manage billing in your account. The £${LIFETIME.price} lifetime pass is one payment, limited to the first ${LIFETIME.seats} buyers through ${new Date(Date.parse(LIFETIME.closes) - 1).toLocaleDateString("en-GB", {day:"numeric", month:"long", year:"numeric", timeZone:"UTC"})}. Enable JavaScript to choose a pass and continue to Stripe checkout.</p>`,
  };
  for (const [route, body] of Object.entries(intro)) {
    const page = productMeta[route];
    const nav = Object.entries(links).filter(([href]) => href !== route)
      .map(([href, label]) => `<a href="${href}">${label}</a>`).join(" ");
    const brief = `<main class="product-brief">
      <nav aria-label="EzJobs">${nav}</nav>
      ${body}
      ${route === "/pricing" ? "" : `${route === "/" ? groups + folded : `<h2>Recent hiring by location</h2><nav aria-label="Recent jobs">${markets}</nav>`}
      <p>The Directory covers the past 21 days. Each collection shows the employers with the most listings, free application availability and dates from employer career feeds.</p>`}
      <h2>How to read a listing</h2>
      <p>Job List and Job Maps open on the last 45 days of jobs. Last 6 months adds older ones that are still open. Roles first spotted without an employer date appear for up to 21 days. <strong>Posted</strong> gives the employer’s original date. <strong>Spotted</strong> gives the date EzJobs first saw a role when the employer supplied no date.</p>
      ${route === "/pricing" ? "" : `<h2>Is EzJobs free?</h2><p>Preview every role for free. Selected jobs include a free application link. The <a href="/pricing">£${PRICING[0].price.toFixed(2)} weekly pass</a> opens every employer link and renews every week until you cancel.</p>`}
      ${route === "/" ? `<h2>Is EzJobs the same as EZJobs?</h2><p>No. ${escape(distinct)}</p>
      <p>Featured in ${listedOn.map(([name, , url]) => url ? `<a href="${url}" target="_blank" rel="noopener">${name}</a>` : name).join(", ")}</p>` : ""}
    </main>`;
    const schema = {
      "@context": "https://schema.org",
      "@type": route === "/" ? "WebSite" : "WebPage",
      name: route === "/" ? "EzJobs" : page.title,
      url: site + route,
      description: page.description,
      publisher: { "@id": site + "/#organization" },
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
