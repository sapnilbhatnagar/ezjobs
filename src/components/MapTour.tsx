import { useEffect, useMemo, useState } from "react";
import { Tooltip } from "@mui/material";
import { Pause, Play, Route, X } from "lucide-react";
import type { Company } from "../data/companies";
import { distanceKm, distanceLabel, type LngLat } from "../lib/geo/mercator";
import { useInteractionSound } from "../lib/useInteractionSound";

const STEP_MS = 6500;
const keyOf = (c: Company) => c.canonicalId ?? c.id;

/** Traverse: a guided walk through a planned route of companies. Moving on marks a company
 *  explored; the map draws the trail walked so far and the stops ahead. */
export default function MapTour({
  route,
  start,
  startLabel,
  selected,
  explored,
  onMark,
  onVisit,
  onIndex,
  onRestart,
  onEnd,
}: {
  route: Company[];
  start: LngLat;
  startLabel: string;
  selected: string | null;
  explored: string[];
  onMark: (key: string, value?: boolean) => void;
  onVisit: (company: Company) => void;
  onIndex: (index: number) => void;
  onRestart: () => void;
  onEnd: () => void;
}) {
  const sound = useInteractionSound();
  const [index, setIndex] = useState(-1);
  const [playing, setPlaying] = useState(false);
  const exploredSet = useMemo(() => new Set(explored), [explored]);
  const current = route[index];
  const next = route[index + 1];
  const finished = index >= route.length;
  const done = route.filter((c) => exploredSet.has(keyOf(c))).length;
  const walked = useMemo(() => {
    let km = 0,
      at: LngLat = start;
    for (let i = 0; i <= Math.min(index, route.length - 1); i++) {
      km += distanceKm(at, route[i]);
      at = route[i];
    }
    return km;
  }, [index, route, start]);

  function goTo(i: number, auto = false) {
    if (i >= route.length) {
      setPlaying(false);
      setIndex(route.length);
      onIndex(route.length);
      sound.play("collapse");
      return;
    }
    if (i < 0) return;
    if (!auto) sound.play("navigate");
    setIndex(i);
    onIndex(i);
    onVisit(route[i]);
  }
  function step(direction: 1 | -1, auto = false) {
    if (direction === 1 && current) onMark(keyOf(current));
    goTo(index + direction, auto);
  }
  function toggleExplored() {
    if (!current) return;
    const value = !exploredSet.has(keyOf(current));
    onMark(keyOf(current), value);
    sound.play(value ? "save" : "remove");
  }

  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (document.visibilityState === "visible") step(1, true);
    }, STEP_MS);
    return () => clearTimeout(timer);
  });
  useEffect(() => {
    const hidden = () => document.hidden && setPlaying(false);
    document.addEventListener("visibilitychange", hidden);
    return () => document.removeEventListener("visibilitychange", hidden);
  }, []);
  useEffect(() => {
    if (current && selected && selected !== current.id) setPlaying(false);
  }, [selected]);
  // Keys while traversing: N next, B back, Space play or pause, E explored, Esc ends.
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (
        e.metaKey || e.ctrlKey || e.altKey ||
        document.querySelector('[role="dialog"],[role="menu"]') ||
        (e.target as HTMLElement).closest("input,textarea,select,[contenteditable=true]")
      )
        return;
      const k = e.key.toLowerCase();
      if (k === "n") step(1);
      else if (k === "b") step(-1);
      else if (k === "e") toggleExplored();
      else if (k === " ") setPlaying((p) => !p);
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  return (
    <div className="map-tour glass" role="region" aria-label="Traverse the map" data-playing={playing}>
      <div className="map-tour-head">
        <span className="map-tour-icon" aria-hidden="true">
          <Route size={16} />
        </span>
        <div className="map-tour-copy" aria-live="polite">
          <strong>
            {finished ? "Traverse complete" : current ? current.name : `Ready from ${startLabel}`}
          </strong>
          <span>
            {finished
              ? `${route.length} stops, ${distanceLabel(walked)} covered. New companies join your next traverse.`
              : current
                ? `Stop ${index + 1} of ${route.length} · ${distanceLabel(walked)} covered${next ? ` · next ${distanceLabel(distanceKm(current, next))} away` : ""}`
                : `${route.length} companies planned, first stop ${route[0] ? distanceLabel(distanceKm(start, route[0])) : ""} away`}
          </span>
        </div>
        <Tooltip title="Plan a new traverse">
          <button className="map-tour-icon-button text" onClick={onRestart}>
            Replan
          </button>
        </Tooltip>
        <Tooltip title="End traverse">
          <button
            className="map-tour-icon-button"
            aria-label="End traverse"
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
        aria-label="Stops visited"
        aria-valuemin={0}
        aria-valuemax={route.length}
        aria-valuenow={Math.max(0, Math.min(index + 1, route.length))}
      >
        <span style={{ width: `${route.length ? (Math.max(0, Math.min(index + 1, route.length)) / route.length) * 100 : 0}%` }} />
      </div>
      <div className="map-tour-controls">
        <button className="map-tour-step" onClick={() => step(-1)} disabled={index <= 0 || finished} aria-keyshortcuts="B">
          Back
        </button>
        <button
          className="map-tour-play"
          aria-label={playing ? "Pause traverse" : "Play traverse"}
          aria-pressed={playing}
          aria-keyshortcuts="Space"
          disabled={!route.length}
          onClick={() => {
            if (playing) {
              setPlaying(false);
              sound.play("toggle");
              return;
            }
            setPlaying(true);
            if (index < 0 || finished) goTo(0);
            sound.play("expand");
          }}
        >
          {playing ? <Pause size={18} fill="currentColor" /> : <Play size={18} fill="currentColor" />}
        </button>
        <button
          className="map-tour-step primary"
          aria-keyshortcuts="N"
          onClick={() => {
            setPlaying(false);
            if (finished) goTo(0);
            else step(1);
          }}
          disabled={!route.length}
        >
          {index < 0 ? "Start" : finished ? "Again" : "Next"}
        </button>
        {current && !finished && (
          <button
            className={`map-tour-mark ${exploredSet.has(keyOf(current)) ? "selected" : ""}`}
            aria-pressed={exploredSet.has(keyOf(current))}
            aria-keyshortcuts="E"
            onClick={toggleExplored}
          >
            <span className="map-tour-dot" aria-hidden="true" />
            {exploredSet.has(keyOf(current)) ? "Explored" : "Mark explored"}
          </button>
        )}
      </div>
      <p className="map-tour-keys" aria-hidden="true">
        N next · B back · Space play · E explored · {done} of {route.length} explored
      </p>
    </div>
  );
}
