import { backendConfigured } from "../lib/backend";
import { useMemo, useRef, useState } from "react";
import { Button, ThemeProvider, useTheme } from "@mui/material";
import { MapPin, Pause, Play, Plus, Search } from "lucide-react";
import { AppLink, navigate } from "../lib/navigation";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import type { Company } from "../data/companies";
import { landingFriends } from "../data/landingFriends";
import { testimonials } from "../data/testimonials";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import FilmPlayer, { type FilmHandle } from "../components/FilmPlayer";
import PricingTiles from "../components/PricingTiles";
import Testimonials from "../components/Testimonials";
import { Reel, RotatingCompany, useInView } from "../components/LandingArt";
import "../landing-v2.css";
import "../landing-refresh.css";

// Chapters of the product film, in its own seconds.
const chapters = [
  {
    at: 0,
    end: 3.6,
    title: "Dive in from the globe",
    text: "Start with the whole world, land on London.",
    reel: "globe",
    label:
      "The EzJobs globe turning, then flying down to London as hiring pins appear",
  },
  {
    at: 3.6,
    end: 15.6,
    title: "See who is hiring",
    text: "Hover a pin for the company, open a crowded corner to see every role.",
    reel: "hiring",
    label:
      "Hovering company pins and opening a cluster of seven companies with their roles",
  },
  {
    at: 15.6,
    end: 18.4,
    title: "Search like you talk",
    text: "Type it how you'd say it. Typos and all, EzJobs knows what you mean.",
    reel: "search",
    label:
      "Typing senior product designer remote, with the search reading role, seniority and work mode",
  },
  {
    at: 18.4,
    end: 28,
    title: "Prioritise and track",
    text: "A Top pick lands in your tracker, then on your own map of applications.",
    reel: "track",
    label:
      "Making a role a Top pick, opening the tracker over the map and its Map view",
  },
];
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
      ? "Current London roles from public employer hiring feeds. Create an account to sync your shortlist, priorities and plans across browsers; guest discoveries stay in this browser. The film shows the experience with illustrative roles."
      : "The London prototype with illustrative roles and dated posting snapshots. Guest discoveries stay in this browser.",
  ],
  [
    "How fresh are the roles?",
    "EzJobs only lists roles posted in the last 21 days, newest first, across all of London, including roles open to anyone in the UK. Older roles are left out, even when they are still on an employer’s own job portal. Employer boards are checked through the day, busy ones every hour.",
  ],
  [
    "What does free include, and what does a pass add?",
    "Free gives you the whole map, search, saving, the tracker and the map tour, with 1 in 4 companies open, and half of their roles ready to read and apply. A weekly (£3.99), monthly (£11.99) or quarterly (£27.99) pass opens every company, every role and every employer link. Passes renew until you cancel, which you can do any time from your account.",
  ],
  [
    "Will there be an iOS and Android app?",
    "Yes, that is the plan. The mobile companion will focus on searching, filtering, saving and prioritising roles. The web workspace will support deeper research and application management. The responsive website is available today.",
  ],
];
const friendCompany = ([name, domain]: [string, string]): Company => ({
  id: `friend-${domain}`,
  name,
  mark: name[0],
  color: "#ffffff",
  ink: "#1d1d1f",
  city: "london",
  lat: 0,
  lng: 0,
  area: "",
  industry: "",
  stage: "",
  size: "",
  description: "",
  website: `https://${domain}`,
  jobs: [],
});

