import { PRICING } from "./accessRules.ts";

/** The same sentence describes EzJobs everywhere: here, in the site's schema, llms.txt, the README and on GitHub. */
export const product =
  "EzJobs lists professional jobs read straight from employers’ own career sites, with posting dates, a map and links to apply directly.";
/** Search engines and AI assistants mix EzJobs up with services of nearly the same name. */
export const distinct =
  "EzJobs is the job search at www.ezjobs.company, run from London. It isn’t connected to EZJobs at ezjobs.io or to other apps with similar names.";
/** Who runs the site, the same on every page. index.html carries a copy. */
export const organization = {
  "@type": "Organization",
  "@id": "https://www.ezjobs.company/#organization",
  name: "EzJobs",
  alternateName: "ezjobs.company",
  description: product,
  disambiguatingDescription: distinct,
  url: "https://www.ezjobs.company/",
  logo: "https://www.ezjobs.company/icon-512.png",
  sameAs: ["https://github.com/sapnilbhatnagar/ezjobs"],
  address: { "@type": "PostalAddress", addressLocality: "London", addressCountry: "GB" },
};
export const aboutTitle =
  "About EzJobs | Job search, maps and application tracking";
export const aboutIntro =
  "We bring listings from company careers pages into one search. Check the date, compare locations and apply directly with the employer.";
export const aboutTours = [
  {
    id: "map",
    label: "Job Maps",
    title: "Explore hiring in Bengaluru",
    text: "Choose Bengaluru on the world map. Select a numbered pin to zoom in. Choose an employer by name, then preview a job on the map.",
    href: "/map?focus=bengaluru",
    action: "Explore Bengaluru",
  },
  {
    id: "list",
    label: "Job List",
    title: "Read a role and apply",
    text: "Open a role in Job List and read the requirements. When an application link is available, select Apply on employer portal to finish on the employer’s site.",
    href: "/?list=1",
    action: "Open Job List",
  },
  {
    id: "tracker",
    label: "Job Tracker",
    title: "Turn a Top pick into a plan",
    text: "Choose Top pick on a role to add it to Job Tracker. Find it in List, then switch to Board to see each application under its current stage.",
    href: "/tracker",
    action: "Open Job Tracker",
  },
] as const;

export const aboutAnswers = [
  [
    "What is EzJobs?",
    `${product} Employers don’t pay to appear and EzJobs doesn’t repost from other job boards.`,
  ],
  ["Is EzJobs the same as EZJobs?", `No. ${distinct}`],
  [
    "Where do the jobs come from?",
    "We read the public hiring systems behind employers’ careers pages, such as Greenhouse, Lever, SmartRecruiters and Oracle. We group duplicate listings and remove roles when the employer’s feed confirms they’ve closed. The employer’s page has the final word on availability.",
  ],
  [
    "What does Spotted mean?",
    "The Directory covers 21 days. In Job List and Job Maps, we use the employer’s original posting date when it’s available. If the employer doesn’t give a date, Spotted tells you when we first saw the role. Spotted roles stay for up to 21 days. Jobs with an exact posting date appear for up to 45 days while the employer’s feed still lists them. Choose Last 6 months to see older ones that are still open.",
  ],
  [
    "Why do some jobs have no map pin?",
    "An employer may hire across a country or region without naming an office. Those roles stay in Job List. A city pin is approximate. Area searches use only employers with a known location.",
  ],
  [
    "What can I do for free?",
    `You can preview every role and explore the map for free. Selected roles also let you save, track and apply for free. The £${PRICING[0].price.toFixed(2)} weekly pass opens every employer link and tracking option. You read the full description on EzJobs or on the employer’s page. It renews every week until you cancel through Manage billing in your account.`,
  ],
  [
    "Does opening a job mark it as applied?",
    "Opening the employer’s page leaves your stage unchanged. Auto-apply marks a role as Applied when Recruitee confirms receipt. For other applications, update the stage yourself after you submit. Guest saves stay in this browser. Sign in to sync your applications across devices.",
  ],
  [
    "Which open data does EzJobs use?",
    "Town names and coordinates come from GeoNames (geonames.org), licensed under CC BY 4.0. Some employer websites come from Wikidata. Sponsor licence labels come from the UK government’s register of licensed sponsors, under the Open Government Licence v3.0.",
  ],
] as const;

const origin = "https://www.ezjobs.company";
export const aboutSchema = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: aboutTitle,
  description: aboutIntro,
  url: origin + "/about",
  about: organization,
  video: aboutTours.map(({ id, title, text }) => ({
    "@type": "VideoObject",
    name: title,
    description: text,
    uploadDate: "2026-12-20",
    duration: "PT12S",
    thumbnailUrl: origin + "/media/about/" + id + ".webp",
    contentUrl: origin + "/media/about/" + id + ".mp4",
  })),
};
