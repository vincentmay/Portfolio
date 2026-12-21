/**
 * Her head, as something you could pick up: a skull with cheeks and a muzzle, and two ears that are
 * cups with an inside and an outside. Her face is drawn onto it afterwards, at places on it given
 * as an angle to her left (`lon`, right on the paper when she looks at you) and up (`lat`).
 */
import type { Cat } from "./cat";
import { patches } from "./patches";
import type { Pt } from "./pencil";
import { clamp01, rad } from "./shapes";
import { add, blend, type Clay, unit, type V3 } from "./solid";
import { mix } from "../motion";

const { sin, cos, PI, acos, hypot, exp, max, min, abs } = Math;

/** How far from the middle of a face patch its edge is, in radians, and where on the patch that is. */
const RIM = 1.66,
  EDGE = 0.985;

/** A direction out of her head: right on the paper, up, and out of her face. Where that is on the patch for her face, or for the back of her head. */
export function onDisc([x, y, z]: V3, back: boolean): Pt {
  const a = acos(max(-1, min(1, back ? -z : z))),
    l = hypot(x, y) || 1,
    r = (a / RIM) * 0.5 * EDGE;
  return [0.5 + ((back ? -x : x) / l) * r, 0.5 - (y / l) * r];
}

export const out = (lon: number, lat: number): V3 => {
  const lo = lon * rad,
    la = lat * rad;
  return [sin(lo) * cos(la), sin(la), cos(lo) * cos(la)];
};

/** Where the skin of her head is in a direction, seen from the middle of it, in her own units. */
export function skin(cat: Cat, [x, y, z]: V3): V3 {
  const { build, pose: p } = cat,
    [RX, RY] = build.head,
    near = (a: V3, wide: number) => {
      const c = max(-1, min(1, x * a[0] + y * a[1] + z * a[2]));
      return exp(-((acos(c) / wide) ** 2));
    },
    real = clamp01(build.muzzle * 4 - 0.4),
    muzzle = (build.muzzle + p.pads * 0.05) * near(NOSE, mix(0.5, 0.62, real)),
    stop = real * 0.07 * near([0, 0.17, 0.985], 0.3),
    side = p.cheek > 0.02 ? p.cheek * (7 / RX) * exp(-((acos(max(-1, min(1, x * STASH(p.side)[0] + y * STASH(p.side)[1]))) / 0.42) ** 4)) : 0,
    k = 1 + muzzle - stop + side,
    // one of them has a small pointed face, the other one is all cheeks
    wide = 1 - build.cheek * y,
    high = y < 0 ? 0.95 : 1 - 0.06 * y * y;
  return [x * RX * k * wide, y * RY * k * high, z * RX * build.deep * k];
}
const NOSE = unit([0, -0.52, 0.85]);
const STASH = (side: number): V3 => [sin(side * 0.8), -cos(side * 0.8), 0];

/** Turned the way she looks: right and up on the paper, and towards you. */
export function turned(cat: Cat, [a, b, c]: V3): V3 {
  const { yaw, pitch } = cat.looks,
    b1 = b * cos(pitch) + c * sin(pitch),
    c1 = c * cos(pitch) - b * sin(pitch);
  return [a * cos(yaw) + c1 * sin(yaw), b1, c1 * cos(yaw) - a * sin(yaw)];
}

/** The other way round: what on her head is in this direction from its middle, on the paper. */
export function facing(cat: Cat, [x, y, z]: V3): V3 {
  const { yaw, pitch } = cat.looks,
    a = x * cos(yaw) - z * sin(yaw),
    c = x * sin(yaw) + z * cos(yaw);
  return [a, y * cos(pitch) - c * sin(pitch), y * sin(pitch) + c * cos(pitch)];
}

/** From the paper, relative to the middle of her head, to where that is on a cat heading `phi`. */
const onto = (cat: Cat, at: V3, phi: number, v: V3): V3 => {
  const [x, y, d] = turned(cat, v),
    r = cat.pose.roll,
    X = x * cos(r) + y * sin(r),
    Y = x * sin(r) - y * cos(r);
  return add(at, [X * cos(phi) + d * sin(phi), Y, -X * sin(phi) + d * cos(phi)]);
};

