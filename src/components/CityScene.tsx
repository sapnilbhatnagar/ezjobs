import { useEffect, useMemo, useRef, useState, type CSSProperties } from "react";
import { ago } from "../lib/freshness";
import { beamHeight, featuredPlaces, type CityData } from "../lib/cityBoard";
import BrandMark from "./BrandMark";
import "../city.css";

// London at night, lit by who is hiring (2 November 2026). The street plan is a board tilted in
// 3D; every place on the public map stands on it as a beam of light, taller where there are more
// live roles, and the busiest open companies carry their logo. Places with a role posted in the
// last day pulse with a white ring. Pure CSS 3D: the board, its beams and the logo plates are transformed elements, and
// the only continuous motion is one compositor animation that sways the board.
//
// Motion is controllable: `paused` (the page's visible Pause control), off screen and hidden tabs
// stop everything, and reduced motion shows the finished city without rising, sway or parallax.

// The board is square to the screen and centred (user correction 2 November 2026: the turned,
// cropped board read as misaligned). Its edges dissolve into the night instead of ending in sides.
const SPIN = 0;
const RAD = (SPIN * Math.PI) / 180;
/** How near a place sits to the viewer once the board is turned, in board pixels (front is positive). */
const nearness = (p: { x: number; y: number }) =>
  (p.x - 0.5) * 1600 * Math.sin(RAD) + (p.y - 0.5) * 1134 * Math.cos(RAD);
/** Left or right of the middle once the board is turned, in board pixels. */
const across = (p: { x: number; y: number }) =>
  (p.x - 0.5) * 1600 * Math.cos(RAD) - (p.y - 0.5) * 1134 * Math.sin(RAD);

type Props = {
  city: CityData;
  paused?: boolean;
  /** "hero" is the landing page's wide stage; "panel" is the login page's side panel. */
  variant?: "hero" | "panel";
  className?: string;
};

function useReducedMotion() {
  const [reduced, setReduced] = useState(
    () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches,
  );
  useEffect(() => {
    if (typeof matchMedia !== "function") return;
    const query = matchMedia("(prefers-reduced-motion: reduce)");
    const change = () => setReduced(query.matches);
    query.addEventListener("change", change);
    return () => query.removeEventListener("change", change);
  }, []);
  return reduced;
}

