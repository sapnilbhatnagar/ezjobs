// Motion, sound and haptics for the review. Everything is finite, gesture-triggered and
// skipped or shortened when reduced motion is on.

const root = document.documentElement;
const systemReduced = matchMedia('(prefers-reduced-motion: reduce)');
export const reduced = () => root.dataset.motion === 'reduced' || (root.dataset.motion !== 'full' && systemReduced.matches);

/* Spring curves ---------------------------------------------------------------------------- */

// Simulates a unit spring and returns it as a CSS linear() easing with its settling duration,
// so CSS transitions and WAAPI animations share the same physics as the dragged sheet.
export function springEasing({ stiffness = 380, damping = 26, mass = 1, velocity = 0 } = {}, samples = 48) {
  const dt = 1 / 600, points = [];
  let x = 0, v = velocity, t = 0;
  while (t < 2.5) {
    const a = (stiffness * (1 - x) - damping * v) / mass;
    v += a * dt; x += v * dt; t += dt;
    points.push(x);
    if (t > 0.08 && Math.abs(1 - x) < 0.0015 && Math.abs(v) < 0.02) break;
  }
  const stops = [];
  for (let i = 0; i <= samples; i++) stops.push(+(points[Math.round((i / samples) * (points.length - 1))] || 0).toFixed(4));
  stops[stops.length - 1] = 1;
  return { easing: `linear(0, ${stops.slice(1).join(', ')})`, duration: Math.round(t * 1000) };
}

export const springs = {
  snappy: springEasing({ stiffness: 520, damping: 34 }),
  bouncy: springEasing({ stiffness: 420, damping: 19 }),
  gentle: springEasing({ stiffness: 230, damping: 24 }),
  pop: springEasing({ stiffness: 700, damping: 18 }),
};
for (const [name, s] of Object.entries(springs)) {
  root.style.setProperty(`--spring-${name}`, s.easing);
  root.style.setProperty(`--spring-${name}-ms`, `${s.duration}ms`);
}

// A numeric spring with velocity hand-off, for values driven by a finger (the sheet).
export class Spring {
  constructor(onUpdate, { stiffness = 430, damping = 37, value = 0 } = {}) {
    Object.assign(this, { onUpdate, stiffness, damping, value, velocity: 0, target: value, frame: 0, resolve: null });
  }
  set(value) {
    this.stop(); this.value = this.target = value; this.velocity = 0; this.onUpdate(value);
  }
  to(target, velocity = this.velocity) {
    this.target = target;
    if (reduced()) { this.set(target); return Promise.resolve(); }
    this.velocity = velocity;
    const done = new Promise((r) => { this.resolve?.(); this.resolve = r; });
    if (!this.frame) { this.last = performance.now(); this.frame = requestAnimationFrame((t) => this.tick(t)); }
    return done;
  }
  tick(now) {
    const dt = Math.min((now - this.last) / 1000, 1 / 30); this.last = now;
    const a = this.stiffness * (this.target - this.value) - this.damping * this.velocity;
    this.velocity += a * dt; this.value += this.velocity * dt;
    if (Math.abs(this.target - this.value) < 0.25 && Math.abs(this.velocity) < 3) {
      this.value = this.target; this.velocity = 0; this.frame = 0; this.onUpdate(this.value);
      const r = this.resolve; this.resolve = null; r?.(); return;
    }
    this.onUpdate(this.value);
    this.frame = requestAnimationFrame((t) => this.tick(t));
  }
  stop() {
    cancelAnimationFrame(this.frame); this.frame = 0;
    const r = this.resolve; this.resolve = null; r?.();
  }
}

/* Choreography helpers --------------------------------------------------------------------- */

// The review shell may scale the phone to fit a short screen; screen deltas become local pixels.
const localScale = (el) => {
  const host = el?.closest?.('.app');
  return host ? host.getBoundingClientRect().width / host.offsetWidth || 1 : 1;
};

