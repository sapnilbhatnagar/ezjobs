import { useEffect, useState } from "react";
import { Button, ThemeProvider, createTheme, useTheme } from "@mui/material";
import { MapPin, Search, Star, Plus, Smartphone, Laptop } from "lucide-react";
import { AppLink, navigate } from "../lib/navigation";
import { companies } from "../data/companies";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import LandingAtlas from "../components/LandingAtlas";
import LandingJourney from "../components/LandingJourney";
import "../landing.css";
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
    "This is an interactive London prototype with illustrative roles and a small set of dated employer posting snapshots. Saved roles and application notes stay in this browser. Accounts, cross-device sync and native apps are planned.",
  ],
  [
    "Will there be an iOS and Android app?",
    "Yes, that is the plan. The mobile companion will focus on searching, filtering, saving and prioritising roles. The web workspace will support deeper research and application management. Today you can explore the responsive web prototype.",
  ],
];
export default function Landing() {
  const theme = useTheme();
  const [landingTheme] = useState(() =>
    createTheme(theme, {
      palette: {
        primary: { main: "#282522", contrastText: "#fff" },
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
            <a href="#everyday">On your terms</a>
            <a href="#london-first">London first</a>
          </nav>
          <div>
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
                <span /> MADE FOR YOUR NEXT CHAPTER{" "}
                <span>Starting in London</span>
              </a>
              <h1 id="landing-title">
                Good work.
                <br />
                <span>Closer than you think.</span>
              </h1>
              <p>
                A whole city of possibilities. Find your people, pick your roles
                <br className="landing-desktop-break" /> and make your next
                move, all in one place.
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
                Familiar names.
                <br />
                <strong>New possibilities.</strong>
              </span>
              <div>
                {london.slice(0, 6).map((company) => (
                  <AppLink
                    key={company.id}
                    href={`/map?job=${company.jobs[0].id}&view=jobs`}
                  >
                    <BrandMark company={company} small />
                    <span>{company.name}</span>
                  </AppLink>
                ))}
              </div>
              <small>Companies in the prototype</small>
            </div>
          </section>
          <LandingJourney />
          <section
            id="everyday"
            className="landing-section everyday"
            aria-labelledby="everyday-title"
          >
            <div className="everyday-copy">
              <span className="landing-eyebrow">
                A LITTLE CURIOSITY GOES A LONG WAY
              </span>
              <h2 id="everyday-title">
                A coffee break.
                <br />A new possibility.
              </h2>
              <p>
                Find a role on your way out. Make it a priority. Come back with
                a little more time and a clear place to start.
              </p>
              <div className="everyday-modes">
                <div>
                  <Smartphone size={21} />
                  <span>
                    <strong>Discover anywhere</strong>
                    <small>Search, filter and prioritise on mobile.</small>
                  </span>
                </div>
                <div>
                  <Laptop size={21} />
                  <span>
                    <strong>Make your move on the web</strong>
                    <small>
                      Research, prepare and track every application.
                    </small>
                  </span>
                </div>
              </div>
              <Button component={AppLink} href="/map" variant="contained">
                Find something worth saving
              </Button>
              <small className="everyday-note">
                Explore the web prototype today. Native iOS and Android apps are
                planned.
              </small>
            </div>
            <div className="everyday-stage">
              <div className="everyday-orbit" aria-hidden="true" />
              <span className="everyday-type" aria-hidden="true">
                what
                <br />
                if?
              </span>
              <div className="everyday-phone">
                <div className="everyday-phone-camera" />
                <div className="everyday-phone-header">
                  <Brand />
                  <span>9:41</span>
                </div>
                <div className="everyday-phone-title">
                  Your next move.<span>Somewhere around here.</span>
                </div>
                <div className="everyday-phone-map" aria-hidden="true">
                  <div className="everyday-phone-river" />
                  {london.slice(0, 4).map((company, index) => (
                    <div
                      key={company.id}
                      className={`everyday-phone-pin everyday-pin-${index}`}
                    >
                      <BrandMark company={company} small />
                    </div>
                  ))}
                  <span>SHOREDITCH</span>
                </div>
                <div className="everyday-phone-job">
                  <div>
                    <BrandMark company={london[0]} small />
                    <span>
                      <strong>Backend Engineer III</strong>
                      <small>Monzo · London</small>
                    </span>
                  </div>
                  <p>
                    £85–110k <span>Remote</span>
                  </p>
                  <span className="everyday-phone-priority">
                    <Star size={13} fill="currentColor" /> Top pick
                  </span>
                </div>
                <div className="everyday-phone-nav">
                  <span>
                    <MapPin size={17} />
                    Explore
                  </span>
                  <span>
                    <Star size={17} />
                    Priorities
                  </span>
                </div>
              </div>
              <div className="everyday-handoff">
                <Star size={19} fill="currentColor" />
                <span>
                  <strong>A good find, kept close.</strong>
                  <small>Ready for your next step on the web.</small>
                </span>
              </div>
              <span className="everyday-concept">Mobile companion concept</span>
            </div>
          </section>
          <section
            id="london-first"
            className="landing-section london-invitation"
            aria-labelledby="london-title"
          >
            <div>
              <span className="landing-eyebrow">
                <span /> ONE CITY. SO MANY POSSIBILITIES.
              </span>
              <h2 id="london-title">
                Hello, London<span>.</span>
              </h2>
              <p>
                Big ambitions. Favourite neighbourhoods. Your next team.
                <br />
                We’re starting here, with more cities to come.
              </p>
            </div>
            <div className="london-boroughs">
              {["Shoreditch", "Soho", "Clerkenwell", "Southwark"].map(
                (area, index) => (
                  <AppLink key={area} href={`/map?q=${area}`}>
                    <span>0{index + 1}</span>
                    <MapPin size={17} />
                    {area}
                    <Plus size={18} />
                  </AppLink>
                ),
              )}
            </div>
          </section>
          <section
            className="landing-section landing-questions"
            aria-labelledby="landing-questions-title"
          >
            <div>
              <span className="landing-eyebrow">A FEW THINGS TO KNOW</span>
              <h2 id="landing-questions-title">A little clarity.</h2>
              <p>Before your next chapter.</p>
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
          <section className="landing-section landing-last-call">
            <span className="landing-eyebrow">
              YOUR NEXT CHAPTER IS OUT THERE
            </span>
            <h2>
              Go on.
              <br />
              Get a little curious<span>.</span>
            </h2>
            <Button component={AppLink} href="/map" variant="contained">
              Find your next role <MapPin size={17} />
            </Button>
            <p>Start with London. See where it takes you.</p>
            <div className="last-call-rings" aria-hidden="true">
              <span />
              <span />
              <span />
            </div>
          </section>
        </main>
        <footer className="landing-end">
          <div>
            <Brand />
            <span>A different perspective on your next move.</span>
            <nav aria-label="Footer navigation">
              <AppLink href="/map">Explore London</AppLink>
              <AppLink href="/tracker">Application tracker</AppLink>
              <AppLink href="/login">Account preview</AppLink>
            </nav>
          </div>
          <div className="landing-end-word" aria-hidden="true">
            ezjobs<span>.</span>
          </div>
          <div className="landing-end-meta">
            <span>London, UK · Built around possibility.</span>
            <span>
              Prototype · Illustrative data and dated posting snapshots.
            </span>
          </div>
        </footer>
      </div>
    </ThemeProvider>
  );
}
