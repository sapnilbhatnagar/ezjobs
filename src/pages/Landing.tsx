import { useEffect, useRef, useState } from "react";
import { ThemeProvider } from "@mui/material";
import { List, Map, PanelsTopLeft, Play } from "lucide-react";
import Brand from "../components/Brand";
import ProductControls from "../components/ProductControls";
import { testimonials } from "../data/testimonials";
import {
  aboutAnswers,
  aboutIntro,
  aboutSchema,
  aboutTours,
} from "../lib/about";
import { AppLink } from "../lib/navigation";
import { useWorkspaceAppearance } from "../lib/useWorkspaceAppearance";
import "../joblist.css";
import "./about.css";

const icons = { map: Map, list: List, tracker: PanelsTopLeft };

function Walkthroughs() {
  const [tour, select] = useState<(typeof aboutTours)[number]>(aboutTours[0]);
  const [playing, setPlaying] = useState(false);
  const [failed, setFailed] = useState(false);
  const video = useRef<HTMLVideoElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  const attempt = useRef(0);
  const source = "/media/about/" + tour.id;

  useEffect(() => {
    const player = video.current;
    if (!player || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) player.pause();
    });
    observer.observe(player);
    return () => observer.disconnect();
  }, []);

  function stop(restoreFocus = false) {
    attempt.current++;
    const player = video.current;
    if (!player) return;
    player.pause();
    player.removeAttribute("src");
    player.load();
    setPlaying(false);
    if (restoreFocus)
      requestAnimationFrame(() =>
        start.current?.focus({ preventScroll: true }),
      );
  }
  function fail() {
    if (!video.current?.getAttribute("src")) return;
    setFailed(true);
    stop(
      document.activeElement === video.current ||
        document.activeElement === document.body,
    );
  }
  function play() {
    const player = video.current;
    if (!player) return;
    setFailed(false);
    const current = ++attempt.current;
    player.src = source + ".mp4";
    setPlaying(true);
    // Start from the gesture so Safari can play without a second click.
    void player.play().catch(() => {
      if (current === attempt.current) fail();
    });
    requestAnimationFrame(() => {
      if (current === attempt.current && player.isConnected)
        player.focus({ preventScroll: true });
    });
  }
  return (
    <section
      className="about-films"
      aria-label="Video walkthroughs"
      id="overview"
    >
      <div className="about-screen" id="about-player">
        <video
          ref={video}
          aria-label={tour.title}
          aria-describedby="tour-text"
          controls={playing}
          tabIndex={playing ? 0 : -1}
          aria-hidden={!playing}
          playsInline
          muted
          preload="none"
          onError={() => {
            if (video.current?.error) fail();
          }}
          onEnded={() => stop(document.activeElement === video.current)}
        />
        {!playing && (
          <button
            className="about-play"
            ref={start}
            onClick={play}
            aria-label={"Play " + tour.title + ", 12 seconds"}
            aria-describedby="tour-text"
          >
            <img
              src={source + ".webp"}
              alt=""
              width="1280"
              height="720"
              fetchPriority="high"
            />
            <span className="about-caption">
              <i>
                <Play size={22} fill="currentColor" aria-hidden="true" />
              </i>
              <span>
                <small>Watch the walkthrough · 0:12</small>
                <strong>{tour.title}</strong>
              </span>
            </span>
          </button>
        )}
      </div>
      <div
        className="about-select"
        role="group"
        aria-label="Choose a walkthrough"
      >
        {aboutTours.map((item) => {
          const Icon = icons[item.id];
          return (
            <button
              key={item.id}
              aria-pressed={item.id === tour.id}
              aria-controls="about-player"
              onClick={() => {
                if (item === tour) return;
                stop();
                setFailed(false);
                select(item);
              }}
            >
              <Icon size={17} aria-hidden="true" />
              {item.label}
            </button>
          );
        })}
      </div>
      {failed && (
        <p role="status">
          The video couldn’t load. Try again or read the steps below.
        </p>
      )}
      <div className="about-film-note">
        <details>
          <summary>Read the steps</summary>
          <p id="tour-text">
            {tour.text} <AppLink href={tour.href}>{tour.action}</AppLink>
          </p>
        </details>
        <span>Recorded December 2026 · Example workspace</span>
      </div>
    </section>
  );
}

export default function Landing() {
  const appearance = useWorkspaceAppearance();
  useEffect(() => {
    const tags = document.querySelectorAll(
      'meta[name="description"], meta[property="og:description"], meta[name="twitter:description"]',
    );
    tags.forEach((tag) => tag.setAttribute("content", aboutIntro));
    return () =>
      tags.forEach((tag) =>
        tag.setAttribute(
          "content",
          "Find jobs posted in the last 21 days on employer career pages worldwide. Browse by city, country or team and apply directly with employers.",
        ),
      );
  }, []);
  const quote = testimonials.find((item) => item.name === "Pranjal");
  return (
    <ThemeProvider theme={appearance.theme}>
      <div className="jl about-page" style={appearance.style}>
        <a className="skip-link" href="#about-main">
          Skip to About
        </a>
        <header className="jl-top">
          <div className="product-brand">
            <Brand />
          </div>
          <ProductControls
            current="about"
            palette={appearance.paletteId}
            onPalette={appearance.choosePalette}
          />
        </header>
        <main id="about-main" tabIndex={-1}>
          <script type="application/ld+json">
            {JSON.stringify(aboutSchema)}
          </script>
          <section className="about-intro" aria-labelledby="about-title">
            <div className="about-opening">
              <span className="about-kicker">About EzJobs</span>
              <h1 id="about-title">
                Jobs straight
                <br />
                <span>
                  from <em>employers.</em>
                </span>
              </h1>
              <p>{aboutIntro}</p>
              <div className="about-actions">
                <AppLink href="/">Browse jobs</AppLink>
                <AppLink href="/map">Explore the map</AppLink>
              </div>
            </div>
            <Walkthroughs />
          </section>
          <section
            className="about-questions"
            aria-labelledby="questions-title"
            id="questions"
          >
            <div>
              <span className="about-kicker">How it works</span>
              <h2 id="questions-title">
                What goes into
                <br />a listing?
              </h2>
              <p>
                We check employer feeds throughout the day and show roles from
                the last 21 days.
              </p>
              <AppLink href="/jobs">Browse the job directory</AppLink>
            </div>
            <div className="about-answers">
              {aboutAnswers.map(([question, answer], i) => (
                <details key={question} open={i === 0}>
                  <summary>{question}</summary>
                  <p>
                    {answer}{" "}
                    {i === 3 && (
                      <AppLink href="/pricing">Compare passes</AppLink>
                    )}
                  </p>
                </details>
              ))}
            </div>
          </section>
          {quote && (
            <figure className="about-quote">
              <blockquote>“{quote.text}”</blockquote>
              <figcaption>
                {quote.name} · {quote.role}, {quote.when}
              </figcaption>
            </figure>
          )}
        </main>
        <footer>
          <Brand />
          <nav aria-label="About links">
            <a href="/guides">London guides</a>
            <AppLink href="/pricing">Pricing</AppLink>
            <AppLink href="/privacy">Privacy and cookies</AppLink>
          </nav>
          <div>
            <a href="https://trustmrr.com/startup/ezjobs">TrustMRR</a>
            <a href="https://www.codehype.ai/product/ezjobs?utm_source=codehype_badge">
              CodeHype
            </a>
          </div>
        </footer>
      </div>
    </ThemeProvider>
  );
}
