/**
 * Her head, as something you could pick up: a skull with cheeks and a muzzle, and two ears that are
 * cups with an inside and an outside. Her face is drawn onto it afterwards, at places on it given
 * as an angle to her left (`lon`, right on the paper when she looks at you) and up (`lat`).
 */
import type { Cat } from "./cat";
import { festive } from "./outfit";
import { patches } from "./patches";
import type { Pt } from "../../drawing/pencil";
import { add, blend, type Clay, unit, type V3 } from "./solid";
import { clamp01, mix, rad } from "../../lib/maths";

const { sin, cos, PI, acos, hypot, exp, max, min, abs, floor } = Math;

/** How far from the middle of a face patch its edge is, in radians, and where on the patch that is. */
const RIM = 1.66,
  EDGE = 0.985;

/** A direction out of her head: right on the paper, up, and out of her face. Where that is on the patch for her face, or for the back of her head. */
function onDisc([x, y, z]: V3, back: boolean): Pt {
  const a = acos(max(-1, min(1, back ? -z : z))),
    l = hypot(x, y) || 1,
    r = (a / RIM) * 0.5 * EDGE;
  return [0.5 + ((back ? -x : x) / l) * r, 0.5 - (y / l) * r];
}

/** And back again, from a place on the patch to a direction. */
export function offDisc(u: number, v: number, back: boolean): V3 {
  const x = u - 0.5,
    y = 0.5 - v,
    r = hypot(x, y) || 1e-6,
    a = (r / (0.5 * EDGE)) * RIM,
    s = sin(a) / r;
  return back ? [-x * s, y * s, -cos(a)] : [x * s, y * s, cos(a)];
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
    wide = 1 + build.cheek * -y;
  return [x * RX * k * wide, y * RY * k * (y < 0 ? 0.95 : 1), z * RX * build.deep * k];
}
const NOSE = unit([0, -0.44, 0.9]);
const STASH = (side: number): V3 => [sin(side * 0.8), -cos(side * 0.8), 0];

/** Turned the way she looks: right and up on the paper, and towards you. */
export function turned(cat: Cat, [a, b, c]: V3): V3 {
  const { yaw, pitch } = cat.looks,
    b1 = b * cos(pitch) + c * sin(pitch),
    c1 = c * cos(pitch) - b * sin(pitch);
  return [a * cos(yaw) + c1 * sin(yaw), b1, c1 * cos(yaw) - a * sin(yaw)];
}

/** From the paper, relative to the middle of her head, to where that is on a cat heading `phi`. */
const onto = (cat: Cat, at: V3, phi: number) => {
  const r = cat.pose.roll,
    way = (v: V3): V3 => {
      const [x, y, d] = turned(cat, v),
        X = x * cos(r) + y * sin(r);
      return [X * cos(phi) + d * sin(phi), x * sin(r) - y * cos(r), -X * sin(phi) + d * cos(phi)];
    },
    // the same for every point of her head, so it is worked out once
    [a, b, c] = [way([1, 0, 0]), way([0, 1, 0]), way([0, 0, 1])];
  return ([x, y, z]: V3): V3 => [
    at[0] + a[0] * x + b[0] * y + c[0] * z,
    at[1] + a[1] * x + b[1] * y + c[1] * z,
    at[2] + a[2] * x + b[2] * y + c[2] * z,
  ];
};

/** A place on the skin of her face, in space, and which way is out of her there. */
export function onFace(cat: Cat, at: V3, phi: number, lon: number, lat: number): [at: V3, out: V3] {
  const put = onto(cat, at, phi),
    d = out(lon, lat);
  return [put(skin(cat, d)), unit(add(put(d), at, -1))];
}

/** Rows and columns of her face and of the back of her head. */
const AROUND = 36,
  ROWS = [15, 9];
type Grid = { dir: V3[]; uv: Pt[]; made: V3[]; pads: number; cheek: number; side: number };
const grids = new Map<string, Grid>();
/** The skin of her head, before she turns it. It is only made again when she blows up her cheeks. */
function shaped(cat: Cat, back: boolean): Grid {
  const { pads, cheek, side } = cat.pose,
    key = cat.coat + back,
    rows = ROWS[+back],
    [px, py, pw, ph] = patches[back ? "nape" : "face"];
  let g = grids.get(key);
  if (!g) {
    const dir = Array.from({ length: rows * (AROUND + 1) }, (_, k): V3 => {
      const a = max(1e-3, (floor(k / (AROUND + 1)) / (rows - 1)) * (PI / 2 + 0.03)),
        t = ((k % (AROUND + 1)) / AROUND) * 2 * PI;
      return [sin(a) * sin(t), -sin(a) * cos(t), back ? -cos(a) : cos(a)];
    });
    const uv = dir.map((d): Pt => {
      const [u, v] = onDisc(d, back);
      return [px + pw * u, py + ph * v];
    });
    grids.set(key, (g = { dir, uv, made: [], pads: -1, cheek: 0, side: 0 }));
  }
  if (abs(g.pads - pads) > 0.01 || abs(g.cheek - cheek) > 0.01 || (cheek > 0.02 && g.side !== side)) {
    g.made = g.dir.map((d) => skin(cat, d));
    Object.assign(g, { pads, cheek, side });
  }
  return g;
}

/** Her head at `at`, on a cat heading `phi`. */
export function head(cat: Cat, clay: Clay, at: V3, phi: number) {
  const { build, pose: p } = cat,
    [RX, RY] = build.head,
    put = onto(cat, at, phi),
    way = (v: V3) => unit(add(put(v), at, -1)),
    from = clay.corners;
  for (const back of [false, true]) {
    const { made, uv } = shaped(cat, back),
      wide = AROUND + 1,
      pole = way([0, 0, back ? -1 : 1]);
    clay.sheet(
      ROWS[+back],
      wide,
      (i, j) => put(made[i * wide + j]),
      (i, j) => uv[i * wide + j],
      pole,
      { patch: patches[back ? "nape" : "face"], id: 14 },
      { loop: true, pole },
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
        const x = a - 0.53,
          z = d + 0.06;
        return spot(0.53 + x * c + z * s, b - max(0, w) * 0.05, z * c - x * s - 0.06);
      },
      inner = cup(0.12, 0.86, 0.34),
      outer = cup(0.95, 0.24, -0.06),
      heel = cup(0.56, 0.6, -0.48),
      /** Lying down it goes out to the side and back, point first, however long it is. */
      tip = spot(
        far + lie * 0.27 * tall + w * 0.42 * (1 - max(0, lie) * 0.7) + p.sway * side * 0.4,
        tall - lie * (tall - 0.62) * 0.92 - max(0, w) * 0.46 * (1 - max(0, lie) * 0.8),
        -0.1 - lie * 0.27 * tall - w * 0.1,
      ),
      rows = 8,
      wide = 9,
      mid = blend(inner, outer, 0.5),
      /** Up an edge of it. Cats' ears are leaves, not triangles. */
      edge = (a: V3, t: number): V3 => {
        const q = add(blend(a, tip, t), add(a, mid, -1), 0.3 * sin(t * PI) * (1 - t * 0.4));
        return add(q, [0, 1, 0], -0.7 * t ** 6);
      },
      cupped = (i: number, j: number, inside: boolean): V3 => {
        const t = (i / (rows - 1)) * 0.985,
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
  festive?.headgear(cat, clay, at, put, way);
  return { skull, ears: [skull[1], clay.corners] as [number, number] };
}
