/**
 * A starling as somebody would doodle it in a margin: a blot of soft pencil for the body, two
 * strokes for the wings, a tick for the beak and a speck of paper for the eye. In the air it has
 * eight drawings, a wingbeat of six, a glide and coming in to land. On a branch it has five:
 * sitting, looking back, preening, fluffed up and singing.
 */
import { hull, poly, type Pencil, type Pt } from "../cats/rig/pencil";
import { sheet } from "./sprites";

const LEAD = "#14120f",
  PAPER = "#e7e5dc";
/** One wingbeat, from up to down and back, then a glide and coming in to land. */
export const BEAT = [1, 0.62, 0.2, -0.45, -0.85, -0.25],
  GLIDE = 6,
  LAND = 7,
  /** The poses on a branch. */
  SIT = 0,
  LOOK = 1,
  PREEN = 2,
  FLUFF = 3,
  SING = 4,
  /** Drawing units per cell. */
  WING_CELL = 56,
  PERCH_CELL = 36,
  /** How far below the middle of its cell a perched bird's feet are. */
  FOOT = 11;

/** Pressed hard: filled in, then gone over once so the edge is not too clean. */
const blot = (k: Pencil, pts: Pt[], alpha = 1) => {
  const c = k.c;
  c.globalAlpha = alpha;
  c.fillStyle = LEAD;
  c.fill(poly(pts));
  c.globalAlpha = 1;
  k.line(pts, 1.3, LEAD, { closed: true, wobble: 0.5, alpha: 0.9 * alpha });
};
const tick = (k: Pencil, pts: Pt[], w = 1.3) => k.line(pts, w, LEAD, { passes: 1, wobble: 0.25 });
const speck = (k: Pencil, x: number, y: number) => {
  k.c.fillStyle = PAPER;
  k.c.beginPath();
  k.c.arc(x, y, 0.75, 0, 7);
  k.c.fill();
};

/** A wing from the shoulder: up when `lift` is 1, down when it is -1, swept back to a point. */
function wing(k: Pencil, lift: number, far: boolean) {
  const o = far ? 2.5 : 0,
    s = far ? 0.8 : 1,
    y = (v: number) => -1.5 - o * 0.4 - v * lift * s,
    reach = (13 - 4 * Math.abs(lift)) * s;
  blot(
    k,
    [
      [2 + o, -1.5 - o * 0.4],
      [-1 + o, y(9)],
      [o - reach, y(15)],
      [-3.5 + o, y(6.5)],
      [-4 + o, -0.5 - o * 0.4],
    ],
    far ? 0.7 : 1,
  );
}
function flying(k: Pencil, lift: number, legs: boolean) {
  wing(k, lift * 0.92, true);
  tick(k, [
    [-8, 0.4],
    [-14, -2.2],
  ]);
  tick(k, [
    [-8, 1],
    [-14, 2.8],
  ]);
  blot(k, [
    [-9.5, 0.8],
    [-4, -2.4],
    [3, -3],
    [7.5, -1.8],
    [9.5, 0],
    [7.5, 1.7],
    [1, 2.6],
    [-5, 2.2],
  ]);
  tick(k, [
    [9.5, -0.3],
    [12.5, 0.5],
  ]);
  speck(k, 6.8, -0.9);
  if (legs)
    for (const x of [-1.5, 1])
      tick(
        k,
        [
          [x, 2],
          [x - 2.5, 7],
        ],
        1,
      );
  wing(k, lift, false);
}

/** Sitting on a branch, feet at (0, FOOT), facing right. */
function perched(k: Pencil, pose: number) {
  const c = k.c;
  c.save();
  c.translate(0, FOOT);
  for (const x of [-1.5, 1.5])
    tick(
      k,
      [
        [x, -4],
        [x - 0.5, 0],
      ],
      1,
    );
  const big = pose === FLUFF ? 1.25 : 1,
    head: Pt =
      pose === PREEN ? [3.5, -9] : pose === SING ? [5, -14] : pose === FLUFF ? [3.6, -11] : [4.5, -12.5];
  tick(k, [
    [-4, -6],
    [-11, -1.5],
  ]);
  blot(
    k,
    hull([
      [-0.5, -7.5 * big + 1, 5.6 * big],
      [2, -6, 4.6 * big],
      [head[0], head[1], 3.6],
    ]),
  );
  // the folded wing, as a line of paper
  k.line(
    [
      [-3.5 * big, -9 * big + 2],
      [0, -6.5],
      [-5, -4.5],
    ],
    0.9,
    PAPER,
    { passes: 1, alpha: 0.6 },
  );
  const [hx, hy] = head;
  if (pose === LOOK) {
    tick(k, [
      [hx - 3.2, hy],
      [hx - 6.5, hy + 0.6],
    ]);
    speck(k, hx - 1.5, hy - 1);
  } else if (pose === PREEN) {
    tick(k, [
      [hx + 0.8, hy + 3],
      [hx - 1.5, hy + 6],
    ]);
    speck(k, hx + 1.6, hy - 1);
  } else if (pose === SING) {
    tick(k, [
      [hx + 3.2, hy - 1],
      [hx + 6.5, hy - 3],
    ]);
    tick(k, [
      [hx + 3.2, hy + 0.6],
      [hx + 6.2, hy + 1.6],
    ]);
    speck(k, hx + 1.4, hy - 1.4);
  } else {
    tick(k, [
      [hx + 3.2, hy],
      [hx + 6.5, hy + 0.6],
    ]);
    speck(k, hx + 1.5, hy - 1);
  }
  c.restore();
}

/** Every pose, three times over, at `wings` and `perch` device pixels per unit. */
export function drawBirds(wings: number, perch: number) {
  const air = sheet(3, 8, WING_CELL, wings, PAPER),
    tree = sheet(3, 5, PERCH_CELL, perch, PAPER);
  for (let boil = 0; boil < 3; boil++) {
    BEAT.forEach((lift, i) => air.put(boil, i, (k) => flying(k, lift, false)));
    air.put(boil, GLIDE, (k) => flying(k, 0.3, false));
    air.put(boil, LAND, (k) => flying(k, 0.85, true));
    for (let pose = 0; pose < 5; pose++) tree.put(boil, pose, (k) => perched(k, pose));
  }
  air.done();
  tree.done();
  return { air, tree };
}
