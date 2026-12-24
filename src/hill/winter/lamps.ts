/** At Christmas the line that leads down the page is a string of lights, and what travels along it puts them on. */
import { INDIGO } from "../../drawing/colours";
import { Pencil } from "../../drawing/pencil";
import { small } from "../../lib/device";
import { AMBER, type Bulb, bulb, PINE, rays, RED, SNOW } from "./snow";

const { abs, cos, hypot, sin } = Math;

/** A light on the line that leads down the page, and how far along it that is. */
export type Lamp = Bulb & { x0: number; y0: number; lean: number; n: number; at: number };

/**
 * Lights along a line of the page, given as x and y in turn. Where it goes down they stick out to either side
 * of it, but never over the edge of a page that is `wide`.
 */
export function strung(pts: Float32Array, first: number, wide: number) {
  const lamps: Lamp[] = [],
    r = small ? 3.6 : 4.6;
  let since = 30;
  for (let i = 1; i < pts.length / 2 - 1; i++) {
    const [px, py, x, y] = [pts[i * 2 - 2], pts[i * 2 - 1], pts[i * 2], pts[i * 2 + 1]];
    if ((since += hypot(x - px, y - py)) < (small ? 58 : 66)) continue;
    since = 0;
    const n = first + lamps.length,
      steep = abs(y - py) / (hypot(x - px, y - py) || 1),
      side = x < 20 ? 1 : x > wide - 20 ? -1 : n % 2 ? 1 : -1,
      lean = side * steep * 1.05 + 0.25 * sin(n * 7);
    lamps.push({ x0: x, y0: y, lean, n, at: i, r, hue: "", x: x + sin(lean) * 1.9 * r, y: y + cos(lean) * 1.9 * r });
  }
  return lamps;
}

/** Draws them, once. */
export function hang(c: CanvasRenderingContext2D, lamps: Lamp[], lit: boolean) {
  const k = new Pencil(c, SNOW);
  c.globalAlpha = 1;
  for (const lamp of lamps) {
    k.seed(80 + lamp.n);
    lamp.hue = bulb(k, lamp.x0, lamp.y0, lamp.r, lamp.lean, lamp.n).hue;
    if (lit) for (const [a, b] of rays(lamp, 0.7, 0, lamp.n)) k.line([a, b], 1.2, lamp.hue, { passes: 1, wobble: 0 });
  }
}

/** The light round those that are on just now, as one path for each colour. */
export function shine(lamps: Lamp[], boil: number) {
  const paths: Record<string, string> = { [AMBER]: "", [RED]: "", [INDIGO]: "", [PINE]: "" };
  for (const lamp of lamps)
    if (lamp.hue) for (const [a, b] of rays(lamp, 1, boil, lamp.n)) paths[lamp.hue] += `M${a.map((v) => v.toFixed(1)).join(" ")}L${b.map((v) => v.toFixed(1)).join(" ")}`;
  return paths;
}
