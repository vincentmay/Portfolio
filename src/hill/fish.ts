/**
 * Fish seen from above, doodled in pencil: a dark minnow, a pale koi with blotches and a pale one
 * with a line of scales down her back. Each is drawn along her spine, afresh for every frame, so
 * the whole of her bends: into a turn, and in a wave that grows towards the tail while she swims.
 */
import type { Pencil, Pt } from "../cats/rig/pencil";
import { cut, ink, ring, stroke } from "./doodle";
import { cos, max, sin } from "./maths";

/** The water tilts away from you: how much shorter something pointing away looks. */
export const FLAT = 0.6;
/** How long a minnow, a koi and a pale one are without the tail, and half as wide, in drawing units. */
const SIZES = [
    [24, 2.7],
    [52, 7],
    [47, 6],
  ],
  /** How wide she is, from her nose to the root of her tail. */
  SHAPE = [0.35, 0.86, 1, 0.94, 0.74, 0.5, 0.32, 0.2],
  STEP = 0.13;

/** How she is swimming: which way her head points, how far her tail lags behind it, and her tail beat. */
export type Swim = { kind: number; a: number; bend: number; beat: number; amp: number };

export function swimming(k: Pencil, { kind, a, bend, beat, amp }: Swim, alpha: number, below: number) {
  const c = k.c,
    [long, wide] = SIZES[kind],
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
    tail = [fin(0, 1), fin(wide, -7.5), fin(wide * 0.2, -5.6), fin(-wide, -7.8)];
  k.fade = alpha;
  // her shadow on the bottom: one stroke with the side of the pencil
  c.translate(below * 0.3, below);
  stroke(k, SHAPE.map((_, i) => at(i, 0)), wide * 1.2, 0.13);
  c.translate(-below * 0.3, -below);
  if (!kind) ink(k, 0.9, tail, body);
  else {
    // see-through fins, folded back while she beats her tail and spread while she glides
    for (const s of [-1, 1])
      cut(
        k,
        [at(2, s * wide * 0.8), at(3, s * wide * (2.1 - amp * 0.6), -2 - amp * 4), at(3, s * wide * 0.8, -3)],
        0.6,
        0.9,
      );
    cut(k, tail, 0.92, 1);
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
  if (kind) ink(k, 1, ring(at(1, wide * 0.5), 0.8), ring(at(1, -wide * 0.5), 0.8));
}
