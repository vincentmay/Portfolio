/**
 * A starling as somebody would doodle it in a margin: a blot of soft pencil for the body, a
 * pointed wing on either side, a wedge for the beak and a speck of paper for the eye. She is
 * thought of in the round and drawn afresh for every frame, so she can bank, climb, turn away
 * from you and spread herself to land, and she never has to flip from one drawing to another.
 */
import type { Pencil, Pt } from "../../drawing/pencil";
import { PAPER } from "../../drawing/colours";
import { eye, ink, ring, stroke } from "./doodle";

const { abs, cos, hypot, max, min, sin } = Math;

/** You look up at them a little, so the wings always show. */
export const [LIFT, SINK] = [cos(0.55), sin(0.55)];

/** How she holds herself in the air. Yaw is 0 to the right and a quarter turn away from you. */
export type Air = {
  yaw: number;
  pitch: number;
  roll: number;
  /** Where the wingbeat is, and how much of it there is: 0 is a glide. */
  beat: number;
  flap: number;
  /** Coming in: tail spread, feet out. */
  brake: number;
  /** Gliding: how far the wings are drawn in, 0 to 1, and what the wind does to them, -1 to 1. */
  tuck: number;
  sway: number;
  /** Which way "away from you" goes on the paper just here: to the middle of it, as everything does. */
  skew: Pt;
};
/** How she sits. Every number eases to the next, so nothing jumps. */
export type Perch = {
  /** Where her head is, and which way it looks: 1 ahead, -1 over her back. */
  x: number;
  y: number;
  look: number;
  /** Beak: up or down, and open. */
  nod: number;
  gape: number;
  fluff: number;
  /** Knees bent, tail up, wings out. */
  crouch: number;
  tail: number;
  open: number;
  /** Eyes shut. */
  shut: number;
};

/** `far` is somebody so small that her eye would only be a hole. */
export function flying(k: Pencil, b: Air, far: boolean) {
  const [cy, sy] = [cos(b.yaw), sin(b.yaw)],
    [cp, sp] = [cos(b.pitch), sin(b.pitch)],
    // the wind rocks her while she holds her wings still
    calm = 1 - b.flap,
    roll = b.roll + b.sway * calm * 0.3,
    [cr, sr] = [cos(roll), sin(roll)],
    [kx, ky] = b.skew,
    // ahead, to her right and over her back, each as it looks on the paper
    on = (x: number, y: number, z: number): Pt => [x - z * kx, z * (SINK - ky) - y * LIFT],
    f = on(cp * cy, sp, cp * sy),
    r = on(cr * sy - sr * sp * cy, sr * cp, -cr * cy - sr * sp * sy),
    u = on(-cr * sp * cy - sr * sy, cr * cp, -cr * sp * sy + sr * cy),
    at = (a: number, s: number, t: number): Pt => [
      f[0] * a + r[0] * s + u[0] * t,
      f[1] * a + r[1] * s + u[1] * t,
    ],
    // the arm leads, the hand follows a little late and folds in on the way up
    mix = (still: number, beat: number) => still + (beat - still) * b.flap,
    arm = mix(0.42 + 0.2 * b.sway - 0.3 * b.tuck, 0.16 + 0.85 * cos(b.beat)),
    hand = mix(-0.06 - 0.24 * b.sway - 0.2 * b.tuck, 0.1 + 1.1 * cos(b.beat - 0.9)),
    [ca, sa, ch, sh] = [cos(arm), sin(arm), cos(hand), sin(hand)],
    tip = 0.34 * sy,
    fold = b.flap * 0.75 * max(0, -sin(b.beat - 0.3)) + calm * 0.62 * b.tuck,
    wing = (side: number) => {
      const wrist = 8 - 2 * fold,
        reach = 13 - 6.5 * fold,
        // tipped a little, so that a wing is never only a line, wherever she is going
        p = (a: number, s: number, s2 = 0): Pt =>
          at(a, side * (1.4 + s * ca + s2 * ch), 1 - a * tip + s * sa + s2 * sh),
        end = p(-4.5 - 5 * fold, wrist, reach);
      return [
        p(4.6, 0),
        p(6.2 + fold, wrist),
        p(2.4 - 3 * fold, wrist, reach * 0.55),
        end,
        end,
        p(-3.4 - 3 * fold, wrist, reach * 0.35),
        p(-4.8, wrist * 0.55),
        p(-5.4, 0),
      ];
    },
    near = cr * cy + sr * sp * sy > sr * cp * 0.61 ? 1 : -1, // her right side, or her left
    n = hypot(f[0], f[1]) || 1,
    // round things keep their width however short she looks
    girth = (a: number, w: number): Pt => [f[0] * a - (f[1] / n) * w, f[1] * a + (f[0] / n) * w],
    // she steers with her tail as well
    fan = 1.6 + 3.6 * b.brake + 1.2 * min(1, abs(roll)) * calm;
  ink(k, 0.82, wing(-near));
  if (b.brake > 0.2)
    for (const s of [-1.3, 1.3]) stroke(k, [at(-1, s, -2.5), at(-1 + 4 * b.brake, s, -3 - 6 * b.brake)], 1);
  ink(
    k,
    1,
    [at(-5, -1.2, 0.3), at(-13, -fan, -b.brake * 3), at(-13, fan, -b.brake * 3), at(-5, 1.2, 0.3)],
    [girth(-9, 1), girth(-2, 3.6), girth(6.8, 3.2), girth(6.8, -3.2), girth(-2, -3.6), girth(-9, -1)],
    ring(at(1, 0, 0), 3.4),
    ring(at(7.8, 0, 0.6), 2.8),
    [at(9.4, -1, 1.1), at(13.8, 0, 0.1), at(13.8, 0, 0.1), at(9.4, 1, -0.6)],
    wing(near),
  );
  if (n > 0.5 && !far) eye(k, at(8.9, near * 1.2, 1.6), 1.8);
}

