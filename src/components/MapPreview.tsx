import { useState } from "react";
import { MapPin, Search, Star } from "lucide-react";
import { companies } from "../data/companies";
import { project } from "../lib/geo/mercator";
import { basemapFor, tileTemplate } from "../lib/geo/basemaps";
import { AppLink } from "../lib/navigation";
import BrandMark from "./BrandMark";
export default function MapPreview({ compact = false }: { compact?: boolean }) {
  const [category, setCategory] = useState("All roles");
  const london = companies.filter((c) => c.city === "london");
  const preview = london.filter(
    (c) => category === "All roles" || c.jobs.some((j) => j.team === category),
  );
  const center = project({ lat: 51.515, lng: -0.111 }, 13),
    base = basemapFor("clean");
  const tileX = Math.floor(center.x / 256),
    tileY = Math.floor(center.y / 256);
  const tiles = Array.from({ length: 15 }, (_, i) => ({
    x: tileX - 2 + (i % 5),
    y: tileY - 1 + Math.floor(i / 5),
  }));
  return (
    <div className={`marketing-map ${compact ? "is-compact" : ""}`}>
      <div className="marketing-tiles" aria-hidden="true">
        {tiles.map((t) => (
          <img
            key={`${t.x}-${t.y}`}
            src={tileTemplate(base, 13, t.x, t.y)}
            alt=""
            draggable={false}
            style={{
              left: t.x * 256 - center.x + 640,
              top: t.y * 256 - center.y + 280,
            }}
          />
        ))}
      </div>
      <div className="marketing-map-wash" />
      <div className="preview-search glass">
        <Search size={17} />
        <span>Your kind of work, in your kind of place</span>
        <span className="preview-city">
          <MapPin size={14} />
          London
        </span>
      </div>
      <div
        className="preview-categories"
        role="group"
        aria-label="Preview role categories"
      >
        {["All roles", "Engineering", "Design", "Product"].map((label) => (
          <button
            key={label}
            aria-pressed={category === label}
            onClick={() => setCategory(label)}
          >
            {label}
          </button>
        ))}
      </div>
      {preview.slice(0, 8).map((company, i) => (
        <AppLink
          key={company.id}
          className="preview-pin"
          href={`/map?job=${company.jobs[0].id}&view=jobs`}
          style={{
            left: `${[60, 41, 71, 53, 81, 32, 65, 46][i]}%`,
            top: `${[46, 62, 67, 79, 40, 38, 30, 39][i]}%`,
          }}
          aria-label={`Preview ${company.name} roles`}
        >
          <BrandMark company={company} />
          <span>{company.name}</span>
        </AppLink>
      ))}
      <div className="preview-role glass">
        <span className="mini-eyebrow">A POSSIBILITY IN SHOREDITCH</span>
        <div>
          <BrandMark company={london[0]} small />
          <span>
            <strong>Backend Engineer III</strong>
            <small>Monzo · London / UK Remote</small>
          </span>
        </div>
        <p>
          £85–110k<span>Engineering</span>
        </p>
        <AppLink
          className="preview-prioritise"
          href={`/map?job=${london[0].jobs[0].id}`}
        >
          <Star size={14} />
          Find your next move
        </AppLink>
      </div>
      <span className="preview-map-note">
        Product preview · Approximate office locations
      </span>
      <span className="preview-attribution">
        Tiles © Esri, HERE, Garmin, OpenStreetMap
      </span>
    </div>
  );
}
