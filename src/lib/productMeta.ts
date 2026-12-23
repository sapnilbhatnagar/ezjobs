import { PRICING } from "./accessRules.ts";
import { aboutIntro, aboutTitle } from "./about.ts";

// Shared by the static first response and client-side route changes.
export const productMeta = {
  "/": {
    title: "Tech and startup jobs from employer career pages | EzJobs",
    description: "Search up to 45 days of tech and startup jobs from employer career pages. Filter by location, team and workplace, apply directly or switch to all industries.",
  },
  "/map": {
    title: "Job Maps | Find jobs by city and employer | EzJobs",
    description: "Search jobs on an interactive map. Compare employers by city, preview openings and filter by work arrangement, team and date. City pins are approximate.",
  },
  "/pricing": {
    title: "EzJobs pricing | Free previews and job search passes",
    description: `Preview every job and apply to thousands of roles for free. The weekly pass costs £${PRICING[0].price.toFixed(2)}. Monthly and quarterly passes are also available. Passes renew until you cancel.`,
  },
  "/about": { title: aboutTitle, description: aboutIntro },
};
