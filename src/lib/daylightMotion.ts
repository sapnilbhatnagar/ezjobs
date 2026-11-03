// Daylight motion (4 November 2026, from the approved prototype). Words slide through masks and
// never fade, headlines wipe in, sheets grow out of whatever was tapped and settle back into it.
// Reduced motion gets the end state at once, with nothing autonomous running.
export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
export const EASE = {
  reveal: "cubic-bezier(.22,1,.36,1)",
  sheet: "cubic-bezier(.76,0,.18,1)",
  out: "cubic-bezier(.2,.8,.2,1)",
};
export const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** Replace the line inside a .dl-mask: the new one slides in from below (dir 1) or above (-1). */
export function maskSwap(mask: Element | null, html: string, dir = 1) {
  if (!mask) return;
  const next = document.createElement("span");
  next.className = "dl-line";
  next.innerHTML = html;
  const old = [...mask.querySelectorAll<HTMLElement>(".dl-line:not([data-leaving])")];
  if (reducedMotion() || !old.length) {
    mask.replaceChildren(next);
    return;
  }
  mask.append(next);
  next.animate([{ transform: `translateY(${dir * 108}%)` }, { transform: "translateY(0)" }], { duration: 680, easing: EASE.out, fill: "both" });
  for (const line of old) {
    line.dataset.leaving = "1";
    const from = getComputedStyle(line).transform;
    line
      .animate([{ transform: from === "none" ? "translateY(0)" : from }, { transform: `translateY(${-dir * 108}%)` }], { duration: 680, easing: EASE.out, fill: "both" })
      .finished.then(
        () => line.remove(),
        () => line.remove(),
      );
  }
}
/** A headline wipes in from the top, as if printed. */
export function wipe(el: Element | null, delay = 0) {
  if (!el || reducedMotion()) return;
  el.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], { duration: 920, delay, easing: EASE.reveal, fill: "both" });
}
/** Lines marked data-rise come up out of their own masks, one after another. */
export function riseLines(root: Element | null, delay = 0, step = 70) {
  if (!root) return;
  root.querySelectorAll<HTMLElement>("[data-rise]").forEach((el, i) => {
    if (reducedMotion()) return;
    el.animate([{ transform: "translateY(112%)" }, { transform: "translateY(0)" }], { duration: 900, delay: delay + i * step, easing: EASE.out, fill: "both" });
  });
}
/** Grow a fixed, full-size sheet out of a rect; returns a closer that shrinks it back. */
export function growSheet(sheet: HTMLElement, from: DOMRect, { radius = 18, duration = 900 } = {}) {
  const box = sheet.getBoundingClientRect();
  const inset = (r: DOMRect) =>
    `inset(${Math.max(0, r.top - box.top)}px ${Math.max(0, box.right - r.right)}px ${Math.max(0, box.bottom - r.bottom)}px ${Math.max(0, r.left - box.left)}px round ${radius}px)`;
  const end = "inset(0px 0px 0px 0px round 0px)";
  const t = reducedMotion() ? 1 : duration;
  const anim = sheet.animate([{ clipPath: inset(from) }, { clipPath: end }], { duration: t, easing: EASE.sheet, fill: "both" });
  return {
    finished: anim.finished,
    close(to = from) {
      const back = sheet.animate([{ clipPath: end }, { clipPath: inset(to) }], { duration: reducedMotion() ? 1 : Math.round(duration * 0.82), easing: EASE.sheet, fill: "both" });
      return back.finished.then(() => {
        anim.cancel();
        back.cancel();
      });
    },
  };
}
/** A placeholder that types example searches; it stops while the field is used. */
export function typewriter(input: HTMLInputElement, prompts: string[], caret?: HTMLElement | null, isPaused: () => boolean = () => false) {
  if (reducedMotion() || !prompts.length) {
    input.placeholder = prompts[0] ?? "";
    caret?.setAttribute("hidden", "");
    return () => {};
  }
  let i = 0,
    n = 0,
    deleting = false,
    timer = 0,
    stopped = false;
  const ruler = document.createElement("canvas").getContext("2d");
  const measure = (text: string) => {
    if (!ruler) return 0;
    const s = getComputedStyle(input);
    ruler.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
    return ruler.measureText(text).width + 2;
  };
  const tick = () => {
    if (stopped) return;
    if (document.activeElement === input || input.value || isPaused()) {
      if (document.activeElement === input || input.value) input.placeholder = "";
      caret?.setAttribute("hidden", "");
      timer = window.setTimeout(tick, 400);
      return;
    }
    caret?.removeAttribute("hidden");
    const text = prompts[i]!;
    if (!deleting) {
      n++;
      input.placeholder = text.slice(0, n);
      if (n >= text.length) {
        deleting = true;
        timer = window.setTimeout(tick, 2600);
        return;
      }
      timer = window.setTimeout(tick, 38);
    } else {
      n = Math.max(0, n - 2);
      input.placeholder = text.slice(0, n);
      if (n === 0) {
        deleting = false;
        i = (i + 1) % prompts.length;
        timer = window.setTimeout(tick, 250);
        return;
      }
      timer = window.setTimeout(tick, 14);
    }
    if (caret) caret.style.left = `${Math.min(input.clientWidth - 8, measure(input.placeholder))}px`;
  };
  tick();
  return () => {
    stopped = true;
    window.clearTimeout(timer);
  };
}
/** Liquid refraction for .dl-glass.dl-lens where the browser can bend the backdrop (Chromium). */
export function liquidLens() {
  const w = window as unknown as { chrome?: unknown };
  if (!w.chrome || /Firefox/.test(navigator.userAgent) || document.getElementById("dl-lens")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = `<filter id="dl-lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="2" seed="11" result="n"/>
    <feGaussianBlur in="n" stdDeviation="2" result="s"/>
    <feDisplacementMap in="SourceGraphic" in2="s" scale="26" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  document.body.append(svg);
  document.documentElement.classList.add("dl-can-lens");
}
