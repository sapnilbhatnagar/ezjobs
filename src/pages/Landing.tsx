import { backendConfigured } from "../lib/backend";
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { Button, ThemeProvider, useTheme } from "@mui/material";
import { Pause, Play, Plus, Search } from "lucide-react";
import { AppLink, navigate } from "../lib/navigation";
import { tealTheme, tealVars } from "../lib/marketingTheme";
import type { Company } from "../data/companies";
import { landingFriends } from "../data/landingFriends";
import { testimonials } from "../data/testimonials";
import { useCity } from "../lib/cityBoard";
import SoundToggle from "../components/SoundToggle";
import Brand from "../components/Brand";
import BrandMark from "../components/BrandMark";
import CityScene from "../components/CityScene";
import FilmPlayer, { type FilmHandle } from "../components/FilmPlayer";
import PricingTiles from "../components/PricingTiles";
import Testimonials from "../components/Testimonials";
import { Reel, useInView } from "../components/LandingArt";
import "../landing-v2.css";
import "../landing-v3.css";

// Landing page, reimagined 2 November 2026 (user request: dramatic, 3D, animated, less text), then
// reworked the same day as one dark world with a centred city (user review: misaligned map, mixed
// colours, stray side borders; motionsites.ai and Apple's Pro pages as references).
// A night hero where London is a 3D model lit by who is hiring, from the live public map; the
// headline's company turns over on a cube; friends' companies ride a 3D ring; the product film
// sits on a screen that straightens as it scrolls into view; four live reels; real quotes;
// truthful pricing; and the practical questions. Every autonomous motion has a visible pause,
// stops off screen, and stands still under reduced motion.

// Chapters of the product film, in its own seconds.
const chapters = [
  { at: 0, end: 3.6, title: "Globe" },
  { at: 3.6, end: 15.6, title: "Who's hiring" },
  { at: 15.6, end: 18.4, title: "Search" },
  { at: 18.4, end: 28, title: "Track" },
];
const moves = [
  { title: "Land on your city", text: "Start from the globe. Dive in.", reel: "globe", label: "The EzJobs globe turning, then flying down to London as hiring pins appear" },
  { title: "See who's hiring", text: "Every pin is a company with live roles.", reel: "hiring", label: "Hovering company pins and opening a cluster of seven companies with their roles" },
  { title: "Search like you talk", text: "Typos and all, it knows what you mean.", reel: "search", label: "Typing senior product designer remote, with the search reading role, seniority and work mode" },
  { title: "Prioritise and track", text: "Top picks land in your tracker.", reel: "track", label: "Making a role a Top pick, opening the tracker over the map and its Map view" },
];
const questions = [
  ["How does EzJobs work?", "Explore companies and roles on the map, save what interests you and choose your Top picks. They land in your tracker, where you open the employer’s posting and manage each next step."],
  ["Can I apply directly from EzJobs?", "Apply opens the employer’s own posting in a new tab. After you apply there, mark the role as applied in your tracker. Visiting a posting never changes your status by itself."],
  ["How fresh are the roles?", "EzJobs lists only roles posted in the last 21 days, newest first, across all of London, including roles open to anyone in the UK. Older roles are left out, even when they are still on an employer’s own job portal. Busy employer boards are checked every hour."],
  ["What does free include, and what does a pass add?", "Free gives you the whole map, search, saving, the tracker and the map tour, with 1 in 4 companies open and half of their roles ready to read and apply. A weekly (£3.99), monthly (£11.99) or quarterly (£27.99) pass opens every company, role and employer link. Passes renew until you cancel, any time, from your account."],
  [
    "What can I explore today?",
    backendConfigured
      ? "Current London roles from public employer hiring feeds. Create an account to sync your shortlist, priorities and plans across browsers; guest discoveries stay in this browser. The film uses illustrative roles."
      : "The London prototype with illustrative roles and dated posting snapshots. Guest discoveries stay in this browser.",
  ],
  ["Will there be an iOS and Android app?", "That is the plan. The phone companion will focus on searching, filtering, saving and prioritising roles; the web keeps deeper research and application management. The responsive website works on phones today."],
];
// Employers with live London roles, for the headline's turning company.
const FLIP: [string, string][] = [
  ["Wise", "wise.com"], ["Deliveroo", "deliveroo.co.uk"], ["ElevenLabs", "elevenlabs.io"], ["Wayve", "wayve.ai"],
  ["Monzo", "monzo.com"], ["Spotify", "spotify.com"], ["Stripe", "stripe.com"], ["Anthropic", "anthropic.com"],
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

function usePrefersReducedMotion() {
  const [reduced] = useState(
    () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  return reduced;
}

/** Counts up to a number once it is on screen; exact and still under reduced motion. */
function CountUp({ value, run }: { value: number; run: boolean }) {
  const reduced = usePrefersReducedMotion();
  const [shown, setShown] = useState(reduced ? value : 0);
  const from = useRef(0);
  useEffect(() => {
    if (reduced || !run) {
      if (reduced) setShown(value);
      return;
    }
    let frame = 0;
    const start = performance.now(),
      origin = from.current;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / 1400);
      setShown(Math.round(origin + (value - origin) * (1 - (1 - t) ** 4)));
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, run, reduced]);
  return <>{shown.toLocaleString("en-GB")}</>;
}

/** The headline's company turns over on a cube every couple of seconds, with its logo. */
function FlipCompany({ paused }: { paused: boolean }) {
  const [turns, setTurns] = useState(0);
  const [width, setWidth] = useState<number | null>(null);
  const measure = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    if (paused) return;
    const timer = setInterval(() => {
      if (!document.hidden) setTurns((n) => n + 1);
    }, 2400);
    return () => clearInterval(timer);
  }, [paused]);
  const i = turns % FLIP.length;
  useLayoutEffect(() => {
    if (measure.current) setWidth(measure.current.getBoundingClientRect().width);
  }, [i]);
  const [name, domain] = FLIP[i]!;
  const [prevName, prevDomain] = FLIP[(i + FLIP.length - 1) % FLIP.length]!;
  const face = (n: string, d: string) => (
    <>
      <img src={`/api/logo?domain=${d}`} alt="" width={64} height={64} />
      <span>{n}</span>
    </>
  );
  return (
    <span className="lx-flip" style={width ? { width } : undefined}>
      <span className="lx-flip-measure" ref={measure} aria-hidden="true">
        {face(name, domain)}
      </span>
      {turns > 0 && (
        <span key={`out-${turns}`} className="lx-flip-face out" aria-hidden="true">
          {face(prevName, prevDomain)}
        </span>
      )}
      <span key={`in-${turns}`} className={`lx-flip-face ${turns > 0 ? "in" : "first"}`}>
        {face(name, domain)}
      </span>
      <span className="sr-only">, hiring now</span>
    </span>
  );
}

