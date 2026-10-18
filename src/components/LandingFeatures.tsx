import { previewRoleLink } from "../lib/previewLinks";
import { useState } from "react";
import { Button, ButtonBase } from "@mui/material";
import {
  Search,
  SlidersHorizontal,
  MapPin,
  Star,
  BriefcaseBusiness,
  Building2,
} from "lucide-react";
import { companies, salaryLabel } from "../data/companies";
import { AppLink } from "../lib/navigation";
import BrandMark from "./BrandMark";

const london = companies.filter((c) => c.city === "london");
const roles = london.flatMap((company) =>
  company.jobs.map((job) => ({ company, job })),
);
const sourced = roles.filter(({ job }) => job.posting);

export default function LandingFeatures() {
  const [team, setTeam] = useState("Engineering");
  const [remote, setRemote] = useState(false);
  const [query, setQuery] = useState("");
  const [roleIndex, setRoleIndex] = useState(0);
  const [detailTab, setDetailTab] = useState("The role");
  const results = roles.filter(
    ({ job, company }) =>
      (!team || job.team === team) &&
      (!remote || job.workplace === "Remote") &&
      query
        .trim()
        .toLowerCase()
        .split(/\s+/)
        .every((term) =>
          `${company.name} ${job.title} ${job.team}`
            .toLowerCase()
            .includes(term),
        ),
  );
  const { company, job } = sourced[roleIndex];
  const posting = job.posting!;
  const filterURL = `/map?view=jobs&team=${encodeURIComponent(team)}${remote ? "&work=Remote" : ""}${query.trim() ? `&q=${encodeURIComponent(query.trim())}` : ""}`;
  return (
    <div className="feature-sequence" id="how-it-works">
      <div className="feature-intro landing-section">
        <span className="landing-eyebrow">GET TO KNOW YOUR NEXT WORKPLACE</span>
        <h2>
          There’s more to a job
          <br />
          than its title<span>.</span>
        </h2>
        <p>
          See where a company is. Find the work that fits. Keep the roles you
          want to act on.
        </p>
      </div>
      <section
        className="landing-section feature-panel discovery-feature"
        aria-labelledby="discovery-title"
      >
        <div className="feature-visual discovery-visual">
          <div className="preview-window filter-preview">
            <div className="preview-toolbar">
              <span>
                <MapPin size={15} /> London
              </span>
              <span>Discovery preview</span>
            </div>
            <div className="feature-searchbox">
              <Search size={18} />
              <input
                aria-label="Search preview roles"
                placeholder="Find your kind of work"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={80}
              />
              <SlidersHorizontal size={17} />
            </div>
            <div
              className="preview-filter-row"
              role="group"
              aria-label="Preview role filters"
            >
              {["Engineering", "Design", ""].map((value) => (
                <ButtonBase
                  key={value}
                  aria-pressed={team === value}
                  onClick={() => setTeam(value)}
                >
                  {value || "All roles"}
                </ButtonBase>
              ))}
            </div>
            <div className="preview-results-heading">
              <span role="status">{results.length} example roles</span>
              <ButtonBase
                className="remote-toggle"
                aria-pressed={remote}
                onClick={() => setRemote(!remote)}
              >
                <i />
                Remote only
              </ButtonBase>
            </div>
            <div className="preview-results" key={`${team}-${remote}`}>
              {results.slice(0, 3).map(({ company: c, job: j }, i) => (
                <AppLink
                  className="preview-result"
                  key={j.id}
                  href={previewRoleLink(c, j)}
                  style={{ animationDelay: `${i * 60}ms` }}
                >
                  <BrandMark company={c} small />
                  <span>
                    <strong>{j.title}</strong>
                    <small>
                      {c.name} · {j.workplace}
                    </small>
                  </span>
                  <span className="preview-result-salary">
                    {salaryLabel(j, "london")}
                  </span>
                </AppLink>
              ))}
              {results.length === 0 && (
                <p className="preview-empty">
                  No matches in this example. Clear your search or try all
                  roles.
                </p>
              )}
            </div>
            <AppLink className="preview-text-link" href={filterURL}>
              Explore these filters on the map
            </AppLink>
          </div>
          <div className="feature-popout">
            <SlidersHorizontal size={19} />
            <span>
              <strong>A shorter list. A better fit.</strong>
              <small>Try the filters above.</small>
            </span>
          </div>
        </div>
        <div className="feature-copy">
          <span className="feature-number">01 / DISCOVER</span>
          <h2 id="discovery-title">
            Your city.
            <br />
            Your kind of work.
          </h2>
          <p>
            Start with the map, then narrow the roles by team, workplace and
            salary. Open a company to see its location and the roles in one
            place.
          </p>
          <div className="feature-facts">
            <span>
              <MapPin size={17} /> Companies in context
            </span>
            <span>
              <SlidersHorizontal size={17} /> Filters that carry into the map
            </span>
          </div>
          <Button component={AppLink} href={filterURL} variant="contained">
            Explore London
          </Button>
          <small>
            Illustrative catalogue, with dated employer posting snapshots.
          </small>
        </div>
      </section>
      <section
        className="landing-section feature-panel role-feature"
        aria-labelledby="role-feature-title"
      >
        <div className="feature-copy">
          <span className="feature-number">02 / LOOK CLOSER</span>
          <h2 id="role-feature-title">
            The details.
            <br />
            Before the decision.
          </h2>
          <p>
            Open the job description without losing your place. Read the
            responsibilities, compare the role and follow its source to the
            employer’s application portal.
          </p>
          <div className="feature-facts">
            <span>
              <BriefcaseBusiness size={17} /> Job-level descriptions
            </span>
            <span>
              <Building2 size={17} /> Direct employer posting links
            </span>
          </div>
          <Button
            component={AppLink}
            href={previewRoleLink(company, job)}
            variant="outlined"
          >
            Open this job description
          </Button>
        </div>
        <div className="feature-visual role-visual">
          <div
            className="role-switcher"
            role="group"
            aria-label="Preview a job description"
          >
            {sourced.slice(0, 2).map(({ job: j }, index) => (
              <ButtonBase
                key={j.id}
                aria-pressed={roleIndex === index}
                onClick={() => setRoleIndex(index)}
              >
                {index === 0 ? "Engineering" : "Design"}
              </ButtonBase>
            ))}
          </div>
          <article className="preview-window jd-preview" key={job.id}>
            <div className="jd-preview-brand">
              <BrandMark company={company} />
              <span>
                <strong>{company.name}</strong>
                <small>{posting.location}</small>
              </span>
              <Star size={20} />
            </div>
            <h3>{job.title}</h3>
            <div className="jd-preview-meta">
              <span>{salaryLabel(job, "london")}</span>
              <span>{job.workplace}</span>
            </div>
            <div
              className="jd-preview-tabs"
              role="group"
              aria-label="Preview description sections"
            >
              {["The role", "Responsibilities"].map((tab) => (
                <ButtonBase
                  key={tab}
                  aria-pressed={detailTab === tab}
                  onClick={() => setDetailTab(tab)}
                >
                  {tab}
                </ButtonBase>
              ))}
            </div>
            <div className="jd-preview-text" key={detailTab}>
              {detailTab === "The role" ? (
                <p>{posting.summary}</p>
              ) : (
                <ul>
                  {posting.responsibilities.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </div>
            <Button
              component="a"
              href={posting.url}
              target="_blank"
              rel="noreferrer"
              variant="contained"
            >
              View employer posting
            </Button>
            <small className="preview-source">
              Posting snapshot · 17 Oct 2026 · Opens a new tab
            </small>
          </article>
          <div className="feature-popout role-popout">
            <Star size={19} />
            <span>
              <strong>Worth applying for?</strong>
              <small>A Top pick gets a place in your tracker.</small>
            </span>
          </div>
        </div>
      </section>
    </div>
  );
}
