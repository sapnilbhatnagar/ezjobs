import { sampleSpring, type SpringSpec } from "./spring";
import { reducedMotion } from "./usePhone";

/** Small, finite flourishes for the phone companion. Each one is skipped under reduced motion
 *  and removes its own elements when it ends. */

/** A short tick on phones that support it. Silent elsewhere and when sounds are muted. */
export function haptic(enabled: boolean, ms = 10) {
  if (enabled && "vibrate" in navigator) navigator.vibrate?.(ms);
}

/** Dots that spring out of a control and fade, once. */
export function burst(from: Element | null) {
  if (!from || reducedMotion()) return;
  const box = from.getBoundingClientRect();
  const layer = document.createElement("div");
  layer.className = "companion-burst";
  layer.setAttribute("aria-hidden", "true");
  layer.style.left = `${box.left + box.width / 2}px`;
  layer.style.top = `${box.top + box.height / 2}px`;
  for (let i = 0; i < 10; i++) {
    const dot = document.createElement("i");
    const angle = (i / 10) * Math.PI * 2 + 0.3;
    const reach = 26 + (i % 3) * 9;
    dot.style.setProperty("--x", `${Math.cos(angle) * reach}px`);
    dot.style.setProperty("--y", `${Math.sin(angle) * reach}px`);
    dot.style.animationDelay = `${(i % 2) * 30}ms`;
    layer.appendChild(dot);
  }
  document.body.appendChild(layer);
  setTimeout(() => layer.remove(), 700);
}

/** A copy of a company logo flies from a card into a tab, then the tab bounces. */
export function flyTo(from: Element | null, to: Element | null) {
  if (!from || !to || reducedMotion()) return;
  const a = from.getBoundingClientRect(),
    b = to.getBoundingClientRect();
  if (!a.width || !b.width) return;
  const token = from.cloneNode(true) as HTMLElement;
  token.classList.add("companion-token");
  token.setAttribute("aria-hidden", "true");
  Object.assign(token.style, {
    left: `${a.left}px`,
    top: `${a.top}px`,
    width: `${a.width}px`,
    height: `${a.height}px`,
  });
  document.body.appendChild(token);
  const dx = b.left + b.width / 2 - (a.left + a.width / 2),
    dy = b.top + b.height / 2 - (a.top + a.height / 2);
  const flight = token.animate(
    [
      { transform: "translate(0, 0) scale(1)", opacity: 1 },
      { transform: `translate(${dx * 0.45}px, ${dy * 0.25 - 70}px) scale(0.9)`, opacity: 1, offset: 0.45 },
      { transform: `translate(${dx}px, ${dy}px) scale(0.34)`, opacity: 0.2 },
    ],
    { duration: 620, easing: "cubic-bezier(.3,.7,.2,1)" },
  );
  flight.onfinish = () => {
    token.remove();
    to.animate(
      [{ transform: "scale(1)" }, { transform: "scale(1.22)" }, { transform: "scale(.94)" }, { transform: "scale(1)" }],
      { duration: 420, easing: "cubic-bezier(.3,1.5,.4,1)" },
    );
  };
}

/** Keyframes for a horizontal spring, so a released card returns with the finger's speed. */
export function springSlide(from: number, to: number, velocity: number, spec: SpringSpec) {
  const frames: Keyframe[] = [];
  let duration = 0;
  for (let frame = 0; frame <= 60; frame++) {
    const t = frame / 60,
      s = sampleSpring(from, to, velocity, t, spec);
    frames.push({ transform: `translate3d(${s.value.toFixed(2)}px, 0, 0)` });
    duration = t * 1000;
    if (frame > 4 && Math.abs(s.value - to) < 0.3 && Math.abs(s.velocity) < 6) break;
  }
  frames.push({ transform: `translate3d(${to}px, 0, 0)` });
  return { frames, duration: duration + 16 };
}
