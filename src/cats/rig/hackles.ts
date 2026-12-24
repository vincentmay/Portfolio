/**
 * Fur standing on end, along her back and all round her tail. Every hair is one stroke of the pencil,
 * hundreds of them, close together and no two as long as each other: a brush, not a row of spikes. They
 * are drawn before she is, so they come out from behind her edge.
 */
import { clamp01, ease, mix } from "../../lib/maths";
import type { Bones } from "./bones";
import type { Cat } from "./cat";
import { festive } from "./outfit";
import { patches } from "./patches";
import { far, type Patch, type V3 } from "./solid";
import { seen } from "./stage";
import { girth } from "./tail";

const { sin, cos, PI, hypot, abs, floor, min, max } = Math;

/** The same number for the same hair every time. */
const own = (i: number) => {
  const a = sin(i * 127.1) * 43758.5453;
  return a - floor(a);
};

const coats = new WeakMap<HTMLCanvasElement, ImageData>();
/** The colour of her coat there: a hair is as dark as the fur it grows out of. */
function fur(coat: HTMLCanvasElement, [x, y, w, h]: Patch, along: number, round: number) {
  let all = coats.get(coat);
  if (!all) {
    const c = document.createElement("canvas").getContext("2d", { willReadFrequently: true })!;
    c.canvas.width = c.canvas.height = 256;
    c.drawImage(coat, 0, 0, 256, 256);
    coats.set(coat, (all = c.getImageData(0, 0, 256, 256)));
  }
  const at = (floor((y + h * round) * 255) * 256 + floor((x + w * along) * 255)) * 4;
  return `rgb(${all.data[at]},${all.data[at + 1]},${all.data[at + 2]})`;
}

export function hackles(cat: Cat, c: CanvasRenderingContext2D, bones: Bones, tail: V3[], coat: HTMLCanvasElement) {
  const { pose: p, time } = cat,
    { phi } = bones,
    lines = new Path2D(),
    k = min(1.2, p.puff);
  /** One hair: where it comes out of her, which way, how long, and its number. */
  const hair = (x: number, y: number, a: number, long: number, i: number, tone: string) => {
    // it bends a little further back towards its end, and all of them tremble
    const b = a + (own(i + 0.5) - 0.5) * 0.5 + sin(time * 46 + i) * 0.05,
      [dx, dy] = [cos(b), sin(b)],
      bend = (own(i + 0.2) - 0.35) * long * 0.3,
      w = 0.9 + own(i + 0.7) * 0.5,
      [mx, my] = [x + dx * long * 0.55, y + dy * long * 0.55],
      [tx, ty] = [x + dx * long - dy * bend, y + dy * long + dx * bend],
      blade = new Path2D();
    blade.moveTo(x - dy * w, y + dx * w);
    blade.quadraticCurveTo(mx - dy * w * 0.7, my + dx * w * 0.7, tx, ty);
    blade.quadraticCurveTo(mx + dy * w * 0.7, my - dx * w * 0.7, x + dy * w, y - dx * w);
    c.fillStyle = tone;
    c.fill(blade);
    if (own(i + 0.9) < 0.62) {
      lines.moveTo(x, y);
      lines.quadraticCurveTo(mx, my, tx, ty);
    }
  };
  /** Along a line of rings: `edge` says where her edge is at one of them, and which way is out of her. */
  const row = (
    rings: V3[],
    gap: number,
    from: number,
    patch: Patch,
    edge: (i: number, t: number) => [at: V3, a: number, long: number, round: number],
  ) => {
    let long = 0;
    const walked = rings.map((q, i) => (long += i ? far(q, rings[i - 1]) : 0));
    for (let d = gap / 2, i = 0, n = from; d < long; d += gap, n++) {
      while (walked[i + 1] < d) i++;
      const [at, a, size, round] = edge(i, (d - walked[i]) / (walked[i + 1] - walked[i] || 1)),
        [x, y] = seen(at, phi);
      if (size > 0.8)
        hair(x, y, a, size * mix(0.6, 1.12, own(n)), n, fur(coat, patch, min(0.98, d / long), round));
    }
  };
  c.save();
  c.lineCap = "round";
  // two rows down her back, one behind the other, longest between her shoulders and over her hips
  const { trunk } = bones,
    // no further than her clothes
    upTo = cat.dressed || festive?.clothes[cat.coat].trunk.length ? 11 : trunk.length - 4;
  for (const deep of [3.4, 1.6])
    row(
      trunk.map((r) => r.at),
      1.25,
      deep * 1000,
      patches.trunk,
      (i, t) => {
        const [r, q] = [trunk[i], trunk[min(trunk.length - 1, i + 1)]],
          high = mix(r.top, q.top, t) - deep,
          at = [0, 1, 2].map((j) => mix(r.at[j] + r.up[j] * high, q.at[j] + q.up[j] * high, t)) as V3,
          [ax, ay] = seen(r.at, phi),
          [bx, by] = seen(q.at, phi),
          [ux, uy] = seen(r.up, phi),
          l = hypot(bx - ax, by - ay) || 1,
          s = (i + t) / (trunk.length - 1),
          // seen end on she has no length to lean back along
          lean = 0.75 * min(1, l / 2);
        return [
          at,
          Math.atan2(uy - ((by - ay) / l) * lean, ux - ((bx - ax) / l) * lean),
          i < 3 || i >= upTo ? 0 : (deep + 6.2 * k) * ease((s - 0.1) / 0.22) * ease((0.96 - s) / 0.24),
          0.5,
        ];
      },
    );
  if (p.stow < 0.5) {
    const r = girth(cat),
      paper = tail.map((q) => seen(q, phi)),
      last = tail.length - 1;
    for (const side of [-1, 1])
      for (const deep of [3, 1.4])
        row(tail, 1.35, side * 700 + deep * 1000, patches.tail, (i, t) => {
          const j = min(last, i + 1),
            [a, b] = [paper[max(0, i - 1)], paper[min(last, j + 1)]],
            way = Math.atan2(b[1] - a[1], b[0] - a[0]),
            out = way + (side * PI) / 2,
            wide = max(0, mix(r[i], r[j], t) - deep),
            [cx, sx] = [cos(out) * wide, sin(out) * wide],
            at = [0, 1, 2].map((q) => mix(tail[i][q], tail[j][q], t)) as V3,
            s = (i + t) / last;
          return [
            // back from the paper to where that is: across what you see, at the same depth
            [at[0] + cx * cos(phi), at[1] + sx, at[2] - cx * sin(phi)],
            out - side * 0.62,
            (deep + 4.6 * k) * ease((s - 0.06) / 0.14),
            side > 0 ? 0.28 : 0.72,
          ];
        });
    // and out of the end of it
    const [a, b] = [paper[last - 2], paper[last]],
      way = Math.atan2(b[1] - a[1], b[0] - a[0]);
    for (let i = -7; i <= 7; i++)
      hair(
        b[0] + cos(way + i * 0.24) * r[last] * 0.5,
        b[1] + sin(way + i * 0.24) * r[last] * 0.5,
        way + i * 0.2,
        (6.5 - abs(i) * 0.25) * clamp01(k) * mix(0.7, 1.1, own(i + 50)) + r[last] * 0.5,
        i + 5000,
        fur(coat, patches.tail, 0.96, 0.5),
      );
  }
  c.strokeStyle = cat.look.lead;
  c.globalAlpha *= 0.85;
  c.lineWidth = 0.85;
  c.stroke(lines);
  c.restore();
}