export default function Landing() {
  const theme = useTheme();
  const [landingTheme] = useState(() => tealTheme(theme));
  const [query, setQuery] = useState("");
  const [time, setTime] = useState(0);
  const [drift, setDrift] = useState(
    () =>
      !(
        typeof matchMedia === "function" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches
      ),
  );
  const film = useRef<FilmHandle>(null);
  const [stepsRef, stepsInView] = useInView<HTMLElement>();
  const [reels, setReels] = useState(true);
  const [friendsRef, friendsInView] = useInView<HTMLElement>();
  const [heroRef, heroInView] = useInView<HTMLElement>();
  const rows = useMemo(() => {
    const all = landingFriends.map(friendCompany);
    const third = Math.ceil(all.length / 3);
    return [
      all.slice(0, third),
      all.slice(third, third * 2),
      all.slice(third * 2),
    ];
  }, []);
  const active = chapters.findIndex((c) => time >= c.at && time < c.end);
  return (
    <ThemeProvider theme={landingTheme}>
      <div className="lp lp-refresh" data-palette="pink" style={tealVars}>
        <a className="skip-link" href="#landing-main">
          Skip to content
        </a>
        <header className="lp-nav">
          <Brand />
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#friends">Our community</a>
            <a href="#pricing">Pricing</a>
            <a href="#questions">Questions</a>
            <a href="/guides">Guides</a>
          </nav>
          <div className="lp-nav-end">
            <SoundToggle />
            <AppLink href="/login" className="lp-login">
              Log in
            </AppLink>
            <Button component={AppLink} href="/map" variant="contained">
              Explore jobs
            </Button>
          </div>
        </header>
        <main id="landing-main">
          <section
            ref={heroRef}
            className="lp-hero"
            aria-labelledby="landing-title"
          >
            <div className="lp-hero-copy">
              <span className="lp-chip">
                <i /> Global Jobs · A fresh perspective
              </span>
              <h1 id="landing-title">
                Your next role.
                <br />
                <span>
                  A whole new
                  <br />
                  perspective.
                </span>
              </h1>
              <p>
                Less searching in circles. See who’s hiring, find the roles that
                fit, and keep your next move in sight.
              </p>
              <form
                className="lp-search"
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
                  placeholder="Role, company or skill"
                  autoComplete="off"
                  maxLength={160}
                />
                <Button type="submit" variant="contained">
                  Explore jobs
                </Button>
              </form>
              <div className="lp-suggestions" aria-label="Try a search">
                <span>Try</span>
                {["Product designer", "Software engineer", "Remote"].map(
                  (term) => (
                    <AppLink
                      key={term}
                      href={`/map?view=jobs&q=${encodeURIComponent(term)}`}
                    >
                      {term}
                    </AppLink>
                  ),
                )}
              </div>
              <div className="lp-hint">
                <MapPin size={14} aria-hidden="true" />
                <span>London first. More places to come.</span>
              </div>
              <span className="lp-guest-note">
                Start free. No account or card needed to explore.
              </span>
            </div>
            <div className="lp-hero-film">
              <div className="lp-preview-label">
                <span>
                  <i /> A little direction changes everything.
                </span>
                <span>01 / DISCOVER</span>
              </div>
              <FilmPlayer ref={film} onTime={setTime} />
              <div
                className="lp-film-chapters"
                aria-label="Explore the product film"
              >
                {chapters.map((chapter, i) => (
                  <button
                    key={chapter.reel}
                    type="button"
                    aria-pressed={active === i}
                    onClick={() => film.current?.seek(chapter.at + 0.05)}
                  >
                    <span>0{i + 1}</span>
                    {["Explore", "Discover", "Find your fit", "Track"][i]}
                  </button>
                ))}
              </div>
              <div className="lp-film-footnote">
                <span>The product in motion. Illustrative roles.</span>
                <span>Find. Save. Make your move.</span>
              </div>
              <div className="lp-hiring-line">
                <span>Find opportunities at</span>
                <RotatingCompany playing={drift && heroInView} />
                <button
                  type="button"
                  className="lp-motion-toggle"
                  aria-label={
                    drift ? "Pause company rotation" : "Play company rotation"
                  }
                  aria-pressed={!drift}
                  onClick={() => setDrift((d) => !d)}
                >
                  {drift ? <Pause size={13} /> : <Play size={13} />}
                </button>
              </div>
            </div>
          </section>

          <section
            className="lp-principles"
            aria-label="Built around your job search"
          >
            <article>
              <span>01 / FRESH BY DESIGN</span>
              <h2>A fresher starting point.</h2>
              <p>
                Only roles from the last 21 days. Older postings stay out of
                your search.
              </p>
            </article>
            <article>
              <span>02 / STRAIGHT TO THE SOURCE</span>
              <h2>Meet your next employer.</h2>
              <p>
                Read the role, then apply on the employer’s own portal. You stay
                in control.
              </p>
            </article>
            <article>
              <span>03 / KEEP YOUR MOMENTUM</span>
              <h2>Every next step, in view.</h2>
              <p>
                Save your shortlist. Prioritise a role. Keep your notes and next
                steps together.
              </p>
            </article>
          </section>

          <section
            ref={stepsRef}
            className="lp-steps"
            id="how-it-works"
            aria-labelledby="steps-title"
            data-play={stepsInView}
            style={
              {
                "--progress": Math.max(0, active) / (chapters.length - 1),
              } as React.CSSProperties
            }
          >
            <div className="lp-steps-head">
              <div>
                <span className="lp-eyebrow">A simpler kind of job search</span>
                <h2 id="steps-title">
                  Find your bearings. Then your next move.
                </h2>
              </div>
              <button
                type="button"
                className="lp-motion-toggle"
                aria-pressed={!reels}
                onClick={() => setReels((r) => !r)}
              >
                {reels ? <Pause size={14} /> : <Play size={14} />}
                {reels ? "Pause reels" : "Play reels"}
              </button>
            </div>
            <ol>
              {chapters.map((c, i) => (
                <li key={c.title} style={{ "--i": i } as React.CSSProperties}>
                  <article
                    className={`lp-step ${active === i ? "is-active" : ""}`}
                  >
                    <Reel
                      name={c.reel}
                      label={c.label}
                      playing={reels && stepsInView}
                      delay={i * 450}
                    />
                    <span className="lp-step-n" aria-hidden="true">
                      {i + 1}
                    </span>
                    <button
                      type="button"
                      className="lp-step-body"
                      aria-pressed={active === i}
                      onClick={() => film.current?.seek(c.at + 0.05)}
                    >
                      <strong>{c.title}</strong>
                      <span>{c.text}</span>
                      <i className="lp-step-bar" aria-hidden="true">
                        <b
                          style={{
                            transform: `scaleX(${active === i ? Math.min(1, (time - c.at) / (c.end - c.at)) : active > i ? 1 : 0})`,
                          }}
                        />
                      </i>
                      <span className="sr-only">
                        Play this part of the film above
                      </span>
                    </button>
                  </article>
                </li>
              ))}
            </ol>
          </section>

          <section
            ref={friendsRef}
            className="lp-friends"
            id="friends"
            aria-labelledby="friends-title"
          >
            <div className="lp-section-head">
              <h2 id="friends-title">
                Used by friends from some pretty cool places.
              </h2>
              <button
                type="button"
                className="lp-motion-toggle"
                aria-pressed={!drift}
                onClick={() => setDrift((d) => !d)}
              >
                {drift ? <Pause size={14} /> : <Play size={14} />}
                {drift ? "Pause motion" : "Play motion"}
              </button>
            </div>
            <div
              className={`lp-logo-rows ${drift && friendsInView ? "drifting" : ""}`}
            >
              {rows.map((row, r) => (
                <div
                  className={`lp-logo-row ${r % 2 ? "reverse" : ""}`}
                  key={r}
                >
                  <div className="lp-logo-track">
                    {[...row, ...row].map((c, i) => (
                      <span
                        className="lp-logo"
                        key={`${c.id}-${i}`}
                        aria-hidden={i >= row.length}
                      >
                        <BrandMark company={c} />
                        <small>{c.name}</small>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          {testimonials.length > 0 && <Testimonials items={testimonials} />}

          <section
            className="lp-pricing"
            id="pricing"
            aria-labelledby="pricing-title"
          >
            <div className="lp-section-head">
              <span className="lp-eyebrow">
                A little investment in what’s next
              </span>
              <h2 id="pricing-title">
                Start with a look. Stay for the possibilities.
              </h2>
              <p>
                Explore free with 1 in 4 companies open and half their roles
                available. A pass opens every company and every role.
              </p>
            </div>
            <PricingTiles showFree />
            <p className="pricing-worth">
              Paid passes renew automatically. Cancel any time from your
              account.
            </p>
          </section>

          <section
            className="lp-questions"
            id="questions"
            aria-labelledby="questions-title"
          >
            <div className="lp-questions-aside">
              <span className="lp-eyebrow">A few things to know</span>
              <h2 id="questions-title">Good questions. Clear answers.</h2>
              <p>
                Everything about how EzJobs works, what is free and what a pass
                adds.
              </p>
              <div className="lp-curious">
                <strong>Still curious?</strong>
                <span>
                  The quickest answer is the map itself. No account needed.
                </span>
                <Button component={AppLink} href="/map" variant="contained">
                  Explore jobs
                </Button>
              </div>
            </div>
            <div className="lp-questions-list">
              {questions.map(([question, answer]) => (
                <details key={question}>
                  <summary>
                    {question}
                    <Plus size={18} aria-hidden="true" />
                  </summary>
                  <p>{answer}</p>
                </details>
              ))}
            </div>
          </section>
        </main>
        <footer className="lp-footer">
          <div>
            <Brand />
            <span>Discover. Prioritise. Apply.</span>
          </div>
          <nav aria-label="Footer navigation">
            <AppLink href="/map">Explore jobs</AppLink>
            <AppLink href="/tracker">Application tracker</AppLink>
            <a href="/guides">Guides</a>
            <AppLink href="/pricing">Pricing</AppLink>
            <AppLink href="/login">Your account</AppLink>
          </nav>
          <nav className="lp-listed" aria-label="Where EzJobs is listed">
            <a
              href="https://trustmrr.com/startup/ezjobs"
              target="_blank"
              rel="noopener noreferrer"
            >
              Listed on <strong>TrustMRR</strong>
            </a>
            <a
              href="https://www.codehype.ai/product/ezjobs?utm_source=codehype_badge"
              target="_blank"
              rel="noopener noreferrer"
            >
              Featured on <strong>CodeHype</strong>
            </a>
          </nav>
          <small>
            Starting in London, UK.{" "}
            {backendConfigured
              ? "Roles from employer hiring feeds; availability can change."
              : "Prototype with illustrative data."}
          </small>
        </footer>
      </div>
    </ThemeProvider>
  );
}
