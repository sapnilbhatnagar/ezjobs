import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Star } from "lucide-react";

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

/* How it works: one scene per chapter of the film. */
export function StepArt({ step }: { step: number }) {
  if (step === 0)
    return (
      <span className="art art-globe" aria-hidden="true">
        <svg viewBox="0 0 120 80">
          <defs>
            <clipPath id="art-globe-clip">
              <circle cx="60" cy="42" r="30" />
            </clipPath>
          </defs>
          <circle cx="60" cy="42" r="30" className="globe-body" />
          <g clipPath="url(#art-globe-clip)">
            <g className="globe-spin">
              {[-60, -30, 0, 30, 60, 90, 120].map((x) => (
                <ellipse key={x} cx={60 + x} cy="42" rx="12" ry="30" className="globe-line" />
              ))}
            </g>
            <path d="M30 34h60M30 50h60" className="globe-line" />
          </g>
        </svg>
        <i className="globe-pin" />
        <i className="globe-ring" />
      </span>
    );
  if (step === 1)
    return (
      <span className="art art-city" aria-hidden="true">
        <svg viewBox="0 0 120 80">
          <path d="M0 52 C30 40 50 66 120 46" className="city-river" />
          <path d="M10 10 L110 70 M20 70 L100 8 M60 0 V80" className="city-road" />
        </svg>
        {[
          [18, 22],
          [44, 14],
          [78, 24],
          [32, 48],
          [64, 40],
          [92, 52],
        ].map(([x, y], i) => (
          <i key={i} className="city-pin" style={{ left: `${x}%`, top: `${y}%`, ...v(i) }} />
        ))}
        <b className="city-bubble">+12 roles</b>
      </span>
    );
  if (step === 2)
    return (
      <span className="art art-filter" aria-hidden="true">
        <span className="filter-chips">
          <i style={v(0)}>Design</i>
          <i style={v(1)}>Hybrid</i>
          <i style={v(2)}>£60k+</i>
        </span>
        <span className="filter-rows">
          {[0, 1, 2, 3, 4].map((i) => (
            <i key={i} style={v(i)} />
          ))}
        </span>
      </span>
    );
  return (
    <span className="art art-track" aria-hidden="true">
      <span className="track-card">
        <Star size={12} fill="currentColor" />
        <i />
      </span>
      <span className="track-column">
        <i />
        <i />
        <i />
      </span>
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
