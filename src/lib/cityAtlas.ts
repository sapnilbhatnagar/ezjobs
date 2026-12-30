import type { Geography } from "./useCatalogue";
import { DEFAULT_POSTED, postedParam, type PostedWindow } from "../../shared/postingWindows";

/** `everyIndustry` sets or removes that choice. Without it, the address keeps its own. */
export function mapHref(search: string, posted: PostedWindow, everyIndustry?: boolean) {
  const params = new URLSearchParams(search);
  if (everyIndustry) params.set("industry", "all");
  else if (everyIndustry === false) params.delete("industry");
  if (posted === DEFAULT_POSTED) params.delete("posted");
  else params.set("posted", postedParam(posted));
  return params.size ? "/map?" + params : "/map";
}

export function isWorldMap(path: string, search: string, hash: string) {
  if (path === "/" && !hash) return [...new URLSearchParams(search).keys()].every(
    key => /^(utm_.*|ref|theme|gclid|fbclid|msclkid)$/i.test(key),
  );
  if (path !== "/map" || hash) return false;
  const params = new URLSearchParams(search);
  return [...params.keys()].every(
    (k) =>
      ["world", "focus", "market", "industry", "posted", "theme", "ref"].includes(k) ||
      k.startsWith("utm_"),
  );
}

// The map and list share the homepage URL. Keep filters out of analytics.
export function workspacePath() {
  return location.pathname === "/" && isWorldMap("/", location.search, location.hash) ? "/map" : location.pathname;
}

export function placeKey(name: string) {
  return name.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().trim();
}

// The List and the atlas accept country names, ISO codes and common UK/US spellings.
export function countryMatch(code: string, name: string, term: string) {
  return (
    placeKey(name).includes(term) ||
    code.toLowerCase() === term ||
    (code === "GB" && term === "uk") ||
    (code === "US" && term === "usa")
  );
}

export function visibleCities<
  T extends Pick<
    Geography,
    "label" | "country" | "country_code" | "roles" | "companies"
  >,
>(cities: T[], query: string, country: string, order: "roles" | "companies") {
  const terms = placeKey(query).split(/\s+/);
  return cities
    .filter(
      (c) =>
        (c.roles ?? 0) > 0 &&
        (!country || c.country_code === country) &&
        terms.every(
          (term) =>
            placeKey(c.label).includes(term) ||
            countryMatch(c.country_code, c.country, term),
        ),
    )
    .sort(
      (a, b) =>
        (b[order] ?? 0) - (a[order] ?? 0) || a.label.localeCompare(b.label),
    );
}

export interface PinPoint { x: number; y: number; /** The country it stands for, and the width of its label. */ land?: string; width?: number; /** Never named, only marked. */ dot?: boolean }
export interface PinPlace { kind: "label" | "dot" | "hidden"; /** Where the label sits, from the point it names. */ dx: number; dy: number }
type Line = [number, number, number, number];
type Box = { x: number; y: number; w: number; h: number };
/** The search bar and filters lie across the top of the map. */
const HALF = 15, GAP = 3, TOOLS = 56;
const meets = (a: Box, b: Box) => Math.abs(a.x - b.x) < a.w + b.w + GAP && Math.abs(a.y - b.y) < a.h + b.h + GAP;
/** Whether a straight line passes through a box. */
function crosses([x1, y1, x2, y2]: Line, b: Box) {
  let from = 0, to = 1;
  for (const [start, step, low, high] of [[x1, x2 - x1, b.x - b.w, b.x + b.w], [y1, y2 - y1, b.y - b.h, b.y + b.h]]) {
    if (!step) { if (start < low || start > high) return false; continue; }
    const a = (low - start) / step, c = (high - start) / step;
    from = Math.max(from, Math.min(a, c)); to = Math.min(to, Math.max(a, c));
  }
  return from < to;
}

/** Whether two lines cross. */
function cuts([ax, ay, bx, by]: Line, [cx, cy, dx, dy]: Line) {
  const side = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => Math.sign((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1));
  return side(ax, ay, bx, by, cx, cy) !== side(ax, ay, bx, by, dx, dy) && side(cx, cy, dx, dy, ax, ay) !== side(cx, cy, dx, dy, bx, by);
}
/** The largest markets overall keep a label too, even beside a bigger one in their own country. */
const LARGEST = 4;

/** Every country's largest market keeps a label, moved to a free spot beside its point when neighbours are close.
 *  Other markets take a label or a dot where one fits, and the rest wait for a closer zoom. */
