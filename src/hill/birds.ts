/**
 * A starling as somebody would doodle it in a margin: a blot of soft pencil for the body, a
 * pointed wing on either side, a wedge for the beak and a speck of paper for the eye. She is
 * thought of in the round and drawn afresh for every frame, so she can bank, climb, turn away
 * from you and spread herself to land, and she never has to flip from one drawing to another.
 */
import { grain, poly, type Pencil, type Pt } from "../cats/rig/pencil";

export const LEAD = "#14120f",
  PAPER = "#e7e5dc";
const { sin, cos, max, min, hypot } = Math;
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
};

let lead: CanvasPattern | undefined;
/** Soft lead: black with the paper's tooth in it. */
const soft = () => {
  if (lead) return lead;
  const q = document.createElement("canvas"),
    x = q.getContext("2d")!;
  q.width = q.height = 192;
  x.fillStyle = LEAD;
  x.fillRect(0, 0, 192, 192);
  x.globalAlpha = 0.2;
  x.drawImage(grain(PAPER), 0, 0);
  return (lead = x.createPattern(q, "repeat")!);
};
/** Pressed hard: filled in, then gone over once so the edge is not too clean. */
const blot = (k: Pencil, pts: Pt[], alpha = 1) => {
  const c = k.c;
  c.globalAlpha = k.fade * alpha;
  c.fillStyle = soft();
  c.fill(poly(pts));
  k.line(pts, 1.2, LEAD, { closed: true, passes: 1, wobble: 0.55, alpha });
};
const dot = (k: Pencil, x: number, y: number, r: number, color = LEAD) => {
  k.c.fillStyle = color;
  k.c.beginPath();
  k.c.arc(x, y, r, 0, 7);
  k.c.fill();
};
const tick = (k: Pencil, a: Pt, b: Pt, w = 1.1) =>
  k.line([a, b], w, LEAD, { passes: 1, wobble: 0.2 });

export function flying(k: Pencil, b: Air) {
  const [cy, sy, cp, sp, cr, sr] = [cos(b.yaw), sin(b.yaw), cos(b.pitch), sin(b.pitch), cos(b.roll), sin(b.roll)],
    // ahead, to her right and over her back, each as it looks on the paper
    on = (x: number, y: number, z: number): Pt => [x, z * SINK - y * LIFT],
    f = on(cp * cy, sp, cp * sy),
    r = on(cr * sy - sr * sp * cy, sr * cp, -cr * cy - sr * sp * sy),
    u = on(-cr * sp * cy - sr * sy, cr * cp, -cr * sp * sy + sr * cy),
    at = (a: number, s: number, t: number): Pt => [
      f[0] * a + r[0] * s + u[0] * t,
      f[1] * a + r[1] * s + u[1] * t,
    ],
    // the arm leads, the hand follows a little late and folds in on the way up
    mix = (still: number, beat: number) => still + (beat - still) * b.flap,
    arm = mix(0.42, 0.16 + 0.85 * cos(b.beat)),
    hand = mix(-0.06, 0.1 + 1.1 * cos(b.beat - 0.9)),
    tip = 0.34 * sy,
    fold = b.flap * 0.75 * max(0, -sin(b.beat - 0.3)),
    wing = (side: number, alpha: number) => {
      // tipped a little, so that a wing is never only a line, wherever she is going
      const p = (a: number, s: number, bend: number, s2 = 0): Pt =>
        at(a, side * (1.4 + s * cos(arm) + s2 * cos(bend)), 1 - a * tip + s * sin(arm) + s2 * sin(bend));
      const wrist = 8 - 2 * fold,
        reach = 13 - 6.5 * fold;
      blot(
        k,
        [
          p(4.6, 0, arm),
          p(6.2 + fold, wrist, arm),
          p(2.4 - 3 * fold, wrist, hand, reach * 0.55),
          p(-4.5 - 5 * fold, wrist, hand, reach),
          p(-3.4 - 3 * fold, wrist, hand, reach * 0.35),
          p(-4.8, wrist * 0.55, arm),
          p(-5.4, 0, arm),
        ],
        alpha,
      );
    },
    near = cr * cy + sr * sp * sy > sr * cp * 0.61 ? 1 : -1, // her right side, or her left
    n = hypot(f[0], f[1]) || 1,
    // round things keep their width however short she looks
    girth = (a: number, w: number): Pt => [f[0] * a - (f[1] / n) * w, f[1] * a + (f[0] / n) * w],
    fan = 1.6 + 3.6 * b.brake;
  wing(-near, 0.82);
  blot(k, [at(-5, -1.2, 0.3), at(-13, -fan, -b.brake * 3), at(-13, fan, -b.brake * 3), at(-5, 1.2, 0.3)]);
  if (b.brake > 0.2)
    for (const s of [-1.3, 1.3]) tick(k, at(-1, s, -2.5), at(-1 + 4 * b.brake, s, -3 - 6 * b.brake), 1);
  blot(k, [girth(-7.5, 1), girth(-3, 2.9), girth(2, 3.4), girth(6.8, 2.8), girth(6.8, -2.8), girth(2, -3.4), girth(-3, -2.9), girth(-7.5, -1)]);
  const [hx, hy] = at(7.8, 0, 0.6);
  dot(k, ...at(1, 0, 0), 3.4);
  dot(k, hx, hy, 2.8);
  blot(k, [at(9.4, -1, 1.1), at(13.8, 0, 0.1), at(9.4, 1, -0.6)]);
  if (n > 0.5) dot(k, ...at(8.9, near * 1.2, 1.6), 0.7, PAPER);
  wing(near, 1);
}

