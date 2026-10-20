import { useEffect, useState, type CSSProperties } from "react";
import { Pause, Play, Quote } from "lucide-react";
import type { Testimonial } from "../data/testimonials";
import { useInView } from "./LandingArt";

const HOLD_MS = 7000;
const tones = ["#e7f8f5", "#f1ebf8", "#fdf3e4", "#eaf2ec"];

/** One voice at a time, words settling in, with every person reachable directly.
 *  Autoplay has a visible pause, stops off screen and never runs under reduced motion. */
export default function Testimonials({ items }: { items: Testimonial[] }) {
  const [ref, inView] = useInView<HTMLElement>();
  const reduced =
    typeof matchMedia === "function" &&
    matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [index, setIndex] = useState(0);
  const [playing, setPlaying] = useState(!reduced);
  const current = items[index];

  useEffect(() => {
    if (!playing || !inView || items.length < 2) return;
    const timer = setTimeout(() => setIndex((i) => (i + 1) % items.length), HOLD_MS);
    return () => clearTimeout(timer);
  }, [playing, inView, index, items.length]);

  return (
    <section
      ref={ref}
      className="lp-voices"
      aria-labelledby="voices-title"
      data-play={playing && inView}
    >
      <div className="lp-section-head">
        <span className="lp-eyebrow">From early users</span>
        <h2 id="voices-title">Job search, but it feels good.</h2>
      </div>
      <div className="voices-stage">
        <span className="voices-orb a" aria-hidden="true" />
        <span className="voices-orb b" aria-hidden="true" />
        <figure
          key={index}
          className="voice-card"
          style={{ "--tone": tones[index % tones.length] } as CSSProperties}
          aria-live="polite"
        >
          <span className="voice-quote" aria-hidden="true">
            <Quote size={22} />
          </span>
          <blockquote>
            <p>
              {current.text.split(" ").map((word, i) => (
                <span key={i} className="voice-word" style={{ "--i": i } as CSSProperties}>
                  {word}{" "}
                </span>
              ))}
            </p>
          </blockquote>
          <figcaption>
            <span className="voice-avatar">{current.name[0]}</span>
            <span>
              <strong>{current.name}</strong>
              <small>{current.role}</small>
            </span>
          </figcaption>
          {playing && inView && (
            <i className="voice-timer" aria-hidden="true" key={`t${index}`} />
          )}
        </figure>
        <div className="voices-people" role="tablist" aria-label="Choose a person">
          {items.map((t, i) => (
            <button
              key={t.name}
              role="tab"
              aria-selected={i === index}
              aria-label={`Read ${t.name}`}
              style={{ "--tone": tones[i % tones.length], "--i": i } as CSSProperties}
              onClick={() => {
                setIndex(i);
                setPlaying(false);
              }}
            >
              <span>{t.name[0]}</span>
              <small>{t.name}</small>
            </button>
          ))}
          <button
            type="button"
            className="voices-toggle"
            aria-pressed={!playing}
            onClick={() => setPlaying((p) => !p)}
          >
            {playing ? <Pause size={14} /> : <Play size={14} />}
            {playing ? "Pause" : "Play"}
          </button>
        </div>
      </div>
    </section>
  );
}
