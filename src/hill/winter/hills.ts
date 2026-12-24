/** Snow that lies on the hills: on the ground, on the boughs of the tree and on both signposts. And lights in the tree. */
import { INDIGO, INK } from "../../drawing/colours";
import { box, Pencil, poly, type Pt } from "../../drawing/pencil";
import { seeded } from "../../lib/random";
import type { Curve } from "../earth";
import type { Limb } from "../tree";
import { type Bulb, heap, SNOW, string } from "./snow";

const { abs, exp, hypot, max, min, PI, sin } = Math;

/** Snow on every limb of the tree that is level enough to hold it, and a dab on the end of those that are not. */
export function dust(c: CanvasRenderingContext2D, limbs: Limb[], size: number) {
  const k = new Pencil(c, SNOW),
    thick = max(3.4, 6.2 * size);
  k.seed(5);
  for (const { pts, w0, w1 } of limbs) {
    let run: Pt[] = [];
    const drop = () => {
      if (run.length > 3) heap(k, run[0][0] > run[run.length - 1][0] ? run.reverse() : run, thick * min(1, run.length / 9));
      run = [];
    };
    for (let i = 0; i + 1 < pts.length; i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[i + 1],
        steps = max(2, Math.round(hypot(bx - ax, by - ay) / 4)),
        lies = abs(by - ay) < abs(bx - ax) * 1.15;
      if (!lies) {
        drop();
        continue;
      }
      for (let q = 0; q < steps; q++) {
        const t = (i + q / steps) / (pts.length - 1);
        run.push([ax + ((bx - ax) * q) / steps, ay + ((by - ay) * q) / steps - (w0 + (w1 - w0) * t) * 0.38]);
      }
    }
    drop();
    const [px, py] = pts[pts.length - 2],
      [x, y] = pts[pts.length - 1];
    if (abs(y - py) >= abs(x - px) * 1.15) heap(k, [-1, -0.5, 0, 0.5, 1].map((u): Pt => [x + u * w1 * 0.8, y + abs(u) * w1 * 0.35]), thick * 0.62);
  }
}

/** Snow along the top of a hill, with the grass sticking out of it: drifts, and more of it against whatever stands in its way. */
export function blanket(c: CanvasRenderingContext2D, w: number, curve: Curve, against: { x: number; wide: number; high: number }[]) {
  const r = seeded(1224),
    k = new Pencil(c, SNOW),
    top: Pt[] = [],
    low: Pt[] = [],
    piled = (x: number) => against.reduce((sum, { x: at, wide, high }) => sum + high * exp(-(((x - at) / wide) ** 2)), 0),
    drift = (x: number) => sin(x * 0.0135 + 1) * 0.5 + sin(x * 0.041) * 0.3 + sin(x * 0.103 + 2) * 0.2;
  k.seed(6);
  for (let x = -8; x <= w + 8; x += 5) {
    top.push([x, curve(x) - 5 - sin(x * 0.03) * 1.8 - piled(x) + (r() - 0.5) * 1.1]);
    low.push([x, curve(x) + 13 + drift(x) * 8 + (r() - 0.5) * 1.8]);
  }
  k.fill(poly([...top, ...[...low].reverse()]));
  // the side of the pencil, only where a drift hangs over: not all along, that would be a pattern
  let from = -1;
  low.forEach(([x], i) => {
    const deep = drift(x) + 0.25 * sin(x * 0.07) > 0.05 && i < low.length - 1;
    if (deep && from < 0) from = i;
    if (deep || from < 0) return;
    const part = low.slice(from, i),
      n = part.length;
    from = -1;
    if (n < 4) return;
    const shade = [...part.map(([x, y], q): Pt => [x, y - 2 - 9 * sin((q / (n - 1)) * PI)]), ...part.reverse()];
    k.shade(poly(shade), box(shade), -0.9, 3.4, 1, INDIGO, 0.5);
    k.shade(poly(shade), box(shade), -0.55, 6.5, 0.8, INDIGO, 0.35);
  });
  // a few lines for how it lies
  for (let i = 0; i < w / 58; i++) {
    const x = r() * w,
      l = 10 + r() * 26,
      y = 1 + r() * 7;
    k.line(
      [0, 0.25, 0.5, 0.75, 1].map((t): Pt => [x + l * t, curve(x + l * t) + y - sin(t * PI) * 1.6]),
      0.9,
      r() < 0.6 ? INDIGO : INK,
      { passes: 1, wobble: 0.4, alpha: 0.5 },
    );
  }
  k.line(top, 1.4, INK, { passes: 2, wobble: 0.6, alpha: 0.8 });
  k.line(low, 1.1, INK, { passes: 1, wobble: 0.8, alpha: 0.6 });
}

