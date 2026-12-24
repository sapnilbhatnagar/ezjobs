// Direct doors to the outside dashboards, so nobody has to remember an address. Sign in there with the Google account
// that owns the site. The figures EzJobs can read on its own are on the page of each service.
const g = "https://search.google.com/search-console", own = "resource_id=https%3A%2F%2Fwww.ezjobs.company%2F", b = "https://www.bing.com/webmasters", mine = "siteUrl=https%3A%2F%2Fwww.ezjobs.company%2F";
const ask = encodeURIComponent("Where can I find tech jobs in Berlin that offer visa sponsorship? Link the sites you used.");
type Door = [name: string, href: string, shows: string];
export const dashboards = {
  google: { name: "Google Search Console", doors: [
    ["Clicks and searches", `${g}/performance/search-analytics?${own}&num_of_days=28`, "What people typed, how often EzJobs was shown, and clicks"],
    ["Pages in Google", `${g}/index?${own}`, "How many pages Google holds, and why it left others out"],
    ["Sitemaps", `${g}/sitemaps?${own}`, "The page lists Google was given, and when it read them"],
    ["Links to EzJobs", `${g}/links?${own}`, "Which other sites link here"],
  ] },
  bing: { name: "Bing Webmaster Tools", doors: [
    ["Summary", `${b}/home?${mine}`, "Clicks, times shown and Bing's own advice"],
    ["Clicks and searches", `${b}/searchperf?${mine}`, "What people typed in Bing"],
    ["Pages in Bing", `${b}/siteexplorer?${mine}`, "Every address Bing knows, by folder"],
    ["Copilot answers", `${b}/aiperformance?${mine}`, "How often Copilot and Bing's AI answers quoted EzJobs"],
    ["Links to EzJobs", `${b}/backlinks?${mine}`, "Which other sites link here"],
    ["Pages sent to Bing", `${b}/indexnow?${mine}`, "The changed pages EzJobs reported"],
  ] },
  chatgpt: { name: "ChatGPT", doors: [
    ["Ask ChatGPT a test question", `https://chatgpt.com/?hints=search&q=${ask}`, "See whether EzJobs is one of the sites it names"],
    ["OpenAI's rules for sites", "https://developers.openai.com/api/docs/bots", "What each of its readers does. OpenAI has no dashboard for site owners, so the ChatGPT page here is the only place with figures"],
  ] },
  perplexity: { name: "Perplexity", doors: [["Ask Perplexity a test question", `https://www.perplexity.ai/search?q=${ask}`, "It lists its sources beside each answer. Perplexity has no dashboard for site owners"]] },
  claude: { name: "Claude", doors: [["Ask Claude a test question", `https://claude.ai/new?q=${ask}`, "Turn on web search there. Anthropic has no dashboard for site owners"]] },
  copilot: { name: "Copilot", doors: [["Copilot answers", `${b}/aiperformance?${mine}`, "How often Copilot quoted EzJobs, from Bing Webmaster Tools"]] },
  gemini: { name: "Gemini", doors: [["Google's AI answers", `${g}/performance/search-analytics?${own}&num_of_days=28`, "Search Console links to its AI report from this page. Gemini has no dashboard of its own"]] },
  site: { name: "The site itself", doors: [
    ["Visits and readers", "https://dash.cloudflare.com/?to=/:account/ezjobs.company/analytics/traffic", "Cloudflare: every request, people and robots together"],
    ["AI readers", "https://dash.cloudflare.com/?to=/:account/ezjobs.company/ai", "Cloudflare: which AI services read which pages"],
    ["What visitors do", "https://eu.posthog.com", "PostHog: visitors who accepted analytics"],
    ["Payments", "https://dashboard.stripe.com", "Stripe: passes sold and renewals"],
    ["Releases", "https://vercel.com/dashboard", "Vercel: the live site and its free allowance"],
  ] },
} satisfies Record<string, { name: string; doors: Door[] }>;

export function Doors({ of }: { of: keyof typeof dashboards }) {
  const { name, doors } = dashboards[of];
  return (
    <section className="admin-card doors">
      <h2>{of === "site" ? name : "Open " + name}</h2>
      <ul>
        {doors.map(([label, href, shows]) => (
          <li key={label}>
            <a href={href} target="_blank" rel="noreferrer">{label}</a>
            <small>{shows}</small>
          </li>
        ))}
      </ul>
    </section>
  );
}
