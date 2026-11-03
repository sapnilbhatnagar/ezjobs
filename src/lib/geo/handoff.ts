// A camera handed from the landing page or login to the workspace map (4 November 2026), so
// arriving continues the same view instead of starting again from the globe. Kept for this tab
// only and for a few seconds; nothing personal is stored.
const KEY = "ezjobs.map-handoff";
const FRESH_MS = 20_000;
export interface Handoff {
  center: [number, number];
  zoom: number;
  pitch?: number;
  bearing?: number;
}
/** Zoom is the engine's (512px tiles). */
export function writeHandoff(cam: Handoff) {
  try {
    if (cam.center.every(Number.isFinite) && Number.isFinite(cam.zoom)) sessionStorage.setItem(KEY, JSON.stringify({ ...cam, at: Date.now() }));
  } catch {
    /* The map opens with its own arrival. */
  }
}
let taken: { value: Handoff; at: number } | null = null;
/** The waiting camera. Reading it clears it, though a map mounted again straight away (React's
 *  development double mount, a fast remount) still receives the same camera. */
export function takeHandoff(now = Date.now()): Handoff | null {
  if (taken && now - taken.at < 2000) return taken.value;
  try {
    const raw = sessionStorage.getItem(KEY);
    sessionStorage.removeItem(KEY);
    if (!raw) return null;
    const v = JSON.parse(raw) as Handoff & { at?: number };
    if (!v.at || now - v.at > FRESH_MS || !Array.isArray(v.center) || !v.center.every(Number.isFinite) || !Number.isFinite(v.zoom)) return null;
    const value: Handoff = { center: [v.center[0], v.center[1]], zoom: v.zoom, pitch: v.pitch ?? 0, bearing: v.bearing ?? 0 };
    taken = { value, at: now };
    return value;
  } catch {
    return null;
  }
}
