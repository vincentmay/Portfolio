/**
 * Fish seen from above, doodled in pencil: a dark minnow, a pale koi with blotches and a pale one
 * with a shaded back. Each has five drawings of its tail going from one side to the other.
 */
import { box, poly, type Pencil, type Pt } from "../cats/rig/pencil";
import { sheet } from "./sprites";

const LEAD = "#14120f",
  PAPER = "#e7e5dc";
export const BENDS = [-1, -0.5, 0, 0.5, 1],
  MINNOW = 0,
  KOI = 1,
  PALE = 2,
  FISH_CELL = 64;
/** How long each kind is, in drawing units. */
export const LENGTH = [36, 52, 50];

/** One half of a fish's outline, nose to tail, at width `w`; mirrored for the other half. */
const side = (len: number, w: number): Pt[] => {
  const h = len / 2;
  return [
    [h, 0],
    [h - len * 0.08, -w * 0.55],
    [h - len * 0.22, -w * 0.95],
    [h - len * 0.4, -w],
    [h - len * 0.62, -w * 0.72],
    [h - len * 0.8, -w * 0.32],
    [h - len * 0.84, -w * 0.25],
  ];
};

function draw(k: Pencil, kind: number, bend: number) {
  const c = k.c,
    len = LENGTH[kind],
    w = kind === MINNOW ? 4.6 : 7.4,
    h = len / 2,
    // the back half follows the tail
    curl = ([x, y]: Pt): Pt => {
      const t = Math.max(0, (h * 0.35 - x) / len);
      return [x, y + bend * len * 0.32 * t * t];
    },
    top = side(len, w),
    tail: Pt[] = (
      [
      [h - len * 0.84, -w * 0.25],
      [h - len * 1.06, -w * 1.1],
      [h - len * 1.0, 0],
      [h - len * 1.06, w * 1.1],
      [h - len * 0.84, w * 0.25],
      ] as Pt[]
    ).map(curl),
    body = [...top, ...top.slice(1).reverse().map(([x, y]): Pt => [x, -y])].map(curl);
  c.lineJoin = c.lineCap = "round";
  // fins first, under the body: pale and thin, you can see through them
  for (const s of [-1, 1]) {
    const fin = (
      [
        [h - len * 0.26, s * w * 0.8],
        [h - len * 0.42, s * w * 1.9],
        [h - len * 0.46, s * w * 0.9],
      ] as Pt[]
    ).map(curl);
    k.fill(poly(fin));
    k.line(fin, 1, LEAD, { closed: true, passes: 1, alpha: 0.7 });
  }
  const t = poly(tail),
    b = poly(body),
    dark = kind === MINNOW;
  k.fill(t);
  if (dark) {
    c.fillStyle = LEAD;
    c.globalAlpha = 0.55;
    c.fill(t);
    c.globalAlpha = 1;
  } else k.shade(t, box(tail), 0.2, 2.6, 0.8, LEAD, 0.45);
  k.line(tail, 1.1, LEAD, { closed: true, passes: 1 });
  k.fill(b);
  if (dark) {
    c.fillStyle = LEAD;
    c.globalAlpha = 0.85;
    c.fill(b);
    c.globalAlpha = 1;
  } else {
    // patches, as a koi has them, or a darker back
    c.save();
    c.clip(b);
    const patch = (x: number, y: number, rx: number, ry: number) => {
      const [px, py] = curl([x, y]),
        p = new Path2D();
      p.ellipse(px, py, rx, ry, k.r() - 0.5, 0, 7);
      k.shade(p, [px - rx, py - ry, rx * 2, ry * 2], 0.9, 2, 1, LEAD, 0.8);
      c.strokeStyle = LEAD;
      c.lineWidth = 0.7;
      c.stroke(p);
    };
    if (kind === KOI) {
      patch(h - len * 0.18, -1, 6, 5);
      patch(h - len * 0.48, 3, 7, 4.5);
      patch(h - len * 0.7, -2, 4, 3.5);
    } else k.shade(b, box(body), 0.25, 3.2, 0.9, LEAD, 0.5);
    c.restore();
  }
  k.line(body, 1.5, LEAD, { closed: true, wobble: 0.45 });
  for (const s of [-1, 1]) {
    c.fillStyle = dark ? PAPER : LEAD;
    c.beginPath();
    c.arc(h - len * 0.1, s * w * 0.5, 1, 0, 7);
    c.fill();
  }
}

/** Every kind and every bend, three times over, at `scale` device pixels per unit. */
export function drawFish(scale: number) {
  const art = sheet(9, BENDS.length, FISH_CELL, scale, PAPER);
  for (let kind = 0; kind < 3; kind++)
    for (let boil = 0; boil < 3; boil++)
      BENDS.forEach((bend, i) => art.put(kind * 3 + boil, i, (k) => draw(k, kind, bend)));
  art.done();
  return art;
}