export default function CityScene({ city: incoming, paused = false, variant = "hero", className = "" }: Props) {
  const root = useRef<HTMLDivElement>(null);
  const rig = useRef<HTMLDivElement>(null);
  const reduced = useReducedMotion();
  // The city rises once: with the live map if it answers quickly, otherwise with the snapshot,
  // and a later live answer then swaps in without replaying the entrance.
  const [city, setCity] = useState<CityData | null>(incoming.live ? incoming : null);
  const [settled, setSettled] = useState(false);
  const [cardsReady, setCardsReady] = useState(false);
  useEffect(() => {
    if (incoming.live || reduced) {
      setCity((current) => {
        if (current && current !== incoming) setSettled(true);
        return incoming;
      });
      return;
    }
    const timer = setTimeout(() => setCity((current) => current ?? incoming), 1100);
    return () => clearTimeout(timer);
  }, [incoming, reduced]);
  // Role cards wait until the towers have risen and their plates have landed.
  useEffect(() => {
    if (!city || cardsReady) return;
    const timer = setTimeout(() => setCardsReady(true), reduced || settled ? 0 : 2600);
    return () => clearTimeout(timer);
  }, [city, cardsReady, reduced, settled]);
  const shownCity = city ?? { ...incoming, places: [] };
  const [fit, setFit] = useState(0.7);
  const [onScreen, setOnScreen] = useState(true);
  const [hidden, setHidden] = useState(false);
  const [narrow, setNarrow] = useState(false);
  const still = paused || reduced || !onScreen || hidden;

  // Scale the 1600px board to its stage.
  useEffect(() => {
    const el = root.current;
    if (!el) return;
    const measure = () => {
      const width = el.clientWidth;
      // The stage may be wider than the screen (it bleeds past the edges), so the screen decides.
      setNarrow(Math.min(width, innerWidth) < 640);
      setFit(Math.max(0.24, Math.min(0.96, (width / 1600) * (variant === "hero" ? (width < 640 ? 1.5 : 1.02) : 1.18))));
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [variant]);

  useEffect(() => {
    const el = root.current;
    if (!el || typeof IntersectionObserver !== "function") return;
    const observer = new IntersectionObserver(([entry]) => setOnScreen(entry.isIntersecting), { rootMargin: "80px" });
    observer.observe(el);
    const visibility = () => setHidden(document.hidden);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);

  // A gentle parallax: the city leans toward the pointer.
  useEffect(() => {
    const el = rig.current;
    if (!el || still) return;
    let frame = 0;
    const move = (event: PointerEvent) => {
      if (event.pointerType === "touch") return;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        el.style.setProperty("--px", ((event.clientX / innerWidth) * 2 - 1).toFixed(3));
        el.style.setProperty("--py", ((event.clientY / innerHeight) * 2 - 1).toFixed(3));
      });
    };
    addEventListener("pointermove", move, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      removeEventListener("pointermove", move);
    };
  }, [still]);

  // Phones draw the busier places only, to keep the scene light.
  const places = useMemo(() => {
    const all = [...shownCity.places].sort((a, b) => b.roles - a.roles);
    return (narrow ? all.slice(0, 120) : all).sort((a, b) => a.y - b.y);
  }, [shownCity.places, narrow]);
  // Logo towers stand in the nearer part of the city, so they never reach up into the page's words.
  const towers = useMemo(
    () =>
      featuredPlaces(
        shownCity.places.filter((p) => nearness(p) > (variant === "hero" ? -140 : -260)),
        // The login page's short phone band shows the beams alone, clear of its heading.
        variant === "hero" ? (narrow ? 6 : 11) : narrow ? 0 : 7,
        narrow ? 0.12 : 0.075,
      ),
    [shownCity.places, variant, narrow],
  );
  const towerKeys = useMemo(() => new Set(towers.map((t) => t.key)), [towers]);

  // Role cards pop above the towers in turn, two or three at a time.
  const speaking = useMemo(
    // On a phone only the middle of the city is on screen, so only towers there speak.
    () =>
      towers.filter(
        (t) =>
          nearness(t) > (variant === "hero" ? 20 : -160) &&
          Math.abs(across(t)) < (narrow ? 200 : variant === "hero" ? 640 : 330),
      ),
    [towers, variant, narrow],
  );
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    if (still || !cardsReady || speaking.length < 2) return;
    const timer = setInterval(() => setTurn((n) => n + 1), 2800);
    return () => clearInterval(timer);
  }, [still, speaking.length]);
  // Cards shown together stand well apart, so none covers another.
  const shown = new Set<string>();
  {
    const want = cardsReady ? Math.min(narrow ? 1 : variant === "hero" ? 3 : 2, speaking.length) : 0;
    const picked: typeof speaking = [];
    for (let i = 0; i < speaking.length && picked.length < want; i++) {
      const t = speaking[(turn + i) % speaking.length]!;
      if (picked.every((o) => Math.abs(across(o) - across(t)) > 340 || Math.abs(nearness(o) - nearness(t)) > 260)) picked.push(t);
    }
    for (const t of picked) shown.add(t.key);
  }

  return (
    <div
      ref={root}
      className={`city3d city3d-${variant} ${className}`}
      data-still={still || undefined}
      data-reduced={reduced || undefined}
      data-live={shownCity.live || undefined}
      data-settled={settled || undefined}
      role="img"
      aria-label={`A 3D map of London at night. Each of ${incoming.companies.toLocaleString("en-GB")} hiring companies stands as a beam of light, taller where there are more of its ${incoming.roles.toLocaleString("en-GB")} live roles.`}
      style={{ "--fit": fit, "--plate": Math.max(1, 0.62 / fit).toFixed(2), "--spin": `${SPIN}deg`, "--counter": `${-SPIN}deg` } as CSSProperties}
    >
      <div className="city3d-stage">
        <div className="city3d-rig" ref={rig}>
          <div className="city3d-tilt">
            <div className="city3d-orbit">
              <div className="city3d-board">
                <img className="city3d-plan" src="/media/london-night.svg?v=city-1" alt="" draggable={false} decoding="async" />
                {places.map((p) => {
                  const h = beamHeight(p.roles);
                  const tower = towerKeys.has(p.key);
                  const delay = Math.round(260 + Math.hypot(p.x - 0.5, (p.y - 0.5) * 0.7) * 1500 + (p.roles % 7) * 30);
                  return (
                    <span
                      key={p.key}
                      className={`cb ${tower ? "tower" : ""} ${p.hours !== undefined && p.hours < 24 ? "fresh" : ""} ${p.company ? "open" : ""}`}
                      style={{ "--x": p.x, "--y": p.y, "--h": `${h}px`, "--r": `${Math.round(16 + Math.sqrt(p.roles) * 9)}px`, "--d": `${delay}ms` } as CSSProperties}
                    >
                      <i className="cb-glow" />
                      {p.hours !== undefined && p.hours < 24 && <i className="cb-ring" />}
                      <i className="cb-beam">
                        <b />
                      </i>
                    </span>
                  );
                })}
                {towers.map((t, i) => {
                  const h = beamHeight(t.roles);
                  const posted = t.hours !== undefined ? ago(new Date(Date.now() - t.hours * 3.6e6).toISOString()) : null;
                  return (
                    <span
                      key={`top-${t.key}`}
                      className={`cb-top ${shown.has(t.key) ? "speaking" : ""}`}
                      style={{ "--x": t.x, "--y": t.y, "--h": `${h}px`, "--i": i } as CSSProperties}
                    >
                      <span className="cb-plate">
                        <BrandMark company={t.company!} small />
                        <b>{t.roles}</b>
                      </span>
                      {/* The newest role's title when it is open on the free plan, otherwise the count. */}
                      <span className="cb-card" aria-hidden="true">
                        <strong>{t.role ? t.role.title : `${t.roles} live ${t.roles === 1 ? "role" : "roles"}`}</strong>
                        <small>
                          {t.company!.name}
                          {posted ? ` · newest ${posted}` : ""}
                        </small>
                      </span>
                    </span>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
        <span className="city3d-haze" aria-hidden="true" />
      </div>
    </div>
  );
}
