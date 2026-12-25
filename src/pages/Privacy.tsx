import Brand from "../components/Brand";
import { CookieChoices, useAnalyticsConsent } from "../components/CookieConsent";
import { AppLink } from "../lib/navigation";
import "../privacy.css";

export default function Privacy() {
  const consent = useAnalyticsConsent();
  return <div className="privacy-page">
    <header><Brand /><AppLink href="/map">Explore jobs</AppLink></header>
    <main>
      <h1>Privacy and cookies</h1>
      <p>Updated 25 December 2026</p>
      <p>EzJobs uses optional analytics from PostHog and Vercel to understand which pages and job discovery tools people use, where visits come from, and whether our passes are useful. Analytics starts only after you accept. Rejecting it does not affect your access to EzJobs.</p>
      <section className="privacy-choice" aria-labelledby="privacy-choice-title">
        <h2 id="privacy-choice-title">Your analytics choice</h2>
        <p role="status">{consent === "accepted" ? "Optional analytics is on in this browser." : consent === "declined" ? "Optional analytics is off in this browser." : "You have not chosen yet. Optional analytics is off."}</p>
        <CookieChoices />
      </section>
      <h2>What analytics records</h2>
      <p>With your consent, we record page views; the city catalogue you explore (called a hub); public company names and role titles you open or save; locked role clicks; pass views and clicks; and searches. Search events contain categories and counts, never the text you type. We also record campaign source, medium and campaign tags from links, after filtering them.</p>
      <p>Confirmed Stripe checkout and subscription cancellation events include the pass length, currency and amount. Checkout completion uses the amount Stripe confirms in GBP, including any discount. No card details are sent to PostHog.</p>
      <h2>What stays private</h2>
      <p>We do not send your name, email, password, application notes, search text, precise location, form values or full page URL queries to analytics. Session replay, screen recording and automatic click or form capture are disabled. PostHog event IP addresses are replaced with a placeholder and its location enrichment is disabled.</p>
      <p>Whatever you choose, our servers add up how many visits to job pages come from each search engine, AI assistant or social site. This is one daily total per service. It uses no cookies and holds nothing about you or your device.</p>
      <h2>Anonymous visits and accounts</h2>
      <p>After you accept, PostHog stores a random analytics identifier in this browser’s local storage. If you sign up or sign in while analytics is on, we identify you only by your internal EzJobs account ID. This links your earlier consented visits with your account activity. It does not tell us the identity of an anonymous visitor. Signing out resets the analytics identity.</p>
      <p>These identifiers are pseudonymous data. They are used to understand EzJobs, not to identify you across other websites or target advertising.</p>
      <h2>CVs and applications</h2>
      <p>Your browser reads the CV you choose. EzJobs does not upload it to your account. When you check auto-apply availability, our server checks the employer’s published form. If you choose Send application, your browser sends your CV, contact details and answers directly to that employer through Recruitee. The employer’s privacy policy applies. We keep a marker in this browser for that role and account to help prevent repeat submissions. Your tracker records a confirmed application.</p>
      <p>The optional Chrome extension shares your chosen CV and contact details with the selected employer’s Greenhouse or Lever form when you choose Fill employer form. The portal can process files as soon as they are attached. Review the form and submit it there.</p>
      <h2>Weekly job emails</h2>
      <p>If you ask for a weekly email, we store that search with your account and send its new jobs to your account’s email address, once a week. The emails are sent through <a href="https://resend.com/legal/privacy-policy" target="_blank" rel="noopener noreferrer">Resend</a>. Every email has a link that stops it, and you can also stop it on the Job List or under Your data in the account menu. Deleting your account deletes these searches.</p>
      <h2>Your choice and storage</h2>
      <p>We store your choice and its date locally so we can respect it on future visits. For signed-in accounts we also store the choice securely with your account, so billing events respect your consent. Choosing Reject above stops further analytics, clears the browser’s analytics identifier and disables future billing analytics once the account preference is saved. It does not erase events already recorded.</p>
      <p>Your login, saves, application work, map preferences and billing still use the storage needed to provide the service. Your choice applies to this browser; make it again on another browser or after clearing site storage. You can return here from the footer or the account menu at any time.</p>
      <h2>Providers and your data</h2>
      <p>PostHog processes product analytics in its European Union cloud region. See <a href="https://posthog.com/privacy" target="_blank" rel="noopener noreferrer">PostHog’s privacy policy</a> for details.</p>
      <p>Vercel Web Analytics records page views for aggregate traffic reports, including referrer, device and approximate location. It uses no analytics cookies. We send Vercel standardised page URLs without query strings or fragments. See <a href="https://vercel.com/docs/analytics/privacy-policy" target="_blank" rel="noopener noreferrer">Vercel’s Web Analytics privacy documentation</a>.</p>
      <p>You can export or delete your EzJobs account data from Your data in the account menu. Account exports contain the information held by EzJobs; they do not include historical events held separately by PostHog.</p>
    </main>
    <footer><AppLink href="/">Home</AppLink><AppLink href="/map">Explore jobs</AppLink></footer>
  </div>;
}
