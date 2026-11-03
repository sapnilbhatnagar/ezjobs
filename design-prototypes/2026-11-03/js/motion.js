// Motion primitives for the prototype. Words slide through masks, media is revealed by clips,
// sheets grow out of whatever was tapped and settle back into it. Reduced motion gets the end
// state immediately, with nothing autonomous running.
export const reduced = () => matchMedia("(prefers-reduced-motion: reduce)").matches;
export const EASE = {
  reveal: "cubic-bezier(.22,1,.36,1)",
  settle: "cubic-bezier(.16,1,.3,1)",
  sheet: "cubic-bezier(.76,0,.18,1)",
  out: "cubic-bezier(.2,.8,.2,1)",
};

/** Replace the line inside a .mask: the new one slides in from below (dir 1) or above (dir -1). */
export function maskSwap(mask, html, dir = 1) {
  if (!mask) return;
  const next = document.createElement("span");
  next.className = "mask-line";
  next.innerHTML = html;
  const old = [...mask.querySelectorAll(".mask-line:not([data-leaving])")];
  if (reduced() || !old.length) {
    mask.replaceChildren(next);
    return;
  }
  mask.append(next);
  next.animate([{ transform: `translateY(${dir * 108}%)` }, { transform: "translateY(0)" }], {
    duration: 680,
    easing: EASE.out,
    fill: "both",
  });
  for (const line of old) {
    line.dataset.leaving = "1";
    line
      .animate([{ transform: getComputedStyle(line).transform === "none" ? "translateY(0)" : getComputedStyle(line).transform }, { transform: `translateY(${-dir * 108}%)` }], {
        duration: 680,
        easing: EASE.out,
        fill: "both",
      })
      .finished.then(() => line.remove(), () => line.remove());
  }
}

/** Lines rise out of their own masks, one after another. */
export function riseLines(root, { delay = 0, step = 70 } = {}) {
  const lines = [...root.querySelectorAll("[data-rise]")];
  lines.forEach((el, i) => {
    if (reduced()) {
      el.style.transform = "none";
      return;
    }
    el.animate([{ transform: "translateY(112%)" }, { transform: "translateY(0)" }], {
      duration: 900,
      delay: delay + i * step,
      easing: EASE.out,
      fill: "both",
    });
  });
}

/** A headline wipes in from the top, as if printed line by line. */
export function wipe(el, delay = 0, duration = 920) {
  if (reduced()) return;
  el.animate([{ clipPath: "inset(0 0 100% 0)" }, { clipPath: "inset(0 0 0% 0)" }], { duration, delay, easing: EASE.reveal, fill: "both" });
}

/**
 * Grow `sheet` (fixed, full size) out of `from` (a DOMRect): a clip and a slight turn that
 * straighten as it opens. Returns a function that closes it back into the same rect.
 */
export function growSheet(sheet, from, { rotate = 0, radius = 18, duration = 900 } = {}) {
  const box = sheet.getBoundingClientRect();
  const inset = (r) =>
    `inset(${Math.max(0, r.top - box.top)}px ${Math.max(0, box.right - r.right)}px ${Math.max(0, box.bottom - r.bottom)}px ${Math.max(0, r.left - box.left)}px round ${radius}px)`;
  const end = `inset(0px 0px 0px 0px round ${getComputedStyle(sheet).borderRadius || "0px"})`;
  sheet.style.transformOrigin = `${from.left + from.width / 2 - box.left}px ${from.top + from.height / 2 - box.top}px`;
  const frames = [
    { clipPath: inset(from), transform: `rotate(${rotate}deg)` },
    { clipPath: end, transform: "rotate(0deg)" },
  ];
  const t = reduced() ? 1 : duration;
  const anim = sheet.animate(frames, { duration: t, easing: EASE.sheet, fill: "both" });
  return {
    finished: anim.finished,
    close(to = from) {
      const back = sheet.animate(
        [
          { clipPath: end, transform: "rotate(0deg)" },
          { clipPath: inset(to), transform: `rotate(${rotate}deg)` },
        ],
        { duration: reduced() ? 1 : Math.round(duration * 0.82), easing: EASE.sheet, fill: "both" },
      );
      return back.finished.then(() => {
        anim.cancel();
        back.cancel();
      });
    },
  };
}