export function animate(el, keyframes, options = {}) {
  if (!el || reduced()) return { finished: Promise.resolve(), cancel() {} };
  const spring = options.spring && springs[options.spring];
  return el.animate(keyframes, { duration: spring?.duration || 260, easing: spring?.easing || 'cubic-bezier(.2,.8,.2,1)', fill: 'none', ...options });
}

// FLIP: animate an element from where it used to be (a rect) to where it is now.
export function flipFrom(el, first, spring = 'gentle') {
  if (!el || !first || reduced()) return;
  const last = el.getBoundingClientRect();
  if (!last.width || !last.height || !first.width || !first.height) return;
  const k = localScale(el);
  const dx = (first.left - last.left) / k, dy = (first.top - last.top) / k;
  const sx = first.width / last.width, sy = first.height / last.height;
  if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(sx - 1) < 0.01) return;
  animate(el, [
    { transformOrigin: 'top left', transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})` },
    { transformOrigin: 'top left', transform: 'none' },
  ], { spring });
}

// Sends a small token along an arc from one element to another, like a role travelling into
// the Saved tab. Purely decorative: the state change has already happened.
export function flyToken(layer, from, to, html, { onLand } = {}) {
  if (!layer || !from || !to || reduced()) { onLand?.(); return; }
  const host = layer.getBoundingClientRect(), k = localScale(layer);
  const a = from.getBoundingClientRect(), b = to.getBoundingClientRect();
  if (!a.width || !b.width) { onLand?.(); return; }
  const start = { x: (a.left + a.width / 2 - host.left) / k, y: (a.top + a.height / 2 - host.top) / k };
  const end = { x: (b.left + b.width / 2 - host.left) / k, y: (b.top + b.height / 2 - host.top) / k };
  const apex = { x: (start.x + end.x) / 2 + (end.x < start.x ? -30 : 30), y: Math.min(start.y, end.y) - 90 };
  const token = document.createElement('div');
  token.className = 'fly-token';
  token.innerHTML = html;
  layer.append(token);
  const frames = [];
  for (let i = 0; i <= 18; i++) {
    const t = i / 18, u = 1 - t;
    const x = u * u * start.x + 2 * u * t * apex.x + t * t * end.x;
    const y = u * u * start.y + 2 * u * t * apex.y + t * t * end.y;
    const scale = t < 0.18 ? 0.6 + t * 3.2 : 1.18 - t * 0.6;
    frames.push({ transform: `translate(${x - 20}px, ${y - 20}px) scale(${scale.toFixed(3)}) rotate(${(t * 18).toFixed(1)}deg)`, opacity: t > 0.92 ? 0.4 : 1 });
  }
  const run = token.animate(frames, { duration: 720, easing: 'cubic-bezier(.45,.05,.35,1)', fill: 'forwards' });
  run.finished.then(() => { token.remove(); onLand?.(); }).catch(() => token.remove());
}

// A short radial burst of dots around a control.
export function burst(el, { count = 8, colors = ['var(--accent)', 'var(--ink)', 'var(--accent-tint)'] } = {}) {
  if (!el || reduced()) return;
  const r = el.getBoundingClientRect();
  const layer = el.closest('.app')?.querySelector('.fly-layer');
  if (!layer) return;
  const host = layer.getBoundingClientRect(), k = localScale(layer);
  for (let i = 0; i < count; i++) {
    const dot = document.createElement('i');
    dot.className = 'burst-dot';
    dot.style.background = colors[i % colors.length];
    dot.style.left = `${(r.left + r.width / 2 - host.left) / k - 3}px`;
    dot.style.top = `${(r.top + r.height / 2 - host.top) / k - 3}px`;
    layer.append(dot);
    const angle = (i / count) * Math.PI * 2 + Math.random() * 0.4;
    const dist = 22 + Math.random() * 12;
    dot.animate([
      { transform: 'translate(0,0) scale(1)', opacity: 1 },
      { transform: `translate(${Math.cos(angle) * dist}px, ${Math.sin(angle) * dist}px) scale(0.2)`, opacity: 0 },
    ], { duration: 520, easing: 'cubic-bezier(.15,.7,.3,1)' }).finished.then(() => dot.remove());
  }
}

// Rolls a number in place when it changes.
export function rollNumber(el, value) {
  if (!el) return;
  const old = el.textContent;
  const next = String(value);
  if (old === next) return;
  el.textContent = next;
  if (old === '') return;
  animate(el, [
    { transform: 'translateY(55%)', opacity: 0 },
    { transform: 'none', opacity: 1 },
  ], { spring: 'snappy' });
}

/* Sound and haptics ------------------------------------------------------------------------ */

let audio;
export const feedback = {
  sound: true,
  haptics: true,
  play(name) {
    if (!this.sound) return;
    try {
      audio ||= new AudioContext();
      if (audio.state === 'suspended') audio.resume();
      sounds[name]?.(audio, audio.currentTime + 0.005);
    } catch { /* Sound is a garnish; the interface never depends on it. */ }
  },
  buzz(ms = 10) { if (this.haptics) navigator.vibrate?.(ms); },
};

function tone(ctx, at, { type = 'sine', from, to = from, length = 0.09, gain = 0.16, attack = 0.004 }) {
  const osc = ctx.createOscillator(), amp = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(from, at);
  if (to !== from) osc.frequency.exponentialRampToValueAtTime(to, at + length * 0.85);
  amp.gain.setValueAtTime(0.0001, at);
  amp.gain.exponentialRampToValueAtTime(gain, at + attack);
  amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  osc.connect(amp).connect(ctx.destination);
  osc.start(at); osc.stop(at + length + 0.02);
}
function noise(ctx, at, { length = 0.08, gain = 0.05, from = 900, to = 2400 }) {
  const buffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * length), ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
  const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), amp = ctx.createGain();
  src.buffer = buffer; filter.type = 'bandpass'; filter.Q.value = 1.4;
  filter.frequency.setValueAtTime(from, at); filter.frequency.exponentialRampToValueAtTime(to, at + length);
  amp.gain.setValueAtTime(gain, at); amp.gain.exponentialRampToValueAtTime(0.0001, at + length);
  src.connect(filter).connect(amp).connect(ctx.destination);
  src.start(at);
}
const sounds = {
  tap: (c, t) => tone(c, t, { type: 'triangle', from: 1500, to: 900, length: 0.035, gain: 0.07 }),
  open: (c, t) => { noise(c, t, { length: 0.11, gain: 0.05, from: 700, to: 2600 }); tone(c, t + 0.02, { from: 520, to: 700, length: 0.08, gain: 0.06 }); },
  close: (c, t) => noise(c, t, { length: 0.09, gain: 0.045, from: 2200, to: 600 }),
  save: (c, t) => { tone(c, t, { from: 440, to: 880, length: 0.08, gain: 0.2 }); tone(c, t + 0.05, { type: 'triangle', from: 1320, length: 0.06, gain: 0.05 }); },
  unsave: (c, t) => tone(c, t, { from: 620, to: 330, length: 0.08, gain: 0.14 }),
  prioritise: (c, t) => { tone(c, t, { type: 'triangle', from: 659, length: 0.14, gain: 0.18 }); tone(c, t + 0.075, { type: 'triangle', from: 988, length: 0.22, gain: 0.18 }); tone(c, t + 0.075, { from: 1976, length: 0.12, gain: 0.03 }); },
  later: (c, t) => { tone(c, t, { from: 392, to: 294, length: 0.12, gain: 0.15 }); },
  tick: (c, t) => tone(c, t, { type: 'square', from: 1700, length: 0.022, gain: 0.04 }),
  land: (c, t) => tone(c, t, { from: 1175, to: 1480, length: 0.06, gain: 0.09 }),
  select: (c, t) => { tone(c, t, { from: 560, to: 760, length: 0.06, gain: 0.12 }); },
};
