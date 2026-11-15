import { useEffect, useRef } from "react";
import { sampleSpring, type SpringSpec } from "./spring";
import { reducedMotion } from "./usePhone";

/** Who owns the current touch: a role card swiping sideways, or a sheet moving up and down.
 *  Both read it, so one gesture never drives both. */
export const gesture: { owner: null | "swipe" | "sheet" } = { owner: null };

export type Detent = "peek" | "half" | "full";
const SPRING: SpringSpec = { stiffness: 340, damping: 0.86 };

interface Options {
  element: HTMLElement | null;
  enabled: boolean;
  detents: readonly Detent[];
  detent: Detent;
  onDetent: (detent: Detent) => void;
  /** Dragging well past the lowest detent closes the sheet. */
  onDismiss?: () => void;
  /** Visible height at the peek detent, measured up from the bottom of the screen. */
  peek?: number;
  /** Share of the screen the half detent shows. */
  half?: number;
  /** Always drags the sheet: the grabber and the sheet's own header. */
  dragSelector: string;
  /** Scrolling content. It moves the sheet until the sheet is full, then scrolls. */
  contentSelector?: string;
  /** Rebinds when the sheet's element is replaced, such as a new company. */
  identity?: string;
}

/** A bottom sheet with peek, half and full detents (after Google Maps). Dragging follows the
 *  finger, release projects the velocity and a spring settles on the nearest detent. Frames are
 *  written straight to the element, so React only hears about the detent that was chosen. */
