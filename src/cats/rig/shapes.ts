/** Outlines: parts, limbs, and the space between two of them. */
import { poly, type Pt } from "./pencil";
import type { Skin } from "./skin";
import { mix } from "../motion";

const { PI, atan2, sin, cos, abs, hypot } = Math;

export const clamp01 = (v: number) => Math.max(0, Math.min(1, v));

export const rad = PI / 180;

/** Something with an outline, a way to colour it in, and the lines that go on top. */
export type Part = {
  path: Path2D;
  color: string;
  /** Markings, clipped to everything that grows together with this part, so the pattern runs on. */
  marks?(): void;
  /** What sits on top: paws and their toes. */
  paint?(): void;
  crease?(): void;
  edge?: Pt[];
  foot?: Path2D;
  /** Where a limb starts. On a bare belly the fur runs on across it. */
  belly?: Path2D;
  /** Everywhere but where it joins her. */
  root?: Path2D;
  /** Coordinates on her fur, for clothes to follow. */
  skin?: Skin;
  /** Drawn in one piece with the part before it: a thigh with its leg. */
  with?: boolean;
  /** How near you it is while she is turned, where it joins her: more is nearer, 0 is her middle. */
  depth?: number; /** Turned, where it is nearer you than she is: drawn over her there, and behind her everywhere else. */
  near?: Path2D;
  /** Already inside her outline: it gets no line of its own. */
  inside?: boolean;
  /** A tail wrapped round her while she is turned, in pieces: what is behind her, and what is on your side of her. */
  pieces?: { under: Part[]; over: Part[] };
};

/** Four joints with their thickness, and where the paw is and how it lies. */
export type Limb = {
  j: [x: number, y: number, r: number][];
  a: number;
  x: number;
  y: number;
  long: number;
  wide: number;
};

/** Something between two ways to hold a leg. */
export const meld = (a: () => Limb, b: () => Limb, t: number): Limb => {
  if (t < 0.02) return a();
  if (t > 0.98) return b();
  const A = a(),
    B = b(),
    m = (u: number, v: number) => mix(u, v, t);
  return {
    j: A.j.map((q, i) => [m(q[0], B.j[i][0]), m(q[1], B.j[i][1]), m(q[2], B.j[i][2])]),
    a: A.a + atan2(sin(B.a - A.a), cos(B.a - A.a)) * t,
    x: m(A.x, B.x),
    y: m(A.y, B.y),
    long: m(A.long, B.long),
    wide: m(A.wide, B.wide),
  };
};

/** A leg that goes under her: it gets shorter and thinner until there is nothing left of it. */
export const shrink = (l: Limb, t: number) => {
  if (t > 0) {
    for (const q of l.j) q[2] *= 1 - t * 0.9;
    l.long *= 1 - t * 0.9;
    l.wide *= 1 - t * 0.9;
  }
  return l;
};

/** All outlines run the same way round, otherwise overlapping parts would cut holes into each other. */
export const wound = (pts: Pt[]) => {
  let a = 0;
  pts.forEach(([x, y], i) => {
    const q = pts[(i + 1) % pts.length];
    a += x * q[1] - q[0] * y;
  });
  return a < 0 ? [...pts].reverse() : pts;
};

export const solid = (pts: Pt[]) => poly(wound(pts));

export const inside = ([x, y]: Pt, pts: Pt[]) => {
  let c = false;
  pts.forEach(([a, b], i) => {
    const [u, v] = pts[(i + 1) % pts.length];
    if (b > y !== v > y && x < ((u - a) * (y - b)) / (v - b) + a) c = !c;
  });
  return c;
};

export type Spot = {
  lon: number;
  lat: number;
  a: number;
  b: number;
  turn?: number;
};

/** Something between two outlines, seen from a point inside both. */
export function morph(a: Pt[], b: Pt[], t: number, [x, y]: Pt): Pt[] {
  const ray = (e: Pt[], c: number, s: number) => {
    let far = 0;
    for (let i = 0; i < e.length; i++) {
      const p = e[i],
        q = e[(i + 1) % e.length],
        ex = q[0] - p[0],
        ey = q[1] - p[1],
        d = c * ey - s * ex;
      if (abs(d) < 1e-6) continue;
      const u = ((p[0] - x) * ey - (p[1] - y) * ex) / d,
        v = ((p[0] - x) * s - (p[1] - y) * c) / d;
      if (v >= 0 && v <= 1 && u > far) far = u;
    }
    return far;
  };
  return Array.from({ length: 56 }, (_, i): Pt => {
    const g = (i / 56) * PI * 2,
      c = cos(g),
      s = sin(g),
      r = mix(ray(a, c, s), ray(b, c, s), t);
    return [x + c * r, y + s * r];
  });
}

/** Fur standing on end: soft tufts that all lean the same way. */
export function tufted(edge: Pt[], by: number, where: (x: number, y: number) => boolean): Pt[] {
  const out: Pt[] = [],
    gap = 6.5,
    o =
      edge.reduce((a, [x, y], i) => {
        const q = edge[(i + 1) % edge.length];
        return a + x * q[1] - q[0] * y;
      }, 0) > 0
        ? 1
        : -1;
  let left = 0,
    n = 0;
  edge.forEach((p, i) => {
    const q = edge[(i + 1) % edge.length],
      l = hypot(q[0] - p[0], q[1] - p[1]) || 1,
      tx = (q[0] - p[0]) / l,
      ty = (q[1] - p[1]) / l;
    if (!where(p[0], p[1])) {
      out.push(p);
      left = 0;
      return;
    }
    for (; left < l; left += gap) {
      const x = p[0] + tx * left,
        y = p[1] + ty * left,
        h = by * (n++ % 3 ? 1 : 1.5);
      out.push(
        [x, y],
        [x + tx * gap * 0.42 + ty * o * h * 0.8, y + ty * gap * 0.42 - tx * o * h * 0.8],
        [x + tx * gap * 0.82 + ty * o * h, y + ty * gap * 0.82 - tx * o * h],
      );
    }
    left -= l;
  });
  return out;
}
