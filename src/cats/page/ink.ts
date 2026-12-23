/**
 * What a drawn letter really is, inside its box: where its top is, where its sides are, and what it
 * lies on once it has fallen over. Everything in shares of its box, 0 to 1 across and down.
 */
import type { Pt } from "../../drawing/pencil";

export type Ink = {
  pts: Pt[];
  /** The highest bit of it in every column, 1 where there is nothing. */
  tops: number[];
};

const { max, min, abs, hypot, atan2, floor, PI } = Math;
const COLS = 28,
  SIDES = 160;
const known = new WeakMap<HTMLElement, Ink>();

export function inkOf(g: HTMLElement): Ink {
  let ink = known.get(g);
  if (ink) return ink;
  ink = { pts: [], tops: Array.from({ length: COLS }, () => 1) };
  known.set(g, ink);
  const path = g.querySelector("path"),
    box = g.querySelector("svg")?.getAttribute("viewBox")?.split(" ").map(Number),
    long = path?.getTotalLength();
  if (!path || !box || !long) return ink;
  for (let i = 0; i <= SIDES; i++) {
    const q = path.getPointAtLength((long * i) / SIDES),
      p: Pt = [(q.x - box[0]) / box[2], (q.y - box[1]) / box[3]],
      was = ink.pts[i - 1];
    ink.pts.push(p);
    // from the last point to this one, unless the pencil was lifted in between
    if (was && hypot((p[0] - was[0]) * box[2], (p[1] - was[1]) * box[3]) < (long / SIDES) * 1.5)
      for (let s = 0; s <= 1; s += 0.25) {
        const c = max(0, min(COLS - 1, floor((was[0] + (p[0] - was[0]) * s) * COLS)));
        ink.tops[c] = min(ink.tops[c], was[1] + (p[1] - was[1]) * s);
      }
  }
  return ink;
}

/** The outermost bit of it on one side at a height, in pixels from the left edge of its box. */
export function sideAt(g: HTMLElement, y: number, d: number) {
  let x: number | undefined;
  for (const [a, b] of inkOf(g).pts)
    if (abs(b - y) < 0.05 && (x === undefined || (a - x) * d > 0)) x = a;
  return x === undefined ? undefined : x * g.offsetWidth;
}

/** The foot it tips over on that side, in pixels in its box, and how far it goes, in degrees, until it lies on something: an A lies on its leg, an L on its toe and its head. */
export function tips(g: HTMLElement, d: number) {
  const w = g.offsetWidth,
    h = g.offsetHeight,
    { pts } = inkOf(g);
  if (!pts.length) return { x: d > 0 ? w : 0, y: h, rest: 90, reach: h };
  const low = max(...pts.map((p) => p[1]));
  let foot = pts[0];
  for (const p of pts) if (p[1] > low - 0.05 && (foot[1] <= low - 0.05 || (p[0] - foot[0]) * d > 0)) foot = p;
  let rest = 180,
    reach = h;
  for (const p of pts) {
    const x = (p[0] - foot[0]) * w * d,
      y = (foot[1] - p[1]) * h,
      far = hypot(x, y);
    if (far < h * 0.3) continue;
    const a = 90 + (atan2(-x, y) * 180) / PI;
    if (a < rest) ((rest = a), (reach = far));
  }
  return { x: foot[0] * w, y: foot[1] * h, rest, reach };
}