export function useDetentSheet({
  element,
  enabled,
  detents,
  detent,
  onDetent,
  onDismiss,
  peek = 200,
  half = 0.5,
  dragSelector,
  contentSelector,
  identity,
}: Options) {
  const y = useRef(0);
  const frame = useRef(0);
  const target = useRef<Detent | null>(null);
  const placed = useRef(false);
  const live = useRef({ detents, detent, onDetent, onDismiss, peek, half });
  live.current = { detents, detent, onDetent, onDismiss, peek, half };

  const offsets = (el: HTMLElement) => {
    const height = el.offsetHeight;
    const screen = (el.offsetParent as HTMLElement | null)?.clientHeight ?? innerHeight;
    const at = (visible: number) => Math.max(0, height - visible);
    return {
      full: 0,
      half: at(Math.round(screen * live.current.half)),
      peek: at(live.current.peek),
    } satisfies Record<Detent, number>;
  };
  const write = (el: HTMLElement, value: number) => {
    y.current = value;
    el.style.transform = `translate3d(0, ${value.toFixed(2)}px, 0)`;
  };
  const settle = (el: HTMLElement, to: Detent, velocity = 0) => {
    cancelAnimationFrame(frame.current);
    target.current = to;
    el.dataset.detent = to;
    const end = offsets(el)[to];
    if (reducedMotion() || !placed.current) {
      placed.current = true;
      write(el, end);
      return;
    }
    const from = y.current,
      started = performance.now();
    const step = (now: number) => {
      const t = (now - started) / 1000;
      const s = sampleSpring(from, end, velocity, t, SPRING);
      write(el, s.value);
      if (t < 1.6 && (Math.abs(s.value - end) > 0.4 || Math.abs(s.velocity) > 8))
        frame.current = requestAnimationFrame(step);
      else write(el, end);
    };
    frame.current = requestAnimationFrame(step);
  };

  // Follow the chosen detent.
  useEffect(() => {
    if (!element) return;
    if (!enabled) {
      cancelAnimationFrame(frame.current);
      element.style.transform = "";
      delete element.dataset.detent;
      placed.current = false;
      target.current = null;
      return;
    }
    if (target.current !== detent || !placed.current) settle(element, detent);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element, enabled, detent, identity]);

  // A new sheet element starts in place, without animating from nowhere.
  useEffect(() => {
    placed.current = false;
    target.current = null;
  }, [identity]);

  useEffect(() => {
    if (!element || !enabled) return;
    const relayout = () => {
      cancelAnimationFrame(frame.current);
      write(element, offsets(element)[live.current.detent]);
    };
    const observer = new ResizeObserver(relayout);
    observer.observe(element);
    let drag: null | {
      id: number;
      x: number;
      y: number;
      from: number;
      moving: boolean;
      zone: boolean;
      samples: { t: number; y: number }[];
    } = null;
    const down = (e: PointerEvent) => {
      if (e.button > 0 || drag) return;
      const el = e.target as Element;
      if (el.closest("input, textarea, select, [role='slider'], .MuiSlider-root")) return;
      const zone = !!el.closest(dragSelector);
      const content =
        !zone &&
        !!contentSelector &&
        !!el.closest(contentSelector) &&
        live.current.detent !== "full";
      if (!zone && !content) return;
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: y.current, moving: false, zone, samples: [] };
    };
    const move = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const dy = e.clientY - drag.y,
        dx = e.clientX - drag.x;
      if (!drag.moving) {
        if (gesture.owner === "swipe") {
          drag = null;
          return;
        }
        if (Math.abs(dy) < 7 || Math.abs(dy) < Math.abs(dx) * 1.1) return;
        drag.moving = true;
        gesture.owner = "sheet";
        // Styles can tell a sheet in the hand from one at rest (the peeking list shows its content).
        element.dataset.dragging = "true";
        cancelAnimationFrame(frame.current);
        drag.from = y.current;
        drag.y = e.clientY;
        try {
          element.setPointerCapture(e.pointerId);
        } catch {
          /* The pointer may already be gone. */
        }
      }
      const limits = offsets(element);
      const lowest = limits[live.current.detents[0]];
      let next = drag.from + (e.clientY - drag.y);
      if (next < 0) next *= 0.28;
      else if (next > lowest && !live.current.onDismiss) next = lowest + (next - lowest) * 0.28;
      write(element, next);
      drag.samples.push({ t: e.timeStamp, y: next });
      if (drag.samples.length > 6) drag.samples.shift();
    };
    const up = (e: PointerEvent) => {
      if (!drag || e.pointerId !== drag.id) return;
      const finished = drag;
      drag = null;
      delete element.dataset.dragging;
      if (gesture.owner === "sheet") gesture.owner = null;
      if (!finished.moving) return;
      // A drag is not a tap: keep the click from reaching whatever was under the finger.
      const swallow = (click: Event) => {
        click.preventDefault();
        click.stopPropagation();
      };
      element.addEventListener("click", swallow, { capture: true, once: true });
      setTimeout(() => element.removeEventListener("click", swallow, { capture: true }), 400);
      const recent = finished.samples.filter((s) => e.timeStamp - s.t < 90);
      const first = recent[0] ?? finished.samples[0];
      const velocity =
        first && e.timeStamp > first.t ? ((y.current - first.y) / (e.timeStamp - first.t)) * 1000 : 0;
      const projected = y.current + velocity * 0.2;
      const limits = offsets(element);
      const { detents: allowed, onDismiss, onDetent } = live.current;
      if (onDismiss && projected > limits[allowed[0]] + 90) {
        onDismiss();
        return;
      }
      const nearest = allowed.reduce((best, d) =>
        Math.abs(limits[d] - projected) < Math.abs(limits[best] - projected) ? d : best,
      );
      settle(element, nearest, velocity);
      if (nearest !== live.current.detent) onDetent(nearest);
    };
    element.addEventListener("pointerdown", down);
    element.addEventListener("pointermove", move);
    element.addEventListener("pointerup", up);
    element.addEventListener("pointercancel", up);
    return () => {
      observer.disconnect();
      element.removeEventListener("pointerdown", down);
      element.removeEventListener("pointermove", move);
      element.removeEventListener("pointerup", up);
      element.removeEventListener("pointercancel", up);
      cancelAnimationFrame(frame.current);
      if (gesture.owner === "sheet") gesture.owner = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [element, enabled, dragSelector, contentSelector, identity]);
}
