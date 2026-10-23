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
      if (bar.current && v.duration) bar.current.style.transform = `scaleX(${v.currentTime / v.duration})`;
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
        src={near ? `/media/reels/${name}.mp4` : undefined}
        poster={`/media/reels/${name}.jpg`}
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
        <button type="button" className="reel-play" aria-label={`Play: ${label}`} onClick={() => setChosen(true)}>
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
export function PlanArt({ plan }: { plan: "free" | "weekly" | "monthly" | "quarterly" }) {
  if (plan === "free")
    return (
      <span className="plan-art pa-free" aria-hidden="true">
        <span className="pa-stamp">
          <svg viewBox="0 0 100 100">
            <defs>
              <path id="pa-free-circle" d="M50 50 m-36 0 a36 36 0 1 1 72 0 a36 36 0 1 1 -72 0" />
            </defs>
            <text>
              <textPath href="#pa-free-circle">FREE FOREVER · NO CARD · </textPath>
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

/* A quiet globe behind the hero (23 October 2026, replacing the London street map in the
   gutters): meridians and parallels in a faint line, fading out at the edges, with a few
   hiring points that pulse in place. It sits only behind the hero and scrolls away with it,
   and holds still under reduced motion. */
const R = 560,
  CX = 700,
  CY = 640;
const meridians = [0.18, 0.42, 0.66, 0.86];
const parallels = [-0.72, -0.48, -0.24, 0, 0.24, 0.48];
const points: [number, number, number][] = [
  // Out at the globe's edges, clear of the headline, search and film.
  [0.82, -0.36, 0], [-0.86, -0.22, 1], [0.92, 0.12, 2], [-0.9, 0.3, 3], [0.8, 0.45, 4],
];
export function LandingBackdrop() {
  return (
    <div className="lp-globe" aria-hidden="true">
      <svg viewBox="0 0 1400 1000" preserveAspectRatio="xMidYMin meet">
        <g className="lp-globe-lines">
          <circle cx={CX} cy={CY} r={R} />
          {meridians.map((m) => (
            <ellipse key={m} cx={CX} cy={CY} rx={R * m} ry={R} />
          ))}
          {parallels.map((y) => {
            const h = CY + y * R,
              w = Math.sqrt(1 - y * y) * R;
            return <path key={y} d={`M${CX - w} ${h} H${CX + w}`} />;
          })}
        </g>
      </svg>
      {points.map(([x, y, i]) => (
        <i
          key={`${x}${y}`}
          className="lp-globe-point"
          style={{ left: `${((CX + x * R) / 1400) * 100}%`, top: `${((CY + y * R) / 1000) * 100}%`, "--i": i } as CSSProperties}
        />
      ))}
    </div>
  );
}