/** Her head at `at`, on a cat heading `phi`. */
export function head(cat: Cat, clay: Clay, at: V3, phi: number) {
  const { build, pose: p } = cat,
    [RX, RY] = build.head,
    put = (v: V3) => onto(cat, at, phi, v),
    way = (v: V3) => unit(add(put(v), at, -1)),
    from = clay.corners;
  for (const back of [false, true]) {
    const [px, py, pw, ph] = patches[back ? "nape" : "face"],
      rows = back ? 9 : 15,
      around = 48,
      dir = (i: number, j: number): V3 => {
        const a = max(1e-3, (i / (rows - 1)) * (PI / 2 + 0.03)),
          t = (j / around) * 2 * PI;
        return [sin(a) * sin(t), -sin(a) * cos(t), back ? -cos(a) : cos(a)];
      };
    clay.sheet(
      rows,
      around + 1,
      (i, j) => {
        const d = dir(i, j),
          q = skin(cat, d),
          // the fur on her cheeks sticks out a little
          fluff = j % 2 && d[1] < -0.1 && d[1] > -0.66 && abs(d[2]) < 0.35 ? 1.03 : 1;
        return put([q[0] * fluff, q[1] * fluff, q[2]]);
      },
      (i, j) => {
        const [u, v] = onDisc(dir(i, j), back);
        return [px + pw * u, py + ph * v];
      },
      way([0, 0, back ? -1 : 1]),
      { patch: patches[back ? "nape" : "face"], id: 14 },
      { loop: true, pole: way([0, 0, back ? -1 : 1]) },
    );
  }
  const skull: [number, number] = [from, clay.corners];
  for (const side of [-1, 1]) {
    const lie = side < 0 ? p.earL : p.earR,
      w = side < 0 ? p.swL : p.swR,
      [c, s] = [cos(w * 0.75), sin(w * 0.75)],
      [far, tall] = build.ear,
      spot = (a: number, b: number, d: number): V3 => [a * side * RX, b * RY, d * RX * build.deep],
      /** The cup turns on its foot. */
      cup = (a: number, b: number, d: number) => {
        const x = a - 0.58,
          z = d + 0.06;
        return spot(0.58 + x * c + z * s, b - max(0, w) * 0.05, z * c - x * s - 0.06);
      },
      inner = cup(build.ears, 0.86, 0.34),
      outer = cup(0.96, 0.24, -0.06),
      heel = cup(0.6, 0.58, -0.46),
      tip = spot(
        far + lie * 0.36 + w * 0.42 + p.sway * side * 0.4,
        tall - lie * 0.8 - max(0, w) * 0.46,
        -0.1 - lie * 0.5 - w * 0.1,
      ),
      rows = 8,
      wide = 9,
      mid = blend(inner, outer, 0.5),
      /** Up an edge of it. Cats' ears are leaves, not triangles, and round at the tip. */
      edge = (a: V3, t: number): V3 =>
        add(blend(mid, tip, t), add(a, mid, -1), (1 - t) ** 0.74 + 0.16 * sin(t * PI)),
      cupped = (i: number, j: number, inside: boolean): V3 => {
        const t = 1 - (1 - i / (rows - 1)) ** 1.5 * 0.995 - 0.004,
          u = j / (wide - 1),
          across = blend(edge(inner, t), edge(outer, t), u),
          deep = add(heel, mid, -1),
          k = 4 * u * (1 - u) * (1 - t) ** 0.8;
        return add(across, deep, k * (inside ? 0.62 : 1));
      },
      back = add(heel, mid, -1);
    for (const inside of [false, true]) {
      const patch = patches[inside ? "earIn" : "earOut"],
        [px, py, pw, ph] = patch;
      clay.sheet(
        rows,
        wide,
        (i, j) => put(cupped(i, j, inside)),
        (i, j) => [
          px + pw * (0.04 + (0.92 * j) / (wide - 1)),
          py + ph * (0.96 - (0.92 * i) / (rows - 1)),
        ],
        way(inside ? [-back[0], -back[1], -back[2]] : back),
        { patch, id: side < 0 ? 15 : 16 },
      );
    }
  }
  return { skull, ears: [skull[1], clay.corners] as [number, number] };
}
