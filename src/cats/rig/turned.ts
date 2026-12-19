/**
 * Her body seen from any side. From the side it is the drawing it always was. Turned, it is that
 * drawing cut into upright slices, each slice an ellipse across her, as wide as her body is there,
 * and her outline goes round all of them: from in front you see her chest, not a stick.
 */
import type { Pt } from "./pencil";

const { cos, sin, PI, min, max, hypot } = Math;

/** How tall she is at `x`, seen from the side: the top and the bottom of her outline there. */
export function column(edge: Pt[], x: number): [number, number] | undefined {
  let top = Infinity,
    low = -Infinity;
  for (let i = 0; i < edge.length; i++) {
    const p = edge[i],
      q = edge[(i + 1) % edge.length];
    if ((p[0] - x) * (q[0] - x) > 0) continue;
    const d = q[0] - p[0],
      y = d ? p[1] + ((q[1] - p[1]) * (x - p[0])) / d : min(p[1], q[1]),
      z = d ? y : max(p[1], q[1]);
    top = min(top, y);
    low = max(low, z);
  }
  return top < low ? [top, low] : undefined;
}

/** The smallest convex outline round some points. */
function convex(pts: Pt[]): Pt[] {
  const s = [...pts].sort((a, b) => a[0] - b[0] || a[1] - b[1]),
    cross = (o: Pt, a: Pt, b: Pt) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]),
    lower: Pt[] = [],
    upper: Pt[] = [];
  for (const p of s) {
    while (lower.length > 1 && cross(lower[lower.length - 2], lower[lower.length - 1], p) <= 0)
      lower.pop();
    lower.push(p);
  }
  for (let i = s.length - 1; i >= 0; i--) {
    const p = s[i];
    while (upper.length > 1 && cross(upper[upper.length - 2], upper[upper.length - 1], p) <= 0)
      upper.pop();
    upper.push(p);
  }
  return [...lower.slice(0, -1), ...upper.slice(0, -1)];
}

/** Evenly along an outline, `n` points. */
export function even(pts: Pt[], n: number): Pt[] {
  const at = [0];
  for (let i = 1; i <= pts.length; i++) {
    const a = pts[i - 1],
      b = pts[i % pts.length];
    at.push(at[i - 1] + hypot(b[0] - a[0], b[1] - a[1]));
  }
  const total = at[pts.length] || 1,
    out: Pt[] = [];
  let j = 0;
  for (let i = 0; i < n; i++) {
    const d = (i / n) * total;
    while (j < pts.length - 1 && at[j + 1] < d) j++;
    const a = pts[j],
      b = pts[(j + 1) % pts.length],
      f = (d - at[j]) / (at[j + 1] - at[j] || 1);
    out.push([a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f]);
  }
  return out;
}

/**
 * The outline of a body drawn from the side, turned. `wide(x, half)` is how far it reaches to
 * either side at `x`, where it is `half` tall. `f` and `s` are her view (see `Cat.view`).
 * `centre` is where its middle line is, for the fur on her front: the middle of every slice.
 */
export function turn(
  edge: Pt[],
  f: number,
  s: number,
  wide: (x: number, half: number) => number,
  count = 56,
): { edge: Pt[]; slices: { x: number; y: number; half: number; wide: number }[] } {
  let lo = Infinity,
    hi = -Infinity;
  for (const [x] of edge) {
    lo = min(lo, x);
    hi = max(hi, x);
  }
  const N = 36,
    slices: { x: number; y: number; half: number; wide: number }[] = [];
  for (let j = 0; j <= N; j++) {
    const x = lo + ((hi - lo) * (1 - cos((PI * j) / N))) / 2,
      c = column(edge, x);
    if (!c) continue;
    const half = (c[1] - c[0]) / 2;
    slices.push({ x, y: (c[0] + c[1]) / 2, half, wide: wide(x, half) });
  }
  const K = 14,
    rings = slices.map(({ x, y, half, wide: w }) =>
      Array.from({ length: K }, (_, k): Pt => {
        const a = (k / K) * 2 * PI;
        return [x * f - sin(a) * w * s, y - cos(a) * half];
      }),
    ),
    hulls = rings.slice(1).map((r, i) => {
      const h = convex([...rings[i], ...r]);
      let a = Infinity,
        b = -Infinity;
      for (const [x] of h) {
        a = min(a, x);
        b = max(b, x);
      }
      return { h, a, b };
    });
  let L = Infinity,
    R = -Infinity;
  for (const { a, b } of hulls) {
    L = min(L, a);
    R = max(R, b);
  }
  const M = 72,
    tops: Pt[] = [],
    lows: Pt[] = [];
  for (let j = 0; j <= M; j++) {
    const x = L + ((R - L) * (1 - cos((PI * j) / M))) / 2;
    let top = Infinity,
      low = -Infinity;
    for (const { h, a, b } of hulls) {
      if (x < a - 1e-9 || x > b + 1e-9) continue;
      for (let i = 0; i < h.length; i++) {
        const p = h[i],
          q = h[(i + 1) % h.length];
        if ((p[0] - x) * (q[0] - x) > 0) continue;
        const d = q[0] - p[0];
        if (!d) {
          top = min(top, p[1], q[1]);
          low = max(low, p[1], q[1]);
          continue;
        }
        const y = p[1] + ((q[1] - p[1]) * (x - p[0])) / d;
        top = min(top, y);
        low = max(low, y);
      }
    }
    if (top <= low) {
      tops.push([x, top]);
      lows.push([x, low]);
    }
  }
  return { edge: even([...tops, ...lows.reverse()], count), slices };
}
