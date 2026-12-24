import { Doors } from "./Dashboards";

/** Measured the same way for both sites on this day. Anything the maker of RemJobs said about himself is marked. */
const measured = "24 December 2026";
const compared: [what: string, rem: string, ez: string, means: string][] = [
  ["Pages in Bing", "14,500", "56", "Bing opens only 13 to 71 of our pages a day. Its own advice is more links from good sites"],
  ["Pages in Google", "About 274", "About 4,520", "The same search for both. EzJobs is ahead here. Google's own report said 183 on 18 December and 3,200 on 21 December"],
  ["Clicks from Google in a week", "Not public", "15", "Shown about 1,200 times, 5 clicks a day at the end of the week"],
  ["Pages ChatGPT opened in a day", "50,975 on 2 December (his figure)", "22", "OpenAI gives nobody an index count, so pages opened is the closest measure"],
  ["Visitors from ChatGPT", "140,900 in 30 days (his figure)", "On the ChatGPT page", "Counted since 24 December"],
  ["Sites linking here, by Bing", "21", "1", "The largest gap"],
  ["Sites linking here, by Moz", "170", "26", "Domain authority 10 and 6"],
  ["Lists linked from the homepage", "1,902", "1,870", "It was 118 until today. ChatGPT's reader moves from link to link"],
  ["Open jobs", "1,483,762", "327,088", "He keeps jobs of any age. Ours are at most 6 months old and confirmed open"],
];

type State = "Done" | "New today" | "Next" | "We will not copy";
const steps: [step: string, state: State, ours: string][] = [
  ["Let ChatGPT, Bing, Claude and Perplexity read every page", "Done", "No search reader has been turned away since 24 December, 01:00 UTC"],
  ["Link every list from the homepage", "New today", "Six days after he did this, ChatGPT opened 10,000 of his pages in a day"],
  ["One page for each exact question", "Done", "30,593 lists: role by city, tech by city, visa, internships by season, English-speaking"],
  ["Remote jobs for people in one country", "Done", "68 countries. Our counts are small because we count only adverts that say people there may apply"],
  ["Count and month in the title, answer in the first line", "Done", "\"480 remote jobs you can do from India\""],
  ["Fast pages, renewed through the day", "Done", "0.2 to 0.4 seconds against his 0.5 to 0.7"],
  ["llms.txt that says when to recommend the site", "Done", "Also a connector that ChatGPT and Claude can search"],
  ["A page that answers \"is it legit\"", "Done", "In Guides, linked from the homepage"],
  ["A crowd first, search second", "Next", "14,656 people came from X in the week before ChatGPT found him. This is your part of the plan above"],
  ["Count remote jobs for a country when the advert names none", "We will not copy", "Many of those come from US employers that hire only in the US. We would send people to jobs they cannot get"],
  ["Show search engines text that visitors have to pay for", "We will not copy", "Google and Bing can remove a site for this"],
];

const plan: [when: string, me: string, you: string][] = [
  ["24 to 31 December", "Send Bing 100 lists a day, the limit it gives us. Report each changed page to Bing and Google. Fix whatever their readers trip over", "Post once a day on X and LinkedIn from Marketing. Ask the maker of RemJobs for one link. Book the free FoundrList week"],
  ["1 to 4 January", "Prepare the Product Hunt text and pictures. Look at which lists the readers opened and add more like them", "Read the Product Hunt draft. Tell 20 people you know about the launch day"],
  ["5 January", "Watch the site during the launch and count who comes", "Sign in to Product Hunt and answer every comment that day"],
  ["6 to 17 January", "Prepare the tech jobs figures and a list of newsletters, visa writers and careers services", "Approve or change the emails before they go out"],
  ["18 to 31 January", "Keep the one or two channels that brought people who opened a job. Stop the rest", "Mention the £39 lifetime pass in posts. It ends on 31 January"],
];

export default function AdminPlan() {
  return (
    <>
      {(["google", "bing", "chatgpt", "site"] as const).map((of) => <Doors key={of} of={of} />)}
      <section className="admin-card">
        <div className="panel-title"><h2>RemJobs and EzJobs today</h2><span>Measured {measured}</span></div>
        <div className="admin-table-wrap">
          <table className="admin-table plan-table">
            <thead><tr><th>What</th><th>RemJobs</th><th>EzJobs</th><th>What it means</th></tr></thead>
            <tbody>{compared.map(([what, rem, ez, means]) => <tr key={what}><td>{what}</td><td>{rem}</td><td><strong>{ez}</strong></td><td>{means}</td></tr>)}</tbody>
          </table>
        </div>
      </section>
      <section className="admin-card">
        <div className="panel-title"><h2>Who does what, and when</h2></div>
        <div className="admin-table-wrap">
          <table className="admin-table plan-table">
            <thead><tr><th>When</th><th>What happens without you</th><th>You</th></tr></thead>
            <tbody>{plan.map(([when, me, you]) => <tr key={when}><td>{when}</td><td>{me}</td><td>{you}</td></tr>)}</tbody>
          </table>
        </div>
        <p>Drafts wait in <a href="#marketing">Marketing</a>. Launch dates are in <a href="#launches">Launches</a>. Nobody can promise a number of visitors. Every Monday compare the figures here with the live ones on <a href="#google">Google</a>, <a href="#bing">Bing</a> and <a href="#chatgpt">ChatGPT</a>.</p>
      </section>
      <section className="admin-card">
        <div className="panel-title"><h2>What worked for RemJobs, and where we are</h2><span>From his posts of 3 and 17 December</span></div>
        <div className="admin-table-wrap">
          <table className="admin-table plan-table">
            <thead><tr><th>Step</th><th>EzJobs</th><th>Detail</th></tr></thead>
            <tbody>{steps.map(([step, state, ours]) => <tr key={step}><td>{step}</td><td><strong>{state}</strong></td><td>{ours}</td></tr>)}</tbody>
          </table>
        </div>
        <p>His own account: <a href="https://x.com/punyakrit_22/status/2128503511067631983" target="_blank" rel="noreferrer">how ChatGPT found RemJobs</a> and <a href="https://x.com/punyakrit_22/status/2133641069476917752" target="_blank" rel="noreferrer">what changed after</a>.</p>
      </section>
    </>
  );
}
