/** Hand-built letterforms as strokes on a unit grid, inked like cut wood. */
import { seeded } from "../lib/random";
import type { Pt } from "./pencil";

const arc = (
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  from: number,
  to: number,
  n = 12,
): Pt[] =>
  Array.from({ length: n + 1 }, (_, i) => {
    const a = ((from + ((to - from) * i) / n) * Math.PI) / 180;
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry];
  });
export const glyphs: Record<string, { w: number; s: Pt[][] }> = {
  A: {
    w: 0.84,
    s: [
      [
        [0, 1],
        [0.42, 0],
        [0.84, 1],
      ],
      [
        [0.15, 0.66],
        [0.69, 0.66],
      ],
    ],
  },
  B: {
    w: 0.62,
    s: [
      [
        [0.04, 0],
        [0.04, 1],
      ],
      [[0.04, 0.02], [0.34, 0.02], ...arc(0.34, 0.25, 0.22, 0.23, -90, 90, 8), [0.04, 0.48]],
      [[0.34, 0.48], ...arc(0.34, 0.73, 0.28, 0.25, -90, 90, 8), [0.04, 0.98]],
    ],
  },
  C: { w: 0.74, s: [arc(0.42, 0.5, 0.4, 0.5, -42, -318, 18)] },
  D: {
    w: 0.7,
    s: [
      [
        [0.04, 0],
        [0.04, 1],
      ],
      [[0.04, 0.02], [0.24, 0.02], ...arc(0.24, 0.5, 0.44, 0.48, -90, 90, 14), [0.04, 0.98]],
    ],
  },
  E: {
    w: 0.56,
    s: [
      [
        [0.56, 0.02],
        [0.04, 0.02],
        [0.04, 0.98],
        [0.56, 0.98],
      ],
      [
        [0.04, 0.5],
        [0.48, 0.5],
      ],
    ],
  },
  F: {
    w: 0.54,
    s: [
      [
        [0.54, 0.02],
        [0.04, 0.02],
        [0.04, 1],
      ],
      [
        [0.04, 0.5],
        [0.46, 0.5],
      ],
    ],
  },
  G: {
    w: 0.78,
    s: [
      [...arc(0.42, 0.5, 0.4, 0.5, -45, -355, 20)],
      [
        [0.46, 0.54],
        [0.82, 0.54],
      ],
    ],
  },
  H: {
    w: 0.68,
    s: [
      [
        [0.04, 0],
        [0.04, 1],
      ],
      [
        [0.66, 0],
        [0.66, 1],
      ],
      [
        [0.04, 0.5],
        [0.66, 0.5],
      ],
    ],
  },
  I: {
    w: 0.12,
    s: [
      [
        [0.06, 0],
        [0.06, 1],
      ],
    ],
  },
  K: {
    w: 0.64,
    s: [
      [
        [0.04, 0],
        [0.04, 1],
      ],
      [
        [0.62, 0],
        [0.18, 0.5],
        [0.66, 1],
      ],
    ],
  },
  L: {
    w: 0.5,
    s: [
      [
        [0.04, 0],
        [0.04, 0.98],
        [0.52, 0.98],
      ],
    ],
  },
  M: {
    w: 0.92,
    s: [
      [
        [0.02, 1],
        [0.1, 0],
        [0.46, 0.72],
        [0.82, 0],
        [0.9, 1],
      ],
    ],
  },
  N: {
    w: 0.7,
    s: [
      [
        [0.04, 1],
        [0.04, 0],
        [0.66, 1],
        [0.66, 0],
      ],
    ],
  },
  O: { w: 0.84, s: [arc(0.42, 0.5, 0.4, 0.5, -90, 275, 24)] },
  P: {
    w: 0.6,
    s: [
      [
        [0.04, 0],
        [0.04, 1],
      ],
      [[0.04, 0.02], [0.34, 0.02], ...arc(0.34, 0.29, 0.26, 0.27, -90, 90, 10), [0.04, 0.56]],
    ],
  },
  R: {
    w: 0.64,
    s: [
      [
        [0.04, 0],
        [0.04, 1],
      ],
      [[0.04, 0.02], [0.34, 0.02], ...arc(0.34, 0.28, 0.25, 0.26, -90, 90, 10), [0.04, 0.54]],
      [
        [0.3, 0.54],
        [0.64, 1],
      ],
    ],
  },
  S: {
    w: 0.6,
    s: [
      [
        ...arc(0.31, 0.26, 0.26, 0.25, -35, -230, 12),
        [0.36, 0.49],
        ...arc(0.3, 0.74, 0.29, 0.25, -50, 145, 12),
      ],
    ],
  },
  T: {
    w: 0.74,
    s: [
      [
        [0, 0.02],
        [0.74, 0.02],
      ],
      [
        [0.37, 0.02],
        [0.37, 1],
      ],
    ],
  },
  U: {
    w: 0.68,
    s: [[[0.04, 0], [0.04, 0.62], ...arc(0.35, 0.66, 0.31, 0.33, 180, 0, 12), [0.66, 0]]],
  },
  V: {
    w: 0.82,
    s: [
      [
        [0, 0],
        [0.41, 1],
        [0.82, 0],
      ],
    ],
  },
  W: {
    w: 1.16,
    s: [
      [
        [0, 0],
        [0.28, 1],
        [0.58, 0.2],
        [0.88, 1],
        [1.16, 0],
      ],
    ],
  },
  Y: {
    w: 0.78,
    s: [
      [
        [0, 0],
        [0.39, 0.54],
        [0.39, 1],
      ],
      [
        [0.78, 0],
        [0.39, 0.54],
      ],
    ],
  },
  X: {
    w: 0.76,
    s: [
      [
        [0, 0],
        [0.76, 1],
      ],
      [
        [0.76, 0],
        [0, 1],
      ],
    ],
  },
  Z: {
    w: 0.66,
    s: [
      [
        [0.02, 0.02],
        [0.64, 0.02],
        [0.02, 0.98],
        [0.66, 0.98],
      ],
    ],
  },
  J: { w: 0.5, s: [[[0.46, 0], [0.46, 0.66], ...arc(0.25, 0.7, 0.21, 0.28, 0, 160, 8)]] },
  "'": {
    w: 0.08,
    s: [
      [
        [0.06, 0],
        [0.02, 0.22],
      ],
    ],
  },
  "@": {
    w: 0.98,
    s: [
      [...arc(0.49, 0.52, 0.2, 0.22, -10, -350, 12)],
      [[0.7, 0.3], [0.69, 0.66], [0.8, 0.74], ...arc(0.5, 0.52, 0.46, 0.5, 18, -285, 20)],
    ],
  },
  "-": {
    w: 0.36,
    s: [
      [
        [0.02, 0.56],
        [0.34, 0.54],
      ],
    ],
  },
  ".": {
    w: 0.12,
    s: [
      [
        [0.05, 0.87],
        [0.08, 1],
      ],
    ],
  },
};

