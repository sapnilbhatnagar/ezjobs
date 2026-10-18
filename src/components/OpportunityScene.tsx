import { previewRoleLink } from "../lib/previewLinks";
import { useEffect, useRef, useState } from "react";
import { MapPin, Star } from "lucide-react";
import { companies, salaryLabel } from "../data/companies";
import { AppLink } from "../lib/navigation";
import BrandMark from "./BrandMark";
const london = companies.filter((c) => c.city === "london");
const roles = [
  {
    company: london.find((c) => c.name === "Monzo")!,
    index: 0,
    category: "Engineering",
    tone: "blue",
  },
  {
    company: london.find((c) => c.name === "Monzo")!,
    index: 1,
    category: "Design",
    tone: "violet",
  },
  {
    company: london.find((c) => c.name === "Deliveroo")!,
    index: 2,
    category: "Data & AI",
    tone: "green",
  },
];
export default function OpportunityScene({
  account = false,
}: {
  account?: boolean;
}) {
  const [active, setActive] = useState(0),
    [paused, setPaused] = useState(false),
    [reduced, setReduced] = useState(false),
    [visible, setVisible] = useState(false);
  const scene = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const read = () => setReduced(query.matches);
    read();
    query.addEventListener("change", read);
    const observer = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.15 },
    );
    if (scene.current) observer.observe(scene.current);
    return () => {
      query.removeEventListener("change", read);
      observer.disconnect();
    };
  }, []);
  useEffect(() => {
    if (paused || reduced || !visible) return;
    const timer = setInterval(() => {
      if (!document.hidden) setActive((i) => (i + 1) % roles.length);
    }, 4800);
    return () => clearInterval(timer);
  }, [paused, reduced, visible]);
  const current = roles[active],
    job = current.company.jobs[current.index];
  return (
    <div
      ref={scene}
      className={`opportunity-scene ${account ? "scene-account" : ""} ${paused || reduced || !visible ? "motion-paused" : ""}`}
      data-tone={current.tone}
      aria-label="Interactive London opportunity preview"
    >
      <div className="scene-orb scene-orb-blue" />
      <div className="scene-orb scene-orb-lime" />
      <div className="scene-grid" />
      <svg className="scene-river" viewBox="0 0 600 600" aria-hidden="true">
        <path d="M-60 460 C100 280 130 610 290 410 S430 160 680 260" />
      </svg>
      <div className="scene-city">
        <span />
        <MapPin size={13} />
        London, UK
      </div>
      <span className="scene-place scene-place-one">SHOREDITCH</span>
      <span className="scene-place scene-place-two">SOHO</span>
      <span className="scene-place scene-place-three">SOUTHWARK</span>
      <div className="scene-companies" aria-label="Explore example companies">
        {london.slice(0, 8).map((company, i) => (
          <AppLink
            key={company.id}
            className={`scene-company scene-company-${i}`}
            href={previewRoleLink(company, company.jobs[0])}
            aria-label={`Discover ${company.name}`}
          >
            <BrandMark company={company} />
            <span>{company.name}</span>
          </AppLink>
        ))}
      </div>
      <div className="scene-role-card" key={job.id}>
        <div className="scene-role-kicker">
          <span />
          {current.category}
          <span className="scene-source">Source snapshot</span>
        </div>
        <div className="scene-role-company">
          <BrandMark company={current.company} small />
          <span>
            {current.company.name}
            <small>London · {job.workplace}</small>
          </span>
          <span className="scene-save">
            <Star size={18} />
          </span>
        </div>
        <h2>{job.title}</h2>
        <div className="scene-role-meta">
          <span>{salaryLabel(job, "london")}</span>
          <span>{current.category}</span>
        </div>
        <AppLink
          href={previewRoleLink(current.company, job)}
          className="scene-role-open"
        >
          Explore this role
          <Star size={14} />
        </AppLink>
      </div>
      <div className="scene-next glass">
        <span>
          <Star size={16} fill="currentColor" />
        </span>
        <div>
          <strong>A good find. A clear next step.</strong>
          <small>Prioritise on the map. Take it forward on the web.</small>
        </div>
      </div>
      <div className="scene-bottom">
        <div
          className="scene-role-tabs"
          role="group"
          aria-label="Preview a role category"
        >
          {roles.map((role, i) => (
            <button
              key={role.category}
              aria-pressed={active === i}
              onClick={() => {
                setActive(i);
                setPaused(true);
              }}
            >
              {role.category}
            </button>
          ))}
        </div>
        <button
          className="scene-motion-control"
          onClick={() => setPaused((p) => !p)}
          disabled={reduced}
          aria-pressed={paused}
        >
          {reduced ? "Motion reduced" : paused ? "Play motion" : "Pause motion"}
        </button>
      </div>
      <span className="scene-disclaimer">
        Illustrative map · Dated employer posting previews
      </span>
    </div>
  );
}
