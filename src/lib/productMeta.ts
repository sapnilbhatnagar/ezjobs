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
  "/auto-apply": {
    title: "Auto Apply for jobs with your CV | EzJobs",
    description: "Read a PDF or DOCX CV in your browser, match it to a saved job and review your answers. Send to supported Recruitee forms or finish on the employer’s site.",
  },
  "/pricing": {
    title: "EzJobs pricing | Free previews and job search passes",
    description: `Preview every job for free. Unlock all employer links from £${PRICING[0].price.toFixed(2)} a week. Weekly, monthly and quarterly passes renew until you cancel.`,
  },
  "/about": { title: aboutTitle, description: aboutIntro },
};
