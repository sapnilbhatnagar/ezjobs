// The EzJobs mark (4 November 2026, approved): a scrap of London's map behind, a white tile with two
// searching eyes in front. One source for every variant:
//   public/ezjobs-mark.svg           still, rounded tile (in-product logo, guides)
//   public/ezjobs-mark-animated.svg  the eyes look across the map a few times, blink, then rest
//   public/favicon-mascot.svg        favicon: thicker strokes, fewer streets, still
//   app and touch icons are full-bleed squares rendered from the still mark (scripts/brand/icons.mjs)
// The animation is finite (it settles after about 12 seconds) and respects reduced motion.
const C = { cyanHi: "#67e8f9", cyan: "#22d3ee", cyanLo: "#06b6d4", ink: "#0b0b0d", street: "#2e2f35", white: "#ffffff", shade: "#04131a" };

export function mark({ id = "ezm", rounded = true, favicon = false, animated = false } = {}) {
  const r = rounded ? 30 : 0;
  const streets = favicon
    ? `<path d="M6 66h76M44 30l-6 76" stroke="${C.street}" stroke-width="5"/>`
    : `<path d="M6 64h76M30 30l8 76M54 30l-6 76M6 84h76" stroke="${C.street}" stroke-width="3"/>`;
  const river = `<path d="M2 76c12-10 22 6 34-2s18-14 30-6 14 2 22-2" stroke="${C.cyan}" stroke-width="${favicon ? 9 : 6}"/>`;
  const dots = favicon ? "" : `<circle cx="38" cy="56" r="2.8" fill="${C.cyan}" stroke="none"/><circle cx="58" cy="88" r="2.8" fill="${C.cyan}" stroke="none"/>`;
  const style = animated
    ? `<style>
  .${id}-look{animation:${id}-look 4.2s cubic-bezier(.45,0,.2,1) 0.6s 3 both}
  .${id}-lid{transform-box:fill-box;transform-origin:center;animation:${id}-blink 4.2s 0.6s 3 both}
  .${id}-pan{animation:${id}-pan 6.3s ease-in-out 0.6s 2 alternate both}
  @keyframes ${id}-look{0%,10%{transform:translate(0,0)}22%,38%{transform:translate(-5px,1px)}50%,64%{transform:translate(4px,3px)}76%,88%{transform:translate(1px,-3px)}100%{transform:translate(0,0)}}
  @keyframes ${id}-blink{0%,54%,60%,100%{transform:scaleY(1)}57%{transform:scaleY(.08)}}
  @keyframes ${id}-pan{from{transform:translate(0,0)}to{transform:translate(-9px,-5px)}}
  @media (prefers-reduced-motion:reduce){.${id}-look,.${id}-lid,.${id}-pan{animation:none}}
</style>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="EzJobs">
<title>EzJobs</title>${style}
<defs>
  <linearGradient id="${id}-bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${C.cyanHi}"/><stop offset="1" stop-color="${C.cyanLo}"/></linearGradient>
  <linearGradient id="${id}-sheen" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".28"/><stop offset=".45" stop-color="#fff" stop-opacity="0"/></linearGradient>
  <linearGradient id="${id}-face" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#ffffff"/><stop offset="1" stop-color="#eef6f8"/></linearGradient>
  <clipPath id="${id}-map"><rect x="20" y="42" width="50" height="50" rx="15"/></clipPath>
  <filter id="${id}-lift" x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="${favicon ? 2 : 4}" stdDeviation="${favicon ? 2 : 4}" flood-color="${C.shade}" flood-opacity=".32"/></filter>
</defs>
<rect width="120" height="120" rx="${r}" fill="url(#${id}-bg)"/>
<rect width="120" height="120" rx="${r}" fill="url(#${id}-sheen)"/>
<g transform="rotate(-10 45 67)">
  <rect x="20" y="42" width="50" height="50" rx="15" fill="${C.ink}"/>
  <g clip-path="url(#${id}-map)" fill="none" stroke-linecap="round"><g class="${id}-pan">${streets}${river}${dots}</g></g>
</g>
<g filter="url(#${id}-lift)"><rect x="48" y="28" width="50" height="50" rx="15" fill="url(#${id}-face)" transform="rotate(8 73 53)"/></g>
<g transform="rotate(8 73 53)">
  <g class="${id}-lid"><ellipse cx="62" cy="54" rx="${favicon ? 10 : 9}" ry="${favicon ? 12 : 11}" fill="${C.ink}"/><ellipse cx="84" cy="54" rx="${favicon ? 10 : 9}" ry="${favicon ? 12 : 11}" fill="${C.ink}"/></g>
  <g class="${id}-look"><circle cx="64.5" cy="57.5" r="${favicon ? 4.6 : 3.8}" fill="${C.white}"/><circle cx="86.5" cy="57.5" r="${favicon ? 4.6 : 3.8}" fill="${C.white}"/>${favicon ? "" : `<circle cx="60" cy="50.5" r="1.7" fill="${C.cyan}"/><circle cx="82" cy="50.5" r="1.7" fill="${C.cyan}"/>`}</g>
</g>
</svg>
`;
}
