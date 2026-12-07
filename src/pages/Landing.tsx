import { useEffect, useRef, useState, type MouseEvent as ReactMouseEvent } from "react";
import Brand from "../components/Brand";
import SoundToggle from "../components/SoundToggle";
import Testimonials from "../components/Testimonials";
import { Reel, useInView } from "../components/LandingArt";
import ProductOverview from "../landing/ProductOverview";
import { testimonials } from "../data/testimonials";
import { useAuth } from "../lib/Auth";
import CompanyShelf from "../landing/CompanyShelf";
import PassPricing from "../landing/PassPricing";
import { startStory, type StoryElements, type StoryHandle } from "../landing/story";
import { backendConfigured } from "../lib/backend";
import { growSheet, liquidLens, maskSwap, reducedMotion, typewriter, wipe } from "../lib/daylightMotion";
import { writeHandoff } from "../lib/geo/handoff";
import { cityNames, useLiveCities, useLiveCity, type LivePlace } from "../lib/livePlaces";
import { tealVars } from "../lib/marketingTheme";
import { AppLink, navigate } from "../lib/navigation";
import { useInteractionSound } from "../lib/useInteractionSound";
import "../daylight.css";
import "../landing-v2.css";
import "../landing-daylight.css";

// Landing page, Daylight (4 November 2026; approved from design-prototypes/2026-11-03, then
// improved on review: a cinematic flight from the globe, a live search beat and pricing that
// shows what a pass opens). Light like the product: white and #f5f5f7, charcoal text, cyan for
// actions and what is live; dark only as the space around the globe.
// One sticky stage holds the opening and the map story (src/landing/story.ts). Then a shelf of
// companies hiring now, four live reels of the product, real quotes, pricing, questions.
// Every autonomous motion has a visible pause, stops off screen and stands still under reduced
// motion; reduced transparency gives solid surfaces.

const moves = [
  { title: "Land on your city", text: "Start from the globe and dive in.", reel: "globe", label: "The EzJobs globe turning, then flying down to London as hiring pins appear" },
  { title: "See who is hiring", text: "Every pin is a company with live roles.", reel: "hiring", label: "Hovering company pins and opening a cluster of companies with their roles" },
  { title: "Search like you talk", text: "Typos and all, it knows what you mean.", reel: "search", label: "Typing senior engineer hybrid with a typo, and the search reading role, seniority and work mode" },
  { title: "Prioritise and track", text: "Top picks land in your tracker.", reel: "track", label: "Making a role a Top pick, opening the tracker over the map and its Map view" },
];
const questionsFor = (where: string): [string, string][] => [
  ["How does EzJobs work?", "Explore companies and roles on the map, save what interests you and choose your Top picks. They land in your tracker, where you open the employer’s posting and manage each next step."],
  ["Can I apply directly from EzJobs?", "Apply opens the employer’s own posting in a new tab. After you apply there, mark the role as applied in your tracker. Visiting a posting never changes your status by itself."],
  ["How fresh are the roles?", `EzJobs lists only roles posted in the last 21 days, newest first, across ${where}, including roles open to anyone in that country. Older roles are left out, even when they are still on an employer’s own job portal. Busy employer boards are checked every hour.`],
  ["What does free include, and what does a pass add?", "Free gives you the whole map, search, saving, the tracker and the map tour, with 1 in 4 companies open and half of their roles ready to read and apply. A weekly (£3.99), monthly (£11.99) or quarterly (£27.99) pass opens every company, role and employer link. Passes renew until you cancel, any time, from your account."],
  [
    "What can I explore today?",
    backendConfigured
      ? `Current roles in ${where} from public employer hiring feeds, with more cities being added. Create an account to sync your shortlist, priorities and plans across browsers; guest discoveries stay in this browser. The film uses illustrative roles.`
      : "The London prototype with illustrative roles and dated posting snapshots. Guest discoveries stay in this browser.",
  ],
  ["Does EzJobs show visa sponsors?", "Yes. Employers on the Home Office register of licensed sponsors carry a Visa sponsor badge, and a filter shows only those companies. A licence means the employer can sponsor visas, not that every role is sponsored, so check each advert."],
  ["Will there be an iOS and Android app?", "That is the plan. Today EzJobs already runs in your phone’s browser, with nothing to install: search, filter, save and swipe roles into your shortlist. The web keeps deeper research and application management."],
];
// Employers with live London roles, for the headline's turning company. (ElevenLabs is left out:
// its two-bar mark reads as a pause button beside the motion control.)
const FLIP: [string, string][] = [
  ["Wise", "wise.com"],
  ["Deliveroo", "deliveroo.co.uk"],
  ["Wayve", "wayve.ai"],
  ["Monzo", "monzo.com"],
  ["Spotify", "spotify.com"],
  ["Stripe", "stripe.com"],
  ["Anthropic", "anthropic.com"],
];
const PROMPTS = ["Senior product designer, hybrid", "Python roles at fintechs", "Data scientist, visa sponsor", "Marketing near Shoreditch", "Engineering manager, remote UK"];
const face = ([name, domain]: [string, string]) =>
  `<img src="/api/logo?domain=${domain}" alt="" width="64" height="64" /><span class="dlx-flip-name">${name}</span>`;

