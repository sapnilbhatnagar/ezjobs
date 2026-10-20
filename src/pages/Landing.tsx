import { backendConfigured } from "../lib/backend";
import { useMemo, useRef, useState } from "react";
import { Button, ThemeProvider, useTheme } from "@mui/material";
import {
  GripVertical,
  Globe,
  MapPin,
  Pause,
  Play,
  Plus,
  Radio,
  Search,
  Star,
} from "lucide-react";
import { AppLink, navigate } from "../lib/navigation";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import type { Company } from "../data/companies";
import { landingFriends } from "../data/landingFriends";
import {
  sampleTestimonials,
  testimonials,
  type Testimonial,
} from "../data/testimonials";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import FilmPlayer, { type FilmHandle } from "../components/FilmPlayer";
import PricingTiles from "../components/PricingTiles";
import "../landing-v2.css";

// Chapters of the product film, in its own seconds.
const chapters = [
  { at: 0, end: 3.6, title: "Dive in from the globe", text: "Start with the whole world, land on London." },
  { at: 3.6, end: 15.6, title: "See who is hiring", text: "Companies and their roles pop up across the city." },
  { at: 15.6, end: 18.4, title: "Filter the noise", text: "Team, work mode and pay narrow it in a tap." },
  { at: 18.4, end: 28, title: "Prioritise and track", text: "Top pick sends the role to your tracker with a next step." },
];
const features = [
  { icon: Globe, title: "A real map of who is hiring", text: "Every company with London roles, placed on a living map. Fly from the globe to a street in one gesture." },
  { icon: Radio, title: "A hiring pulse", text: "Roles posted in the last three days light up, so the freshest openings get your attention first." },
  { icon: GripVertical, title: "A tracker you arrange", text: "Drag roles into your own order, keep notes and next steps, and never lose an application again." },
];
const questions = [
  ["How does EzJobs work?", "Discover companies and roles on the London map. Save what interests you and choose your Top picks. Those roles appear in your application tracker, where you can prepare, open the employer’s posting and manage each next step."],
  ["Can I apply directly from EzJobs?", "Roles with a sourced posting link take you to the employer’s application portal. After you apply there, mark the role as applied in your tracker. Visiting a posting never changes your application status automatically."],
  [
    "What can I explore today?",
    backendConfigured
      ? "Current London roles from public employer hiring feeds. Create an account to sync your shortlist, priorities and plans across browsers; guest discoveries stay in this browser. The film shows the experience with illustrative roles."
      : "The London prototype with illustrative roles and dated posting snapshots. Guest discoveries stay in this browser.",
  ],
  ["What does free include, and what does a pass add?", "Free gives you the whole map, search, saving, the tracker and the map tour, with 1 in 10 roles open to read and apply. A weekly (£3.99), monthly (£11.99) or quarterly (£27.99) pass opens every role and employer link. Passes renew until you cancel, which you can do any time from your account."],
  ["Will there be an iOS and Android app?", "Yes, that is the plan. The mobile companion will focus on searching, filtering, saving and prioritising roles. The web workspace will support deeper research and application management. The responsive website is available today."],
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

function Stars({ value }: { value: number }) {
  return (
    <span className="feed-stars" role="img" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <Star key={n} size={15} fill={n <= value ? "currentColor" : "none"} aria-hidden="true" />
      ))}
    </span>
  );
}
function FeedPost({ post, sample }: { post: Testimonial; sample: boolean }) {
  return (
    <article className={`feed-post feed-${post.kind}`}>
      {sample && <span className="feed-sample">Sample</span>}
      <header>
        <span className="feed-avatar" aria-hidden="true">
          {post.name[0]}
        </span>
        <span>
          <strong>{post.name}</strong>
          <small>{post.kind === "x" ? post.handle : post.role}</small>
        </span>
        <span className="feed-source">
          {post.kind === "x" ? "Post" : post.kind === "google" ? "Google review" : "App Store review"}
        </span>
      </header>
      {post.rating && <Stars value={post.rating} />}
      {post.title && <h3>{post.title}</h3>}
      <p>{post.text}</p>
      <footer>
        <span>{post.kind === "x" ? post.role : ""}</span>
        <time>{post.when}</time>
      </footer>
    </article>
  );
}

