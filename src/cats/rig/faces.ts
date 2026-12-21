/**
 * What is on their faces, drawn as shapes: a few clean patches with ragged edges and a handful of
 * pencil strokes. Every shape is a round of places on her head, from photographs of the real one,
 * given as the angle to her left and up from where her eyes look.
 */
import type { Coat, Ink } from "./look";
import type { Pt } from "./pencil";
import { onDisc, out } from "./skull";
import { seeded } from "../../lib/random";

const { hypot, max, abs } = Math;

type Shape = {
  color: keyof Ink;
  /** Round it, as [lon, lat]. */
  at: Pt[];
  /** On the back of her head, not on her face. */
  back?: boolean;
  /** How ragged its edge is. */
  rag?: number;
};

/** A stripe: broad in the middle, and it runs out to a point at either end. */
const stripe = (color: keyof Ink, wide: number, ...line: Pt[]): Shape => {
  const n = line.length - 1,
    sides = [1, -1].map((s) =>
      line.map(([x, y], i): Pt => {
        const a = line[max(0, i - 1)],
          b = line[Math.min(n, i + 1)],
          l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
          w = (s * wide * Math.sin((Math.PI * (i + 0.35)) / (n + 0.7))) / l;
        return [x - (b[1] - a[1]) * w, y + (b[0] - a[0]) * w];
      }),
    );
  return { color, at: [...sides[0], ...sides[1].reverse()], rag: 0.35 };
};
const mirrored = (f: (s: number) => Shape[]) => [-1, 1].flatMap(f);

const FACES: Record<Coat, Shape[]> = {
  calico: [
    // white: her cheeks and throat, up over her muzzle, and to a ragged point between her eyes
    {
      color: "white",
      at: [
        [-104, -27], [-80, -29], [-58, -31], [-40, -28], [-26, -18], [-13, -6], [-10, 8], [-5, 14],
        [0, 9], [5, 15], [10, 8], [12, -8], [17, -18], [30, -27], [52, -30], [80, -28], [104, -24],
        [112, -60], [60, -80], [0, -86], [-60, -80], [-112, -60],
      ],
    },
    // ginger all round her right eye, running up into the black in licks
    {
      color: "warm",
      at: [
        [-11, 10], [-13, 27], [-20, 20], [-34, 30], [-46, 25], [-58, 26], [-70, 14], [-78, -4],
        [-76, -18], [-58, -28], [-40, -27], [-26, -18], [-13, -6],
      ],
    },
    { color: "glow", at: [[-10, 4], [-15, -8], [-26, -18], [-38, -21], [-46, -12], [-34, -16], [-20, -10]], rag: 0.3 },
    // a black patch on that cheek, and a streak from it up to her temple
    { color: "base", at: [[-84, -8], [-68, -7], [-56, -13], [-48, -22], [-57, -30], [-82, -30]] },
    stripe("base", 3.4, [-62, 18], [-66, 8], [-68, -4], [-66, -14]),
    stripe("base", 2, [-32, 31], [-37, 25], [-41, 20]),
    // ginger down the left half of her nose, to the tip
    { color: "warm", at: [[1, 4], [7, 6], [11, 0], [12, -9], [12, -17], [7, -25], [-2, -26], [-4, -14]], rag: 0.4 },
    // the smudge: beside her nose, a little on it, and down to her lip
    {
      color: "base",
      at: [[-6, -13], [-14, -12], [-22, -17], [-25, -25], [-21, -31], [-12, -32], [-4, -35.5], [-2, -31], [-4, -24]],
      rag: 0.4,
    },
    stripe("base", 2.4, [19, -46], [26, -43], [33, -38], [38, -33]), // and one at the corner of her mouth
    { color: "soft", at: [[-13, -57], [0, -54], [13, -57], [8, -65], [-8, -65]], rag: 0.3 },
    // from behind: black between her ears, ginger from there down with black running through it
    {
      color: "warm",
      back: true,
      at: [[84, -6], [104, 10], [122, 2], [138, 18], [158, 6], [178, 20], [200, 4], [222, 18], [240, 2], [258, 8], [276, -10], [270, -78], [180, -70], [90, -78]],
      rag: 1.8,
    },
    { ...stripe("base", 5, [150, 34], [154, 10], [150, -16], [158, -40]), back: true, rag: 1 },
    { ...stripe("base", 4, [196, 30], [202, 6], [198, -22]), back: true, rag: 1 },
    { ...stripe("base", 4.5, [240, 20], [236, -4], [242, -28]), back: true, rag: 1 },
    { color: "white", back: true, at: [[84, -27], [104, -25], [120, -34], [116, -60], [84, -80]] },
    { color: "white", back: true, at: [[276, -29], [260, -29], [248, -38], [254, -60], [276, -80]] },
  ],
  tabby: [
    // pale: over and under her eyes, and beside her nose
    ...mirrored((s): Shape[] => [
      { color: "soft", at: [[s * 7, 16], [s * 18, 27], [s * 34, 26], [s * 46, 14], [s * 30, 20], [s * 15, 12]], rag: 0.4 },
      { color: "soft", at: [[s * 8, -10], [s * 16, -18], [s * 34, -22], [s * 48, -14], [s * 46, -26], [s * 28, -32], [s * 10, -24]], rag: 0.5 },
    ]),
    // white: her lip, her chin and her throat
    {
      color: "white",
      at: [
        [-3, -27], [-12, -28], [-24, -33], [-33, -42], [-46, -50], [-60, -66], [0, -86], [60, -66], [46, -50],
        [33, -42], [24, -33], [12, -28], [3, -27],
      ],
      rag: 0.6,
    },
    { color: "warm", at: [[-48, -30], [-40, -36], [-44, -46], [-56, -44], [-60, -34]], rag: 0.6 }, // rust on her right cheek
    { color: "warm", at: [[-3.5, 14], [3.5, 14], [6, 0], [8.5, -14], [8, -25], [-8, -25], [-8.5, -14], [-6, 0]], rag: 0.35 },
    // her forehead: stripes that run together into a dark cap
    { color: "dark", at: [[-44, 58], [-34, 46], [-24, 54], [-12, 44], [-6, 52], [0, 40], [6, 52], [12, 44], [24, 54], [34, 46], [44, 58], [80, 72], [0, 89], [-80, 72]] },
    stripe("dark", 3, [0, 62], [0, 44], [0, 27]),
    ...mirrored((s): Shape[] => [
      stripe("dark", 3.2, [s * 16, 66], [s * 11, 44], [s * 9, 21]),
      stripe("dark", 3.4, [s * 40, 66], [s * 28, 46], [s * 22, 30]),
      // from the corner of her eye back over her cheek, twice
      stripe("dark", 4, [s * 43, 3], [s * 58, 2], [s * 74, -4], [s * 92, -8]),
      stripe("dark", 4, [s * 44, -17], [s * 58, -21], [s * 72, -29], [s * 88, -34]),
    ]),
    // from behind: the cap goes on down her nape
    { color: "dark", back: true, at: [[100, 84], [140, 62], [156, 40], [160, 0], [166, -50], [180, -80], [194, -50], [200, 0], [204, 40], [220, 62], [260, 84]] },
    ...mirrored((s): Shape[] => [
      { ...stripe("dark", 4, [180 + s * 88, -8], [180 + s * 66, -10], [180 + s * 46, -20]), back: true },
      { ...stripe("dark", 4, [180 + s * 90, -34], [180 + s * 68, -38], [180 + s * 50, -48]), back: true },
      { ...stripe("dark", 3.6, [180 + s * 40, 44], [180 + s * 44, 20], [180 + s * 34, -4]), back: true },
    ]),
    { color: "white", back: true, at: [[250, -14], [262, -14], [264, -34], [254, -40]] }, // one white tuft behind her right cheek, for no reason
  ],
};

