/**
 * Fishy in the round: two layers of blue felt with a little wool between them, and a foil bow tied
 * round his middle. He has no bones. He bends away from whatever leans on him, is thin where he is
 * squeezed, and hangs down on either side of whatever holds him. His own units are hundredths of
 * him, as in fishy.ts.
 */
import { BLUE, FISH, GOLD, GREEN, soft } from "./fishy";
import { festive } from "./outfit";
import type { Pt } from "../../drawing/pencil";
import { felt } from "./patches";
import { add, type Clay, cross, type Patch, sub, unit, type V3 } from "./solid";

const { PI, sin, cos, exp } = Math;

/** From the end of his tail to his nose: how high, how low and how thick he is. */
const GIRTH = [
  [-54, 20, 23, 0.4],
  [-52.5, 26, 29, 1.2],
  [-49, 28, 31, 2],
  [-45, 26, 29, 2.6],
  [-40, 22, 24.5, 3],
  [-33, 16, 18.5, 4],
  [-26, 12.5, 14, 6],
  [-17, 17.5, 18.5, 9],
  [-8, 23, 24, 11],
  [2, 26, 27, 12],
  [12, 27, 28, 12.5],
  [22, 26, 27, 12],
  [32, 23, 24, 11],
  [41, 18, 19.5, 9],
  [47.5, 12, 14, 7],
  [52, 6.5, 8.5, 4],
  [54.5, 0.3, 2, 0.3],
];
const AROUND = 18;
/** The end of his tail is cut in a curve. */
const notch = (x: number, y: number) => x + (x < -33 ? 10 * ((-33 - x) / 21) * (1 - ((y - 1) / 29) ** 2) : 0);

const ring = (x: number, y: number, R: number) =>
  Array.from({ length: 12 }, (_, i): Pt => [x + cos((i / 6) * PI) * R, y + sin((i / 6) * PI) * R]);

/** What is on him, and where on his sheet its colour is. Foil: what sticks up behind him, what sticks out below, and the two halves of the bow on either side. A button eye, its pupil and the light in it. */
const enum Is {
  Green,
  Gold,
  Paper,
  Lead,
}
type Bit = { edge: Pt[]; from: Pt; is: Is; side?: boolean; off?: number; line?: number };
const BITS: Bit[] = [
  { is: Is.Green, from: [2, -22], edge: [[-10, -15], [-18, -42], [-6, -35], [2, -47], [9, -35], [21, -40], [15, -15]] },
  { is: Is.Gold, from: [2, 22], edge: [[-10, 15], [-16, 42], [-4, 36], [4, 48], [11, 35], [21, 40], [15, 15]] },
  { is: Is.Green, from: [1, -11], side: true, edge: [[1, -1], [-20, -11], [-13, -17], [-9, -26], [2, -19], [12, -25], [19, -8]] },
  { is: Is.Gold, from: [1, 11], side: true, edge: [[1, 1], [-20, 8], [-14, 21], [-3, 19], [5, 27], [10, 18], [19, 9]] },
  { is: Is.Paper, from: [35, -6], side: true, edge: ring(35, -6, 8.6), off: -1.2, line: 0.7 },
  { is: Is.Lead, from: [36, -5.6], side: true, edge: ring(36, -5.6, 5), off: 0, line: 0 },
  { is: Is.Paper, from: [34, -8], side: true, edge: ring(34, -8, 1.9), off: 1.2, line: 0 },
];
/** What is left of a seam. */
const THREADS: [Pt, Pt][] = [
  [[-52, -26], [-64, -40]],
  [[-51, 29], [-60, 43]],
];

const BODY: Patch = [felt[0], felt[1], felt[2] * 0.8, felt[3]];
/** Along it is from the middle outwards, across it is all the way round. */
const cell = (is: Is): Patch => [felt[0] + felt[2] * (0.81 + is * 0.05), felt[1], felt[2] * 0.03, felt[3]];

type Felt = {
  at: V3;
  /** Towards his nose, and up out of his back. */
  along: V3;
  up: V3;
  droop?: number;
  bend?: number;
  press?: number;
  time?: number;
  floor?: number;
};

