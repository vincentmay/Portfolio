/**
 * What Christmas is drawn with, on the hills and on every sheet: snow that lies on things, colouring in,
 * and lights on a string. Only bundles that load in season use it.
 */
import { INDIGO, INK } from "../../drawing/colours";
import { box, Pencil, poly, type Pt } from "../../drawing/pencil";
import { clamp01 } from "../../lib/maths";

const { cos, hypot, max, min, PI, sin } = Math;

export const SNOW = "#fbf9f3",
  RED = "#c23f34",
  PINE = "#3f7f5c",
  AMBER = "#e9a93c",
  CARROT = "#dd7a35";

export const round = (x: number, y: number, a: number, b = a, n = 26): Pt[] =>
  Array.from({ length: n }, (_, i) => [x + cos((i / n) * 2 * PI) * a, y + sin((i / n) * 2 * PI) * b]);

/** Coloured in: a thin layer all over, then the pencil back and forth across it, once each way. */
export function colour(k: Pencil, pts: Pt[], hue: string, gap: number) {
  const path = poly(pts),
    { c } = k;
  k.fill(path);
  c.globalAlpha = 0.5;
  c.fillStyle = hue;
  c.fill(path);
  c.globalAlpha = 1;
  k.shade(path, box(pts), -0.95, gap, gap * 0.66, hue, 0.95);
  k.shade(path, box(pts), -0.5, gap * 1.7, gap * 0.45, hue, 0.8);
}

/** Something drawn on a sheet of its own first, so that the tooth of the paper shows in it and in nothing else. */
export function apart(c: CanvasRenderingContext2D, [x, y, w, h]: number[], draw: (k: Pencil) => void) {
  const d = c.getTransform().a,
    sheet = document.createElement("canvas");
  sheet.width = w * d;
  sheet.height = h * d;
  const own = sheet.getContext("2d")!,
    k = new Pencil(own, SNOW);
  own.setTransform(d, 0, 0, d, -x * d, -y * d);
  draw(k);
  k.tooth(0.3, d * 0.62);
  c.drawImage(sheet, x, y, w, h);
}

/** A picture of its own, `d` device pixels to a pixel, drawn once and used again and again. (x, y) in it is where the drawing begins. */
export function picture([w, h]: Pt, [x, y]: Pt, d: number, seed: number, draw: (k: Pencil) => void) {
  const own = document.createElement("canvas"),
    c = own.getContext("2d")!,
    k = new Pencil(c, SNOW);
  own.width = w * d;
  own.height = h * d;
  c.setTransform(d, 0, 0, d, x * d, y * d);
  k.seed(seed);
  draw(k);
  return own;
}

/**
 * Snow on whatever goes along `line`, from left to right: thin at both ends, lumpy, and hanging over a
 * little, by `droop`. `all` of it, and the part of it that is in the shade.
 */
export function lies(line: Pt[], thick: number, r: () => number, droop = 1) {
  const n = line.length - 1,
    a = r() * 7,
    b = r() * 7,
    lumps = (i: number) => 0.78 + 0.24 * sin(i * 0.62 + a) + 0.14 * sin(i * 1.37 + b),
    ends = (i: number) => clamp01(2.6 * sin((i / n) * PI)) ** 0.6,
    top = line.map(([x, y], i): Pt => [x, y - thick * ends(i) * lumps(i)]),
    low = line.map(([x, y], i): Pt => [x, y + thick * ends(i) * droop * (0.3 + 0.3 * max(0, sin(i * 0.8 + b)))]).reverse();
  return { all: [...top, ...low], under: [...line.map(([x, y], i): Pt => [x, y - thick * 0.16 * ends(i)]), ...low] };
}

export function heap(k: Pencil, line: Pt[], thick: number) {
  const { all, under } = lies(line, thick, () => k.r());
  k.fill(poly(all));
  k.shade(poly(under), box(under), -0.9, thick * 0.62, max(0.7, thick * 0.17), INDIGO, 0.5);
  k.line(all, max(0.8, thick * 0.19), INK, { closed: true, passes: 1, wobble: 0.3, alpha: 0.85 });
}

