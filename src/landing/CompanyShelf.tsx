import { useEffect, useMemo, useRef, useState } from "react";
import { ago } from "../lib/freshness";
import { logoTileHtml } from "../lib/geo/storyMap";
import { maskSwap, reducedMotion } from "../lib/daylightMotion";
import { hoursSince, type LivePlace } from "../lib/livePlaces";
import { useInteractionSound } from "../lib/useInteractionSound";

// Hiring now, as a shelf of boxes (4 November 2026, from the approved prototype). Companies open
// on Free stand spine out; the one in the middle turns to face you, straight, with its live role
// count and newest role. Drag, scroll sideways, use the arrow keys or the buttons to move along;
// open one to land on it in the map. Nothing moves by itself.
type Tab = "all" | "new" | "most" | "visa";
const TABS: [Tab, string][] = [
  ["all", "Newest"],
  ["new", "New today"],
  ["most", "Most roles"],
  ["visa", "Visa sponsors"],
];
const esc = (s: unknown) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
const since = (p: LivePlace) => hoursSince(p.newest.posted ?? p.newest.seen);
function choose(open: LivePlace[], tab: Tab) {
  const all = [...open];
  if (tab === "new") return all.filter((p) => since(p) < 24).sort((a, b) => since(a) - since(b)).slice(0, 18);
  if (tab === "visa") return all.filter((p) => p.sponsor).sort((a, b) => b.roles - a.roles).slice(0, 18);
  if (tab === "most") return all.sort((a, b) => b.roles - a.roles).slice(0, 18);
  return all.sort((a, b) => since(a) - since(b)).slice(0, 18);
}

