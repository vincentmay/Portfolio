/**
 * Fish seen from above, doodled in pencil: a dark minnow, a pale koi with blotches, a pale one with
 * a line of scales down her back, and an old one with a dark back and long fins. Each is drawn along her spine, afresh for every frame, so
 * the whole of her bends: into a turn, and in a wave that grows towards the tail while she swims.
 */
import type { Pencil, Pt } from "../../drawing/pencil";
import { PAPER } from "../../drawing/colours";
import { cut, eye, ink, ring, stroke } from "./doodle";

const { cos, max, sin } = Math;

/** The water tilts away from you: how much shorter something pointing away looks. */
export const FLAT = 0.6;
/** How long each of them is without the tail and half as wide, in drawing units, and how long her fins are. */
const SIZES = [
    [24, 2.7, 1],
    [52, 7, 1],
    [47, 6, 1],
    [61, 7.8, 1.5],
  ],
  /** How wide she is, from her nose to the root of her tail. */
  SHAPE = [0.35, 0.86, 1, 0.94, 0.74, 0.5, 0.32, 0.2],
  STEP = 0.13;

/** How she is swimming: which way her head points, how far her tail lags behind it, and her tail beat. */
export type Swim = {
  kind: number;
  a: number;
  bend: number;
  beat: number;
  amp: number;
  /** For how much longer she has her mouth open at the surface. */
  nip: number;
};

export function swimming(k: Pencil, { kind, a, bend, beat, amp, nip }: Swim, alpha: number, below: number) {
  const c = k.c,
    [long, wide, fins] = SIZES[kind],
    // her shoulders stay on course, the tail swings
    turn = (u: number) => {
      const t = max(0, u - 0.24) / 0.76;
      return a - bend * (1.25 * t - 0.12) + amp * (0.62 * t * sin(beat - 3.4 * t) - 0.07 * sin(beat + 0.6));
    },
    spine: [x: number, y: number, cos: number, sin: number][] = [];
  let x = 0,
    y = 0;
  SHAPE.forEach((_, i) => {
    const u = i * STEP,
      t = turn(u - STEP / 2),
      l = i && STEP * long;
    x -= cos(t) * l;
    y -= sin(t) * l;
    const b = turn(u);
    spine.push([x, y, cos(b), sin(b)]);
  });
  const [ox, oy] = spine[3],
    /** A point beside her spine, `s` to the side and `f` ahead, as it looks on the paper. */
    at = (i: number, s: number, f = 0): Pt => {
      const [u, v, cx, cy] = spine[i];
      return [u - ox - cy * s + cx * f, (v - oy + cy * f) * FLAT + cx * s * 0.85];
    },
    side = (s: number) => SHAPE.map((w, i) => at(i, w * wide * s)),
    body = [...side(1), ...side(-1).reverse()],
    // the tail comes after everything else
    whip = amp * 0.5 * sin(beat - 4.3) - bend * 0.35,
    fin = (s: number, f: number): Pt => at(7, s * cos(whip) + f * sin(whip), f * cos(whip) - s * sin(whip)),
    tail = [fin(0, 1), fin(wide * fins, -7.5 * fins), fin(wide * 0.2, -5.6), fin(-wide * fins, -7.8 * fins)];
  k.fade = alpha;
  // her shadow on the bottom: one stroke with the side of the pencil
  c.translate(below * 0.3, below);
  stroke(k, [0, 2, 4, 6, 7].map((i) => at(i, 0)), wide * 1.2, 0.13);
  c.translate(-below * 0.3, -below);
  if (!kind) {
    ink(k, 0.9, tail, body);
    for (const s of [-1, 1]) eye(k, at(1, s * wide * 0.55), 0.9);
  } else {
    // see-through fins, folded back while she beats her tail and spread while she glides
    for (const s of [-1, 1])
      cut(
        k,
        [
          at(2, s * wide * 0.8),
          at(3, s * wide * (1.1 + (1 - amp * 0.6) * fins), (-2 - amp * 4) * fins),
          at(3, s * wide * 0.8, -3),
        ],
        0.6,
        0.9,
      );
    cut(k, tail, 0.92, 1);
    // rays
    for (const s of [-0.45, 0.4]) stroke(k, [fin(0, 0), fin(wide * s * fins, -6 * fins)], 0.7, 0.45);
    cut(k, body, 0.9, 1.4);
  }
  if (kind === 1)
    // a cap, a saddle and one before the tail
    ink(
      k,
      0.78,
      ...[
        [1, 0.4, 5.6, 4.6],
        [3, 2.3, 7.6, 4.6],
        [5, -1.1, 6, 3.6],
      ].map(([i, s, l, w]) => [at(i, s, l), at(i, s + w, l * 0.4), at(i, s + w * 0.3, -l), at(i, s - w, -l * 0.3)]),
    );
  if (kind === 2)
    for (let i = 1; i < 7; i++) stroke(k, [at(i, 1.6, -1), at(i, 0, 1.2), at(i, -1.6, -1)], 0.9, 0.75);
  if (kind === 3) {
    // dark all along her back, with a pale line down the middle of it
    const back = [2, 3, 4, 5, 6];
    ink(k, 0.8, [
      at(1, 0, -1),
      ...back.map((i) => at(i, SHAPE[i] * wide * 0.66)),
      ...back.map((i) => at(i, SHAPE[i] * wide * -0.66)).reverse(),
    ]);
    k.line(back.map((i) => at(i, 0)), 1, PAPER, { passes: 1, wobble: 0.3, alpha: 0.7 });
  }
  if (kind) ink(k, 1, ring(at(1, wide * 0.5), 0.8), ring(at(1, -wide * 0.5), 0.8));
  // a round mouth for whatever is floating there
  if (kind && nip > 0) cut(k, ring(at(0, 0, 1.4), 1.7), 1, 0.9);
}
