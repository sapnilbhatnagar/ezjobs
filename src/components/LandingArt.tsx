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

/* A faint living map in the page gutters: the Thames, a street grid and hiring pins that
   breathe. Masked away from the centre so it never sits behind text. Pins pulse in place
   (no drifting) and hold still under reduced motion. */
const pins: [number, number, number][] = [
  [6, 18, 0], [12, 34, 1], [4, 52, 2], [14, 66, 3], [8, 84, 4],
  [91, 14, 2], [86, 30, 0], [94, 46, 3], [88, 62, 1], [93, 80, 4],
];
export function LandingBackdrop() {
  return (
    <div className="lp-backdrop" aria-hidden="true">
      <svg viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
        <path className="lp-bd-river" d="M-40 610 C 180 520 300 700 520 640 S 860 520 1040 600 S 1300 720 1480 640" />
        <g className="lp-bd-roads">
          <path d="M0 120 H1440 M0 300 H1440 M0 470 H1440 M0 780 H1440" />
          <path d="M90 0 V900 M230 0 V900 M1210 0 V900 M1350 0 V900" />
          <path d="M-20 860 L 420 -20 M 1020 -20 L 1460 860 M 0 220 L 300 900 M 1140 0 L 1440 700" />
        </g>
        <g className="lp-bd-parks">
          <ellipse cx="150" cy="380" rx="60" ry="34" />
          <ellipse cx="1300" cy="230" rx="70" ry="38" />
          <ellipse cx="1260" cy="760" rx="50" ry="28" />
        </g>
      </svg>
      {pins.map(([x, y, i]) => (
        <i key={`${x}-${y}`} className="lp-bd-pin" style={{ left: `${x}%`, top: `${y}%`, "--i": i } as CSSProperties} />
      ))}
    </div>
  );
}