/** One woody stroke: uneven width, a blunt end, a slight bend. */
export function limb(
  points: Pt[],
  w0: number,
  w1: number,
  rand: () => number,
  rough = 0.2,
  step = 7,
  full = false,
) {
  const path: { x: number; y: number; s: number }[] = [];
  let total = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const [a, b] = [points[i], points[i + 1]],
      len = Math.hypot(b[0] - a[0], b[1] - a[1]),
      n = Math.max(1, Math.round(len / step));
    for (let k = i ? 1 : 0; k <= n; k++)
      path.push({
        x: a[0] + ((b[0] - a[0]) * k) / n,
        y: a[1] + ((b[1] - a[1]) * k) / n,
        s: total + (len * k) / n,
      });
    total += len;
  }
  const left: Pt[] = [],
    right: Pt[] = [];
  path.forEach((p, i) => {
    const a = path[Math.max(0, i - 1)],
      b = path[Math.min(path.length - 1, i + 1)],
      l = Math.hypot(b.x - a.x, b.y - a.y) || 1,
      nx = -(b.y - a.y) / l,
      ny = (b.x - a.x) / l;
    const w = (w0 + (w1 - w0) * (p.s / total)) / 2,
      end = !full && (i === 0 || i === path.length - 1) ? 0.72 : 1;
    const u = w * end * (1 + (rand() - 0.5) * rough * 2),
      v = w * end * (1 + (rand() - 0.5) * rough * 2);
    left.push([p.x + nx * u, p.y + ny * u]);
    right.unshift([p.x - nx * v, p.y - ny * v]);
  });
  return (
    "M" + [...left, ...right].map((p) => `${p[0].toFixed(1)} ${p[1].toFixed(1)}`).join("L") + "Z"
  );
}

/** One drawn letter: where it sits in the word, and its outline. */
type Glyph = { char: string; x: number; w: number; d: string };
/**
 * A word as woody strokes. A letter is as few strokes as it takes, and corners are drawn in one
 * go, so the parts of a letter belong together. `glyphs` keeps every letter on its own.
 */
export function lettering(
  text: string,
  h: number,
  weight = 0.13,
  seed = 4,
  rough = 0.2,
  gap = 0.2,
) {
  const rand = seeded(seed);
  let x = weight * h * 0.6,
    d = "";
  const boxes: Glyph[] = [];
  for (const char of text.toUpperCase()) {
    const g = glyphs[char];
    if (!g) {
      x += h * 0.46;
      continue;
    }
    const lean = (rand() - 0.5) * 0.05,
      lift = (rand() - 0.5) * 0.05 * h;
    let own = "";
    for (const s of g.s)
      own += limb(
        s.map(([a, b]) => [x + (a + (0.5 - b) * lean) * h, b * h + lift + weight * h * 0.5]),
        weight * h * (1.1 + rand() * 0.15),
        weight * h * (0.86 + rand() * 0.14),
        rand,
        rough,
        Math.max(4, h * 0.07),
        true,
      );
    d += own;
    boxes.push({ char, x, w: g.w * h, d: own });
    x += (g.w + gap) * h;
  }
  const width = x - gap * h + weight * h * 0.6,
    height = h * (1 + weight);
  return { d, width, height, boxes };
}
