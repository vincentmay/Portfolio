/** What is on her bones: her body, her neck, four legs with a paw each, and her tail, all as rings of skin. */
import type { Bones, Leg } from "./bones";
import type { Cat } from "./cat";
import { patches } from "./patches";
import { head } from "./skull";
import { clamp01, mix } from "../../lib/maths";
import { hangTie, putOn } from "./outfit";
import { girth } from "./tail";
import {
  add,
  blend,
  type Clay,
  cross,
  dot,
  far,
  mul,
  type Ring,
  square,
  sub,
  unit,
  type V3,
} from "./solid";

const { min, max, PI, sin } = Math;

/** Where each part of her starts and ends in the clay. */
export type Cuts = {
  body: [number, number];
  near: [number, number];
  far: [number, number];
  tail: [number, number];
  /** Her skull without her ears, her ears, and all of the above together. */
  skull: [number, number];
  ears: [number, number];
  all: [number, number];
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

/** Half a ball in rows of rings: out of her, along the bone and up, and where that is on a round patch. */
const DOME = Array.from({ length: 9 * 25 }, (_, k): [number, number, number, number, number] => {
  const i = Math.floor(k / 25),
    u = (i / 8) * 1.75,
    t = ((k % 25) / 24) * 2 * PI,
    r = (i / 8) * 0.49;
  return [
    Math.cos(u),
    sin(u) * Math.cos(t),
    sin(u) * sin(t),
    0.5 + r * Math.cos(t),
    0.5 - r * sin(t),
  ];
});

/** Along a limb: its fur is lost in hers for a while, all its own at `at`, and from there on it gets an edge. */
const grown = (at: number, root: number, edge: number) => (t: number) => (t - at) / (t < at ? root : edge);

export function flesh(cat: Cat, bones: Bones, tail: V3[], clay: Clay, floor: number): Cuts {
  const { pose: p, build } = cat,
    fat = build.limb,
    start = () => clay.corners;
  const cuts = {} as Cuts;
  const leg = (l: Leg) => {
    const side = l.right ? 1 : -1,
      [a, b, w, e] = l.j,
      f = l.fore ? bones.bow : bones.aft,
      // the front of a leg is square to the hinge of its elbow or knee, wherever the leg goes
      front = cross(unit(sub(b, a)), f.out),
      shade = 1 - 0.13 * clamp01(-side * Math.cos(bones.phi) * 1.4 - 0.1);
    if (!l.fore) {
      const axis = unit(sub(b, a)),
        d = far(a, b),
        out = square(f.out, axis),
        k = p.hipR;
      // a dome on her side. its middle is the middle of the patch, so nothing on it runs together anywhere
      const middle = add(add(a, axis, d * 0.5 - 1), f.out, side * k * 0.06),
        size = [d * 0.5 + k * 0.38, k * mix(0.6, 0.72, clamp01(p.haunch)), k * 0.38 + 1],
        up = cross(axis, out),
        patch = patches[l.right ? "thighR" : "thighL"],
        way = mul(out, side),
        // where her shank goes on from it, seen from the middle of the patch
        on = sub(blend(b, w, 0.35), middle),
        go = Math.atan2(dot(on, up), dot(on, axis));
      clay.sheet(
        9,
        25,
        (i, j) => {
          const [m, n, o] = DOME[i * 25 + j],
            [e, f, g] = [m * size[2], n * size[0], o * size[1]],
            q: V3 = [
              middle[0] + way[0] * e + axis[0] * f + up[0] * g,
              min(floor, middle[1] + way[1] * e + axis[1] * f + up[1] * g),
              middle[2] + way[2] * e + axis[2] * f + up[2] * g,
            ];
          return clay.warp ? clay.warp(q) : q;
        },
        (i, j) => {
          const [, , , u, v] = DOME[i * 25 + j];
          return [patch[0] + patch[2] * u, patch[1] + patch[3] * v];
        },
        way,
        {
          patch,
          id: l.right ? 3 : 4,
          shade,
          // it comes out of her hip and goes on into her shank: only her knee has an edge
          grows: (t, q) => {
            const turn = (at: number) => Math.cos(q * 2 * PI - at);
            return (0.2 - t) * 3 + max(0, turn(0) * 4 * t) - max(0, turn(go) * 3 - 1.8);
          },
        },
        { loop: true, pole: way },
      );
    }
    const line = through(
      l.fore
        ? [
            // broad where it comes out of her shoulder, then a slim straight arm
            [a, 7.8 + fat, 0.66],
            [b, 5.5 + fat, 0.78],
            [w, 3.5 + fat * 0.6, 0.96],
            [add(e, l.toes, 0.8), 3.6 + fat * 0.6, 1.05],
          ]
        : [
            [blend(a, b, 0.4), 6.4 + fat, 0.7],
            [b, 6 + fat, 0.76],
            [w, 3.5 + fat * 0.6, 0.86],
            [add(e, l.toes, 0.8), 3.5 + fat * 0.6, 1.02],
          ],
      5,
    );
    const rings = closed(wrapped(line, front)),
      skin = {
        patch: patches[l.fore ? (l.right ? "foreR" : "foreL") : l.right ? "hindR" : "hindL"],
        id: (l.fore ? 5 : 7) + (l.right ? 0 : 1),
        floor: floor + l.low,
        shade,
        // folded up, her upper arm would be a ring on her shoulder: an arm only shows from the elbow down
        grows: l.fore ? grown(0.3, 0.24, 0.1) : grown(0.22, 0.22, 0.14),
      };
    clay.tube(rings, 12, skin);
    if (l.fore) putOn(cat, clay, "fore", rings, 12, skin);
    const top = square(l.top, l.toes);
    // the one that was crushed is slimmer, and runs out to a point
    const crushed = cat.coat === "calico" && !l.fore && l.right,
      k = build.paw;
    clay.ball(
      add(add(e, l.toes, crushed ? 2.8 : 2.5), top, -0.3),
      l.toes,
      top,
      cross(top, l.toes),
      crushed
        ? [6.7 * k, 3.6 * k, 3.5 * k]
        : [6.1 * k, (3.9 + fat * 0.3) * k, (4.9 + fat * 0.35) * k],
      10,
      14,
      {
        patch: patches[l.fore ? (l.right ? "pawFR" : "pawFL") : l.right ? "pawHR" : "pawHL"],
        id: (l.fore ? 9 : 11) + (l.right ? 0 : 1),
        floor: floor + l.low,
        grows: grown(0.3, 0.25, 0.12),
      },
      (3.4 + fat * 0.3) * k,
    );
  };
  const near = Math.cos(bones.phi) >= 0;
  let at = start();
  for (const l of bones.legs) if (l.right !== near) leg(l);
  cuts.far = [at, start()];
  at = start();
  clay.tube(bones.trunk, 24, {
    patch: patches.trunk,
    id: 1,
    floor,
  });
  clay.tube(bones.neck, 16, { patch: patches.neck, id: 2 });
  putOn(cat, clay, "trunk", bones.trunk, 24, { patch: patches.trunk, id: 1, floor });
  putOn(cat, clay, "neck", bones.neck, 16, { patch: patches.neck, id: 2 });
  hangTie(cat, clay, bones, floor);
  cuts.body = [at, start()];
  at = start();
  for (const l of bones.legs) if (l.right === near) leg(l);
  cuts.near = [at, start()];
  at = start();
  if (p.stow < 0.985) {
    const r = girth(cat),
      rings = wrapped(tail.map((q, i) => [q, r[i], 1]), [0, -1, 0.2]);
    clay.tube(closed(rings), 12, {
      patch: patches.tail,
      id: 13,
      grows: grown(0.1, 0.08, 0.05),
    });
  }
  cuts.tail = [at, start()];
  Object.assign(cuts, head(cat, clay, bones.head, bones.phi));
  cuts.all = [cuts.far[0], start()];
  return cuts;
}