export function plush(
  clay: Clay,
  { at, along, up, droop = 0, bend = 0, press = 0, time = 0, floor = Infinity }: Felt,
) {
  const s = FISH / 100,
    out = cross(up, along),
    flap = sin(time * 4) * 6 * droop,
    /** A place on him: along him, down him, and out of the side of him. */
    put = (x: number, y: number, z = 0): V3 => {
      const [a, b] = soft([x, y], bend, press),
        sag = (a * a * 0.0085 + (a < -25 ? flap : 0)) * droop,
        q = add(add(add(at, along, a * (1 - 0.1 * droop) * s), up, -(b + sag) * s), out, z * s);
      return q[1] > floor ? [q[0], floor, q[2]] : q;
    },
    row = AROUND + 1;
  clay.sheet(
    GIRTH.length,
    row,
    (i, j) => {
      const [x, top, low, thick] = GIRTH[i],
        a = (j / AROUND) * 2 * PI,
        y = -cos(a) * (cos(a) > 0 ? top : low);
      return put(notch(x, y), y, sin(a) * thick * (1 + press * 0.5 * exp(-((x / 17) ** 2))));
    },
    (i, j) => [BODY[0] + BODY[2] * ((GIRTH[i][0] + 54) / 109), BODY[1] + BODY[3] * (j / AROUND)],
    out,
    { patch: BODY, id: 31 },
    { loop: true, pole: unit(sub(put(-54, 0), put(-30, 0))) },
  );
  for (const [n, { edge, from, is, side, off = 0, line = 0.85 }] of BITS.entries()) {
    const on = cell(is);
    for (const w of side ? [-1, 1] : [0]) {
      // a lens: its middle stands out on either side, and its rim is the edge you see
      const rim = [...edge, edge[0]],
        z = (y: number) => w * (12.4 + off - (y / 27) ** 2 * 6 + press * 4);
      clay.sheet(
        3,
        rim.length,
        (i, j) =>
          i === 1
            ? put(rim[j][0], rim[j][1], z(rim[j][1]))
            : put(from[0], from[1], z(from[1]) + (1 - i) * 1.8),
        (i, j) => [on[0] + on[2] * (i === 1 ? 1 : 0), on[1] + on[3] * (j / (rim.length - 1))],
        out,
        { patch: on, id: 32 + n * 3 + w, line },
        { loop: true, pole: out },
      );
    }
  }
  festive?.capFishy(clay, put, out, s, cell(Is.Green), cell(Is.Gold));
  for (const [n, [a, b]] of THREADS.entries()) {
    const A = put(...a),
      B = put(...b),
      d = unit(sub(B, A));
    clay.ball(add(A, sub(B, A), 0.5), d, cross(d, out), out, [2.6, 0.05, 0.05], 5, 6, {
      patch: BODY,
      id: 60 + n,
      line: 0.42,
    });
  }
}

/** What he is made of, painted once: blue felt with the nap gone pale in places, a button eye on either side, and pleated foil. */
export function paintFelt(
  c: CanvasRenderingContext2D,
  [x, y, w, h]: number[],
  r: () => number,
  lead: string,
  paper: string,
) {
  const W = w * 0.8,
    line = (a: Pt, b: Pt, wide: number, color: string, alpha: number) => {
      c.globalAlpha = alpha;
      c.lineWidth = wide;
      c.strokeStyle = color;
      c.beginPath();
      c.moveTo(...a);
      c.lineTo(...b);
      c.stroke();
      c.globalAlpha = 1;
    };
  c.save();
  c.beginPath();
  c.rect(x, y, w, h);
  c.clip();
  c.lineCap = c.lineJoin = "round";
  c.fillStyle = BLUE;
  c.fillRect(x, y, W, h);
  for (let i = 0; i < 90; i++) {
    const u = x + r() * W,
      v = y + r() * h;
    line([u, v], [u + 1.6, v - 2.6], 0.6, "#2f6a9a", 0.3);
  }
  for (let i = 0; i < 26; i++) {
    const u = x + r() * W,
      v = y + r() * h;
    line([u, v], [u + r() * 1.4 - 0.7, v - 0.9], 0.3, "#c9ddec", 0.5);
  }
  for (const [is, color] of [GREEN, GOLD, paper, lead].entries()) {
    const X = x + w * (0.8 + is * 0.05),
      wide = w * 0.05;
    c.fillStyle = color;
    c.fillRect(X, y, wide, h);
    // pleats run out from the knot
    if (is < 2)
      for (let i = 0; i < 13; i++) {
        const v = y + ((i + 0.5) / 13) * h;
        line([X + wide * 0.3, v], [X + wide, v + 0.3], 0.55, i % 2 ? lead : is ? "#fbe9ae" : "#8fd3a5", i % 2 ? 0.45 : 0.7);
      }
  }
  for (const side of [-1, 1]) {
    /** A place on his side, on the sheet. */
    const on = ([a, b]: Pt): Pt => {
        let i = 1;
        while (i < GIRTH.length - 1 && GIRTH[i][0] < a) i++;
        const [f, g] = [GIRTH[i - 1], GIRTH[i]],
          e = b < 0 ? 1 : 2,
          high = f[e] + ((g[e] - f[e]) * (a - f[0])) / (g[0] - f[0]),
          q = Math.acos(Math.max(-1, Math.min(1, -b / high))) / (2 * PI);
        return [x + W * ((a + 54) / 109), y + h * (side > 0 ? q : 1 - q)];
      },
      shape = (pts: Pt[]) => {
        c.beginPath();
        for (const p of pts) c.lineTo(...on(p));
        c.closePath();
        c.fillStyle = c.strokeStyle = paper;
        c.lineWidth = 1.6;
        c.fill();
        c.stroke();
      };
    // paper round the bow, as if he had been cut out and stuck on
    for (const b of BITS) if (b.side && b.is < 2) shape(b.edge);
    line(on([49, 9]), on([44, 9]), 0.8, lead, 1);
    line(on([44, 9]), on([41, 4]), 0.8, lead, 1);
  }
  c.restore();
}