/** How far an element has travelled through the viewport, 0 entering to 1 centred. */
function useScrollProgress<T extends HTMLElement>(apply: (el: T, progress: number) => void, enabled: boolean) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el || !enabled) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const r = el.getBoundingClientRect();
      const progress = Math.max(0, Math.min(1, (innerHeight - r.top) / (innerHeight * 0.75)));
      apply(el, progress);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", schedule, { passive: true });
    addEventListener("resize", schedule);
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
      removeEventListener("resize", schedule);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled]);
  return ref;
}

export default function Landing() {
  const theme = useTheme();
  const [landingTheme] = useState(() => tealTheme(theme));
  const reduced = usePrefersReducedMotion();
  const city = useCity();
  const [query, setQuery] = useState("");
  const [motion, setMotion] = useState(!reduced);
  const [ringMotion, setRingMotion] = useState(!reduced);
  const [reels, setReels] = useState(true);
  const [time, setTime] = useState(0);
  const [scrolled, setScrolled] = useState(false);
  const film = useRef<FilmHandle>(null);
  const [statsRef, statsInView] = useInView<HTMLDivElement>();
  const [movesRef, movesInView] = useInView<HTMLElement>();
  const [ringRef, ringInView] = useInView<HTMLDivElement>("120px");
  const friends = useMemo(() => landingFriends.map(friendCompany), []);
  const active = chapters.findIndex((c) => time >= c.at && time < c.end);
  const heroRef = useRef<HTMLElement>(null);

  // The hero recedes as you scroll: the copy lifts away faster than the city beneath it.
  useEffect(() => {
    const hero = heroRef.current;
    if (!hero) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const h = hero.offsetHeight || 1;
      const y = scrollY;
      setScrolled(y > 8);
      // Set on each moving layer (the property does not inherit, so the city's beams never restyle).
      if (!reduced)
        for (const layer of hero.querySelectorAll<HTMLElement>("[data-hero-scroll]"))
          layer.style.setProperty("--hero-scroll", Math.min(1, y / h).toFixed(3));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    addEventListener("scroll", schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("scroll", schedule);
    };
  }, [reduced]);

  // The film's screen starts tipped back and straightens as it rises into view.
  const screenRef = useScrollProgress<HTMLDivElement>((el, p) => el.style.setProperty("--p", p.toFixed(3)), !reduced);

  return (
    <ThemeProvider theme={landingTheme}>
      <div className="lx" data-palette="cyan" style={tealVars}>
        <a className="skip-link" href="#landing-main">
          Skip to content
        </a>
        <header className={`lx-nav ${scrolled ? "scrolled" : ""}`}>
          <Brand />
          <nav aria-label="Main navigation">
            <a href="#how-it-works">How it works</a>
            <a href="#pricing">Pricing</a>
            <a href="#questions">Questions</a>
            <a href="/guides">Guides</a>
          </nav>
          <div className="lx-nav-end">
            <SoundToggle />
            <AppLink href="/login" className="lx-login">
              Log in
            </AppLink>
            <Button component={AppLink} href="/map" variant="contained" className="lx-cta">
              Explore jobs
            </Button>
          </div>
        </header>
        <main id="landing-main">
          <section className="lx-hero" ref={heroRef} aria-labelledby="landing-title">
            <div className="lx-aurora" aria-hidden="true" />
            <div className="lx-hero-copy" data-hero-scroll>
              <nav className="lx-listed" aria-label="Where EzJobs is listed">
                <a href="https://trustmrr.com/startup/ezjobs" target="_blank" rel="noopener noreferrer">
                  <b aria-hidden="true">T</b>
                  <span>
                    Listed on <strong>TrustMRR</strong>
                  </span>
                </a>
                <a href="https://www.codehype.ai/product/ezjobs?utm_source=codehype_badge" target="_blank" rel="noopener noreferrer">
                  <b aria-hidden="true" className="ch">C</b>
                  <span>
                    Featured on <strong>CodeHype</strong>
                  </span>
                </a>
              </nav>
              <span className="lx-chip">
                <i aria-hidden="true" />
                {city.postedToday
                  ? `Live · ${city.postedToday.toLocaleString("en-GB")} roles posted today`
                  : "Global Jobs · Live from employer hiring feeds"}
              </span>
              <h1 id="landing-title">
                <span className="lx-h1-line">Find your next role</span>
                <span className="lx-h1-line">
                  <span className="lx-at">at</span> <FlipCompany paused={!motion} />
                </span>
              </h1>
              <p className="lx-sub">Every company hiring near you, on one living map.</p>
              <form
                className="lx-search"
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
                  placeholder="Product designer, Monzo, Python..."
                  autoComplete="off"
                  maxLength={160}
                />
                <Button type="submit" variant="contained">
                  Explore jobs
                </Button>
              </form>
              <p className="lx-hint">Free to explore. No account needed.</p>
            </div>
            <div className="lx-city" data-hero-scroll>
              <CityScene city={city} paused={!motion} />
            </div>
            <div className="lx-stats" ref={statsRef}>
              <div>
                <strong>
                  <CountUp value={city.roles} run={statsInView} />
                </strong>
                <span>live roles</span>
              </div>
              <div>
                <strong>
                  <CountUp value={city.companies} run={statsInView} />
                </strong>
                <span>companies hiring</span>
              </div>
              <div>
                <strong>21 days</strong>
                <span>fresh roles only</span>
              </div>
            </div>
            <div className="lx-hero-foot">
              <button
                type="button"
                className="lx-motion"
                aria-pressed={!motion}
                onClick={() => setMotion((m) => !m)}
              >
                {motion ? <Pause size={14} /> : <Play size={14} />}
                {motion ? "Pause motion" : "Play motion"}
              </button>
            </div>
          </section>

          <section className="lx-friends" id="friends" aria-labelledby="friends-title">
            <div className="lx-friends-head">
              <h2 id="friends-title">Used by friends from some pretty cool places.</h2>
              <button
                type="button"
                className="lx-motion"
                aria-pressed={!ringMotion}
                onClick={() => setRingMotion((m) => !m)}
              >
                {ringMotion ? <Pause size={14} /> : <Play size={14} />}
                {ringMotion ? "Pause ring" : "Play ring"}
              </button>
            </div>
            <div
              ref={ringRef}
              className="lx-ring"
              data-spin={(ringMotion && ringInView) || undefined}
              style={{ "--n": friends.length } as CSSProperties}
            >
              <ul className="lx-ring-track">
                {friends.map((c, i) => (
                  <li key={c.id} style={{ "--i": i } as CSSProperties}>
                    <BrandMark company={c} />
                    <small>{c.name}</small>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="lx-film lx-section" aria-labelledby="film-title">
            <div className="lx-head">
              <span className="lx-eyebrow">See it in motion</span>
              <h2 id="film-title">From the globe to your next interview.</h2>
            </div>
            <div className="lx-screen-stage">
              <div className="lx-screen" ref={screenRef}>
                <FilmPlayer ref={film} onTime={setTime} />
              </div>
            </div>
            <div className="lx-chapters" role="group" aria-label="Film chapters">
              {chapters.map((c, i) => (
                <button
                  key={c.title}
                  type="button"
                  aria-pressed={active === i}
                  onClick={() => film.current?.seek(c.at + 0.05)}
                >
                  <span>{c.title}</span>
                  <i aria-hidden="true">
                    <b
                      style={{
                        transform: `scaleX(${active === i ? Math.min(1, (time - c.at) / (c.end - c.at)) : active > i ? 1 : 0})`,
                      }}
                    />
                  </i>
                  <span className="sr-only">, play this part of the film</span>
                </button>
              ))}
            </div>
          </section>

          <section ref={movesRef} className="lx-moves lx-section" id="how-it-works" aria-labelledby="moves-title" data-play={movesInView}>
            <div className="lx-head lx-head-row">
              <div>
                <span className="lx-eyebrow">Real product, real roles</span>
                <h2 id="moves-title">Four moves. One map.</h2>
              </div>
              <button type="button" className="lx-motion light" aria-pressed={!reels} onClick={() => setReels((r) => !r)}>
                {reels ? <Pause size={14} /> : <Play size={14} />}
                {reels ? "Pause reels" : "Play reels"}
              </button>
            </div>
            <ol className="lx-bento">
              {moves.map((m, i) => (
                <li
                  key={m.title}
                  style={{ "--i": i } as CSSProperties}
                  onPointerMove={(e) => {
                    if (reduced) return;
                    const r = e.currentTarget.getBoundingClientRect();
                    e.currentTarget.style.setProperty("--rx", `${((e.clientY - r.top) / r.height - 0.5) * -5}deg`);
                    e.currentTarget.style.setProperty("--ry", `${((e.clientX - r.left) / r.width - 0.5) * 7}deg`);
                    e.currentTarget.style.setProperty("--mx", `${((e.clientX - r.left) / r.width) * 100}%`);
                    e.currentTarget.style.setProperty("--my", `${((e.clientY - r.top) / r.height) * 100}%`);
                  }}
                  onPointerLeave={(e) => {
                    e.currentTarget.style.setProperty("--rx", "0deg");
                    e.currentTarget.style.setProperty("--ry", "0deg");
                  }}
                >
                  <article className="lx-move">
                    <span className="lx-move-n" aria-hidden="true">
                      {String(i + 1).padStart(2, "0")}
                    </span>
                    <div className="lx-move-copy">
                      <h3>{m.title}</h3>
                      <p>{m.text}</p>
                    </div>
                    <Reel name={m.reel} label={m.label} playing={reels && movesInView} delay={i * 450} />
                  </article>
                </li>
              ))}
            </ol>
          </section>

          {testimonials.length > 0 && <Testimonials items={testimonials} />}

          <section className="lx-pricing lx-section" id="pricing" aria-labelledby="pricing-title">
            <div className="lx-head">
              <span className="lx-eyebrow">Friendly pricing</span>
              <h2 id="pricing-title">Every role, for about a coffee a week.</h2>
              <p>Start free with 1 in 4 companies open. Unlock the whole map when you are ready.</p>
            </div>
            <PricingTiles showFree />
          </section>

          <section className="lx-section" id="questions" aria-labelledby="questions-title">
            <div className="lx-questions">
            <div className="lx-questions-aside">
              <span className="lx-eyebrow">Good to know</span>
              <h2 id="questions-title">Questions, answered.</h2>
              <div className="lx-curious">
                <strong>Still curious?</strong>
                <span>The quickest answer is the map itself. No account needed.</span>
                <Button component={AppLink} href="/map" variant="contained">
                  Explore jobs
                </Button>
              </div>
            </div>
            <div className="lx-questions-list">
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
            </div>
          </section>
        </main>
        <footer className="lx-footer">
          <div className="lx-footer-brand">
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
          <small>
            Starting in London, UK.{" "}
            {backendConfigured ? "Roles from employer hiring feeds; availability can change." : "Prototype with illustrative data."}
          </small>
        </footer>
      </div>
    </ThemeProvider>
  );
}