const NOSE: Pt = [0.5, 0.62];

/** Paints her face, or the back of her head, on a square of `size` whose corner is at (x, y). */
export function paintHead(
  c: CanvasRenderingContext2D,
  coat: Coat,
  ink: Ink,
  back: boolean,
  [x, y, size]: number[],
  tone: (color: string, by: number) => string,
) {
  const r = seeded(back ? 61 : 60),
    /** Which way her fur lies: away from her nose, over her crown and down behind. */
    lies = ([u, v]: Pt): Pt => {
      const d: Pt = back ? [(u - 0.5) * 0.7, 0.5] : [u - NOSE[0], v - NOSE[1]],
        l = hypot(...d) || 1;
      return [d[0] / l, d[1] / l];
    },
    { base } = ink;
  c.save();
  c.translate(x, y);
  c.scale(size, size);
  c.beginPath();
  c.ellipse(0.5, 0.5, 0.5, 0.5, 0, 0, 7);
  c.clip();
  c.fillStyle = base;
  c.fillRect(0, 0, 1, 1);
  /** A few strokes of a slightly different pencil, the way her fur lies. */
  const strokes = (color: string, n: number) => {
    c.lineCap = "round";
    for (let i = 0; i < n; i++) {
      const p: Pt = [r(), r()],
        [a, b] = lies(p),
        l = 0.05 + r() * 0.05;
      c.strokeStyle = tone(color, r() < 0.5 ? 0.13 : -0.13);
      c.lineWidth = 0.007 + r() * 0.006;
      c.globalAlpha = 0.55;
      c.beginPath();
      c.moveTo(...p);
      c.lineTo(p[0] + a * l, p[1] + b * l);
      c.stroke();
      c.globalAlpha = 1;
    }
  };
  strokes(base, 70);
  for (const { color, at, rag = 1, back: behind = false } of FACES[coat]) {
    if (behind !== back) continue;
    const n = at.length,
      line: Pt[] = [];
    // round the corners, then pull every other point out the way the hair lies
    for (let i = 0; i < n; i++) {
      const [p, q, s, t] = [0, 1, 2, 3].map((k) => at[(i + k - 1 + n) % n]),
        steps = max(2, Math.round(hypot(s[0] - q[0], s[1] - q[1]) / 2.6));
      for (let k = 0; k < steps; k++) {
        const v = k / steps,
          go = (d: 0 | 1) =>
            0.5 *
            (2 * q[d] +
              (s[d] - p[d]) * v +
              (2 * p[d] - 5 * q[d] + 4 * s[d] - t[d]) * v * v +
              (3 * q[d] - p[d] - 3 * s[d] + t[d]) * v ** 3);
        line.push(onDisc(out(go(0), go(1)), back));
      }
    }
    const path = new Path2D();
    line.forEach((p, i) => {
      const a = line[(i + line.length - 1) % line.length],
        b = line[(i + 1) % line.length],
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        f = lies(p),
        k = i % 2 ? abs((f[0] * (b[1] - a[1]) - f[1] * (b[0] - a[0])) / l) * rag * (0.02 + r() * 0.026) : 0;
      path.lineTo(p[0] + f[0] * k, p[1] + f[1] * k);
    });
    path.closePath();
    c.fillStyle = ink[color];
    c.fill(path);
    c.save();
    c.clip(path);
    strokes(ink[color], color === "white" ? 26 : 60);
    c.restore();
  }
  c.restore();
}
