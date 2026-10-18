import { useEffect } from "react";
import { motion } from "../lib/designTokens";
import { sampleSpring, springFrames, type SpringSpec } from "../lib/spring";

interface ActiveSpring {
  from: number;
  to: number;
  velocity: number;
  started: number;
  duration: number;
  spec: SpringSpec;
  animation: Animation;
}
const controlSelector =
  "button, a.MuiButton-root, .workspace-nav a, .landing-launch, .shortlist-tracker-link";

// One delegated controller for all routes and MUI portals. No listener per card,
// no React state update per press, and no persistent requestAnimationFrame loop.
export default function PressFeedback() {
  useEffect(() => {
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const springs = new Map<HTMLElement, ActiveSpring>();
    const pointers = new Map<number, HTMLElement>();
    const held = new Set<HTMLElement>();
    let keyboard: HTMLElement | null = null;
    function targetFor(event: Event) {
      const control = (event.target as Element | null)?.closest<HTMLElement>(
        controlSelector,
      );
      if (
        !control ||
        control.matches(':disabled,[aria-disabled="true"],.Mui-disabled') ||
        control.closest("[inert]")
      )
        return null;
      if (control.matches(".company-card-main,.job-result-main,.job-title"))
        return control.closest<HTMLElement>(
          ".company-card,.job-result,.company-panel-job",
        );
      return control;
    }
    function animate(element: HTMLElement, to: number, pressed: boolean) {
      const previous = springs.get(element),
        now = performance.now();
      const current = previous
        ? sampleSpring(
            previous.from,
            previous.to,
            previous.velocity,
            Math.min((now - previous.started) / 1000, previous.duration / 1000),
            previous.spec,
          )
        : { value: 1, velocity: 0 };
      previous?.animation.cancel();
      springs.delete(element);
      element.toggleAttribute("data-pressing", pressed);
      if (pressed) held.add(element);
      else held.delete(element);
      if (
        reduced.matches ||
        document.hidden ||
        !element.isConnected ||
        !element.animate
      ) {
        element.style.removeProperty("scale");
        return;
      }
      const spec = pressed ? motion.press : motion.release;
      const trajectory = springFrames(
        current.value,
        to,
        Math.max(-2, Math.min(2, current.velocity)),
        spec,
      );
      const animation = element.animate(trajectory.frames, {
        duration: trajectory.duration,
        easing: "linear",
        fill: "both",
      });
      const state = {
        from: current.value,
        to,
        velocity: Math.max(-2, Math.min(2, current.velocity)),
        started: now,
        duration: trajectory.duration,
        spec,
        animation,
      };
      springs.set(element, state);
      animation.finished
        .then(() => {
          if (springs.get(element) !== state) return;
          if (!pressed) {
            animation.cancel();
            springs.delete(element);
            element.style.removeProperty("scale");
          }
        })
        .catch(() => {});
    }
    function press(element: HTMLElement) {
      const card = element.matches(
        ".company-card,.job-result,.company-panel-job",
      );
      animate(element, card ? 0.985 : 0.94, true);
    }
    function release(element: HTMLElement) {
      animate(element, 1, false);
    }
    const down = (event: PointerEvent) => {
      if (event.button !== 0) return;
      const element = targetFor(event);
      if (element) {
        pointers.set(event.pointerId, element);
        press(element);
      }
    };
    const up = (event: PointerEvent) => {
      const element = pointers.get(event.pointerId);
      if (element) {
        pointers.delete(event.pointerId);
        release(element);
      }
    };
    const keyDown = (event: KeyboardEvent) => {
      if (
        ![" ", "Enter"].includes(event.key) ||
        event.repeat ||
        event.altKey ||
        event.metaKey ||
        event.ctrlKey
      )
        return;
      const element = targetFor(event);
      if (element) {
        keyboard = element;
        press(element);
      }
    };
    const keyUp = (event: KeyboardEvent) => {
      if ([" ", "Enter"].includes(event.key) && keyboard) {
        release(keyboard);
        keyboard = null;
      }
    };
    const clear = () => {
      for (const element of held) element.removeAttribute("data-pressing");
      held.clear();
      for (const [element, state] of springs) {
        state.animation.cancel();
        element.removeAttribute("data-pressing");
        element.style.removeProperty("scale");
      }
      springs.clear();
      pointers.clear();
      keyboard = null;
    };
    const focusOut = () => {
      if (keyboard) {
        release(keyboard);
        keyboard = null;
      }
    };
    const visibility = () => {
      if (document.hidden) clear();
    };
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("pointerup", up, true);
    document.addEventListener("pointercancel", up, true);
    document.addEventListener("keydown", keyDown, true);
    document.addEventListener("keyup", keyUp, true);
    document.addEventListener("focusout", focusOut);
    document.addEventListener("visibilitychange", visibility);
    window.addEventListener("blur", clear);
    reduced.addEventListener("change", clear);
    return () => {
      clear();
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("pointerup", up, true);
      document.removeEventListener("pointercancel", up, true);
      document.removeEventListener("keydown", keyDown, true);
      document.removeEventListener("keyup", keyUp, true);
      document.removeEventListener("focusout", focusOut);
      document.removeEventListener("visibilitychange", visibility);
      window.removeEventListener("blur", clear);
      reduced.removeEventListener("change", clear);
    };
  }, []);
  return null;
}
