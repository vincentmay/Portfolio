/** What stands in the snow: presents, a snowman, two snow cats and a fir. All of it is coloured in by hand, like the star. */
import { INDIGO, INK } from "../../drawing/colours";
import { box, type Pencil, poly, type Pt } from "../../drawing/pencil";
import type { Curve } from "../earth";
import { apart, type Bulb, CARROT, colour, heap, PINE, RED, round, SNOW, string } from "./snow";

const { abs, cos, max, sin } = Math;

/** Presents, right of the trunk and clear of whoever comes out from behind it. */
export function presents(c: CanvasRenderingContext2D, cx: number, curve: Curve, size: number) {
  apart(c, [cx + 30 * size, curve(cx) - 60 * size, 110 * size, 80 * size], (k) => {
    k.seed(3);
    for (const [at, w, h, paper, ribbon, lean] of [
      [88, 34, 31, PINE, SNOW, 0.02],
      [57, 30, 22, RED, SNOW, -0.03],
      [111, 23, 17, SNOW, INDIGO, 0.05],
    ] as const) {
      const [s, o] = [sin(lean), cos(lean)],
        x = cx + at * size,
        y = curve(x) - 3,
        put = (u: number, v: number): Pt => [x + (u * o - v * s) * size, y + (v * o + u * s) * size],
        rect = (x0: number, y0: number, x1: number, y1: number) =>
          // every corner twice, or the pencil rounds it off
          [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].flatMap(([u, v]) => [put(u, v), put(u, v)]),
        paint = (pts: Pt[], hue: string) => (hue === SNOW ? k.fill(poly(pts)) : colour(k, pts, hue, 2.7 * size)),
        ink = (pts: Pt[], width: number) => k.line(pts, max(1, width * size), INK, { closed: true, wobble: 0.45 }),
        a = w / 2,
        side = rect(-a, -h, a, 0),
        lid = rect(-a - 2, -h, a + 2, -h + 7),
        strip = [rect(-3, -h + 7, 3, 0), rect(-3, -h, 3, -h + 7)];
      paint(side, paper);
      paint(strip[0], ribbon);
      // under the lid, and round the corner from the moon
      for (const dark of [rect(-a, -h + 7, a, -h + 11), rect(a * 0.6, -h + 7, a, 0)]) k.shade(poly(dark), box(dark), -0.95, 2.6 * size, 0.9 * size, INK, 0.5);
      ink(strip[0], 0.9);
      ink(side, 1.8);
      paint(lid, paper);
      paint(strip[1], ribbon);
      ink(strip[1], 0.9);
      ink(lid, 1.8);
      // a bow: two loops, two ends and a knot
      for (const q of [-1, 1]) {
        const end = [put(0, -h), put(q * 5, -h - 1), put(q * 10, -h + 5), put(q * 7, -h + 5.5), put(q * 6, -h + 3)],
          loop = round(0, 0, 1, 1, 14).map(([u, v]) => put(q * (6.6 + u * 6.4), -h - 4.6 - u * 2.6 + v * 3.7));
        for (const part of [end, loop]) {
          paint(part, ribbon);
          ink(part, 1.4);
        }
        k.line([put(q * 2, -h - 3), put(q * 7, -h - 5.4)], max(0.7, 0.9 * size), INK, { passes: 1, wobble: 0.2, alpha: 0.7 });
      }
      const knot = round(0, 0, 2.6, 2.4, 10).map(([u, v]) => put(u, -h - 2 + v));
      paint(knot, ribbon);
      ink(knot, 1.3);
    }
  });
}

/** Things made of snow are drawn in their own units, `size` of a pixel each, from their feet at (x, y). */
function made(k: Pencil, x: number, y: number, size: number) {
  const on = (pts: Pt[]) => pts.map(([u, v]): Pt => [x + u * size, y + v * size]);
  return {
    line: (pts: Pt[], width: number, hue = INK) => k.line(on(pts), max(0.9, width * size), hue, { wobble: 0.4 }),
    shape(pts: Pt[], hue: string, width = 1.6, gap = 2.6) {
      if (hue === SNOW) k.fill(poly(on(pts)));
      else colour(k, on(pts), hue, gap * size);
      k.line(on(pts), max(0.9, width * size), INK, { closed: true, wobble: 0.35 });
    },
    dot(u: number, v: number, a: number, b = a * 1.1) {
      k.c.fillStyle = INK;
      k.c.fill(poly(on(round(u, v, a, b, 11))));
    },
    /** A ball that was rolled, not turned on a lathe. The moon is on its left, so the right of it is in the shade. */
    ball(cu: number, cv: number, a: number, b: number) {
      const rim = round(0, 0, 1, 1, 30).map(([u, v], i): Pt => [cu + u * a * (1 + 0.025 * sin(i * 0.9 + cv)), cv + v * b * (1 + 0.03 * sin(i * 0.7 + cv))]),
        path = poly(on(rim));
      k.fill(path);
      k.c.save();
      k.c.clip(path);
      for (const [deep, angle, alpha] of [[0.62, -0.95, 0.5], [0.3, -0.55, 0.6]]) {
        const dark = on([...round(cu, cv, a * 1.1, b * 1.1, 30), ...round(cu - a * deep, cv - b * deep * 0.6, a * 1.02, b * 1.02, 30).reverse()]),
          moon = new Path2D();
        // all of the ball but what the light reaches
        moon.addPath(poly(dark.slice(0, 30)));
        moon.addPath(poly(dark.slice(30)));
        k.shade(moon, box(dark), angle, 3.3 * size, 1.1 * size, INDIGO, alpha);
      }
      k.c.restore();
      k.line(on(rim), max(1.1, 2 * size), INK, { closed: true, wobble: 0.5 });
    },
  };
}

