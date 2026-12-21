export const reducedMotion = () => typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
/** Lines marked data-rise come up out of their own masks, one after another. */
export function riseLines(root: Element | null, delay = 0, step = 70) {
  if (!root) return;
  root.querySelectorAll<HTMLElement>("[data-rise]").forEach((el, i) => {
    if (reducedMotion()) return;
    el.animate([{ transform: "translateY(112%)" }, { transform: "translateY(0)" }], { duration: 900, delay: delay + i * step, easing: "cubic-bezier(.2,.8,.2,1)", fill: "both" });
  });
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