/** Blocks with .rv rise in once, when their section first comes into view. */
export function observeReveals(root = document) {
  const els = [...root.querySelectorAll(".rv:not(.in)")];
  if (reduced() || typeof IntersectionObserver !== "function") {
    els.forEach((el) => el.classList.add("in"));
    return;
  }
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries)
        if (e.isIntersecting) {
          e.target.classList.add("in");
          io.unobserve(e.target);
        }
    },
    { threshold: 0.14, rootMargin: "0px 0px -6% 0px" },
  );
  els.forEach((el) => io.observe(el));
}

/** A placeholder that types example searches (38 ms a letter, holds, deletes fast). */
export function typewriter(input, prompts, { hold = 2600 } = {}) {
  if (reduced() || !prompts.length) {
    input.placeholder = prompts[0] ?? "";
    return () => {};
  }
  let i = 0,
    n = 0,
    deleting = false,
    timer = 0,
    stopped = false;
  const caret = input.closest("form")?.querySelector(".caret");
  const tick = () => {
    if (stopped) return;
    if (document.activeElement === input || input.value) {
      input.placeholder = "";
      caret?.setAttribute("hidden", "");
      timer = setTimeout(tick, 400);
      return;
    }
    caret?.removeAttribute("hidden");
    const text = prompts[i];
    if (!deleting) {
      n++;
      input.placeholder = text.slice(0, n);
      if (n >= text.length) {
        deleting = true;
        timer = setTimeout(tick, hold);
        return;
      }
      timer = setTimeout(tick, 38);
    } else {
      n = Math.max(0, n - 2);
      input.placeholder = text.slice(0, n);
      if (n === 0) {
        deleting = false;
        i = (i + 1) % prompts.length;
        timer = setTimeout(tick, 250);
        return;
      }
      timer = setTimeout(tick, 14);
    }
    if (caret) caret.style.left = `${Math.min(input.clientWidth - 8, measure(input, input.placeholder))}px`;
  };
  tick();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
let ruler = null;
function measure(input, text) {
  ruler ??= document.createElement("canvas").getContext("2d");
  const s = getComputedStyle(input);
  ruler.font = `${s.fontWeight} ${s.fontSize} ${s.fontFamily}`;
  return ruler.measureText(text).width + parseFloat(s.paddingLeft || "0") + 2;
}

/** Liquid refraction for .glass.lens, where the browser can bend the backdrop. */
export function liquidLens() {
  const chromium = !!window.chrome && !/Firefox/.test(navigator.userAgent);
  if (!chromium || document.getElementById("lens")) return;
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("width", "0");
  svg.setAttribute("height", "0");
  svg.setAttribute("aria-hidden", "true");
  svg.style.position = "absolute";
  svg.innerHTML = `<filter id="lens" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">
    <feTurbulence type="fractalNoise" baseFrequency="0.006 0.009" numOctaves="2" seed="11" result="n"/>
    <feGaussianBlur in="n" stdDeviation="2" result="s"/>
    <feDisplacementMap in="SourceGraphic" in2="s" scale="26" xChannelSelector="R" yChannelSelector="G"/>
  </filter>`;
  document.body.append(svg);
  document.documentElement.classList.add("can-lens");
}

/** A spring-smoothed value for scroll-driven scenes. */
export function smoother(rate = 0.1) {
  let v = null;
  return (target) => {
    if (v === null || reduced()) v = target;
    else v += (target - v) * rate;
    if (Math.abs(target - v) < 1e-4) v = target;
    return v;
  };
}
export const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (t) => t * t * (3 - 2 * t);
export const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