export default function Landing() {
  const theme = useTheme();
  const [landingTheme] = useState(() => tealTheme(theme));
  const [query, setQuery] = useState("");
  const [time, setTime] = useState(0);
  const [drift, setDrift] = useState(
    () =>
      !(typeof matchMedia === "function" &&
        matchMedia("(prefers-reduced-motion: reduce)").matches),
  );
  const film = useRef<FilmHandle>(null);
  const preview =
    typeof location !== "undefined" &&
    new URLSearchParams(location.search).get("preview") === "testimonials";
  const feed = testimonials.length ? testimonials : preview ? sampleTestimonials : [];
  const rows = useMemo(() => {
    const all = landingFriends.map(friendCompany);
    const third = Math.ceil(all.length / 3);
    return [all.slice(0, third), all.slice(third, third * 2), all.slice(third * 2)];
  }, []);
  const active = chapters.findIndex((c) => time >= c.at && time < c.end);
  return (
    <ThemeProvider theme={landingTheme}>
      <div className="lp" style={tealVars}>
        <a className="skip-link" href="#landing-main">
          Skip to content
        </a>
        <header className="lp-nav">
          <Brand />
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#friends">Friends</a>
            <a href="#pricing">Pricing</a>
            <a href="#questions">Questions</a>
          </nav>
          <div className="lp-nav-end">
            <SoundToggle />
            <AppLink href="/login" className="lp-login">
              Log in
            </AppLink>
            <Button component={AppLink} href="/map" variant="contained">
              Explore London
            </Button>
          </div>
        </header>
        <main id="landing-main">
          <section className="lp-hero" aria-labelledby="landing-title">
            <div className="lp-hero-copy">
              <span className="lp-chip">
                <i /> London first · Live roles from employer hiring feeds
              </span>
              <h1 id="landing-title">
                Find your next role <span>on the map.</span>
              </h1>
              <p>
                See every company hiring around you, filter the noise in a tap and send the right
                role straight into a tracker that keeps your next step in view.
              </p>
              <form
                className="lp-search"
                onSubmit={(event) => {
                  event.preventDefault();
                  navigate(`/map?view=jobs${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`);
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
              <div className="lp-hint">
                <MapPin size={13} aria-hidden="true" />
                <span>No account needed to explore</span>
              </div>
            </div>
            <div className="lp-hero-film">
              <FilmPlayer ref={film} onTime={setTime} />
            </div>
          </section>

          <section className="lp-steps" id="how-it-works" aria-labelledby="steps-title">
            <h2 id="steps-title" className="sr-only">
              How it works
            </h2>
            <ol>
              {chapters.map((c, i) => (
                <li key={c.title}>
                  <button
                    type="button"
                    aria-pressed={active === i}
                    onClick={() => film.current?.seek(c.at + 0.05)}
                  >
                    <span className="lp-step-n">{i + 1}</span>
                    <strong>{c.title}</strong>
                    <span>{c.text}</span>
                    <i className="lp-step-bar" aria-hidden="true">
                      <b
                        style={{
                          transform: `scaleX(${active === i ? Math.min(1, (time - c.at) / (c.end - c.at)) : active > i ? 1 : 0})`,
                        }}
                      />
                    </i>
                  </button>
                </li>
              ))}
            </ol>
          </section>

          <section className="lp-friends" id="friends" aria-labelledby="friends-title">
            <div className="lp-section-head">
              <h2 id="friends-title">Used by friends from some pretty cool places.</h2>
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
            <div className={`lp-logo-rows ${drift ? "drifting" : ""}`}>
              {rows.map((row, r) => (
                <div className={`lp-logo-row ${r % 2 ? "reverse" : ""}`} key={r}>
                  <div className="lp-logo-track">
                    {[...row, ...row].map((c, i) => (
                      <span className="lp-logo" key={`${c.id}-${i}`} aria-hidden={i >= row.length}>
                        <BrandMark company={c} />
                        <small>{c.name}</small>
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </section>

          <section className="lp-features" aria-labelledby="features-title">
            <div className="lp-section-head">
              <span className="lp-eyebrow">Built for a calmer search</span>
              <h2 id="features-title">Everything you need, nothing you don’t.</h2>
            </div>
            <div className="lp-feature-grid">
              {features.map(({ icon: Icon, title, text }) => (
                <article key={title}>
                  <span className="lp-feature-icon">
                    <Icon size={22} aria-hidden="true" />
                  </span>
                  <h3>{title}</h3>
                  <p>{text}</p>
                </article>
              ))}
            </div>
          </section>

          {feed.length > 0 && (
            <section className="lp-feed" aria-labelledby="feed-title">
              <div className="lp-section-head">
                <span className="lp-eyebrow">{preview && !testimonials.length ? "Design preview with sample posts" : "What people say"}</span>
                <h2 id="feed-title">Job search, finally with a sense of place.</h2>
              </div>
              <div className="lp-feed-grid">
                {feed.map((post, i) => (
                  <FeedPost key={i} post={post} sample={!testimonials.length} />
                ))}
              </div>
            </section>
          )}

          <section className="lp-pricing" id="pricing" aria-labelledby="pricing-title">
            <div className="lp-section-head">
              <span className="lp-eyebrow">Friendly pricing</span>
              <h2 id="pricing-title">Every role, for less than a coffee.</h2>
              <p>Start free with 1 in 10 roles open. Unlock the whole map when you are ready. Cancel any time.</p>
            </div>
            <PricingTiles showFree />
          </section>

          <section className="lp-cta" aria-labelledby="cta-title">
            <h2 id="cta-title">Your next move might be around the corner.</h2>
            <p>London first, more cities to come. Explore as a guest, sign in when you want your tracker everywhere.</p>
            <div>
              <Button component={AppLink} href="/map" variant="contained">
                Explore London
              </Button>
              <Button component={AppLink} href="/login" variant="outlined">
                Create an account
              </Button>
            </div>
          </section>

          <section className="lp-questions" id="questions" aria-labelledby="questions-title">
            <div className="lp-section-head">
              <span className="lp-eyebrow">A few things to know</span>
              <h2 id="questions-title">Practical details.</h2>
            </div>
            <div>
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
            <AppLink href="/map">Explore London</AppLink>
            <AppLink href="/tracker">Application tracker</AppLink>
            <AppLink href="/pricing">Pricing</AppLink>
            <AppLink href="/login">Your account</AppLink>
          </nav>
          <small>
            Starting in London, UK. {backendConfigured ? "Roles from employer hiring feeds; availability can change." : "Prototype with illustrative data."}
          </small>
        </footer>
      </div>
    </ThemeProvider>
  );
}