export default function CompanyShelf({ city, places, onOpen }: { city: string; places: LivePlace[]; onOpen: (place: LivePlace, from: DOMRect) => void }) {
  const sound = useInteractionSound();
  const open = useMemo(() => places.filter((p) => !p.locked && !p.newest.locked), [places]);
  const tabs = useMemo(() => TABS.filter(([id]) => choose(open, id).length >= 4), [open]);
  const [tab, setTab] = useState<Tab>("all");
  const list = useMemo(() => choose(open, tabs.some(([id]) => id === tab) ? tab : "all"), [open, tab, tabs]);
  const shelf = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const capName = useRef<HTMLSpanElement>(null);
  const capLine = useRef<HTMLSpanElement>(null);
  const tabRow = useRef<HTMLDivElement>(null);
  const thumb = useRef<HTMLSpanElement>(null);
  const api = useRef<{ move: (by: number) => void; openActive: () => void } | null>(null);
  const openRef = useRef(onOpen);
  openRef.current = onOpen;
  const soundRef = useRef(sound);
  soundRef.current = sound;

  // The tab thumb slides under the chosen tab.
  useEffect(() => {
    const place = () => {
      const btn = tabRow.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]');
      if (btn && thumb.current) {
        thumb.current.style.width = `${btn.offsetWidth}px`;
        thumb.current.style.translate = `${btn.offsetLeft}px 0`;
      }
    };
    place();
    void document.fonts?.ready.then(place);
    addEventListener("resize", place);
    return () => removeEventListener("resize", place);
  }, [tab, tabs]);

  useEffect(() => {
    const shelfEl = shelf.current,
      stageEl = stage.current,
      cursorEl = cursor.current;
    if (!shelfEl || !stageEl || !cursorEl || list.length < 4) return;
    const N = list.length;
    const SH = { s: 0, T: 0, H: 0, ws: 0, d: 0, gap: 0, hover: -1, mx: -1e4, my: -1e4, active: -1, visible: false, wheel: 0 };
    let drag: { x: number; T: number; moved: boolean } | null = null;
    const lifts = new Map<number, number>();
    let tapes: HTMLElement[] = [];
    function measure() {
      const probe = document.createElement("div");
      probe.style.cssText = "position:absolute;visibility:hidden;height:var(--H)";
      shelfEl!.append(probe);
      SH.H = probe.getBoundingClientRect().height;
      probe.remove();
      SH.ws = SH.H * 0.2;
      SH.d = SH.H * 0.68;
      SH.gap = SH.H * 0.035;
      stageEl!.style.setProperty("--ws", `${SH.ws}px`);
      stageEl!.style.setProperty("--d", `${SH.d}px`);
      stageEl!.style.setProperty("--th", `${SH.H}px`);
    }
    function build() {
      measure();
      const html: string[] = [];
      for (let copy = 0; copy < 3; copy++)
        list.forEach((p, i) => {
          const when = ago(p.newest.posted ?? p.newest.seen);
          html.push(`<div class="dlx-tape" data-v="${copy * N + i}">
            <div class="dlx-face dlx-spine">${logoTileHtml(p, Math.round(SH.ws * 0.66))}<span class="dlx-spine-name">${esc(p.name)}</span><span class="dl-label">${p.roles}</span></div>
            <div class="dlx-face dlx-cover">
              <div class="dlx-cover-top">${logoTileHtml(p, Math.round(SH.d * 0.21))}<h3>${esc(p.name)}</h3><span class="dl-label dl-ink2">${esc(p.precision === "city" ? city : p.area || city)}</span></div>
              <div class="dlx-count"><span class="dlx-big">${p.roles}</span><span class="dl-label dl-ink2">live ${p.roles === 1 ? "role" : "roles"}</span></div>
              <div class="dlx-role"><span class="dl-label dl-ink2">Newest${when ? ` · ${esc(when)}` : ""}</span><strong>${esc(p.newest.title)}</strong></div>
              <span class="dlx-pill-open">Open on the map</span>
            </div>
          </div>`);
        });
      stageEl!.innerHTML = html.join("");
      tapes = [...stageEl!.querySelectorAll<HTMLElement>(".dlx-tape")];
      SH.s = SH.T = N + Math.min(2, N - 1);
      SH.active = -1;
      tapes.forEach((t) => {
        const v = Number(t.dataset.v);
        t.addEventListener("pointerenter", () => (SH.hover = v));
        t.addEventListener("pointerleave", () => SH.hover === v && (SH.hover = -1));
        t.addEventListener("click", () => {
          if (drag?.moved) return;
          const r = rel(v);
          if (Math.abs(r) < 0.5) openTape(t);
          else {
            SH.T = Math.round(SH.T + r);
            soundRef.current.play("select");
          }
        });
      });
    }
    const rel = (v: number) => {
      const L = N * 3;
      let r = (((v - SH.s) % L) + L) % L;
      if (r > L / 2) r -= L;
      return r;
    };
    const B = (r: number) => (Math.abs(r) < 1 ? (r + Math.sin(Math.PI * r) / Math.PI) / 2 : Math.sign(r) * 0.5);
    const ss = (x: number) => x * x * (3 - 2 * x);
    function openTape(t: HTMLElement) {
      const place = list[Number(t.dataset.v) % N]!;
      soundRef.current.play("expand");
      openRef.current(place, (t.children[1] as HTMLElement).getBoundingClientRect());
    }
    function openActive() {
      const t = tapes.find((x) => Math.abs(rel(Number(x.dataset.v))) < 0.5);
      if (t) openTape(t);
    }
    api.current = {
      move: (by) => {
        SH.T = Math.round(SH.T) + by;
        soundRef.current.play("select");
      },
      openActive,
    };
    build();
    let last = performance.now(),
      frame = 0;
    function tick(now: number) {
      frame = requestAnimationFrame(tick);
      const dt = Math.min(50, now - last) / 1000;
      last = now;
      if (!SH.visible) return;
      const k = reducedMotion() ? 1000 : drag?.moved ? 18 : 5.2;
      SH.s += (SH.T - SH.s) * (1 - Math.exp(-k * dt));
      if (Math.abs(SH.T - SH.s) < 1e-4) SH.s = SH.T;
      const active = ((Math.round(SH.s) % N) + N) % N;
      if (active !== SH.active) {
        const dir = SH.active === -1 ? 1 : Math.sign(SH.T - SH.s) || 1;
        const first = SH.active === -1;
        SH.active = active;
        const p = list[active]!;
        const when = ago(p.newest.posted ?? p.newest.seen);
        const line = `<span class="dl-label">${esc(`${p.roles} live ${p.roles === 1 ? "role" : "roles"}${when ? ` · newest ${when}` : ""}${p.sponsor ? " · visa licence" : ""}`)}</span>`;
        if (first) {
          capName.current!.innerHTML = `<span class="dl-line">${esc(p.name)}</span>`;
          capLine.current!.innerHTML = `<span class="dl-line">${line}</span>`;
        } else {
          maskSwap(capName.current, esc(p.name), dir);
          maskSwap(capLine.current, line, dir);
        }
      }
      const W = shelfEl!.clientWidth;
      const rect = shelfEl!.getBoundingClientRect();
      const onCover =
        Math.abs(SH.mx - (rect.left + W / 2)) < SH.d * 0.55 && Math.abs(SH.my - (rect.top + rect.height / 2)) < SH.H * 0.55 && Math.abs(SH.T - SH.s) < 0.3;
      cursorEl!.classList.toggle("open", onCover);
      cursorEl!.classList.toggle("spine", !onCover && SH.hover !== -1);
      for (const t of tapes) {
        const v = Number(t.dataset.v);
        const r = rel(v);
        const x = r * (SH.ws + SH.gap) + (SH.d - SH.ws + 1.6 * SH.gap) * B(r);
        if (Math.abs(x) > W / 2 + SH.d * 1.5) {
          t.style.visibility = "hidden";
          continue;
        }
        t.style.visibility = "visible";
        const o = ss(Math.max(0, 1 - Math.abs(r)));
        const target = SH.hover === v && Math.abs(r) > 0.5 ? 1 : 0;
        const lift = (lifts.get(v) ?? 0) + (target - (lifts.get(v) ?? 0)) * (1 - Math.exp(-12 * dt));
        lifts.set(v, lift);
        const y = -o * 0.02 * SH.H - lift * 0.045 * SH.H;
        // Straight: the only rotation is the turn that brings the cover round to face you.
        t.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, ${(o * 0.16 * SH.H).toFixed(2)}px) rotateY(${(-90 * o).toFixed(2)}deg)`;
        t.style.zIndex = String(Math.round(100 - Math.abs(r) * 4));
        t.classList.toggle("is-open", o > 0.98);
        const [spine, cover] = t.children as unknown as [HTMLElement, HTMLElement];
        spine.style.setProperty("--shade", (o * 0.5).toFixed(3));
        cover.style.setProperty("--shade", ((1 - o) * 0.55).toFixed(3));
        // A box that is not turning shows only its spine, so no cover edges peek out.
        cover.style.visibility = o < 0.01 ? "hidden" : "visible";
      }
    }
    frame = requestAnimationFrame(tick);
    const io = new IntersectionObserver(([en]) => (SH.visible = !!en?.isIntersecting), { rootMargin: "120px" });
    io.observe(shelfEl);
    const onMove = (e: PointerEvent) => {
      SH.mx = e.clientX;
      SH.my = e.clientY;
      const r = shelfEl.getBoundingClientRect();
      cursorEl.style.transform = `translate3d(${e.clientX - r.left}px, ${e.clientY - r.top}px, 0)`;
      if (drag) {
        const dx = e.clientX - drag.x;
        if (Math.abs(dx) > 5) drag.moved = true;
        if (drag.moved) SH.T = drag.T - dx / (SH.ws + SH.gap);
      }
    };
    const onLeave = () => {
      SH.mx = SH.my = -1e4;
    };
    const onDown = (e: PointerEvent) => (drag = { x: e.clientX, T: SH.T, moved: false });
    const onUp = () => {
      if (!drag) return;
      SH.T = Math.round(SH.T);
      const moved = drag.moved;
      // Let the click that ends a drag see that it was a drag, then forget it.
      setTimeout(() => (drag = null), moved ? 30 : 0);
    };
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; // vertical scrolling stays the page's
      e.preventDefault();
      SH.T += (e.deltaX / (SH.ws + SH.gap)) * 0.5;
      clearTimeout(SH.wheel);
      SH.wheel = window.setTimeout(() => (SH.T = Math.round(SH.T)), 160);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        SH.T = Math.round(SH.T) + (e.key === "ArrowRight" ? 1 : -1);
      } else if (e.key === "Enter") openActive();
    };
    const onResize = () => build();
    shelfEl.addEventListener("pointermove", onMove);
    shelfEl.addEventListener("pointerleave", onLeave);
    shelfEl.addEventListener("pointerdown", onDown);
    addEventListener("pointerup", onUp);
    shelfEl.addEventListener("wheel", onWheel, { passive: false });
    shelfEl.addEventListener("keydown", onKey);
    addEventListener("resize", onResize);
    return () => {
      cancelAnimationFrame(frame);
      io.disconnect();
      shelfEl.removeEventListener("pointermove", onMove);
      shelfEl.removeEventListener("pointerleave", onLeave);
      shelfEl.removeEventListener("pointerdown", onDown);
      removeEventListener("pointerup", onUp);
      shelfEl.removeEventListener("wheel", onWheel);
      shelfEl.removeEventListener("keydown", onKey);
      removeEventListener("resize", onResize);
      api.current = null;
    };
  }, [list, city]);

  if (open.length < 4) return null;
  return (
    <section className="dlx-shelf-section" id="hiring-now" aria-labelledby="shelf-title">
      <div className="dlx-head">
        <span className="dl-label dl-ink2">Hiring now, open on Free</span>
        <h2 id="shelf-title" className="dlx-rv">
          Pull a company off the shelf.
        </h2>
      </div>
      <div className="dlx-shelf-tabs" ref={tabRow} role="group" aria-label="Show">
        <span className="dlx-tab-thumb" ref={thumb} aria-hidden="true" />
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            aria-pressed={tab === id}
            onClick={() => {
              setTab(id);
              sound.play("toggle");
            }}
          >
            {label}
          </button>
        ))}
      </div>
      <div
        className="dlx-shelf"
        ref={shelf}
        tabIndex={0}
        role="group"
        aria-label="Companies hiring now. Use the left and right keys to move along the shelf, and Enter to open one"
      >
        <div className="dlx-shelf-stage" ref={stage} />
        <span className="dlx-shelf-cursor" ref={cursor} aria-hidden="true">
          <i />
          <b>Open</b>
        </span>
      </div>
      <div className="dlx-shelf-caption" aria-live="polite">
        <span className="dl-mask dlx-cap-name" ref={capName} />
        <span className="dl-mask dlx-cap-line" ref={capLine} />
      </div>
      <div className="dlx-shelf-controls">
        <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => api.current?.move(-1)}>
          Previous
        </button>
        <button type="button" className="dl-btn dl-btn-dark dl-btn-sm" onClick={() => api.current?.openActive()}>
          Open on the map
        </button>
        <button type="button" className="dl-btn dl-btn-ghost dl-btn-sm" onClick={() => api.current?.move(1)}>
          Next
        </button>
      </div>
    </section>
  );
}