/** On a branch, feet at 0,0, facing right. */
export function perched(k: Pencil, p: Perch) {
  const { x: hx, look, open, fluff } = p,
    w = 1.06 + fluff * 0.3,
    // everything above her knees
    y = (v: number) => v + p.crouch * 3,
    hy = y(p.y),
    t = 0.1 - p.tail,
    tail = (l: number, a: number, at: number): Pt => [-3 - l * cos(a), y(at - l * sin(a))];
  for (const x of [-1.4, 1.5]) tick(k, [x * 0.7, y(-4.5)], [x, 0], 1);
  // the wings while they are not folded yet, one behind her and one in front
  if (open > 0.05)
    blot(k, [[0, y(-10)], [-3 - 5 * open, y(-11 - 9 * open)], [-6 - 7 * open, y(-9 - 7 * open)], [-4, y(-6)]], 0.8);
  blot(k, [[-2, y(-7.5)], tail(9, t, -6.4), tail(8.4, t - 0.24, -4), [-1, y(-4)]]);
  blot(k, [
    [-4.4 * w, y(-5.2)],
    [-1, y(-3)],
    [2.6 * w, y(-3.6)],
    [5.4 * w, y(-6.6)],
    [5.7 * w, y(-10)],
    [hx + 2.4, hy + 2],
    [hx - 3, hy + 0.4],
    [-2.4 * w, y(-12)],
    [-5 * w, y(-8.4)],
  ]);
  dot(k, hx, hy, 3.5);
  if (open > 0.05)
    blot(k, [[1.5, y(-10)], [-3 - 7 * open, y(-12 - 12 * open)], [-9 - 6 * open, y(-7 - 10 * open)], [-5, y(-5)]]);
  else
    k.line([[1.5 * w, y(-10.4)], [2 * w, y(-7)], [-1.5, y(-5.2)], [-5.4 * w, y(-4.6)]], 0.8, PAPER, { passes: 1, wobble: 0.3, alpha: 0.65 });
  // half way round she looks at you, so the beak never quite goes
  const ahead = look < 0 ? min(-0.45, look) : max(0.45, look),
    beak = (a: number) =>
      blot(k, [[hx + 2.4 * ahead, hy - 1.3], [hx + 7.6 * ahead * cos(a), hy + 7.6 * sin(a)], [hx + 2.4 * ahead, hy + 1.4]]);
  beak(p.nod - p.gape * 0.35);
  if (p.gape > 0.1) beak(p.nod + p.gape * 0.35);
  dot(k, hx + 1.3 * ahead, hy - 1, 0.85, PAPER);
}
