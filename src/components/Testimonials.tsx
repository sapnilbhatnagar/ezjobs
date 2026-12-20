import type { Testimonial } from "../data/testimonials";

export default function Testimonials({ items }: { items: Testimonial[] }) {
  return (
    <section className="lp-voices" aria-labelledby="voices-title">
      <div className="lp-section-head">
        <h2 id="voices-title">From early users</h2>
      </div>
      <div className="voices-wall">
        {items.map(({ name, role, text }) => (
          <figure key={name}>
            <blockquote>{text}</blockquote>
            <figcaption>
              <strong>{name}</strong>
              <span>{role}</span>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}
