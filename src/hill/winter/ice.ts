/** The pond, frozen over: the ice on it, a crack where somebody knocks on it, and a place on it for a cat to stand. */
import { INDIGO, INK } from "../../drawing/colours";
import { box, type Pencil, poly, type Pt } from "../../drawing/pencil";
import type { Basin } from "../wildlife/water";
import { SNOW } from "./snow";

const { cos, max, PI, sin } = Math;

/** Lead on ice: a thin line, and the light that catches on one side of it. */
const scratch = (k: Pencil, pts: Pt[], width: number, hue = INK, alpha = 0.6) => {
  k.line(pts.map(([x, y]): Pt => [x + 1, y + 1.3]), width * 1.3, SNOW, { passes: 1, wobble: 0.2, alpha: 0.9 });
  k.line(pts, width, hue, { passes: 1, wobble: 0.2, alpha });
};

/** Drawn once, over the fish: they are still down there. `rim` is the bank and `edge` the same as points. */
export function freeze(k: Pencil, s: Basin, edge: Pt[], rim: Path2D, d: number) {
  const { c } = k,
    { at, rx, mid } = s,
    [cx, cy] = mid,
    g = max(0.7, s.unit),
    /** A place on the ice, in halves of the pond. */
    on = (u: number, v: number): Pt => {
      const [x, y] = at(u * rx, v * rx);
      return [x, y];
    };
  k.seed(25);
  c.save();
  c.clip(rim);
  c.globalAlpha = 0.5;
  c.fillStyle = SNOW;
  c.fill(rim);
  c.globalAlpha = 1;
  // it shines: broad strokes across it, a few at a time
  for (const [u, wide] of [[-0.52, 0.1], [-0.02, 0.17], [0.24, 0.05], [0.62, 0.12]]) {
    const shine = [on(u, -1), on(u + wide, -1), on(u + wide - 0.34, 1), on(u - 0.34, 1)];
    k.shade(poly(shine), box(shine), -0.42, 3.4, 2, SNOW, 0.85);
    k.shade(poly(shine), box(shine), -0.42, 9, 0.8, INDIGO, 0.35);
  }
  // Somebody has been skating here: once round in an eight, and off
  const eight = Array.from({ length: 60 }, (_, i): Pt => {
    const a = (i / 56) * 2 * PI - 0.5;
    return on(0.42 + 0.27 * sin(a), 0.2 + 0.27 * sin(2 * a));
  });
  k.line(eight, 1, INDIGO, { passes: 2, wobble: 0.5, alpha: 0.65 });
  k.line([on(0.18, 0.5), on(0.02, 0.62), on(-0.2, 0.66), on(-0.44, 0.6)], 0.9, INDIGO, { passes: 1, wobble: 0.5, alpha: 0.5 });
  // cracks run in from the bank, and branch
  for (const [u, v, way, long] of [[0.98, -0.25, 2.8, 0.5], [-0.3, 0.98, -1.1, 0.42], [0.2, -0.98, 1.9, 0.34]]) {
    let [x, y, a] = [u, v, way];
    const run: Pt[] = [on(x, y)];
    for (let i = 0; i < 7; i++) {
      a += (k.r() - 0.5) * 1.1;
      x += (cos(a) * long) / 7;
      y += (sin(a) * long) / 7;
      run.push(on(x, y));
      if (i % 3 !== 1) continue;
      const b = a + (k.r() < 0.5 ? -0.8 : 0.8);
      scratch(k, [on(x, y), on(x + cos(b) * long * 0.13, y + sin(b) * long * 0.13), on(x + cos(b - 0.3) * long * 0.24, y + sin(b - 0.3) * long * 0.24)], 0.8 * g);
    }
    scratch(k, run.flatMap((p) => [p, p]), 1.15 * g);
  }
  // snow blown together along the bank, deepest where the wind leaves it
  const inside = edge.map(([x, y], i): Pt => {
    const a = (i / edge.length) * 2 * PI,
      deep = max(0, 0.055 + 0.06 * sin(a * 3 + 1) + 0.035 * sin(a * 7)) + 0.012;
    return [x + (cx - x) * deep, y + (cy - y) * deep * 2.4 - (y > cy ? 2 : 0)];
  });
  const bank = new Path2D(poly(edge));
  bank.addPath(poly(inside));
  c.fillStyle = SNOW;
  c.fill(bank, "evenodd");
  c.save();
  c.clip(bank, "evenodd");
  k.shade(rim, box(edge), -0.9, 7.5, 0.9, INDIGO, 0.28);
  c.restore();
  k.line(inside, 1, INK, { passes: 1, wobble: 0.6, closed: true, alpha: 0.6 });
  c.restore();
  k.line(edge, 2, INK, { closed: true, wobble: 1.1 });
  k.tooth(0.13, d * 0.62);
}

/** Where somebody knocked: a small star, `size` big and less and less of it. `n` is which one it is. */
export function crack(k: Pencil, [x, y]: Pt, size: number, left: number, n: number) {
  k.seed(n * 7 + 3);
  k.fade = left;
  for (let i = 0; i < 6; i++) {
    const a = ((i + k.r() * 0.7) / 6) * 2 * PI,
      l = size * (0.55 + k.r() * 0.6),
      to = (q: number, by: number): Pt => [x + cos(a + by) * l * q, y + sin(a + by) * l * q * 0.42];
    scratch(k, [[x, y], to(0.45, 0.25), to(0.7, -0.12), to(1, 0.05)], 1, INK, 0.8);
  }
  k.fade = 1;
}

/** A ledge on the ice. The cats look for their ledges when they come, so it is there before them; the pond puts it in its place. */
export function rink(field: HTMLElement, signal: AbortSignal) {
  const ice = document.createElement("i");
  ice.id = "ice";
  ice.className = "ledge";
  Object.assign(ice.dataset, { perch: "", kind: "ground", lure: "200", walk: "", slick: "" });
  field.append(ice);
  signal.addEventListener("abort", () => ice.remove());
}
