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

/* Feature tiles: the map, the hiring pulse, the tracker. */
export function FeatureArt({ kind }: { kind: "map" | "pulse" | "tracker" }) {
  if (kind === "map")
    return (
      <span className="feature-art fa-map" aria-hidden="true">
        <svg viewBox="0 0 300 150" preserveAspectRatio="xMidYMid slice">
          <path d="M-10 110 C60 80 120 140 190 100 S280 70 320 90" className="fa-river" />
          <path d="M0 30 H300 M0 72 H300 M60 0 V150 M150 0 V150 M235 0 V150 M10 140 L290 10" className="fa-road" />
        </svg>
        {[
          [14, 30, "M"],
          [36, 58, "S"],
          [52, 22, "D"],
          [70, 64, "W"],
          [86, 34, "A"],
        ].map(([x, y, l], i) => (
          <i key={i} className="fa-pin" style={{ left: `${x}%`, top: `${y}%`, ...v(i) }}>
            {l}
          </i>
        ))}
        <span className="fa-lens" />
      </span>
    );
  if (kind === "pulse")
    return (
      <span className="feature-art fa-pulse" aria-hidden="true">
        <span className="fa-pulse-core">
          <i className="ring" style={v(0)} />
          <i className="ring" style={v(1)} />
          <i className="ring" style={v(2)} />
          <b />
        </span>
        <em className="fa-new" style={{ left: "16%", top: "22%", ...v(0) }}>New today</em>
        <em className="fa-new" style={{ right: "12%", top: "30%", ...v(1) }}>2h ago</em>
        <em className="fa-new" style={{ left: "24%", bottom: "16%", ...v(2) }}>Yesterday</em>
      </span>
    );
  return (
    <span className="feature-art fa-tracker" aria-hidden="true">
      {["Product designer", "Data analyst", "Platform engineer"].map((t, i) => (
        <span key={t} className={`fa-row r${i}`}>
          <i className="fa-grip" />
          <b>{t}</b>
          <em>{["Applied", "Top pick", "Saved"][i]}</em>
        </span>
      ))}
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