/** On a branch, feet at 0,0, facing right. */
export function perched(k: Pencil, p: Perch) {
  const { x: hx, look, open, fluff } = p,
    w = 1.06 + fluff * 0.3,
    // everything above her knees
    y = (v: number) => v + p.crouch * 3,
    hy = y(p.y),
    t = 0.1 - p.tail,
    tail = (l: number, a: number, at: number): Pt => [-3 - l * cos(a), y(at - l * sin(a))],
    // folded at 0; the one behind her is a little further forward
    wing = (o: number, on = 0): Pt[] => [
      [1.5 + on, y(-10)],
      [-3 - 7 * o + on * 2, y(-12 - 12 * o)],
      [-9 - 6 * o + on * 2.4, y(-7 - 10 * o)],
      [-5 + on, y(-5)],
    ],
    // half way round she looks at you, so the beak never quite goes
    ahead = look < 0 ? min(-0.45, look) : max(0.45, look),
    beak = (a: number): Pt[] => {
      const tip: Pt = [hx + 7.6 * ahead * cos(a), hy + 7.6 * sin(a)];
      return [[hx + 2.4 * ahead, hy - 1.3], tip, tip, [hx + 2.4 * ahead, hy + 1.4]];
    };
  if (open > 0.05) ink(k, 0.82, wing(open, 2.4 * open));
  for (const x of [-1.4, 1.5]) stroke(k, [[x * 0.7, y(-4.5)], [x, 0]], 1);
  ink(
    k,
    1,
    [[-2, y(-7.5)], tail(9, t, -6.4), tail(8.4, t - 0.24, -4), [-1, y(-4)]],
    [
      [-4.4 * w, y(-5.2)],
      [-1, y(-3)],
      [2.6 * w, y(-3.6)],
      [5.4 * w, y(-6.6)],
      [5.7 * w, y(-10)],
      [hx + 2.4, hy + 2],
      [hx - 3, hy + 0.4],
      [-2.4 * w, y(-12)],
      [-5 * w, y(-8.4)],
    ],
    ring([hx, hy], 3.5),
    beak(p.nod - p.gape * 0.35),
    beak(p.nod + p.gape * 0.35),
    wing(open),
  );
  k.line(
    [
      [1.5 * w, y(-10.4)],
      [2 * w, y(-7)],
      [-1.5, y(-5.2)],
      [-5.4 * w, y(-4.6)],
    ],
    0.8,
    PAPER,
    { passes: 1, wobble: 0.3, alpha: 0.65 * (1 - open) },
  );
  const ex = hx + 1.3 * ahead;
  if (p.shut < 0.5) eye(k, [ex, hy - 1], 2.2);
  else k.line([[ex - 1.2, hy - 0.9], [ex, hy - 0.4], [ex + 1.2, hy - 0.9]], 0.8, PAPER, { passes: 1, wobble: 0 });
}