export function pinLayout(points: PinPoint[], width: number, height: number): PinPlace[] {
  const inside = ({ x, y, w, h }: Box) => x >= w && x <= width - w && y >= h && y <= height - h;
  const seen = new Set<string>(), leads = points.flatMap((p, i) => {
    if (p.dot || p.land === undefined || !inside({ ...p, w: 7, h: 7 }) || (seen.has(p.land) && i >= LARGEST)) return [];
    seen.add(p.land);
    return [i];
  });
  // One country's cities follow the ordinary rule. Several countries try a few orders and keep the fullest.
  let labels: Box[] = [], lines: Line[] = [], placed = new Map<number, [dx: number, dy: number]>(), best = -Infinity;
  if (seen.size > 1) {
    // Each label moves away from the middle of its neighbours, so Berlin's stays east of London's.
    const spots = new Map(leads.map((i) => {
      const { x, y, width: full = 140 } = points[i], w = full / 2, near = leads.filter((n) => Math.hypot(points[n].x - x, points[n].y - y) < 130);
      const ox = x - near.reduce((s, n) => s + points[n].x, 0) / near.length, oy = y - near.reduce((s, n) => s + points[n].y, 0) / near.length, away = Math.hypot(ox, oy);
      const all: [cost: number, dx: number, dy: number][] = [];
      for (const dx of [0, w * 0.6, w + 14, w + 40, w + 75]) for (const dy of [0, 32, 64, 96, 128])
        for (const sx of dx ? [1, -1] : [1]) for (const sy of dy ? [1, -1] : [1]) {
          const far = Math.hypot(dx, dy);
          all.push([Math.hypot(Math.max(0, dx - w), dy) + (far && away ? 40 * (1 - (dx * sx * ox + dy * sy * oy) / (far * away)) : 0), dx * sx, dy * sy]);
        }
      return [i, all.sort((a, b) => a[0] - b[0])] as const;
    }));
    const rank = new Map(leads.map((i, n) => [i, n]));
    const by = (key: (p: PinPoint) => number) => [...leads].sort((a, b) => key(points[a]) - key(points[b]));
    const orders = [leads, by((p) => p.x), by((p) => -p.x), by((p) => p.y), by((p) => -p.y)];
    for (let turn = 0; turn < orders.length; turn++) {
      const order = orders[turn];
      const boxes: Box[] = [], ties: Line[] = [], at = new Map<number, [number, number]>();
      let score = 0;
      for (const i of order) {
        const { x, y, width: full = 140 } = points[i];
        for (const [cost, dx, dy] of spots.get(i)!) {
          const box = { x: x + dx, y: y + dy, w: full / 2, h: HALF }, tie: Line = [x, y, box.x, box.y], moved = !!(dx || dy);
          if (!inside(box) || box.y - HALF < TOOLS || boxes.some((b) => meets(box, b)) || leads.some((n) => n !== i && meets(box, { ...points[n], w: 4, h: 4 })) || ties.some((l) => crosses(l, box))) continue;
          if (moved && (boxes.some((b) => crosses(tie, b)) || ties.some((l) => cuts(l, tie)) || leads.some((n) => n !== i && crosses(tie, { ...points[n], w: 4, h: 4 })))) continue;
          boxes.push(box);
          if (moved) ties.push(tie);
          at.set(i, [Math.round(dx), Math.round(dy)]);
          // Points come largest first. Losing a large market costs more than losing several small ones.
          score += 1000 * (1 + 6 / (1 + rank.get(i)!)) - cost;
          break;
        }
      }
      // A label that found no room goes first in one more try.
      if (at.size < order.length && orders.length < 12) orders.push([...order.filter((i) => !at.has(i)), ...order.filter((i) => at.has(i))]);
      if (score > best) { best = score; labels = boxes; lines = ties; placed = at; }
    }
  }
  const dots: Box[] = [];
  return points.map(({ x, y, width: full = 140, dot }, i): PinPlace => {
    const spot = placed.get(i);
    if (spot) return { kind: "label", dx: spot[0], dy: spot[1] };
    for (const [w, h, kind] of [[full / 2, HALF, "label"], [7, 7, "dot"]] as const) {
      if (dot && kind === "label") continue;
      const box = { x, y, w, h };
      if (!inside(box) || [...labels, ...dots].some((b) => meets(box, b)) || lines.some((l) => crosses(l, box))) continue;
      (kind === "label" ? labels : dots).push(box);
      return { kind, dx: 0, dy: 0 };
    }
    return { kind: "hidden", dx: 0, dy: 0 };
  });
}
