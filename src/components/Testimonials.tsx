import { useEffect, useState, type CSSProperties } from "react";
import type { Testimonial } from "../data/testimonials";
import { useInView } from "./LandingArt";

// One message tile per person, styled after an Apple Messages bubble (user request
// 20 October 2026: blue tiles with white text). Each arrives once, after a short
// typing indicator, when the section scrolls into view; nothing loops.
const reactions = ["👍", "👏", "❤️", "🔥", "😀"];

export default function Testimonials({ items }: { items: Testimonial[] }) {
  const [ref, inView] = useInView<HTMLElement>("0px 0px -15% 0px");
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    if (inView) setSeen(true);
  }, [inView]);
  return (
    <section
      ref={ref}
      className="lp-voices"
      aria-labelledby="voices-title"
      data-seen={seen || undefined}
    >
      <div className="lp-section-head">
        <span className="lp-eyebrow">From early users</span>
        <h2 id="voices-title">Job search, but it feels good.</h2>
        <p>What early users told us after trying EzJobs.</p>
      </div>
      <ul className="voices-wall">
        {items.map((t, i) => (
          <li key={t.name} style={{ "--i": i } as CSSProperties}>
            <span className="voice-typing" aria-hidden="true">
              <i />
              <i />
              <i />
            </span>
            <figure className="voice-bubble">
              <span className="voice-reactions" aria-hidden="true">
                {reactions.map((r, k) => (
                  <i key={r} style={{ "--k": k } as CSSProperties}>
                    {r}
                  </i>
                ))}
              </span>
              <blockquote>
                <p>{t.text}</p>
              </blockquote>
              <span className="voice-receipt" aria-hidden="true">
                Read · {t.when}
              </span>
            </figure>
            <span className="voice-person">
              <span className="voice-avatar" aria-hidden="true">
                {t.name[0]}
              </span>
              <span>
                <strong>{t.name}</strong>
                <small>{t.role}</small>
              </span>
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
