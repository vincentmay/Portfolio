/**
 * What they wear at Christmas, wherever they are not at work. Marla has a knitted jumper with snowflakes
 * on it and a Santa hat. Manuka, who is the hero, is Rudolf: a suit with the spots of a fawn, antlers on a
 * band, a scarf that flies behind her with a bell on it, and the nose. What is on their heads stays there
 * at work. Fishy is the elf: a green cap with a red brim, and a bell at its tip. It is a bundle of its own that only loads in season (`unpack` in outfit.ts), and is made and
 * painted the way their other clothes are.
 */
import { box, type Pencil, poly, type Pt } from "../../drawing/pencil";
import { clamp01, mix, spring } from "../../lib/maths";
import { seeded } from "../../lib/random";
import type { Cat } from "./cat";
import type { Coat } from "./look";
import type { Spot } from "./markings";
import type { Piece, Strip } from "./outfit";
import { SHEET, trimmings } from "./patches";
import { add, blend, type Clay, cross, far, type Patch, type Ring, square, sub, unit, type V3 } from "./solid";

const { abs, cos, floor, max, min, PI, sin } = Math;

const RED = "#bd3d33",
  WINE = "#8e2b27",
  CREAM = "#f7f3ea",
  SHADE = "#cfcbd6",
  PINE = "#3f7657",
  FIR = "#2c5740",
  SUIT = "#a06d43",
  HOOF = "#4a3324",
  HORN = "#7d5536",
  BARK = "#573a26",
  GOLD = "#e2ab40",
  NOSE = "#d8352b",
  LINE = "#24201f";

export const clothes: Record<Coat, Record<"trunk" | "neck" | "fore", Piece[]>> = {
  tabby: {
    trunk: [{ from: 0.36, to: 1, off: (t) => 1.5 + 1.3 * max(0, 1 - t * 9) }],
    neck: [{ from: 0, to: 0.76, off: (t) => 1.4 + 3 * clamp01(1 - abs(t - 0.82) / 0.2) }],
    fore: [{ from: 0, to: 0.48, off: (t) => 1 + 1.3 * clamp01((t - 0.8) * 9) }],
  },
  calico: {
    trunk: [{ from: 0.3, to: 1, off: (t) => 1.2 + 1.3 * max(0, 1 - t * 8) }],
    // the suit ends under her scarf, which goes round her neck twice
    neck: [
      { from: 0, to: 0.26, off: () => 1.4 },
      { from: 0.2, to: 0.5, off: (t) => 1.8 + 4 * sin(t * PI) },
      { from: 0.44, to: 0.72, off: (t) => 1.8 + 3.8 * sin(t * PI) },
    ],
    fore: [{ from: 0, to: 0.66, off: (t) => 0.8 + 0.9 * clamp01((t - 0.8) * 8) }],
  },
};

/** The pale spots on a fawn: along her, round her from her back down, and how big. The same on both sides, more or less. */
const SPOTS: [s: number, round: number, r: number][] = [
  [0.4, 0.07, 2.5], [0.49, 0.045, 2], [0.57, 0.085, 2.6], [0.66, 0.05, 2.1], [0.74, 0.09, 2.2],
  [0.44, 0.145, 2.2], [0.53, 0.165, 2.6], [0.62, 0.15, 2], [0.7, 0.17, 2.3], [0.48, 0.23, 1.9], [0.58, 0.24, 2.1],
];

/** The end of her scarf that hangs down. */
export const scarf: Strip = { wide: [2.6, 3.6, 4.1, 4.3, 4.4, 4.5, 4.5], bit: 4.7, thick: 1.4, knot: [3.8, 3.8, 3.8] };

/** Knitted: stitches round her, and what is in each row of them from the hem at her back to her shoulders. */
const ROUND = 36,
  FLAKE = ["#  #  # ", " # # #  ", "  ###   ", "####### ", "  ###   ", " # # #  ", "#  #  # "],
  ROWS = ["", "# ", "", ...FLAKE, "", "# ", "", "##", "", " #", "#  ", "", ""];

