import { backendConfigured } from "../lib/backend";
import { previewRoleLink } from "../lib/previewLinks";
import { useEffect, useState } from "react";
import { Button, ThemeProvider, createTheme, useTheme } from "@mui/material";
import { MapPin, Search, Plus, Smartphone, Laptop } from "lucide-react";
import { AppLink, navigate } from "../lib/navigation";
import { companies } from "../data/companies";
import { actions } from "../lib/designTokens";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import LandingAtlas from "../components/LandingAtlas";
import LandingFeatures from "../components/LandingFeatures";
import LandingJourney from "../components/LandingJourney";
import "../landing.css";
import "../features.css";
const london = companies.filter((company) => company.city === "london");
const questions = [
  [
    "How does EzJobs work?",
    "Discover companies and roles on the London map. Save what interests you and choose your Top picks. Those roles appear in your application tracker, where you can prepare, open the employer’s posting and manage each next step.",
  ],
  [
    "Can I apply directly from EzJobs?",
    "Roles with a sourced posting link take you to the employer’s application portal. After you apply there, mark the role as applied in your tracker. Visiting a posting never changes your application status automatically.",
  ],
  [
    "What can I explore today?",
    backendConfigured
      ? "Explore current London roles from public employer hiring feeds. Create an account to sync your shortlist, priorities and application plans across browsers. Guest discoveries stay in this browser. Landing-page cards illustrate the experience; availability is shown in the product."
      : "Explore the London prototype with illustrative roles and dated employer posting snapshots. Guest discoveries stay in this browser.",
  ],
  [
    "Will there be an iOS and Android app?",
    "Yes, that is the plan. The mobile companion will focus on searching, filtering, saving and prioritising roles. The web workspace will support deeper research and application management. The responsive website is available today.",
  ],
];
export default function Landing() {
  const theme = useTheme();
  const [landingTheme] = useState(() =>
    createTheme(theme, {
      palette: {
        primary: {
          main: actions.primary,
          dark: actions.hover,
          contrastText: "#fff",
        },
        text: { primary: "#282522", secondary: "#69635c" },
      },
    }),
  );
  const [query, setQuery] = useState("");
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.06 },
    );
    document
      .querySelectorAll(".landing-section")
      .forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return (
    <ThemeProvider theme={landingTheme}>
      <div className="landing-page landing-reimagined">
        <a className="skip-link" href="#landing-main">
          Skip to content
        </a>
        <header className="landing-nav">
          <Brand />
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#your-tracker">Your tracker</a>
            <a href="#london-first">London first</a>
          </nav>
          <div>
            <SoundToggle />
            <AppLink href="/login">Log in</AppLink>
            <Button component={AppLink} href="/map" variant="contained">
              Explore EzJobs
            </Button>
          </div>
        </header>
        <main id="landing-main">
          <section className="landing-opening" aria-labelledby="landing-title">
            <div className="landing-opening-copy">
              <a href="#london-first" className="landing-launch">
                <span /> JOBS, WITH A SENSE OF PLACE{" "}
                <span>Starting in London</span>
              </a>
              <h1 id="landing-title">
                Find your next role.
                <br />
                <span>See the bigger picture.</span>
              </h1>
              <p>
                Explore companies on the map. Prioritise the roles you want
                <br className="landing-desktop-break" /> and take each
                application forward in your own workspace.
              </p>
              <form
                className="landing-search"
                onSubmit={(event) => {
                  event.preventDefault();
                  navigate(
                    `/map?view=jobs${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`,
                  );
                }}
              >
                <Search size={20} aria-hidden="true" />
                <label className="sr-only" htmlFor="landing-role-search">
                  Search roles, companies or skills
                </label>
                <input
                  id="landing-role-search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Your next role, company or skill"
                  autoComplete="off"
                  maxLength={160}
                />
                <Button type="submit" variant="contained">
                  Explore London
                </Button>
              </form>
              <div className="landing-search-hint">
                <MapPin size={12} />
                <span>London first</span>
                <i />
                <span>No account needed to explore</span>
              </div>
            </div>
            <LandingAtlas />
            <div className="landing-company-strip">
              <span>
                Explore the companies.
                <br />
                <strong>Get to know the roles.</strong>
              </span>
              <div>
                {london.slice(0, 6).map((company) => (
                  <AppLink
                    key={company.id}
                    href={previewRoleLink(company, company.jobs[0])}
                  >
                    <BrandMark company={company} small />
                    <span>{company.name}</span>
                  </AppLink>
                ))}
              </div>
              <small>Illustrative company selection</small>
            </div>
          </section>
          <LandingFeatures />
          <LandingJourney />
          <section
            className="landing-section companion-banner"
            id="london-first"
            aria-labelledby="companion-title"
          >
            <div className="companion-icons" aria-hidden="true">
              <Smartphone size={30} />
              <span>+</span>
              <Laptop size={39} />
            </div>
            <div>
              <span className="feature-number">
                LONDON FIRST. MORE CITIES TO COME.
              </span>
              <h2 id="companion-title">
                Find it on the go. Take it forward on the web.
              </h2>
              <p>
                Search, filter and prioritise from your phone today. The planned
                iOS and Android companions will focus on discovery, with
                research and application management on the web.
              </p>
            </div>
            <Button component={AppLink} href="/map" variant="contained">
              Explore the web workspace
            </Button>
          </section>
          <section
            className="landing-section landing-questions"
            aria-labelledby="landing-questions-title"
          >
            <div>
              <span className="landing-eyebrow">A FEW THINGS TO KNOW</span>
              <h2 id="landing-questions-title">A few practical details.</h2>
              <p>What you can try today.</p>
            </div>
            <div>
              {questions.map(([question, answer]) => (
                <details key={question}>
                  <summary>
                    {question}
                    <Plus size={18} />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
        <footer className="landing-end">
          <div>
            <Brand />
            <span>Discover. Prioritise. Apply.</span>
            <nav aria-label="Footer navigation">
              <AppLink href="/map">Explore London</AppLink>
              <AppLink href="/tracker">Application tracker</AppLink>
              <AppLink href="/login">Your account</AppLink>
            </nav>
          </div>
          <div className="landing-end-meta">
            <span>Starting in London, UK.</span>
            <span>
              {backendConfigured
                ? "London roles from employer hiring feeds. Availability can change."
                : "Prototype · Illustrative data and dated posting snapshots."}
            </span>
          </div>
        </footer>
      </div>
    </ThemeProvider>
  );
}
