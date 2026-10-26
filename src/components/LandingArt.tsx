import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Play } from "lucide-react";

// Small looping illustrations for the landing page (20 October 2026). Pure CSS and SVG:
// they only animate while on screen and stand still under reduced motion.

/** True while the element is on screen, so loops pause when scrolled away. */
export function useInView<T extends Element>(margin = "0px") {
  const ref = useRef<T>(null);
  const [inView, setInView] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || typeof IntersectionObserver !== "function") {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => setInView(entry.isIntersecting),
      { rootMargin: margin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [margin]);
  return [ref, inView] as const;
}

const v = (i: number) => ({ "--i": i }) as CSSProperties;

/* How it works: a live reel of the real product for each step (20 October 2026). Clips are
   recorded from the running app by videos/showreels/capture.mjs. They load only near the screen,
   play only while visible and while the section's reels are on, and never autoplay under reduced
   motion, where the poster frame and a play button stand in. */
export function Reel({
  name,
  label,
  playing,
  delay = 0,
}: {
  name: string;
  label: string;
  playing: boolean;
  delay?: number;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const bar = useRef<HTMLElement>(null);
  const [box, inView] = useInView<HTMLSpanElement>("200px 0px");
  const [near, setNear] = useState(false);
  const [chosen, setChosen] = useState(false);
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const run = inView && (reduced ? chosen : playing);
  useEffect(() => {
    if (inView) setNear(true);
  }, [inView]);
  useEffect(() => {
    const v = video.current;
    if (!v || !near) return;
    if (!run) {
      v.pause();
      return;
    }
    const timer = setTimeout(() => void v.play().catch(() => undefined), delay);
    let frame = 0;
    const tick = () => {
      if (bar.current && v.duration)
        bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => {
      clearTimeout(timer);
      cancelAnimationFrame(frame);
    };
  }, [run, near, delay]);
  return (
    <span className="reel" ref={box} data-running={run || undefined}>
      <video
        ref={video}
        src={near ? `/media/reels/${name}.mp4?v=journey-pink-1` : undefined}
        poster={`/media/reels/${name}.jpg?v=journey-pink-1`}
        muted
        loop
        playsInline
        preload={near ? "auto" : "none"}
        aria-label={label}
      />
      <span className="reel-sheen" aria-hidden="true" />
      <span className="reel-live" aria-hidden="true">
        <i /> Live product
      </span>
      {reduced && !chosen && (
        <button
          type="button"
          className="reel-play"
          aria-label={`Play: ${label}`}
          onClick={() => setChosen(true)}
        >
          <Play size={16} fill="currentColor" />
        </button>
      )}
      <i className="reel-progress" aria-hidden="true">
        <b ref={bar} />
      </i>
    </span>
  );
}

/* Pricing tiles: a small character for each plan. */
export function PlanArt({
  plan,
}: {
  plan: "free" | "weekly" | "monthly" | "quarterly";
}) {
  if (plan === "free")
    return (
      <span className="plan-art pa-free" aria-hidden="true">
        <span className="pa-stamp">
          <svg viewBox="0 0 100 100">
            <defs>
              <path
                id="pa-free-circle"
                d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0"
              />
            </defs>
            <text>
              <textPath href="#pa-free-circle">
                FREE FOREVER · NO CARD ·{" "}
              </textPath>
            </text>
          </svg>
          <b>Free</b>
        </span>
        {[0, 1, 2, 3, 4, 5].map((i) => (
          <i key={i} className="pa-confetti" style={v(i)} />
        ))}
      </span>
    );
  if (plan === "weekly")
    return (
      <span className="plan-art pa-coffee" aria-hidden="true">
        <span className="pa-steam">
          <i style={v(0)} />
          <i style={v(1)} />
          <i style={v(2)} />
        </span>
        <span className="pa-cup">
          <b />
        </span>
        <span className="pa-saucer" />
      </span>
    );
  if (plan === "monthly")
    return (
      <span className="plan-art pa-calendar" aria-hidden="true">
        <span className="pa-cal">
          <span className="pa-cal-top" />
          <span className="pa-cal-grid">
            {Array.from({ length: 15 }, (_, i) => (
              <i key={i} style={v(i)} />
            ))}
          </span>
        </span>
        <span className="pa-heart" />
      </span>
    );
  return (
    <span className="plan-art pa-gift" aria-hidden="true">
      <span className="pa-gift-lid" />
      <span className="pa-gift-box" />
      {[0, 1, 2, 3].map((i) => (
        <i key={i} className="pa-spark" style={v(i)} />
      ))}
    </span>
  );
}

/* The headline's changing company (23 October 2026, after a reference recording): a logo chip and
   name that swap every two seconds with a drawn underline. Roles at these employers are live in
   the catalogue. The first company shows when motion is reduced or the tab is hidden. */
const COMPANIES: [string, string][] = [
  ["Wise", "wise.com"],
  ["Deliveroo", "deliveroo.co.uk"],
  ["ElevenLabs", "elevenlabs.io"],
  ["Wayve", "wayve.ai"],
  ["Monzo", "monzo.com"],
  ["Spotify", "spotify.com"],
  ["Stripe", "stripe.com"],
  ["Anthropic", "anthropic.com"],
];
export function RotatingCompany({ playing = true }: { playing?: boolean }) {
  const [i, setI] = useState(0);
  useEffect(() => {
    if (!playing || matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const t = setInterval(() => {
      if (!document.hidden) setI((n) => (n + 1) % COMPANIES.length);
    }, 2200);
    return () => clearInterval(t);
  }, [playing]);
  const [name, domain] = COMPANIES[i];
  return (
    <span className="lp-rotor">
      <span key={name} className="lp-rotor-item">
        <img src={`/api/logo?domain=${domain}`} alt="" width={64} height={64} />
        <span>{name}</span>
        <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true">
          <path d="M2 8 C 40 2, 70 12, 110 6 S 170 2, 198 7" />
        </svg>
      </span>
      <span className="sr-only">, on the hiring map</span>
    </span>
  );
}