/** What is painted at this place on her clothes, if she wears any there. `w` is how long that part of her coat is, in her own units. */
export function wears(coat: Coat, { part, s, round }: Spot, w: number): string | undefined {
  if (part !== "trunk" && part !== "neck" && part !== "fore") return;
  const pieces = clothes[coat][part];
  if (!pieces.length || s < pieces[0].from - 0.02 || s > pieces[pieces.length - 1].to + 0.02) return;
  const hem = 0.9 / w,
    stripe = (n: number, by = 0) => (((round + 1) * n + by) % 1) < 0.5;
  if (pieces.some(({ from, to }, i) => (from && !i && s < from + hem) || (to < 1 && s > to - hem && s < to))) return LINE;
  if (coat === "calico") {
    if (part === "neck" && s > 0.2) return stripe(7, s > 0.5 ? 0.3 : 0) ? PINE : CREAM;
    if (part === "neck") return SUIT;
    if (part === "fore") return s > 0.54 ? HOOF : SUIT;
    // pale underneath and down her breast
    const belly = abs(round) - 0.34 - 0.02 * sin(s * 40);
    if (belly > 0) return CREAM;
    const v = abs(round + 0.012);
    return SPOTS.some(([a, b, r]) => ((s - a) * w) ** 2 + ((v - b) * 86) ** 2 < r * r) ? CREAM : SUIT;
  }
  const [{ from, to }] = pieces,
    t = (s - from) / (to - from),
    rib = stripe(part === "fore" ? 14 : 26);
  if (part === "neck") return t > 0.52 ? (rib ? CREAM : SHADE) : RED;
  if (part === "fore") {
    if (t > 0.84) return rib ? CREAM : SHADE;
    return t > 0.66 && t < 0.72 && stripe(5) ? CREAM : RED;
  }
  if (t < 0.09) return rib ? CREAM : SHADE;
  const row = ROWS[floor(((t - 0.09) / 0.91) * ROWS.length)] ?? "",
    // a snowflake on either side of her, one on her back and one under her
    at = floor((round + 0.5) * ROUND + (row.length > 6 ? 3.5 : 0));
  // eight stitches a flake and nine to a quarter: the ninth stays plain
  return row && (row.length > 6 ? row[at % 9] : row[at % row.length]) === "#" ? CREAM : RED;
}

/** Her scarf laid out flat: the bell on its knot, stripes across it, and a fringe at its end. */
export function paintScarf(c: CanvasRenderingContext2D, [x, y, w, h]: number[]) {
  c.fillStyle = PINE;
  c.fillRect(x, y, w, h);
  c.fillStyle = GOLD;
  c.fillRect(x, y, w * 0.23, h);
  // the slit in it, with a hole at its end
  c.fillStyle = LINE;
  c.fillRect(x + w * 0.1, y + h * 0.47, w * 0.1, h * 0.06);
  c.fillRect(x + w * 0.08, y + h * 0.44, w * 0.03, h * 0.12);
  c.fillStyle = CREAM;
  for (const at of [0.34, 0.52, 0.7]) c.fillRect(x + w * at, y, w * 0.09, h);
  c.fillRect(x + w * 0.88, y, w * 0.12, h);
  c.strokeStyle = FIR;
  c.lineWidth = 0.5;
  for (let i = 0; i < 16; i++) {
    c.beginPath();
    c.moveTo(x + w * 0.88, y + (h * (i + 0.5)) / 16);
    c.lineTo(x + w, y + (h * (i + 0.5)) / 16);
    c.stroke();
  }
}

/** What hats and antlers are made of: red felt, white fluff and brown felt, side by side. */
export function paintTrimmings(c: CanvasRenderingContext2D) {
  const r = seeded(24);
  for (const [patch, base, tones] of [
    [trimmings.felt, RED, [WINE, "#cf5546"]],
    [trimmings.fluff, CREAM, [SHADE, "#ffffff"]],
    [trimmings.horn, HORN, [BARK, "#9b7150"]],
  ] as const) {
    const [x, y, w, h] = [patch[0] * SHEET[0], patch[1] * SHEET[1], patch[2] * SHEET[0], patch[3] * SHEET[1]];
    c.save();
    c.beginPath();
    c.rect(x - 0.8, y - 0.8, w + 1.6, h + 1.6);
    c.clip();
    c.fillStyle = base;
    c.fillRect(x - 1, y - 1, w + 2, h + 2);
    c.globalAlpha = 0.5;
    c.lineWidth = 0.7;
    for (let i = 0; i < 90; i++) {
      const [u, v] = [x + r() * w, y + r() * h];
      c.strokeStyle = tones[i % 2];
      c.beginPath();
      c.moveTo(u, v);
      // fluff curls, felt is brushed
      if (base === CREAM) c.arc(u, v, 0.9 + r(), r() * 6, r() * 6 + 3);
      else c.lineTo(u + 2.4 + r() * 2, v + 1 + r());
      c.stroke();
    }
    c.restore();
  }
}