/** Where the wire is tied to the tree, which is the same tree on every screen: from the foot of it, at full size. */
const WIRE: Pt[][] = [
  [[-141, -312], [-72, -250], [-2, -330], [56, -262], [119, -312]],
  [[-186, -186], [-103, -170], [-40, -190], [14, -262], [80, -178], [150, -226]],
];

/** Lights in the tree. */
export function garland(c: CanvasRenderingContext2D, cx: number, ground: number, size: number) {
  const k = new Pencil(c, SNOW),
    bulbs: Bulb[] = [];
  k.seed(9);
  for (const wire of WIRE)
    string(k, wire.map(([x, y]): Pt => [cx + x * size, ground + y * size]), max(2.9, 4.1 * size), max(0.9, 1.3 * size), 0.17, bulbs);
  return bulbs;
}

/** Snow on top of both signposts and the letter, and what the wind has piled up at their feet. */
export function capSigns(root: HTMLElement, signal: AbortSignal) {
  for (const [where, snow, shade] of [
    [
      "#go svg",
      "M4 28Q0 13 20 14Q42 6 64 10Q88 3 112 8Q136 2 160 5Q184-1 206 3Q223 8 246 43Q241 51 232 41Q222 31 211 25Q200 20 190 25Q181 31 171 21Q150 17 138 22Q127 30 117 20Q92 18 80 24Q68 33 57 22Q38 21 27 27Q12 36 4 28Z",
      "M24 24L31 16M30 24L38 15M62 26L71 14M68 27L78 15M74 26L84 15M121 23L130 12M127 25L137 12M133 24L142 13M180 26L189 13M186 27L195 13M219 32L224 25M226 38L231 31",
    ],
    [
      "#go svg",
      "M84 194Q92 180 103 182Q112 174 122 179Q134 176 141 184Q150 186 154 194Z",
      "M122 189L128 182M128 190L135 182M134 191L141 185",
    ],
    [
      "#post svg",
      "M12 25Q8 9 28 10Q54 2 80 6Q104 0 128 5Q160 1 190 7Q212 4 232 10Q251 12 247 26Q240 34 228 24Q212 19 201 26Q190 33 178 22Q152 18 140 23Q128 31 117 21Q92 19 80 26Q68 34 56 23Q38 20 28 27Q17 34 12 25Z",
      "M26 24L35 13M32 23L41 12M64 27L74 13M70 28L81 13M76 27L87 13M124 26L134 12M130 26L140 13M186 27L196 13M192 28L202 14M198 26L207 14M234 25L241 17",
    ],
    [
      "#post svg",
      "M94 240Q104 226 116 228Q126 220 137 225Q150 222 156 231Q166 233 170 240Z",
      "M136 236L143 228M142 237L149 229M149 238L155 232",
    ],
    [
      "#post .letter",
      "M80 115Q77 103 92 105Q112 98 132 102Q154 98 174 105Q188 105 184 116Q178 122 168 115Q156 112 148 118Q140 124 131 115Q114 112 104 118Q92 124 80 115Z",
      "M92 115L99 107M98 116L106 107M136 117L143 106M142 117L149 107M170 113L176 107",
    ],
  ]) {
    const cap = document.createElementNS("http://www.w3.org/2000/svg", "g");
    cap.setAttribute("stroke-linejoin", "round");
    cap.setAttribute("stroke-linecap", "round");
    cap.innerHTML = `<path d="${snow}" fill="${SNOW}" stroke="${INK}" stroke-width="2.6"/><path d="${shade}" fill="none" stroke="${INDIGO}" stroke-width="1.6" opacity=".6"/>`;
    root.querySelector(where)?.append(cap);
    signal.addEventListener("abort", () => cap.remove());
  }
}
