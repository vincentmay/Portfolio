/** What is on her bones: her body, her neck, four legs with a paw each, and her tail, all as rings of skin. */
import type { Bones, Leg } from "./bones";
import type { Cat } from "./cat";
import { patches } from "./coat";
import { mix } from "../motion";
import { clamp01 } from "./shapes";
import { girth } from "./tail";
import { add, blend, Clay, cross, far, type Ring, square, sub, unit, type V3 } from "./solid";

const { min, max } = Math;

/** Where each part of her starts and ends in the clay. */
export type Cuts = {
  body: [number, number];
  near: [number, number];
  far: [number, number];
  tail: [number, number];
};

/** A line through a few joints, softened a little: skin does not fold at a corner. */
function through(joints: [at: V3, r: number, flat: number][], steps: number) {
  let line = joints.flatMap(([at, r, flat], i): [V3, number, number][] => {
    const n = joints[i + 1];
    if (!n) return [[at, r, flat]];
    return Array.from({ length: steps }, (_, q): [V3, number, number] => {
      const t = q / steps;
      return [blend(at, n[0], t), mix(r, n[1], t), mix(flat, n[2], t)];
    });
  });
  for (let k = 0; k < 2; k++)
    line = line.map((p, i, l) =>
      i && i < l.length - 1
        ? [
            blend(blend(l[i - 1][0], l[i + 1][0], 0.5), p[0], 0.5),
            (l[i - 1][1] + p[1] * 2 + l[i + 1][1]) / 4,
            (l[i - 1][2] + p[2] * 2 + l[i + 1][2]) / 4,
          ]
        : p,
    );
  return line;
}

/** Rings along that line, turned as little as possible from one to the next. `front` is where the front of it is. */
function wrapped(line: [V3, number, number][], front: V3): Ring[] {
  const n = line.length;
  let up = front;
  return line.map(([at, r, flat], i): Ring => {
    const t = unit(sub(line[min(n - 1, i + 1)][0], line[max(0, i - 1)][0]));
    up = square(up, t);
    return { at, up, out: cross(up, t), top: r, low: r, wide: r * flat };
  });
}

/** With both ends closed and round. */
function closed(rings: Ring[], k = 0.9): Ring[] {
  const end = (q: Ring, next: Ring, dir: number) => {
    const t = unit(sub(q.at, next.at));
    return [0.5, 0.86, 1].map((a): Ring => {
      const c = max(0.002, Math.sqrt(1 - a * a));
      return { ...q, at: add(q.at, t, a * k * q.top), top: q.top * c, low: q.low * c, wide: q.wide * c };
    })[dir > 0 ? "slice" : "reverse"]();
  };
  const n = rings.length;
  return [...end(rings[0], rings[1], -1), ...rings, ...end(rings[n - 1], rings[n - 2], 1)];
}

export function flesh(cat: Cat, bones: Bones, tail: V3[], clay: Clay, floor: number): Cuts {
  const { pose: p, build } = cat,
    fat = build.limb,
    puff = p.puff > 0.05 ? p.puff * 3 : 0,
    start = () => clay.corners;
  const leg = (l: Leg) => {
    const side = l.right ? 1 : -1,
      [a, b, w, e] = l.j,
      f = l.fore ? bones.bow : bones.aft,
      // the front of a leg: where the knee goes, or away from where the elbow goes
      front = add(f.along, f.up, l.fore ? -0.25 : -0.35),
      shade = 1 - 0.13 * clamp01(-side * Math.cos(bones.phi) * 1.4 - 0.1);
    if (!l.fore) {
      const axis = unit(sub(b, a)),
        d = far(a, b),
        out = square(f.out, axis),
        k = p.hipR;
      clay.ball(
        add(add(a, axis, d * 0.5 - 1), f.out, side * k * 0.06),
        axis,
        cross(axis, out),
        out,
        [d * 0.5 + k * 0.38, k * mix(0.6, 0.72, clamp01(p.haunch)), k * 0.38 + 1],
        12,
        16,
        { patch: patches[l.right ? "thighR" : "thighL"], id: l.right ? 3 : 4, floor, shade },
      );
    }
    const line = through(
      l.fore
        ? [
            [a, 6.4 + fat * 0.6, 0.7],
            [b, 5.1 + fat, 0.8],
            [w, 3.8 + fat * 0.6, 0.95],
            [add(e, l.toes, 0.8), 3.8 + fat * 0.6, 1.05],
          ]
        : [
            [blend(a, b, 0.4), 6.4 + fat, 0.7],
            [b, 6 + fat, 0.76],
            [w, 3.7 + fat * 0.6, 0.86],
            [add(e, l.toes, 0.8), 3.7 + fat * 0.6, 1.02],
          ],
      5,
    );
    clay.tube(closed(wrapped(line, front)), 12, {
      patch: patches[l.fore ? (l.right ? "foreR" : "foreL") : l.right ? "hindR" : "hindL"],
      id: (l.fore ? 5 : 7) + (l.right ? 0 : 1),
      floor,
      shade,
    });
    const top = square(l.top, l.toes);
    clay.ball(
      add(add(e, l.toes, 2.5), top, -0.3),
      l.toes,
      top,
      cross(top, l.toes),
      [6.1, 3.9 + fat * 0.3, 4.9 + fat * 0.35],
      10,
      14,
      {
        patch: patches[l.fore ? (l.right ? "pawFR" : "pawFL") : l.right ? "pawHR" : "pawHL"],
        id: (l.fore ? 9 : 11) + (l.right ? 0 : 1),
        floor,
        shade: mix(1, shade, 0.5),
      },
      3.4 + fat * 0.3,
    );
  };
  const near = Math.cos(bones.phi) >= 0,
    cuts = {} as Cuts;
  let at = start();
  for (const l of bones.legs) if (l.right !== near) leg(l);
  cuts.far = [at, start()];
  at = start();
  clay.tube(bones.trunk, 24, { patch: patches.trunk, id: 1, floor, puff });
  clay.tube(bones.neck, 16, { patch: patches.neck, id: 2, puff });
  cuts.body = [at, start()];
  at = start();
  for (const l of bones.legs) if (l.right === near) leg(l);
  cuts.near = [at, start()];
  at = start();
  if (p.stow < 0.985) {
    const r = girth(cat);
    clay.tube(closed(wrapped(tail.map((q, i) => [q, r[i], 1]), [0, -1, 0.2])), 12, {
      patch: patches.tail,
      id: 13,
      puff: puff * 1.2,
    });
  }
  cuts.tail = [at, start()];
  return cuts;
}
