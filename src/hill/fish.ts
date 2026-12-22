/**
 * Fish seen from above, doodled in pencil: a dark minnow, a pale koi with blotches and a pale one
 * with a line of scales down her back. Each is drawn along her spine, afresh for every frame, so
 * the whole of her bends: into a turn, and in a wave that grows towards the tail while she swims.
 */
import { poly, type Pencil, type Pt } from "../cats/rig/pencil";
import { LEAD, PAPER } from "./birds";

export const MINNOW = 0,
  KOI = 1,
  PALE = 2,
  /** The water tilts away from you: how much shorter something pointing away looks. */
  FLAT = 0.6,
  /** How long each kind is without the tail, and half as wide, in drawing units. */
  LENGTH = [24, 52, 47],
  GIRTH = [2.7, 7, 6];
const { sin, cos, max } = Math;
/** Nose to tail: where along her, and how wide she is there. */
const SHAPE = [
  [0, 0.22],
  [0.05, 0.6],
  [0.16, 0.94],
  [0.32, 1],
  [0.48, 0.88],
  [0.64, 0.62],
  [0.8, 0.34],
  [0.94, 0.2],
];

/** How she is swimming: which way her head points, how far her tail lags behind it, and her tail beat. */
export type Swim = { kind: number; a: number; bend: number; beat: number; amp: number };

export function swimming(k: Pencil, { kind, a, bend, beat, amp }: Swim, alpha: number, below: number) {
  const c = k.c,
    long = LENGTH[kind],
    wide = GIRTH[kind],
    dark = kind === MINNOW,
    // her shoulders stay on course, the tail swings
    turn = (u: number) => {
      const t = max(0, u - 0.24) / 0.76;
      return a - bend * (1.25 * t - 0.12) + amp * (0.62 * t * sin(beat - 3.4 * t) - 0.07 * sin(beat + 0.6));
    },
    spine: [x: number, y: number, a: number][] = [];
  let x = 0,
    y = 0,
    was = 0;
  for (const [u] of SHAPE) {
    const t = turn((u + was) / 2),
      l = (u - was) * long;
    x -= cos(t) * l;
    y -= sin(t) * l;
    spine.push([x, y, turn(u)]);
    was = u;
  }
  const [ox, oy] = spine[3],
    /** A point beside her spine, `s` to the side and `f` ahead, as it looks on the paper. */
    at = (i: number, s: number, f = 0): Pt => {
      const [px, py, t] = spine[i];
      return [px - ox - sin(t) * s + cos(t) * f, (py - oy + sin(t) * f) * FLAT + cos(t) * s * 0.85];
    },
    side = (s: number) => SHAPE.map(([, w], i) => at(i, w * wide * s)),
    body = [...side(1), ...side(-1).reverse()],
    // the tail comes after everything else
    whip = amp * 0.5 * sin(beat - 4.3) - bend * 0.35,
    fin = (s: number, f: number): Pt => at(7, s * cos(whip) + f * sin(whip), f * cos(whip) - s * sin(whip)),
    big = dark ? 1 : 1.35,
    tail = [fin(0.5, 0.5), fin(wide * 0.95, -5.5 * big), fin(wide * 0.2, -4.2 * big), fin(-wide * 0.95, -5.8 * big), fin(-0.5, 0.5)],
    fill = (pts: Pt[], strength: number, color = LEAD) => {
      c.globalAlpha = alpha * strength;
      c.fillStyle = color;
      c.fill(poly(pts));
    },
    line = (pts: Pt[], w: number, strength = 0.92, closed = true) =>
      k.line(pts, w, LEAD, { closed, passes: 1, wobble: 0.35, alpha: strength });
  k.fade = alpha;
  // her shadow on the bottom, a smudge
  c.translate(below * 0.25, below);
  fill(body, 0.13);
  c.translate(-below * 0.25, -below);
  if (!dark)
    // see-through fins, folded back while she beats her tail and spread while she glides
    for (const s of [-1, 1]) {
      const f = [at(2, s * wide * 0.8), at(3, s * wide * (2.1 - amp * 0.6), -2 - amp * 4), at(3, s * wide * 0.8, -3)];
      fill(f, 0.8, PAPER);
      line(f, 0.9, 0.6);
    }
  fill(tail, dark ? 0.6 : 0.9, dark ? LEAD : PAPER);
  line(tail, dark ? 0.7 : 1);
  if (!dark) line([fin(0, 0), fin(wide * 0.3, -4 * big)], 0.7, 0.5, false);
  fill(body, dark ? 0.86 : 1, dark ? LEAD : PAPER);
  if (kind === KOI)
    for (const [i, from, to] of [
      [0, -0.9, 0.95],
      [2, -0.95, 0.35],
      [4, -0.3, 0.95],
    ]) {
      const w = (j: number, s: number) => at(j, SHAPE[j][1] * wide * s);
      const patch = [w(i, from * 0.7), w(i + 1, from), w(i + 2, from * 0.6), w(i + 2, to * 0.4), w(i + 1, to), w(i, to * 0.6)];
      fill(patch, 0.78);
      line(patch, 0.8, 0.6);
    }
  if (kind === PALE)
    for (let i = 1; i < 7; i++) line([at(i, 1.6, -1), at(i, 0, 1.2), at(i, -1.6, -1)], 0.9, 0.75, false);
  line(body, dark ? 0.8 : 1.4);
  c.fillStyle = dark ? PAPER : LEAD;
  c.globalAlpha = alpha;
  for (const s of [-1, 1]) {
    const [ex, ey] = at(1, s * wide * 0.5);
    c.beginPath();
    c.arc(ex, ey, dark ? 0.6 : 1, 0, 7);
    c.fill();
  }
}
