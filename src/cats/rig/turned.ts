/**
 * Her body seen from any side. From the side it is the drawing it always was. Turned, it is that
 * drawing cut into upright slices, each slice an ellipse across her, as wide as her body is there,
 * and her outline goes round all of them: from in front you see her chest, not a stick.
 */
import type { Pt } from "./pencil";

const { cos, sin, PI, min, max, hypot, abs } = Math;

/** How tall an outline is at `x`: its top and its bottom there. */
export function column(edge: Pt[], x: number): [number, number] | undefined {
  let top = Infinity,
    low = -Infinity;
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length],
      d = q[0] - p[0];
    if ((p[0] - x) * (q[0] - x) > 0) return;
    const y = d ? p[1] + ((q[1] - p[1]) * (x - p[0])) / d : p[1];
    top = min(top, y, d ? y : q[1]);
    low = max(low, y, d ? y : q[1]);
  });
  return top < low ? [top, low] : undefined;
}

/** `n` points evenly along `from` to `to`, closer together at both ends. */
const across = (from: number, to: number, n: number) =>
  Array.from({ length: n + 1 }, (_, j) => from + ((to - from) * (1 - cos((PI * j) / n))) / 2);

/**
 * One cut across her, square to her spine: its middle, which way her spine runs there, how far
 * it is up to her back and down to her belly, and how far out it is to either side of her.
 */
export type Ring = [x: number, y: number, way: number, top: number, under: number, wide: number];

/** The outermost points of a few points: round them like a rubber band. */
function hull(pts: Pt[]): Pt[] {
  const p = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    half = (list: Pt[]) => {
      const h: Pt[] = [];
      for (const q of list) {
        while (h.length > 1 && cross(h[h.length - 2], h[h.length - 1], q) <= 0) h.pop();
        h.push(q);
      }
      h.pop();
      return h;
    };
  return [...half(p), ...half(p.reverse())];
}

/**
 * Her body, turned: a tube round her spine, cut square to it, with a round end at both ends. From
 * the side it is her outline as it always was. From in front, sitting, she is narrow at her chest
 * and wide at her hips, because that is where each of them is, not where her spine is above them.
 * `f` and `s` are her view (see `Cat.view`). Whatever of her is on the floor at `floor` is soft, and
 * spreads out on it, so she sits on a broad bottom and not on the point of an egg.
 */
export function tube(rings: Ring[], f: number, s: number, floor = Infinity): Pt[] {
  const all: Ring[] = [];
  const cap = (r: Ring, back: boolean) => {
    const R = (r[3] + r[4]) / 2,
      d = back ? -1 : 1,
      out: Ring[] = [];
    for (const phi of [0.36, 0.72, 1.06, 1.36]) {
      const c = cos(phi),
        o = sin(phi) * R * d;
      out.push([r[0] + cos(r[2]) * o, r[1] + sin(r[2]) * o, r[2], r[3] * c, r[4] * c, r[5] * c]);
    }
    return back ? out.reverse() : out;
  };
  all.push(...cap(rings[0], true), ...rings, ...cap(rings[rings.length - 1], false));
  const ring = ([x, y, way, top, under, wide]: Ring) =>
    Array.from({ length: 20 }, (_, k): Pt => {
      const a = (k / 20) * PI * 2,
        u = cos(a),
        q = u > 0 ? top * u : under * u,
        Y = y - cos(way) * q,
        on = max(0, 1 - (floor - Y) / 9) * abs(s), // how far down into her own weight this bit of her is
        Z = wide * sin(a) * (1 + on * 0.45);
      return [(x + sin(way) * q) * f - Z * s, min(floor, Y + on * 4)];
    });
  const cuts = all.map(ring),
    hulls = cuts.slice(1).map((c, i) => hull([...cuts[i], ...c])),
    xs = hulls.flat().map((q) => q[0]);
  const tops: Pt[] = [],
    lows: Pt[] = [];
  for (const X of across(min(...xs) + 1e-3, max(...xs) - 1e-3, 72)) {
    let top = Infinity,
      low = -Infinity;
    for (const h of hulls) {
      const c = column(h, X);
      if (c) {
        top = min(top, c[0]);
        low = max(low, c[1]);
      }
    }
    if (top <= low) {
      tops.push([X, top]);
      lows.push([X, low]);
    }
  }
  // evenly round, as many points as she has from the side, so the hand that draws it is the same
  const pts = [...tops, ...lows.reverse()],
    at = [0];
  pts.forEach((a, i) => {
    const b = pts[(i + 1) % pts.length];
    at.push(at[i] + hypot(b[0] - a[0], b[1] - a[1]));
  });
  const total = at[pts.length] || 1;
  let j = 0;
  return Array.from({ length: 56 }, (_, i): Pt => {
    const d = (i / 56) * total;
    while (j < pts.length - 1 && at[j + 1] < d) j++;
    const a = pts[j],
      b = pts[(j + 1) % pts.length],
      t = (d - at[j]) / (at[j + 1] - at[j] || 1);
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  });
}
