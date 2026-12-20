import { PRICING } from "./accessRules.ts";
import { aboutIntro, aboutTitle } from "./about.ts";

// Shared by the static first response and client-side route changes.
export const productMeta = {
  "/": {
    title: "Jobs worldwide from employer career pages | EzJobs",
    description: "Search jobs posted or first spotted in the last 21 days on employer career pages. Filter by location, team and workplace and apply directly with employers.",
  },
  "/map": {
    title: "Job Maps · Explore hiring worldwide · EzJobs",
    description: "Explore hiring by city and country. Compare employers, see their open roles and find remote and regional jobs without an office pin.",
  },
  "/pricing": {
    title: "EzJobs pricing | Free previews and job search passes",
    description: `Preview every job and apply to selected roles for free. The weekly pass costs £${PRICING[0].price.toFixed(2)}. Monthly and quarterly passes are also available. Passes renew until you cancel.`,
  },
  "/about": { title: aboutTitle, description: aboutIntro },
};