/** A snowman. He waves at the sign. */
export function snowman(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  apart(c, [x - 50 * size, y - 122 * size, 100 * size, 126 * size], (k) => {
    const { line, shape, dot, ball } = made(k, x, y, size);
    k.seed(11);
    // arms first: they stick in his sides
    line([[-14, -54], [-24, -60], [-31, -61], [-42, -57]], 2.8);
    line([[-31, -61], [-37, -69]], 2);
    line([[14, -54], [24, -62], [30, -70], [37, -83]], 2.8);
    line([[33, -76], [43, -78]], 2);
    line([[31, -72], [28, -83]], 2);
    ball(0, -21, 27.5, 24);
    ball(0, -54, 20, 18);
    ball(0, -82, 15, 14);
    dot(-5, -86, 2);
    dot(5.6, -86.4, 2);
    for (const [u, v] of [[1.4, -60], [2, -51.6], [1.6, -43.4]]) dot(u, v, 1.9);
    [[-7.4, -78.4], [-4, -75.6], [0.4, -74.4], [4.8, -75.2], [8.2, -78]].forEach(([u, v]) => dot(u, v, 0.95));
    shape([[0, -84], [8, -82], [16.5, -79.4], [8, -78.6], [0, -79], [-1.6, -81.6]], CARROT, 1.3, 1.9);
    // his scarf, with a fringe
    shape([[5, -69], [12, -70], [16.4, -58], [16.8, -48], [9.6, -47], [8.8, -58]], RED);
    for (const u of [10.4, 12.7, 15]) line([[u, -48], [u + 0.5, -43.6]], 1.1);
    shape([[-14, -73], [-7, -69.4], [0, -68.6], [7, -69.4], [14, -73], [15, -67], [8, -63.4], [0, -62.4], [-8, -63.4], [-15, -67]], RED);
    // and somebody's good hat, a little to the side
    shape([[-11, -95], [-12.4, -113], [-4, -115.4], [5, -115.6], [8.4, -114], [9.6, -96.4]], INK, 1.6, 1.8);
    shape([[-11.2, -97.4], [-11.6, -102.4], [-1, -103.6], [9.1, -103.4], [9.5, -98.6], [0, -97.6]], RED, 1.2, 1.9);
    shape([[-19, -92.6], [-17.6, -96], [-8, -96.4], [8, -97.6], [16.6, -98], [17.6, -95], [8, -92.4], [-6, -91.2]], INK, 1.6, 1.8);
  });
}

/**
 * The two who live here, in snow, by whoever is waiting for a letter: Marla, who is round, and Manuka,
 * who is not. Twigs for whiskers, and a tail that is a branch.
 */
