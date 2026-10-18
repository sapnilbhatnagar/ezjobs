import { previewRoleLink } from "../lib/previewLinks";
import { useEffect, useRef, useState, type CSSProperties } from "react";
import { Button, ButtonBase } from "@mui/material";
import { MapPin, Search, Star, Layers } from "lucide-react";
import { companies, salaryLabel } from "../data/companies";
import { project } from "../lib/geo/mercator";
import { basemapFor, tileTemplate } from "../lib/geo/basemaps";
import { AppLink } from "../lib/navigation";
import BrandMark from "./BrandMark";

const london = companies.filter((company) => company.city === "london");
const monzo = london.find((company) => company.name === "Monzo")!;
const deliveroo = london.find((company) => company.name === "Deliveroo")!;
const roles = [
  { company: monzo, job: monzo.jobs[0], category: "Engineering" },
  { company: monzo, job: monzo.jobs[1], category: "Design" },
  { company: deliveroo, job: deliveroo.jobs[2], category: "Data & AI" },
];
const center = project({ lat: 51.514, lng: -0.111 }, 13);
const base = basemapFor("clean");
const tileX = Math.floor(center.x / 256),
  tileY = Math.floor(center.y / 256);
const tiles = Array.from({ length: 28 }, (_, i) => ({
  x: tileX - 3 + (i % 7),
  y: tileY - 1 + Math.floor(i / 7),
}));

export default function LandingAtlas() {
  const ref = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(false);
  const [background, setBackground] = useState(document.hidden);
  const [focused, setFocused] = useState(false);
  const [hovered, setHovered] = useState(false);
  const running =
    !paused && !reduced && visible && !background && !focused && !hovered;
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(media.matches);
    update();
    media.addEventListener("change", update);
    const observe = new IntersectionObserver(
      ([entry]) => setVisible(entry.isIntersecting),
      { threshold: 0.15 },
    );
    if (ref.current) observe.observe(ref.current);
    const visibility = () => setBackground(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      media.removeEventListener("change", update);
      observe.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(
      () => setActive((index) => (index + 1) % roles.length),
      4800,
    );
    return () => clearInterval(timer);
  }, [running]);
  useEffect(() => {
    if (!running) {
      ref.current?.style.setProperty("--pointer-x", "0px");
      ref.current?.style.setProperty("--pointer-y", "0px");
    }
  }, [running]);
  const current = roles[active];
  return (
    <div
      ref={ref}
      className={`atlas ${running ? "atlas-running" : "atlas-paused"}`}
      aria-label="Interactive London opportunity preview"
      onPointerMove={(event) => {
        if (!running || event.pointerType !== "mouse") return;
        const box = event.currentTarget.getBoundingClientRect();
        event.currentTarget.style.setProperty(
          "--pointer-x",
          `${(event.clientX - box.left - box.width / 2) * 0.018}px`,
        );
        event.currentTarget.style.setProperty(
          "--pointer-y",
          `${(event.clientY - box.top - box.height / 2) * 0.018}px`,
        );
      }}
      onPointerLeave={() => {
        ref.current?.style.setProperty("--pointer-x", "0px");
        ref.current?.style.setProperty("--pointer-y", "0px");
      }}
    >
      <div className="atlas-ground" aria-hidden="true">
        <div className="atlas-tiles">
          {tiles.map((tile) => (
            <img
              key={`${tile.x}-${tile.y}`}
              src={tileTemplate(base, 13, tile.x, tile.y)}
              alt=""
              draggable={false}
              style={{
                left: tile.x * 256 - center.x + 896,
                top: tile.y * 256 - center.y + 256,
              }}
            />
          ))}
        </div>
      </div>
      <div className="atlas-halo" aria-hidden="true">
        <span />
        <span />
        <span />
      </div>
      <div className="atlas-location">
        <span className="atlas-live-dot" /> London, UK <span>51.5072° N</span>
      </div>
      <span className="atlas-district atlas-district-west">SOHO</span>
      <span className="atlas-district atlas-district-east">SHOREDITCH</span>
      <span className="atlas-district atlas-district-south">SOUTHWARK</span>
      <div className="atlas-company-layer">
        {london.slice(0, 8).map((company, index) => (
          <AppLink
            key={company.id}
            className={`atlas-company atlas-company-${index}`}
            style={
              {
                "--drift-delay": `${-index * 1.7}s`,
                "--drift-duration": `${9 + (index % 3) * 2}s`,
              } as CSSProperties
            }
            href={previewRoleLink(company, company.jobs[0])}
            aria-label={`Discover ${company.name}`}
          >
            <BrandMark company={company} />
            <span>{company.name}</span>
          </AppLink>
        ))}
      </div>
      <div className="atlas-side-note atlas-side-note-left" aria-hidden="true">
        <span className="atlas-note-icon">
          <Search size={17} />
        </span>
        <div>
          Less searching.<strong>More finding.</strong>
        </div>
      </div>
      <div className="atlas-side-note atlas-side-note-right" aria-hidden="true">
        <span className="atlas-note-icon">
          <Star size={17} fill="currentColor" />
        </span>
        <div>
          Your next chapter.<strong>One good find away.</strong>
        </div>
      </div>
      <div
        className="atlas-card-position"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        onFocusCapture={() => setFocused(true)}
        onBlurCapture={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget))
            setFocused(false);
        }}
      >
        <article className="atlas-role" key={current.job.id}>
          <div className="atlas-role-top">
            <span>
              <span /> AROUND YOU
            </span>
            <span>Posting preview</span>
          </div>
          <div className="atlas-role-company">
            <BrandMark company={current.company} />
            <div>
              <strong>{current.company.name}</strong>
              <span>London · {current.job.workplace}</span>
            </div>
            <MapPin size={19} />
          </div>
          <h2>{current.job.title}</h2>
          <div className="atlas-role-meta">
            <span>{salaryLabel(current.job, "london")}</span>
            <span>{current.category}</span>
          </div>
          <Button
            component={AppLink}
            className="atlas-role-open"
            href={previewRoleLink(current.company, current.job)}
            variant="contained"
          >
            Explore this role{" "}
            <span>
              <Star size={16} />
            </span>
          </Button>
        </article>
        <div className="atlas-card-shadow" aria-hidden="true" />
      </div>
      <div className="atlas-dock">
        <div
          className="atlas-tabs"
          role="group"
          aria-label="Preview a role category"
          style={{ "--active-category": active } as CSSProperties}
        >
          <span className="atlas-tab-highlight" aria-hidden="true" />
          {roles.map((role, index) => (
            <ButtonBase
              key={role.category}
              aria-pressed={active === index}
              onClick={() => {
                setActive(index);
                setPaused(true);
              }}
            >
              {role.category}
            </ButtonBase>
          ))}
        </div>
        <button
          className="atlas-motion-control"
          disabled={reduced}
          aria-pressed={paused}
          onClick={() => setPaused((value) => !value)}
        >
          <span
            className={`atlas-motion-icon ${paused || reduced ? "is-still" : ""}`}
            aria-hidden="true"
          >
            <i />
            <i />
            <i />
          </span>
          {reduced ? "Motion reduced" : paused ? "Play motion" : "Pause motion"}
        </button>
      </div>
      <div className="atlas-caption">
        <span>
          <Layers size={12} /> Illustrative positions · Dated posting previews
        </span>
        <span>Tiles © Esri, HERE, Garmin, OpenStreetMap</span>
      </div>
    </div>
  );
}
