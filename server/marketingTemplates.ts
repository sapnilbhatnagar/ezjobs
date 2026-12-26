import { PRICING } from "../src/lib/accessRules.ts";
import { studyPath, studyTitle } from "../shared/workPatterns.ts";
import { site } from "../shared/marketing.ts";

// Only the original templates come from the server. Edits stay in the administrator's browser.
const study = site + studyPath;
const redditLink = study + "?utm_source=reddit&utm_medium=social&utm_campaign=sideproject_uk_workplace";
const campaigns = {
  reddit: {
    name: "Reddit",
    heading: "r/SideProject",
    title: "I built a job board. What should a remote filter do with 663 unlabelled jobs?",
    body: `I’m the founder of EzJobs. I checked our seven-day UK search on 21 December 2026. Out of 1,448 listings, we had 175 labelled remote, 455 hybrid, 155 on-site and 663 with no work pattern recorded.

A missing label can mean our parser missed something. I’ve already caught it reading a remote flag and skipping a separate hybrid flag. I still don’t know how many of those 663 jobs could be done from home.

If you’re looking now, try your search again without the filter and look for “days a week” or “commutable” in the description.

Would you want a separate “work pattern unknown” filter, or a second section under remote results? I’m worried mixing them would waste people’s time.`,
    link: redditLink,
    action: "Open Reddit composer",
    destination: "https://www.reddit.com/r/SideProject/submit/?type=TEXT",
    guidance: "Read recent feedback posts and check current rules and flair. Disclose your role. Add the study link only if permitted. Skip duplicate posts, unsolicited messages and vote requests.",
    resources: [
      ["Sign in on Reddit", "https://www.reddit.com/login/"],
      ["Community and rules", "https://www.reddit.com/r/SideProject/"],
      ["Find recent discussions", "https://www.reddit.com/r/SideProject/search/?q=job%20board&restrict_sr=1&sort=new"],
      ["Reddit spam policy", "https://support.reddithelp.com/hc/en-us/articles/360043504051-Spam"],
    ],
  },
  directory: {
    name: "JobSearchHacks",
    heading: "Job board submission",
    title: "EzJobs",
    body: `I’m the founder of EzJobs. It brings together vacancies from employer career pages. Search the last 45 days by default, or choose Last 6 months to include older openings. Preview every role for free, explore employers on a map and get a weekly email for a search. Some application links are free. Others require a paid pass. The £${PRICING[0].price.toFixed(2)} weekly pass renews until cancelled.`,
    link: site + "/",
    action: "Open resource form",
    destination: "https://jobsearchhacks.com/submit/",
    guidance: "Check for an existing listing. Choose Job Board, disclose paid access and verify the regions you select. Use the editorial form. Keep promotions out of r/jobsearchhacks and private messages.",
    resources: [["Check job boards", "https://jobsearchhacks.com/job-boards/"], ["Review pricing", site + "/pricing"]],
  },
  careers: {
    name: "Careers advisers",
    heading: "Careers & Enterprise resource",
    title: studyTitle,
    body: "A free ten-minute activity for careers advisers. Students compare three job descriptions, highlight the wording that tells them where they would work and prepare a question for an employer. Includes a dated sample of 1,448 UK vacancies from 620 employers and explains the limits of missing location data. I’m the founder of EzJobs, which publishes the activity. The exercise is public. Some application links on the wider job board require a paid pass.",
    link: study,
    action: "Open resource form",
    destination: "https://resources.careersandenterprise.co.uk/submit-resource",
    guidance: "Review the directory’s criteria and check for an existing entry. Submit the free exercise only if it fits. Let the editors decide whether to cite it. Avoid paid placements or link exchanges.",
    resources: [["Browse resources", "https://resources.careersandenterprise.co.uk/"], ["Review exercise", study]],
  },
};

export const marketingTemplates = () => campaigns;
