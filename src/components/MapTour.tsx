import { useEffect, useMemo, useRef, useState } from "react";
import { Menu, MenuItem, Tooltip } from "@mui/material";
import { Compass, Ellipsis, Pause, Play, X } from "lucide-react";
import type { Company } from "../data/companies";
import { tourRoute } from "../lib/useExplored";
import { useInteractionSound } from "../lib/useInteractionSound";

const STEP_MS = 6500;
const keyOf = (c: Company) => c.canonicalId ?? c.id;

/** A guided walk through every company on the map, one at a time, nearest first.
 *  Moving on marks a company explored, and explored companies are skipped, so a
 *  second tour picks up where the first one ended rather than repeating it. */
export default function MapTour({
  companies,
  start,
  selected,
  explored,
  onMark,
  onReset,
  onVisit,
  onEnd,
}: {
  companies: Company[];
  start: { lat: number; lng: number };
  selected: string | null;
  explored: string[];
  onMark: (key: string, value?: boolean) => void;
  onReset: () => void;
  onVisit: (company: Company) => void;
  onEnd: () => void;
}) {
  const sound = useInteractionSound();
  // The route is fixed when the tour starts, so it never reshuffles mid-walk.
  const [route, setRoute] = useState<Company[]>(() => tourRoute(companies, start));
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const [skip, setSkip] = useState(true);
  const [menu, setMenu] = useState<HTMLElement | null>(null);
  const hostRef = useRef<HTMLDivElement>(null);
  const exploredSet = useMemo(() => new Set(explored), [explored]);
  const current = route[index];
  const remaining = route.filter((c) => !exploredSet.has(keyOf(c))).length;
  const done = route.length - remaining;

  function findFrom(from: number, step: 1 | -1) {
    for (let i = from + step; i >= 0 && i < route.length; i += step)
      if (!skip || !exploredSet.has(keyOf(route[i])) || step === -1) return i;
    return -1;
  }
  function go(step: 1 | -1, auto = false) {
    if (step === 1 && current) onMark(keyOf(current));
    const next = findFrom(index, step);
    if (next < 0) {
      setPlaying(false);
      if (step === 1) {
        sound.play("collapse");
        setIndex(route.length);
      }
      return;
    }
    if (!auto) sound.play("navigate");
    setIndex(next);
    onVisit(route[next]);
  }

  // Auto-advance only while visible; any manual step resets the timer.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") go(1, true);
    }, STEP_MS);
    return () => clearTimeout(timer);
  });
  useEffect(() => {
    const hidden = () => document.hidden && setPlaying(false);
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);
  // Closing the company, or choosing another one by hand, pauses the walk.
  useEffect(() => {
    if (current && selected && selected !== current.id) setPlaying(false);
  }, [selected]);

  const finished = index >= route.length;
  const position = Math.max(0, Math.min(index + 1, route.length));
  return (
    <div
      ref={hostRef}
      className="map-tour glass"
      role="region"
      aria-label="Map tour"
      data-playing={playing}
    >
      <div className="map-tour-head">
        <span className="map-tour-icon" aria-hidden="true">
          <Compass size={16} />
        </span>
        <div className="map-tour-copy" aria-live="polite">
          <strong>
            {finished
              ? "Tour complete"
              : current
                ? current.name
                : "Tour every company"}
          </strong>
          <span>
            {finished
              ? `${done} of ${route.length} explored. New companies join the next tour.`
              : current
                ? `${position} of ${route.length} · ${done} explored`
                : remaining
                  ? `${remaining} to explore, nearest first`
                  : "Everything here is explored"}
          </span>
        </div>
        <Tooltip title="Tour options">
          <button
            className="map-tour-icon-button"
            aria-label="Tour options"
            aria-haspopup="menu"
            onClick={(e) => setMenu(e.currentTarget)}
          >
            <Ellipsis size={16} />
          </button>
        </Tooltip>
        <Tooltip title="End tour">
          <button
            className="map-tour-icon-button"
            aria-label="End tour"
            onClick={() => {
              setPlaying(false);
              onEnd();
            }}
          >
            <X size={16} />
          </button>
        </Tooltip>
      </div>
      <div
        className="map-tour-progress"
        role="progressbar"
        aria-label="Explored companies"
        aria-valuemin={0}
        aria-valuemax={route.length}
        aria-valuenow={done}
      >
        <span style={{ width: `${route.length ? (done / route.length) * 100 : 0}%` }} />
      </div>
      <div className="map-tour-controls">
        <button
          className="map-tour-step"
          onClick={() => go(-1)}
          disabled={index <= 0 || finished}
        >
          Back
        </button>
        <button
          className="map-tour-play"
          aria-label={playing ? "Pause tour" : "Play tour"}
          aria-pressed={playing}
          disabled={!remaining && !current}
          onClick={() => {
            if (playing) {
              setPlaying(false);
              sound.play("toggle");
              return;
            }
            setPlaying(true);
            if (index < 0 || finished) {
              setIndex(-1);
              const first = findFrom(-1, 1);
              if (first >= 0) {
                setIndex(first);
                onVisit(route[first]);
              }
            }
            sound.play("expand");
          }}
        >
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button
          className="map-tour-step primary"
          onClick={() => {
            setPlaying(false);
            if (finished) {
              setIndex(-1);
              return;
            }
            go(1);
          }}
          disabled={!remaining && !current}
        >
          {index < 0 ? "Start" : finished ? "Again" : "Next"}
        </button>
        {current && !finished && (
          <button
            className={`map-tour-mark ${exploredSet.has(keyOf(current)) ? "selected" : ""}`}
            aria-pressed={exploredSet.has(keyOf(current))}
            onClick={() => {
              const value = !exploredSet.has(keyOf(current));
              onMark(keyOf(current), value);
              sound.play(value ? "save" : "remove");
            }}
          >
            <span className="map-tour-dot" aria-hidden="true" />
            {exploredSet.has(keyOf(current)) ? "Explored" : "Mark explored"}
          </button>
        )}
      </div>
      <Menu anchorEl={menu} open={!!menu} onClose={() => setMenu(null)}>
        <MenuItem
          selected={skip}
          onClick={() => {
            setSkip((s) => !s);
            setMenu(null);
          }}
        >
          {skip ? "Skipping explored companies" : "Including explored companies"}
        </MenuItem>
        <MenuItem
          onClick={() => {
            setRoute(tourRoute(companies, start));
            setIndex(-1);
            setPlaying(false);
            setMenu(null);
          }}
        >
          Plan a new route from this view
        </MenuItem>
        <MenuItem
          onClick={() => {
            onReset();
            setIndex(-1);
            setPlaying(false);
            setMenu(null);
          }}
        >
          Clear explored companies
        </MenuItem>
      </Menu>
    </div>
  );
}