export function snowcats(c: CanvasRenderingContext2D, x: number, curve: Curve, size: number) {
  for (const [at, plump, tall, side] of [
    [0, 1.16, 0.92, -1],
    [58, 0.9, 1.1, 1],
  ]) {
    const u0 = x + at * size,
      v0 = curve(u0) - 5;
    apart(c, [u0 - 48 * size, v0 - 96 * size, 96 * size, 100 * size], (k) => {
      const { line, shape, dot, ball } = made(k, u0, v0, size),
        head = -38 * tall - 14,
        wide = 18.5 * (0.6 + plump * 0.4);
      k.seed(30 + at);
      line([[side * 16 * plump, -8], [side * 30, -9], [side * 37, -19], [side * 33, -30], [side * 38, -37]], 2.8);
      line([[side * 35.6, -26], [side * 41, -28]], 1.8);
      ball(0, -20 * tall, 21 * plump, 21 * tall);
      // ears first, so that they grow out of the head
      for (const s of [-1, 1]) {
        shape([[s * 3.4, head - 12], [s * 9, head - 18], [s * 14.6, head - 27], [s * 17.4, head - 17], [s * wide * 0.96, head - 4]], SNOW, 2);
        line([[s * 9.4, head - 15], [s * 13.4, head - 21.4], [s * 14.8, head - 14]], 1, INDIGO);
      }
      ball(0, head, wide, 15.4);
      for (const s of [-1, 1]) {
        dot(s * 7, head - 2, 2.1, 2.6);
        for (const [v, tip] of [[3.4, 1], [6.4, 6.6]]) line([[s * 9.6, head + v], [s * 17, head + v + tip * 0.3], [s * 25, head + tip]], 1.1);
        // paws in front of her
        ball(s * 7.4 * plump, -3.4, 6.2, 4.4);
      }
      shape([[-2.4, head + 2.4], [2.4, head + 2.4], [0, head + 5.4]], CARROT, 1, 1.6);
      line([[-4.6, head + 7.4], [-2, head + 9], [0, head + 6.6], [2, head + 9], [4.6, head + 7.4]], 1.2);
      // a scarf each, in the colours of the real ones
      const hue = side < 0 ? RED : PINE,
        neck = head + 13.6;
      shape([[side * 5, neck + 1], [side * 11, neck], [side * 13.6, neck + 15], [side * 7.4, neck + 16.4]], hue, 1.4);
      shape([[-12.6, neck - 3], [-6, neck - 0.6], [0, neck], [6, neck - 0.6], [12.6, neck - 3], [13, neck + 2], [6, neck + 4.8], [0, neck + 5.4], [-6, neck + 4.8], [-13, neck + 2]], hue, 1.4);
    });
  }
}

/** A fir, from its foot at (x, y), with snow on it, lights round it and the star on top. */
export function fir(c: CanvasRenderingContext2D, x: number, y: number, size: number) {
  const bulbs: Bulb[] = [],
    on = (pts: Pt[]) => pts.map(([u, v]): Pt => [x + u * size, y + v * size]);
  apart(c, [x - 60 * size, y - 160 * size, 120 * size, 164 * size], (k) => {
    k.seed(21);
    k.line(on([[-1, 0], [0, -30]]), 7.5 * size, INK, { wobble: 0.3 });
    // from the bottom up, every layer over the one below it, with needles that hang down at its edge
    for (const [foot, tip, wide] of [[-18, -74, 47], [-48, -98, 38], [-76, -120, 28], [-100, -138, 18]]) {
      const n = 8,
        edge = Array.from({ length: n * 2 + 1 }, (_, i): Pt => {
          const u = 1 - i / n;
          return [u * wide, foot - 9 * (1 - abs(u)) * -1 - (i % 2 ? 7 : 0) - abs(u) ** 2 * 7];
        }),
        side = (s: number): Pt[] => [[s * wide * 0.13, tip + (foot - tip) * 0.24], [s * wide * 0.36, tip + (foot - tip) * 0.55], [s * wide * 0.7, tip + (foot - tip) * 0.8]],
        layer = on([[0, tip], [0, tip], ...side(1), ...edge, ...side(-1).reverse()]);
      colour(k, layer, PINE, 3 * size);
      k.shade(poly(layer), box(layer), -1.25, 7 * size, 1.1 * size, INK, 0.55);
      k.line(layer, max(1, 1.9 * size), INK, { closed: true, wobble: 0.4 });
      for (const s of [-1, 1])
        heap(k, on(Array.from({ length: 9 }, (_, i): Pt => {
          const t = 0.42 + i * 0.06;
          return [s * wide * t ** 1.35, tip + (foot - tip) * (0.16 + t * 0.72)];
        })).sort((a, b) => a[0] - b[0]), 5.4 * size);
    }
    const r = max(2.4, 3.3 * size);
    for (const [y0, y1, w0, w1] of [[-112, -103, 11, 16], [-86, -73, 21, 27], [-56, -40, 31, 38]])
      string(k, on([[-w0, y0], [w1, y1]]), r, max(0.9, 1.1 * size), 0.14, bulbs);
    const star = on([[0, -50], [4, -14], [13, -4], [34, 0], [13, 4], [4, 14], [0, 50], [-4, 14], [-13, 4], [-34, 0], [-13, -4], [-4, -14]].map(([u, v]): Pt => [u * 0.3, v * 0.3 - 143]));
    k.fill(poly(star), 2.5 * size);
    colour(k, star, INDIGO, 1.8 * size);
    k.line(star, max(0.9, 1.2 * size), INDIGO, { closed: true, wobble: 0.2 });
  });
  return bulbs;
}
