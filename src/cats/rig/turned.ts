/**
 * Her body seen from any side. From the side it is the drawing it always was. Turned, it is that
 * drawing cut into upright slices, each slice an ellipse across her, as wide as her body is there,
 * and her outline goes round all of them: from in front you see her chest, not a stick.
 */
import type { Pt } from "./pencil";

const { cos, PI, min, max, hypot, abs, sqrt } = Math;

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
 * The outline of a body drawn from the side, turned. `wide(x, half)` is how far it reaches to
 * either side at `x`, where it is `half` tall. `f` and `s` are her view (see `Cat.view`).
 */
export function turn(edge: Pt[], f: number, s: number, wide: (x: number, half: number) => number) {
  const xs = edge.map((q) => q[0]),
    rings: [x: number, y: number, half: number, wide: number][] = [];
  for (const x of across(min(...xs), max(...xs), 36)) {
    const c = column(edge, x);
    if (c) {
      const half = (c[1] - c[0]) / 2;
      rings.push([x * f, (c[0] + c[1]) / 2, half, abs(wide(x, half) * s)]);
    }
  }
  const tops: Pt[] = [],
    lows: Pt[] = [];
  for (const X of across(
    min(...rings.map((r) => r[0] - r[3])),
    max(...rings.map((r) => r[0] + r[3])),
    72,
  )) {
    let top = Infinity,
      low = -Infinity;
    const take = (y: number, h: number) => {
      top = min(top, y - h);
      low = max(low, y + h);
    };
    rings.forEach((r, i) => {
      const d = (X - r[0]) / r[3],
        q = rings[i + 1];
      if (abs(d) <= 1) take(r[1], r[2] * sqrt(1 - d * d)); // across her
      if (q && q[0] !== r[0] && (r[0] - X) * (q[0] - X) <= 0) {
        const u = (X - r[0]) / (q[0] - r[0]);
        take(r[1] + (q[1] - r[1]) * u, r[2] + (q[2] - r[2]) * u);
      } // and along her, between two slices
    });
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
