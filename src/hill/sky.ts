/** The night over the hill. */
import { INDIGO, INK } from "../drawing/colours";
import { rough, scrawl } from "../drawing/sketch";
import { wobbly } from "./earth";
import type { Hill } from "./land";

/** Where the moon is in a sky w by h: the stars and the starlings both keep clear of it. */
export const moonAt = (w: number, h: number) => ({
  x: w * (w < 700 ? 0.2 : 0.17),
  y: Math.max(130, h * 0.21),
  R: Math.max(26, Math.min(w, h) * 0.042),
});

/**
 * It is late on the hill: the paper darkens a little towards the top, there are stars, pencil
 * dots and crosses and a few big ones in indigo, and a crescent moon coloured in by hand.
 */
export function drawSky(c: CanvasRenderingContext2D, { w, h, cx, ground: low, radius }: Hill, r: () => number) {
  const dusk = c.createLinearGradient(0, 0, 0, low);
  dusk.addColorStop(0, "rgba(70,70,168,.36)");
  dusk.addColorStop(0.42, "rgba(92,93,196,.17)");
  dusk.addColorStop(0.8, "rgba(111,114,220,.04)");
  dusk.addColorStop(1, "rgba(111,114,220,0)");
  c.fillStyle = dusk;
  c.fillRect(0, 0, w, h);
  const moon = moonAt(w, h),
    k = radius / 290,
    clear = (x: number, y: number) =>
      Math.hypot(x - moon.x, y - moon.y) > moon.R * 2.2 && !(y < 110 && (x < 340 || x > w - 360)),
    /** Behind the tree only a sliver of a star would show, and one hangs from the bough already. */
    hidden = (x: number, y: number, big: boolean) =>
      (Math.abs(x - cx) < 36 * k + 14 && y > low - 190 * k) ||
      (Math.abs(x - cx - 108 * k) < 38 && y > low - 200 * k) ||
      (big && Math.hypot(x - cx, y - low + radius * 0.8) < radius * 0.75);
  c.lineCap = c.lineJoin = "round";
  c.strokeStyle = INK;
  for (let i = 0, n = Math.round(w / 9); i < n; i++) {
    const x = r() * w,
      y = 64 + r() ** 1.5 * (low - 120),
      kind = r();
    if (!clear(x, y)) continue;
    const seen = hidden(x, y, kind >= 0.95) ? 0 : 1; // drawn all the same: the others keep their places
    c.globalAlpha = (0.3 + r() * 0.45) * seen;
    if (kind < 0.72) {
      c.fillStyle = INK;
      c.beginPath();
      c.arc(x, y, 0.7 + r() * 1.1, 0, 7);
      c.fill();
    } else if (kind < 0.95) {
      const l = 2.5 + r() * 3.5;
      c.lineWidth = 1.1 + r() * 0.5;
      wobbly(
        c,
        [
          [x - l, y],
          [x + l, y],
        ],
        r,
        0.5,
      );
      wobbly(
        c,
        [
          [x, y - l * 1.2],
          [x, y + l * 1.2],
        ],
        r,
        0.5,
      );
    } else {
      // a real one, like the one on the thread
      const s = 5 + r() * 6,
        pts: [number, number][] = [
          [0, -1.4],
          [0.2, -0.2],
          [1, 0],
          [0.2, 0.2],
          [0, 1.4],
          [-0.2, 0.2],
          [-1, 0],
          [-0.2, -0.2],
          [0, -1.4],
        ].map(([a, b]) => [x + a * s, y + b * s]);
      c.globalAlpha = seen;
      c.fillStyle = INDIGO;
      c.beginPath();
      pts.forEach(([a, b], k) => (k ? c.lineTo(a, b) : c.moveTo(a, b)));
      c.fill();
      c.strokeStyle = INDIGO;
      c.lineWidth = 1.2;
      wobbly(c, pts, r, 0.6);
      c.strokeStyle = INK;
    }
  }
  moonlight(c, moon.x, moon.y, moon.R);
}

/**
 * The moon, done the way the star on the thread is: coloured in with one long scribble of pale
 * pencil, so the sky shows between the strokes, then outlined twice by hand, the lines
 * crossing at the horns.
 */
function moonlight(c: CanvasRenderingContext2D, x: number, y: number, R: number) {
  const phi = -0.65,
    D = R * 0.58,
    R2 = R * 0.9,
    a = (R * R - R2 * R2 + D * D) / (2 * D),
    al = Math.acos(a / R),
    be = Math.atan2(Math.sqrt(R * R - a * a), D - a),
    ix = x + Math.cos(phi) * D,
    iy = y + Math.sin(phi) * D,
    k = R / 38,
    arc = (ox: number, oy: number, rad: number, from: number, to: number, n: number) =>
      Array.from({ length: n + 1 }, (_, i): [number, number] => {
        const t = from + ((to - from) * i) / n;
        return [ox + Math.cos(t) * rad, oy + Math.sin(t) * rad];
      }),
    edge = [
      ...arc(x, y, R, phi + al, phi + Math.PI * 2 - al, 12),
      ...arc(ix, iy, R2, phi - Math.PI + be, phi - Math.PI - be, 8).slice(1, -1),
    ],
    shape = new Path2D();
  edge.forEach(([px, py], i) => (i ? shape.lineTo(px, py) : shape.moveTo(px, py)));
  shape.closePath();
  c.save();
  c.fillStyle = c.strokeStyle = "#f4f2ea";
  c.globalAlpha = 0.4;
  c.fill(shape);
  c.clip(shape);
  c.globalAlpha = 1;
  c.lineWidth = 2.6 * k;
  c.translate(x - R, y - R);
  c.stroke(new Path2D(scrawl(R * 2, R * 2, { gap: 4.4 * k, angle: -0.95, seed: 7 })));
  c.restore();
  c.globalAlpha = 1;
  c.strokeStyle = INK;
  c.lineWidth = 1.8 * k;
  // the back and the bite as two strokes, each running a little past the horns
  for (const [pts, seed] of [
    [arc(x, y, R, phi + al - 0.06, phi + Math.PI * 2 - al + 0.08, 12), 12],
    [arc(ix, iy, R2, phi - Math.PI + be + 0.1, phi - Math.PI - be - 0.07, 8), 13],
  ] as const)
    c.stroke(new Path2D(rough([...pts], { seed, wobble: 0.9, step: 80 })));
}