/** Rudolf's nose, at (x, y) on her face: a red ball on top of her own, and the fur around it lit by it, slowly up and down. */
export function nose(k: Pencil, [x, y]: Pt, time: number) {
  const { c } = k,
    lit = 0.5 + 0.5 * sin(time * 2.2),
    glow = c.createRadialGradient(x, y, 3, x, y, 12),
    rim = Array.from({ length: 18 }, (_, i): Pt => [x + cos(i * 0.349) * 5, y + sin(i * 0.349) * 4.7]),
    ball = poly(rim);
  glow.addColorStop(0, "#ff6a50");
  glow.addColorStop(1, "#ff6a5000");
  c.globalAlpha = 0.28 + 0.27 * lit;
  c.fillStyle = glow;
  c.fillRect(x - 12, y - 12, 24, 24);
  c.globalAlpha = 1;
  c.fillStyle = NOSE;
  c.fill(ball);
  // darker where it turns away from the light, which comes from above
  k.shade(ball, [x - 1, y, 6, 5.4], -0.8, 1.4, 0.8, WINE, 0.75);
  k.line(rim, 1.4, LINE, { closed: true, wobble: 0.2 });
  c.fillStyle = "#fff4e6";
  c.beginPath();
  c.ellipse(x - 1.7, y - 1.8, 1.5, 1, -0.7, 0, 7);
  c.fill();
}

/** Rings along a line, turned as little as possible from one to the next. */
const rings = (line: V3[], thick: (t: number) => number, front: V3): Ring[] => {
  let up = front;
  return line.map((at, i) => {
    const t = unit(sub(line[min(line.length - 1, i + 1)], line[max(0, i - 1)])),
      r = thick(i / (line.length - 1));
    up = square(up, t);
    return { at, up, out: cross(up, t), top: r, low: r, wide: r };
  });
};

/** The tip of her hat: which way it falls, and how fast that changes. */
export type Flop = { to: V3; v: V3; time: number };

/**
 * What she has on her head, on a cat whose head is at `at`. `put` is where a place on her head is in space:
 * right and up on the paper, and out of her face; `way` is the same for a direction.
 */
export function headgear(cat: Cat, clay: Clay, at: V3, put: (p: V3) => V3, way: (d: V3) => V3) {
  const [RX, RY] = cat.build.head,
    skin = (patch: Patch, id: number) => ({ patch, id });
  if (cat.coat === "tabby") return santa(cat, clay, at, put, way);
  // a band over her head from ear to ear, and the antlers on it
  const over = (a: number, r = 1.03): V3 => [sin(a) * RX * r, cos(a) * RY * r, 3];
  clay.tube(
    rings(
      Array.from({ length: 11 }, (_, i) => put(over(mix(-0.95, 0.95, i / 10)))),
      () => 1.5,
      way([0, 0, 1]),
    ),
    7,
    skin(trimmings.felt, 61),
  );
  for (const side of [-1, 1]) {
    const branch = (pts: [number, number, number][], thick: number, id: number) => {
      const line = pts.map(([x, y, z]) => put([x * side, y + RY, z]));
      clay.tube(
        // round at its end
        rings([...line, add(line[line.length - 1], unit(sub(line[line.length - 1], line[line.length - 2])), thick * 0.7)], (t) => (t === 1 ? 0.3 : thick * (1 - t * 0.25)), way([0, 0, 1])),
        8,
        skin(trimmings.horn, id),
      );
    };
    branch([[4, -1, 3], [6, 7, 3], [9.5, 14, 2], [12, 21, 1], [11.5, 28, 0], [9, 34, 0]], 2.5, 62 + side);
    branch([[8.5, 12, 2], [5.5, 17, 3], [3.6, 23, 4]], 1.9, 65 + side);
    branch([[12, 21, 1], [16.5, 25, 1], [19, 31, 1]], 1.9, 68 + side);
  }
}

/** A Santa hat, a little too small and a little to the side. Its tip goes where it falls, a moment after the rest of her. */
function santa(cat: Cat, clay: Clay, at: V3, put: (p: V3) => V3, way: (d: V3) => V3) {
  const [RX, RY] = cat.build.head,
    tilt = 0.2,
    foot = put([-3, RY * 0.86, 0]),
    up = way([-sin(tilt), cos(tilt), 0]),
    side = way([-cos(tilt), -sin(tilt), 0]),
    front = square(way([0, 0, 1]), up),
    out = cross(front, up),
    forwards = cat.vx * (cat.turn < 0 ? -1 : 1),
    // down, off to its side, and behind her when she runs or jumps
    goal: V3 = [side[0] * 1.1 - clamp(forwards * 0.006), 0.8 - clamp(cat.vy * 0.006), side[2] * 1.1],
    ring = (h: number, r: number): Ring => ({ at: add(foot, up, h), up: front, out, top: r, low: r, wide: r });
  const old = cat.flop,
    dt = old ? cat.time - old.time : -1,
    flop: Flop = { to: goal, v: [0, 0, 0], time: cat.time };
  if (old && dt >= 0 && dt < 0.6)
    for (const k of [0, 1, 2]) [flop.to[k], flop.v[k]] = spring(old.to[k], old.v[k], goal[k], 150, 9, dt);
  cat.flop = flop;
  const falls = unit(flop.to),
    line: V3[] = [add(foot, up, 1), add(foot, up, 6)];
  for (const [i, bends] of [0.12, 0.34, 0.62, 0.84, 1].entries()) {
    const from = line[line.length - 1];
    let next = add(from, unit(blend(up, falls, bends)), 5);
    // it lies on her head, not in it
    const free = RX * 0.98 + 4 - i * 0.4,
      d = far(next, at);
    if (d < free) next = add(at, sub(next, at), free / d);
    line.push(next);
  }
  clay.tube(rings(line, (t) => mix(12.4, 1.8, t ** 0.85), front), 14, { patch: trimmings.felt, id: 61 });
  const tip = line[line.length - 1],
    along = unit(sub(tip, line[line.length - 2])),
    high = square(front, along);
  clay.ball(add(tip, along, 2.6), along, high, cross(high, along), [4.5, 4.5, 4.5], 7, 10, { patch: trimmings.fluff, id: 63 });
  clay.tube([ring(-2.6, 0.1), ring(-2.6, 11.5), ring(-1.4, 14), ring(1.6, 14.2), ring(3.4, 12.4), ring(3.4, 0.1)], 18, { patch: trimmings.fluff, id: 62 });
}
const clamp = (v: number) => max(-1.4, min(1.4, v));

