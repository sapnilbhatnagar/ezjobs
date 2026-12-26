// Public product comparison, plus dated EzJobs measurements. Search-engine
// result-count estimates are not comparable to a verified site's index report.
const measured = "26 December 2026";
const compared: [what: string, rem: string, ez: string, means: string][] = [
  ["Job alerts", "Daily", "Weekly for supported searches", "Compare the past seven days before turning an email on. Track visits from the email that open a role."],
  ["CV checks", "Resume score and keywords", "Shared words and phrases, checked in the browser", "The CV guide shows how to turn one requirement into an example. Keep CV text out of analytics."],
  ["Remote work", "Location and remote lists", "Lists by job location and by where you can work", "Country rules and office visits can change a shortlist. Link the checklist from remote results."],
  ["Published job counts", "1,479,675 on its homepage", "225,481 in the 21-day directory", "The time windows differ. Compare the same title, location and week on both sites."],
  ["Google Search, 16 to 24 December", "Not public", "42 clicks from 6,168 impressions", "The click rate was 0.68%. Compare the new guides with other guides over the same dates in Search Console."],
  ["Bing Webmaster Tools, 25 December", "Not public", "97 pages indexed, 63 crawled, 22 crawl errors", "Review affected URLs and crawler responses. A successful submission confirms receipt only."],
  ["External links in Search Console", "Not public", "Four links to the homepage", "Check whether a careers adviser cites a specific resource. Verify any new link on the referring page."],
];

type State = "Done" | "Next" | "We will not copy";
const steps: [step: string, state: State, ours: string][] = [
  ["Link job lists from the homepage", "Done", "Browse links lead to employer, title and location pages even without JavaScript."],
  ["Answer specific questions", "Done", "The directory covers roles by city, internships by season and remote hiring by country."],
  ["Make the next step easy to find", "Done", "Remote lists link to a worksheet. The alerts guide opens three searches. The CV guide links to Auto Apply."],
  ["Give assistants a way to check jobs", "Done", "The public connector supports read-only search. The assistant guide explains posting dates and job coverage."],
  ["Explain who runs the site and how applications work", "Done", "The guide to checking EzJobs covers pricing, application forms and what employers receive."],
  ["Check public access each week", "Next", "Compare verified Bingbot errors with the preceding seven days. Inspect recurring failures in Tokyo and other affected lists."],
  ["Measure which guides help people find a role", "Next", "Compare clicks from search with consented visits that opened a job. Keep crawler traffic separate."],
  ["Offer a useful resource to careers advisers", "Next", "Review the proposals in Marketing. Let each editor decide whether the worksheet fits their students."],
  ["Assume remote means anywhere", "We will not copy", "Require evidence that someone living in the country can take the role."],
  ["Show paid material to public crawlers", "We will not copy", "Keep public previews and application access consistent for all readers."],
];

const plan: [when: string, me: string, you: string][] = [
  ["26 to 31 December", "Use Bing’s remaining daily and monthly allowance for changed answers and job lists. Check the sitemaps and crawl errors.", "Review one careers resource proposal and the evidence for it in Marketing."],
  ["1 to 4 January", "Check which lists and guides led to job opens. Prepare the launch copy and images.", "Review the Product Hunt draft and confirm the launch date."],
  ["5 January", "Measure launch referrals separately from search traffic.", "If the launch goes ahead, answer readers’ questions."],
  ["6 to 17 January", "Compare the first two weeks of guide impressions, clicks, relevant referrals and job opens.", "Review the evidence behind any proposed pitch before sharing it."],
  ["18 to 31 January", "Prioritise sources that consistently bring people who open jobs.", "Check availability before mentioning the £39 lifetime pass. It is limited to the first 100 buyers through 31 January."],
];

export const trafficPlan = () => ({ measured, compared, steps, plan });