/** A light on a string: its middle, its colour and how big it is. */
export type Bulb = { x: number; y: number; hue: string; r: number };

const HUES = [AMBER, RED, INDIGO, PINE];

/** Hangs a light on the string at (x, y), turned by `lean` from straight down. The `n`th has the colour that is next. */
export function bulb(k: Pencil, x: number, y: number, r: number, lean: number, n: number): Bulb {
  const hue = HUES[n % 4],
    [s, o] = [sin(lean), cos(lean)],
    hang = (u: number, v: number): Pt => [x + (u * o + v * s) * r, y + (v * o - u * s) * r],
    drop = round(0, 0, 1, 1, 14).map(([u, v]) => hang(u * (1 + v * -0.16), 1.9 + v * 1.36)),
    [bx, by] = hang(0, 1.9);
  k.fill(poly(drop), 1.4);
  colour(k, drop, hue, max(1.1, r * 0.42));
  k.line(drop, max(0.9, r * 0.3), INK, { passes: 1, wobble: 0.15, closed: true });
  k.line([hang(0, -0.1), hang(0, 0.75)], r * 0.85, INK, { passes: 1, wobble: 0 });
  return { x: bx, y: by, hue, r };
}

/** The strokes round a light that is on, `glow` from 0 to 1, each of them from one place to another. */
export function* rays({ x, y, r }: Bulb, glow: number, boil: number, i: number): Generator<[Pt, Pt]> {
  for (let q = 0; q < 7; q++) {
    const a = ((q + 0.5) / 7) * 2 * PI - PI / 2 + 0.22 * sin(q * 5 + boil * 2.1 + i),
      from = r * (1.95 + 0.14 * sin(q * 3 + boil * 4)),
      to = from + r * (0.55 + 0.5 * min(1, glow) + 0.2 * sin(q * 7 + boil * 3 + i)),
      at = (l: number): Pt => [x + cos(a) * l, y + sin(a) * l * 1.12];
    yield [at(from), at(to)];
  }
}

/** Lights that are on or off, each with a mind of its own. */
export function twinkle(c: CanvasRenderingContext2D, lights: Bulb[], clock: number, boil: number, still: boolean) {
  c.lineCap = "round";
  lights.forEach((light, i) => {
    const glow = still ? 0.7 : 0.5 + 0.62 * sin(clock * (0.8 + (i % 5) * 0.17) + i * 2.4);
    if (glow < 0.08) return;
    c.strokeStyle = light.hue;
    c.lineWidth = max(1, light.r * 0.3);
    c.globalAlpha = min(1, glow);
    c.beginPath();
    for (const [from, to] of rays(light, glow, boil, i)) {
      c.moveTo(...from);
      c.lineTo(...to);
    }
    c.stroke();
  });
  c.globalAlpha = 1;
}

/** A string from nail to nail with lights on it, `r` big and `gap` apart, `sag` deep for its length. */
export function string(k: Pencil, nails: Pt[], r: number, width: number, sag: number, bulbs: Bulb[], gap = r * 5.6) {
  const line: Pt[] = [];
  nails.slice(1).forEach(([x1, y1], i) => {
    const [x0, y0] = nails[i],
      deep = hypot(x1 - x0, y1 - y0) * sag;
    for (let q = 0; q < 14; q++) {
      const t = q / 14;
      line.push([x0 + (x1 - x0) * t, y0 + (y1 - y0) * t + deep * 4 * t * (1 - t)]);
    }
  });
  line.push(nails[nails.length - 1]);
  // paper round it first, so that it shows on a branch as well as in the sky
  k.line(line, width * 2.15, SNOW, { passes: 1, wobble: 0.2, alpha: 0.85 });
  k.line(line, width, INK, { passes: 1, wobble: 0.3 });
  let since = gap * 0.54;
  line.forEach(([x, y], i) => {
    if (!i) return;
    const [px, py] = line[i - 1],
      far = hypot(x - px, y - py);
    since += far;
    if (since < gap) return;
    since = 0;
    bulbs.push(bulb(k, x, y, r, (k.r() - 0.5) * 0.7, bulbs.length));
  });
}