/** Fishy's cap, in hundredths of him: from the top of his head up, over, and down to the bell. How wide it is at its brim. */
const CAP: Pt[] = [[33, -17], [35, -27], [39, -38], [46, -46], [55, -48], [61, -42]],
  BRIM = 13;
/** Along the brim, and up out of it: he wears it a little forwards. */
const [CAP_X, CAP_Y]: [Pt, Pt] = [[0.94, 0.34], [0.34, -0.94]];

/** On Fishy in the round, whose own units `put` turns into space. `out` is out of the side of him, `s` how big a hundredth of him is. */
export function capFishy(clay: Clay, put: (x: number, y: number) => V3, out: V3, s: number, green: Patch, gold: Patch) {
  const line = CAP.map(([x, y]) => put(x, y)),
    up = unit(sub(put(33 + CAP_Y[0], -17 + CAP_Y[1]), put(33, -17))),
    side = cross(out, up),
    ring = (h: number, r: number): Ring => ({ at: add(line[0], up, h * s), up: out, out: side, top: r * s, low: r * s, wide: r * s });
  clay.tube(rings(line, (t) => mix(BRIM - 1, 2.4, t ** 0.8) * s, out), 10, { patch: green, id: 91, line: 0.8 });
  clay.tube([ring(-3, 0.1), ring(-3, BRIM - 1), ring(0, BRIM + 2), ring(4, BRIM), ring(4, 0.1)], 12, { patch: trimmings.felt, id: 92, line: 0.8 });
  const [a, b] = [line[line.length - 2], line[line.length - 1]],
    way = unit(sub(b, a));
  clay.ball(add(b, way, 3.4 * s), way, out, cross(out, way), [5.4 * s, 5.4 * s, 5.4 * s], 6, 8, { patch: gold, id: 93, line: 0.8 });
}

/** The same cap where Fishy is a drawing, in a dream or a duel. `sag` is how he hangs, `w` a line's width. */
export function drawCap(k: Pencil, sag: (p: Pt) => Pt, w: number, lead: string) {
  const { c } = k,
    wide = (i: number) => mix(BRIM - 1, 2.4, (i / (CAP.length - 1)) ** 0.8),
    edge = (side: number) =>
      CAP.map(([x, y], i): Pt => {
        const [p, q] = [CAP[max(0, i - 1)], CAP[min(CAP.length - 1, i + 1)]],
          l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        return [x - ((q[1] - p[1]) / l) * wide(i) * side, y + ((q[0] - p[0]) / l) * wide(i) * side];
      }),
    piece = (pts: Pt[], hue: string, shade: string) => {
      const q = pts.map(sag),
        path = poly(q);
      k.fill(path, w * 2);
      c.fillStyle = hue;
      c.fill(path);
      k.shade(path, box(q), -0.7, 7, 2.4, shade, 0.4);
      k.line(q, w, lead, { closed: true, wobble: 0.8 });
    },
    round = ([x, y]: Pt, a: number, b: number): Pt[] =>
      Array.from({ length: 16 }, (_, i) => {
        const [u, v] = [cos((i / 8) * PI) * a, sin((i / 8) * PI) * b];
        return [x + u * CAP_X[0] - v * CAP_Y[0], y + u * CAP_X[1] - v * CAP_Y[1]];
      }),
    [x, y] = CAP[CAP.length - 1];
  piece([...edge(-1), ...edge(1).reverse()], PINE, FIR);
  piece(round([33.5, -18], BRIM + 2, 4.6), RED, WINE);
  piece(round([x + 2.4, y + 2.6], 5, 5), GOLD, HORN);
}
