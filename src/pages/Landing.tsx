import { useEffect } from "react";
import OpportunityScene from "../components/OpportunityScene";
import { Button } from "@mui/material";
import {
  BriefcaseBusiness,
  CircleDot,
  Globe,
  Laptop,
  MapPin,
  PanelsTopLeft,
  Search,
  Smartphone,
  Star,
} from "lucide-react";
import { AppLink } from "../lib/navigation";
import { companies } from "../data/companies";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import MapPreview from "../components/MapPreview";
const examples = companies.filter((c) => c.city === "london").slice(0, 6);
export default function Landing() {
  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-revealed");
            observer.unobserve(entry.target);
          }
        }),
      { threshold: 0.08 },
    );
    document
      .querySelectorAll(".landing-section")
      .forEach((node) => observer.observe(node));
    return () => observer.disconnect();
  }, []);
  return (
    <div className="landing-page">
      <a className="skip-link" href="#landing-main">
        Skip to content
      </a>
      <header className="landing-header">
        <Brand />
        <nav aria-label="Main navigation">
          <a href="#how-it-works">How it works</a>
          <a href="#application-tracker">The tracker</a>
          <a href="#london-first">London first</a>
        </nav>
        <div>
          <AppLink className="landing-login" href="/login">
            Log in
          </AppLink>
          <Button component={AppLink} href="/map" variant="contained">
            Explore the map
          </Button>
        </div>
      </header>
      <main id="landing-main">
        <section className="landing-hero">
          <div className="hero-intro">
            <div className="hero-copy">
              <span className="launch-pill">
                <span />
                London first. Your next chapter starts here.
              </span>
              <h1>
                Big possibilities.
                <br />A little{" "}
                <span className="hero-closer">
                  closer.
                  <MapPin size={42} />
                </span>
              </h1>
              <p>
                Find your kind of work, in your kind of place. Explore companies
                on the map, pick the roles you love and turn a good find into
                your next move.
              </p>
              <div className="landing-hero-actions">
                <Button
                  component={AppLink}
                  href="/map"
                  variant="contained"
                  startIcon={<MapPin size={17} />}
                >
                  Find my next role
                </Button>
                <Button
                  component={AppLink}
                  href="/tracker?example=1"
                  variant="outlined"
                >
                  See the tracker
                </Button>
              </div>
              <small>No account needed to explore the prototype.</small>
              <div className="hero-company-stack">
                <div>
                  {examples.slice(0, 4).map((company) => (
                    <BrandMark key={company.id} company={company} small />
                  ))}
                </div>
                <span>
                  Familiar companies.
                  <br />
                  <strong>A fresh way to find them.</strong>
                </span>
              </div>
            </div>
            <OpportunityScene />
          </div>
          <div className="product-preview-heading">
            <span className="section-kicker">
              LESS SCROLLING. MORE DISCOVERING.
            </span>
            <h2>See what’s around you.</h2>
            <p>
              A city full of possibility. An entirely different perspective.
            </p>
          </div>
          <div className="hero-map-frame">
            <div className="preview-window-bar">
              <Brand />
              <span>
                <CircleDot size={12} />
                Discover · London
              </span>
              <div>
                <span />
                <span />
                <span />
              </div>
            </div>
            <MapPreview />
          </div>
          <div className="landing-proof">
            <span>
              <MapPin size={15} />
              Location comes first
            </span>
            <span>
              <Star size={15} />
              Your priorities, your pace
            </span>
            <span>
              <PanelsTopLeft size={15} />
              Every next step in one place
            </span>
          </div>
        </section>
        <section id="how-it-works" className="landing-section journey-section">
          <div className="section-heading">
            <span className="section-kicker">
              A LITTLE LESS SEARCH. A LOT MORE DIRECTION.
            </span>
            <h2>
              From “what’s out there?”
              <br />
              to “this is the one.”
            </h2>
            <p>
              A connected journey, from your first look to your next
              conversation.
            </p>
          </div>
          <div className="journey-cards">
            {[
              {
                number: "01",
                icon: MapPin,
                title: "Find your place.",
                text: "Explore roles and companies in London. Filter by the work you want and the way you want to work.",
                tag: "Discover on the map",
              },
              {
                number: "02",
                icon: Star,
                title: "Keep the possibilities.",
                text: "Read the job description, save a role, then choose your top picks for application.",
                tag: "Make it a priority",
              },
              {
                number: "03",
                icon: PanelsTopLeft,
                title: "Make your next move.",
                text: "Open the employer posting, prepare your application and keep your stages, notes and follow-ups together.",
                tag: "Move it forward",
              },
            ].map((step) => (
              <article key={step.number}>
                <span className="journey-number">{step.number}</span>
                <div className="journey-icon">
                  <step.icon size={24} />
                </div>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
                <span className="journey-tag">{step.tag}</span>
              </article>
            ))}
          </div>
        </section>
        <section className="landing-section neighbourhood-section">
          <div>
            <span className="section-kicker">OPPORTUNITY HAS A LOCATION</span>
            <h2>
              A different view
              <br />
              of your working world.
            </h2>
            <p>
              Your next team might be down the street, across the city or
              working remotely. Start with a place, then find the work that
              fits.
            </p>
            <div className="area-links">
              {["Shoreditch", "Soho", "Clerkenwell", "Southwark"].map(
                (area) => (
                  <AppLink key={area} href={`/map?q=${area}`}>
                    <MapPin size={13} />
                    {area}
                  </AppLink>
                ),
              )}
            </div>
            <Button
              component={AppLink}
              href="/map?view=jobs"
              variant="outlined"
            >
              Find your kind of work
            </Button>
          </div>
          <div className="neighbourhood-visual">
            <MapPreview compact />
            <span className="neighbourhood-label glass">
              <Search size={18} />
              <span>
                <strong>Around the corner.</strong>
                <small>Or a whole new direction.</small>
              </span>
            </span>
          </div>
        </section>
        <section
          id="application-tracker"
          className="landing-section landing-tracker-section"
        >
          <div className="section-heading">
            <span className="section-kicker">
              THE GOOD ONES DESERVE A NEXT STEP
            </span>
            <h2>
              Your possibilities.
              <br />
              <span>A little more organised.</span>
            </h2>
            <p>
              Top picks flow from the map into a calm application workspace.
              <br className="desktop-break" /> Give each role a plan, then keep
              the conversation moving.
            </p>
          </div>
          <div className="landing-tracker-preview">
            <div className="tracker-preview-title">
              <div>
                <PanelsTopLeft size={19} />
                <strong>My applications</strong>
              </div>
              <span>Illustrative tracker preview</span>
            </div>
            <div className="mini-board">
              {["Prioritised", "Preparing", "Applied"].map((stage, i) => (
                <div key={stage}>
                  <h3>
                    <span />
                    {stage}
                    <small>1</small>
                  </h3>
                  <article>
                    <BrandMark company={examples[i]} small />
                    <small>{examples[i].name}</small>
                    <h4>{examples[i].jobs[0].title}</h4>
                    <p>
                      {
                        [
                          "Read the role requirements",
                          "Adapt my CV to the posting",
                          "Follow up with the team",
                        ][i]
                      }
                    </p>
                    <span>
                      <Star size={11} />
                      Top pick
                    </span>
                  </article>
                </div>
              ))}
            </div>
            <div className="tracker-preview-footer">
              <span>
                <CircleDot size={13} />A clear next step for every role.
              </span>
              <AppLink href="/tracker?example=1">
                Try the example tracker
              </AppLink>
            </div>
          </div>
          <div className="tracker-feature-row">
            <span>
              <BriefcaseBusiness size={18} />
              Application stages
            </span>
            <span>
              <PanelsTopLeft size={18} />
              List and board views
            </span>
            <span>
              <CircleDot size={18} />
              Notes and follow-ups
            </span>
          </div>
        </section>
        <section className="landing-section companion-section">
          <div className="companion-visual">
            <div className="phone-preview">
              <div className="phone-island" />
              <Brand />
              <div className="phone-search">
                <Search size={12} />
                Find your next role
                <MapPin size={12} />
              </div>
              <div className="phone-filter-pills">
                <span>Engineering</span>
                <span>Hybrid</span>
              </div>
              <div className="phone-map-drawing">
                <div />
                <span className="phone-map-water" />
                {examples.slice(0, 3).map((company, i) => (
                  <span
                    className={`phone-mark phone-mark-${i}`}
                    key={company.id}
                  >
                    <BrandMark company={company} small />
                  </span>
                ))}
              </div>
              <article>
                <span>YOUR NEXT POSSIBILITY</span>
                <h4>Backend Engineer III</h4>
                <small>Monzo · London / UK Remote</small>
                <div>
                  <Star size={12} fill="currentColor" />
                  Top pick
                </div>
              </article>
              <div className="phone-bottom">
                <MapPin size={15} />
                <BriefcaseBusiness size={15} />
                <Star size={15} />
              </div>
            </div>
            <span className="companion-float glass">
              <Laptop size={20} />
              <span>
                <strong>Pick it up on the web.</strong>
                <small>Your next steps, all together.</small>
              </span>
            </span>
          </div>
          <div>
            <span className="section-kicker">
              FIND IT ON THE GO. TAKE IT FURTHER ON THE WEB.
            </span>
            <h2>
              A small moment.
              <br />A bigger possibility.
            </h2>
            <p>
              The mobile companion is designed for searching, filtering and
              prioritising. The web gives you room to research, apply and follow
              up.
            </p>
            <div className="platform-labels">
              <span>
                <Smartphone size={16} />
                iOS & Android in the roadmap
              </span>
              <span>
                <Globe size={16} />
                Web prototype available now
              </span>
            </div>
            <Button component={AppLink} href="/map" variant="outlined">
              Explore the web prototype
            </Button>
          </div>
        </section>
        <section id="london-first" className="landing-section london-section">
          <div>
            <span className="section-kicker">
              ONE CITY. SO MANY POSSIBILITIES.
            </span>
            <h2>
              London first.
              <br />
              More places to follow.
            </h2>
            <p>
              We’re starting with London and expanding city by city. A focused
              beginning, with room for your next chapter.
            </p>
            <Button component={AppLink} href="/map" variant="contained">
              Explore London
            </Button>
          </div>
          <div className="london-card">
            <span className="london-coordinate">51.5072° N · 0.1276° W</span>
            <div className="london-pin">
              <MapPin size={46} />
            </div>
            <h3>London</h3>
            <p>United Kingdom</p>
            <span className="launch-pill">
              <span />
              Launch geography
            </span>
            <div className="expansion-note">
              More UK cities and international geographies will follow as
              coverage grows.
            </div>
          </div>
        </section>
        <section className="landing-section faq-section">
          <div>
            <span className="section-kicker">
              A FEW THINGS YOU MIGHT BE WONDERING
            </span>
            <h2>A little clarity.</h2>
          </div>
          <div>
            {[
              {
                q: "What can I try in the prototype?",
                a: "Explore the London map, read role descriptions, prioritise jobs and manage application stages, notes and follow-ups. Your work is saved in this browser.",
              },
              {
                q: "Where do I submit my application?",
                a: "Source-backed roles open the exact employer or ATS posting in a new tab. Submit there, then mark the role as applied in your EzJobs tracker. Example roles are labelled and do not have a live apply link.",
              },
              {
                q: "Are the iOS and Android apps available?",
                a: "They are part of the product roadmap. For now, the responsive web prototype demonstrates the mobile discovery and prioritisation flow.",
              },
              {
                q: "Are all the roles live?",
                a: "The prototype mixes illustrative roles with a small dated snapshot of public employer postings. Each source-backed role shows its original link and snapshot date. Always check the employer page for current availability.",
              },
              {
                q: "Will my applications sync across devices?",
                a: "The prototype stores your work locally. You can transfer a shortlist snapshot with a link. Account-based synchronisation and secure sign-in are planned for the production release.",
              },
            ].map((item) => (
              <details key={item.q}>
                <summary>
                  {item.q}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="landing-final-cta">
          <span className="section-kicker">YOUR NEXT CHAPTER HAS A PLACE</span>
          <h2>
            Your next move
            <br />
            <span>starts with a little curiosity.</span>
          </h2>
          <p>Start in London. See where a little curiosity takes you.</p>
          <Button component={AppLink} href="/map" variant="contained">
            Find your next role
          </Button>
        </section>
      </main>
      <footer className="landing-footer">
        <div>
          <Brand />
          <p>
            A different way to discover.
            <br />A clearer way to move forward.
          </p>
        </div>
        <nav aria-label="Footer navigation">
          <AppLink href="/map">Explore London</AppLink>
          <AppLink href="/tracker">Application tracker</AppLink>
          <AppLink href="/login">Account preview</AppLink>
        </nav>
        <p>
          EzJobs prototype · London, UK
          <br />
          Illustrative data and dated posting snapshots.
        </p>
      </footer>
    </div>
  );
}