/** The headline's company slides through a mask every few seconds, with its logo. */
function FlipCompany({ paused }: { paused: boolean }) {
  const mask = useRef<HTMLSpanElement>(null);
  const index = useRef(0);
  useEffect(() => {
    const el = mask.current;
    if (!el) return;
    const size = () => {
      const line = el.querySelector<HTMLElement>(".dl-line:not([data-leaving])");
      if (line) el.style.width = `${line.scrollWidth}px`;
    };
    if (!el.childElementCount) maskSwap(el, face(FLIP[0]!));
    requestAnimationFrame(size);
    void document.fonts?.ready.then(size);
    if (paused || reducedMotion()) return;
    const timer = setInterval(() => {
      if (document.hidden || scrollY > innerHeight * 0.3) return;
      index.current = (index.current + 1) % FLIP.length;
      maskSwap(el, face(FLIP[index.current]!), 1);
      requestAnimationFrame(size);
    }, 2600);
    return () => clearInterval(timer);
  }, [paused]);
  return (
    <span className="dlx-flip">
      <span className="dl-mask" ref={mask} />
    </span>
  );
}

export default function Landing() {
  const sound = useInteractionSound();
  const { user } = useAuth();
  // Every live city marks the globe; the story lands on the biggest and ends on the next.
  const cities = useLiveCities(true);
  const city = useLiveCity(true, cities[0]);
  const nextCity = useLiveCity(cities.length > 1, cities[1]);
  // Nineteen cities do not read as a list: past four, say how many (7 December 2026).
  const where = cities.length > 4 ? `${cities.length} cities around the world` : cityNames(cities.length ? cities : [city]);
  const questions = questionsFor(where);
  const postedToday = (city.postedToday ?? 0) + (cities.length > 1 && nextCity.live && nextCity.id !== city.id ? (nextCity.postedToday ?? 0) : 0);
  const [paused, setPaused] = useState(() => reducedMotion());
  const pausedRef = useRef(paused);
  pausedRef.current = paused;
  const [query, setQuery] = useState("");
  const [reels, setReels] = useState(() => !reducedMotion());
  const [filmOpen, setFilmOpen] = useState(false);
  const [movesRef, movesInView] = useInView<HTMLElement>("80px");
  const root = useRef<HTMLDivElement>(null);
  const handle = useRef<StoryHandle | null>(null);
  const cityRef = useRef(city);
  cityRef.current = city;
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<HTMLElement>(null);
  const filmButton = useRef<HTMLButtonElement>(null);
  const filmSheet = useRef<HTMLDivElement>(null);
  const filmGrow = useRef<ReturnType<typeof growSheet> | null>(null);
  const coverSheet = useRef<HTMLDivElement>(null);
  const footer = useRef<HTMLElement>(null);

  // Leaving for the map through a sheet that grows out of what was tapped.
  const openOnMap = (path: string, from?: DOMRect) => {
    const sheet = coverSheet.current;
    if (!sheet || !from || reducedMotion()) return navigate(path);
    sheet.hidden = false;
    growSheet(sheet, from, { radius: 16, duration: 820 }).finished.then(
      () => navigate(path),
      () => navigate(path),
    );
  };
  const openCompany = (place: LivePlace, from?: DOMRect) => {
    sound.play("company");
    // The map opens over the company itself, then settles it beside its sheet.
    writeHandoff({ center: [place.lng, place.lat], zoom: 14 });
    openOnMap(`/map?company=${encodeURIComponent(place.id)}`, from);
  };
  const openCompanyRef = useRef(openCompany);
  openCompanyRef.current = openCompany;

  useEffect(() => {
    liquidLens();
    const r = root.current;
    if (!r) return;
    const q = <T extends HTMLElement>(s: string) => r.querySelector<T>(s)!;
    wipe(q("[data-wipe]"), 300);
    const els: StoryElements = {
      root: r,
      story: q("[data-story]"),
      stage: q("[data-stage]"),
      copy: q("[data-copy]"),
      slot: q("[data-slot]"),
      win: q("[data-window]"),
      winLine: q("[data-window-line]"),
      liveCard: q("[data-live-card]"),
      liveList: q("[data-live-list]"),
      liveCount: q("[data-live-count]"),
      earth: q("[data-earth]"),
      stepN: q("[data-step-n]"),
      stepTitle: q("[data-step-title]"),
      stepText: q("[data-step-text]"),
      hudAlt: q("[data-hud-alt]"),
      hudPos: q("[data-hud-pos]"),
      search: q("[data-story-search]"),
      searchText: q("[data-story-query]"),
      searchCount: q("[data-story-count]"),
      apps: q("[data-apps]"),
      appsList: q("[data-apps-list]"),
      rail: [...r.querySelectorAll<HTMLButtonElement>("[data-rail] button")],
    };
    const controller = new AbortController();
    const first = cityRef.current;
    void startStory(els, first, {
      isPaused: () => pausedRef.current,
      onOpenCompany: (p) => openCompanyRef.current(p),
      signal: controller.signal,
    }).then((h) => {
      if (!h) return;
      handle.current = h;
      if (cityRef.current !== first) h.setCity(cityRef.current);
      const now = citiesRef.current;
      h.setCities(now.cities);
      h.setNext(now.cities.length > 1 && now.nextCity.live && now.nextCity.id === now.cities[1]?.id ? now.nextCity : null);
    });
    const io = new IntersectionObserver(([en]) => en?.isIntersecting && footer.current?.classList.add("in"), { threshold: 0.3 });
    if (footer.current) io.observe(footer.current);
    // Headings and cards rise once as they arrive.
    const reveal = new IntersectionObserver(
      (entries) => {
        for (const en of entries)
          if (en.isIntersecting) {
            en.target.classList.add("in");
            reveal.unobserve(en.target);
          }
      },
      { rootMargin: "0px 0px -8% 0px" },
    );
    r.querySelectorAll(".dlx-rv").forEach((n) => reveal.observe(n));
    return () => {
      controller.abort();
      handle.current?.destroy();
      handle.current = null;
      io.disconnect();
      reveal.disconnect();
    };
  }, []);
  useEffect(() => {
    handle.current?.setCity(city);
    // Sections that arrive with the live city still rise in.
    const r = root.current;
    if (!r) return;
    const reveal = new IntersectionObserver((entries) => {
      for (const en of entries)
        if (en.isIntersecting) {
          en.target.classList.add("in");
          reveal.unobserve(en.target);
        }
    });
    r.querySelectorAll(".dlx-rv:not(.in)").forEach((n) => reveal.observe(n));
    return () => reveal.disconnect();
  }, [city]);
  useEffect(() => {
    handle.current?.setCities(cities);
    handle.current?.setNext(cities.length > 1 && nextCity.live && nextCity.id === cities[1]?.id ? nextCity : null);
  }, [cities, nextCity]);
  const citiesRef = useRef({ cities, nextCity });
  citiesRef.current = { cities, nextCity };
  useEffect(() => {
    if (!input.current) return;
    return typewriter(input.current, PROMPTS, caret.current, () => pausedRef.current);
  }, []);
  useEffect(() => {
    if (!filmOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && closeFilm();
    addEventListener("keydown", onKey);
    return () => removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filmOpen]);

  function openFilm() {
    const sheet = filmSheet.current,
      btn = filmButton.current;
    if (!sheet || !btn) return;
    sound.play("expand");
    setFilmOpen(true);
    sheet.hidden = false;
    filmGrow.current = growSheet(sheet, btn.getBoundingClientRect(), { radius: 22, duration: 800 });
    const video = sheet.querySelector("video");
    void filmGrow.current.finished.then(() => video?.play().catch(() => undefined));
    sheet.querySelector<HTMLButtonElement>(".dlx-film-close")?.focus();
  }
  function closeFilm() {
    const sheet = filmSheet.current,
      btn = filmButton.current;
    if (!sheet || !btn) return;
    sheet.querySelector("video")?.pause();
    sound.play("collapse");
    void (filmGrow.current ? filmGrow.current.close(btn.getBoundingClientRect()) : Promise.resolve()).then(() => {
      sheet.hidden = true;
      setFilmOpen(false);
      btn.focus({ preventScroll: true });
    });
  }
  const togglePause = () => {
    setPaused((p) => !p);
    sound.play("toggle");
  };
  // The live map, from where the story's camera is now.
  const exploreFromStory = (e: ReactMouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    const cam = handle.current?.camera();
    if (cam && cam.zoom >= 9) writeHandoff({ center: cam.center, zoom: cam.zoom });
    sound.play("navigate");
    // From the last scene the map opens on the city the camera is over.
    const there = root.current?.dataset.scene === "next" && cities[1] ? `/map?city=${cities[1].id}` : "/map";
    openOnMap(there, (e.currentTarget as HTMLElement).getBoundingClientRect());
  };

  return (
    <div className="dlx dl-scope" ref={root} style={tealVars}>
      <a className="skip-link" href="#hiring-now">
        Skip the map story
      </a>
      {/* One live map behind the opening: a window into it at rest, the whole stage in the story. */}
      <div className="dlx-earth" data-earth role="region" aria-label={`Live map of companies hiring in ${where}`} />

      <header className="dlx-nav">
        <Brand />
        <nav aria-label="Main navigation">
          <a href="#hiring-now">Hiring now</a>
          <a href="#how-it-works">How it works</a>
          <a href="#pricing">Pricing</a>
          <a href="#questions">Questions</a>
          <a href="/guides">Guides</a>
        </nav>
        <div className="dlx-nav-end">
          <SoundToggle />
          {!user && (
            <AppLink href="/login" className="dlx-login dl-btn dl-btn-sm">
              <span>Log in<span className="dlx-signup"> / Sign up</span></span>
            </AppLink>
          )}
          <AppLink href="/" className="dl-btn dl-btn-primary dl-btn-sm">
            See the roles
          </AppLink>
        </div>
      </header>

      <main id="landing-main">
        {/* The opening and the map story share one sticky stage, so the map never shows outside it. */}
        <section className="dlx-story" data-story aria-labelledby="landing-title">
          <div className="dlx-stage" data-stage>
            <div className="dlx-copy" data-copy>
              <div className="dlx-meta">
                <a className="dlx-listed" href="https://trustmrr.com/startup/ezjobs" target="_blank" rel="noopener noreferrer">
                  <b aria-hidden="true">T</b>
                  <span>
                    Listed on <strong>TrustMRR</strong>
                  </span>
                </a>
                <a className="dlx-listed" href="https://www.codehype.ai/product/ezjobs?utm_source=codehype_badge" target="_blank" rel="noopener noreferrer">
                  <b aria-hidden="true">C</b>
                  <span>
                    Featured on <strong>CodeHype</strong>
                  </span>
                </a>
                <span className="dl-label dlx-live-chip">
                  <i className="dl-live-dot" aria-hidden="true" />
                  <span>{postedToday ? `Live · ${postedToday.toLocaleString("en-GB")} roles posted today` : "Live from employer hiring feeds"}</span>
                </span>
              </div>
              <h1 id="landing-title" data-wipe>
                <span className="dlx-h1-line">Find your next role</span>
                <span className="dlx-h1-line">
                  <span className="dlx-h1-at">at</span> <FlipCompany paused={paused} />
                </span>
              </h1>
              <p className="dlx-sub">
                Startup and tech jobs around the world, straight from each company’s careers page. Only roles posted in
                the last 21 days: no stale jobs. Live in {where}.
              </p>
              <form
                className="dlx-search"
                role="search"
                onSubmit={(e) => {
                  e.preventDefault();
                  sound.play("navigate");
                  navigate(`/map?view=jobs${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`);
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                  <circle cx="11" cy="11" r="7" />
                  <path d="m20 20-3.6-3.6" />
                </svg>
                <label className="sr-only" htmlFor="landing-role-search">
                  Search roles, companies or skills
                </label>
                <span className="dlx-search-field">
                  <input
                    id="landing-role-search"
                    ref={input}
                    value={query}
                    onChange={(e) => setQuery(e.target.value)}
                    autoComplete="off"
                    maxLength={160}
                    placeholder={PROMPTS[0]}
                  />
                  <i className="dlx-caret" ref={caret} aria-hidden="true" />
                </span>
                <button type="submit" className="dl-btn dl-btn-primary">
                  Explore jobs
                </button>
              </form>
              <div className="dlx-actions">
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" ref={filmButton} onClick={openFilm}>
                  <span className="dlx-play" aria-hidden="true" />
                  Watch the film · 0:35
                </button>
                <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" aria-pressed={paused} onClick={togglePause}>
                  {paused ? "Play motion" : "Pause motion"}
                </button>
                <span className="dl-label dl-ink2 dlx-free">Free to explore · No account needed</span>
              </div>
            </div>

            <div className="dlx-slot" data-slot>
              <div className="dlx-window" data-window aria-hidden="true">
                <i className="dlx-window-line" data-window-line />
              </div>
              <aside className="dlx-live-card" data-live-card aria-labelledby="live-title" hidden>
                <header>
                  <span className="dl-label dl-ink2" id="live-title">
                    Newest on Free
                  </span>
                  <span className="dl-label dlx-live-count" data-live-count />
                </header>
                <ol data-live-list />
                <AppLink href="/map" className="dl-btn dl-btn-dark dl-btn-sm">
                  Open the map
                </AppLink>
              </aside>
              <span className="dl-label dlx-cue" aria-hidden="true">
                <i />
                Scroll to dive in
              </span>
            </div>

            <div className="dlx-hud" aria-hidden="true">
              <span className="dl-label">Camera altitude</span>
              <strong data-hud-alt>35,000 km</strong>
              <span className="dl-label" data-hud-pos />
            </div>

            <div className="dlx-caption dl-glass">
              <nav className="dlx-rail" data-rail aria-label="Story steps">
                {["The world", "Your city", "Search", "A company", "Your tracker", "The next city"].map((label) => (
                  <button key={label} type="button" aria-label={label} />
                ))}
              </nav>
              <span className="dl-mask dlx-step-n" data-step-n />
              <h2>
                <span className="dl-mask" data-step-title />
              </h2>
              <p>
                <span className="dl-mask" data-step-text />
              </p>
              <a href="/map" className="dl-btn dl-btn-dark dl-btn-sm dlx-caption-cta" onClick={exploreFromStory}>
                Explore the live map
              </a>
            </div>

            <div className="dlx-story-search dl-glass dl-glass-dense" data-story-search hidden aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <circle cx="11" cy="11" r="7" />
                <path d="m20 20-3.6-3.6" />
              </svg>
              <span className="dlx-story-query">
                <span data-story-query />
                <i className="dlx-caret" />
              </span>
              <span className="dl-label dlx-story-count" data-story-count />
            </div>

            <aside className="dlx-apps dl-glass dl-glass-dense" data-apps aria-label="Example applications" hidden>
              <header>
                <strong>Your applications</strong>
                <span className="dl-label dl-ink2">Example</span>
              </header>
              <ol data-apps-list />
            </aside>

            <button type="button" className="dl-btn dl-btn-sm dlx-story-pause dl-glass" aria-pressed={paused} onClick={togglePause}>
              {paused ? "Play motion" : "Pause motion"}
            </button>
          </div>
        </section>

        <CompanyShelf places={city.places} onOpen={(p, rect) => openCompany(p, rect)} />

        <section ref={movesRef} className="dlx-moves" id="how-it-works" aria-labelledby="moves-title">
          <div className="dlx-head">
            <span className="dl-label dl-ink2">Real product, real roles</span>
            <h2 id="moves-title" className="dlx-rv">
              Four moves. One map.
            </h2>
            <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" aria-pressed={!reels} onClick={() => setReels((r) => !r)}>
              {reels ? "Pause reels" : "Play reels"}
            </button>
          </div>
          <ol className="dlx-bento">
            {moves.map((m, i) => (
              <li key={m.title} className={`dlx-move dlx-rv d${i % 2}`}>
                <span className="dl-label">{String(i + 1).padStart(2, "0")}</span>
                <h3>{m.title}</h3>
                <p>{m.text}</p>
                <Reel name={m.reel} label={m.label} playing={reels && movesInView} delay={i * 450} />
              </li>
            ))}
          </ol>
          {/* The phone companion: the product's own swipes, recorded from the running app (16 November 2026). */}
          <div className="dlx-pocket dlx-rv">
            <div className="dlx-pocket-copy">
              <span className="dl-label">On your phone</span>
              <h3>Shortlist with a swipe.</h3>
              <p>The same map in your phone’s browser. Swipe through roles on the go, then finish each application on the web.</p>
              <ul>
                <li>
                  <b>Right</b>Adds the role to your tracker
                </li>
                <li>
                  <b>Left</b>Keeps it for later
                </li>
                <li>
                  <b>Tap</b>Opens the details in place
                </li>
              </ul>
              <AppLink href="/map" className="dl-btn dl-btn-primary">
                Open the map
              </AppLink>
              <small>Runs in your phone’s browser. Nothing to install.</small>
            </div>
            <div className="dlx-pocket-phone">
              <Reel
                name="phone"
                label="EzJobs on a phone: the list pulled up, a company opened, one role swiped right into the tracker and another swiped left for later"
                playing={reels && movesInView}
                delay={300}
              />
            </div>
          </div>
        </section>

        <ProductOverview muted={!sound.enabled} />

        {testimonials.length > 0 && (
          <div className="dlx-voices">
            <Testimonials items={testimonials} />
          </div>
        )}

        <PassPricing city={city} more={cities.length > 1 ? [nextCity] : []} cities={cities} />

        <section className="dlx-faq" id="questions" aria-labelledby="questions-title">
          <div className="dlx-faq-aside">
            <span className="dl-label dl-ink2">Good to know</span>
            <h2 id="questions-title">Questions, answered.</h2>
            <div className="dlx-curious">
              <strong>Still curious?</strong>
              <span>The quickest answer is the map itself. No account needed.</span>
              <AppLink href="/map" className="dl-btn dl-btn-primary">
                Explore jobs
              </AppLink>
            </div>
          </div>
          <div className="dlx-faq-list">
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <i aria-hidden="true" />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
      </main>

      <footer className="dlx-foot" ref={footer}>
        <div className="dlx-foot-row">
          <p className="dlx-foot-para">
            <span className="dlx-drop">E</span>very role on EzJobs was posted in the last 21 days, straight from employer hiring feeds. Explore the whole map free, no
            account needed.
          </p>
          <i className="dlx-foot-rule" aria-hidden="true" />
          <AppLink href="/map" className="dl-btn dl-btn-dark dl-btn-lg">
            Explore jobs
          </AppLink>
        </div>
        <nav className="dlx-foot-links" aria-label="Footer navigation">
          <AppLink href="/">Job List</AppLink>
          <AppLink href="/map">Job Map</AppLink>
          <AppLink href="/tracker">Application tracker</AppLink>
          <a href="/guides">Guides</a>
          <AppLink href="/pricing">Pricing</AppLink>
          <AppLink href="/login">Your account</AppLink>
          <AppLink href="/privacy">Privacy and cookies</AppLink>
        </nav>
        <small className="dl-label dl-ink2">
          Live in {where} · {backendConfigured ? "Roles from employer hiring feeds; availability can change." : "Prototype with illustrative data."}
        </small>
      </footer>

      <div className="dlx-film-sheet" ref={filmSheet} role="dialog" aria-modal="true" aria-label="The EzJobs film" hidden>
        <button type="button" className="dl-icon-btn dlx-film-close" aria-label="Close the film" onClick={closeFilm}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </button>
        <video controls playsInline preload="none" poster="/media/ezjobs-launch-poster.jpg?v=2026-11-16" aria-label="The EzJobs launch film">
          <source src="/media/ezjobs-launch.webm?v=2026-11-16" type="video/webm" />
          <source src="/media/ezjobs-launch.mp4?v=2026-11-16" type="video/mp4" />
        </video>
      </div>
      <div className="dlx-cover-sheet" ref={coverSheet} aria-hidden="true" hidden />
    </div>
  );
}
