/**
 * What colour they are, everywhere on them, from photographs of the real ones. A place on her body
 * is given the way you would point at it on a standing cat: `a` is how far from her hips (0) to her
 * shoulders (1), `h` how high between the ground (0) and her back (1), and which side. On her head
 * it is the angle to her left and up. Her fur is then painted hair by hair: every hair asks here
 * what colour it is, so an edge between two colours is as ragged as real fur.
 */
import type { Ink } from "./look";
import { clamp01 } from "./shapes";

const { hypot, abs, floor, max, min, sin, cos, atan2, PI } = Math;

export type Spot = {
  part: "trunk" | "neck" | "thigh" | "fore" | "hind" | "paw" | "tail" | "head" | "ear";
  right: boolean;
  a: number;
  h: number;
  /** How far from her middle, 0 to 1, how much it faces up (1) or down (-1), and forwards. */
  z: number;
  up: number;
  front: number;
  /** Along a leg or her tail, and round it: 0 is its front, a half its back. */
  s: number;
  round: number;
  /** On her head. */
  lon: number;
  lat: number;
};
/** Any of her colours, or one of its own. */
type Colour = keyof Ink | `#${string}`;
type Dice = () => number;

const hash = (x: number, y: number, z: number) => {
  const v = sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453;
  return v - floor(v);
};
/** Soft noise from -1 to 1. */
export function noise(x: number, y: number, z = 0) {
  const [i, j, k] = [floor(x), floor(y), floor(z)],
    s = (v: number) => v * v * (3 - 2 * v),
    [u, v, w] = [s(x - i), s(y - j), s(z - k)],
    l = (a: number, b: number, t: number) => a + (b - a) * t,
    c = (dx: number, dy: number, dz: number) => hash(i + dx, j + dy, k + dz);
  return (
    l(
      l(l(c(0, 0, 0), c(1, 0, 0), u), l(c(0, 1, 0), c(1, 1, 0), u), v),
      l(l(c(0, 0, 1), c(1, 0, 1), u), l(c(0, 1, 1), c(1, 1, 1), u), v),
      w,
    ) *
      2 -
    1
  );
}
/** 1 well inside a stroke from one place to another, 0 at its edge, less outside. */
const lies = (x: number, y: number, [x0, y0, x1, y1, w]: readonly [number, number, number, number, number, ...unknown[]]) => {
  const dx = x1 - x0,
    dy = y1 - y0,
    t = clamp01(((x - x0) * dx + (y - y0) * dy) / (dx * dx + dy * dy || 1));
  return 1 - hypot(x - x0 - dx * t, y - y0 - dy * t) / w;
};
/** 1 in the middle of an oval on her face, 0 on its edge. */
const oval = (lon: number, lat: number, x: number, y: number, a: number, b: number, turn = 0) => {
  const [c, s] = [cos(turn), sin(turn)],
    [u, v] = [lon - x, lat - y];
  return 1 - hypot((u * c + v * s) / a, (v * c - u * s) / b);
};

/** A stroke of one colour on her side: from, to, how wide, and what colour. */
type Flame = readonly [a0: number, h0: number, a1: number, h1: number, w: number, tint: Colour];

/** Her right side: a ginger collar that runs down the front of her shoulder, and a flame down her thigh. */
const RIGHT: Flame[] = [
  [0.98, 1, 0.94, 0.7, 0.085, "warm"],
  [1.02, 0.8, 1.02, 0.56, 0.045, "warm"],
  [0.07, 0.84, 0.18, 0.58, 0.066, "warm"],
  [0.19, 0.58, 0.4, 0.46, 0.036, "soft"],
  [-0.25, 0.8, -0.25, 0.5, 0.048, "warm"],
  [0, 0.42, -0.08, 0.3, 0.075, "soft"],
];
/** Her left side is blacker: the collar again, and one long band that curls down in front of her thigh. */
const LEFT: Flame[] = [
  [1, 1, 0.98, 0.62, 0.06, "warm"],
  [-0.01, 0.88, 0.05, 0.62, 0.042, "warm"],
  [0.05, 0.62, 0.24, 0.45, 0.05, "soft"],
  [-0.26, 0.72, -0.25, 0.5, 0.032, "deep"],
];
/** Where ginger is burnt through the black in small ragged licks: where, how far that reaches, and how much of it there is. */
type Embers = readonly [a: number, h: number, ra: number, rh: number, much: number];
const SCORCHED: Record<"right" | "left", Embers[]> = {
  right: [
    [0.56, 0.86, 0.2, 0.3, 0.46],
    [0.4, 0.66, 0.16, 0.2, 0.28],
    [0.2, 1, 0.16, 0.18, 0.2],
  ],
  left: [
    [0.52, 0.86, 0.22, 0.2, 0.34],
    [0.74, 0.62, 0.1, 0.2, 0.22],
  ],
};

/** Manuka: black with ginger burnt through it, a white bib, belly and feet. */
export function manuka(p: Spot): Colour {
  const { a, h, z, up, right, s, round, lon, lat } = p,
    n = noise(a * 7 + 3, h * 9, right ? 1.5 : 7.5),
    m = noise(a * 19, h * 23, right ? 3.1 : 9.7),
    is = (d: number) => d * 2 + n * 0.5 + m * 0.12 > 0;
  if (p.part === "head") return manukaHead(lon, lat);
  if (p.part === "ear") return "base";
  if (p.part === "paw") return "white";
  if (p.part === "tail") {
    // black, with a few ragged patches that do not go all the way round, a pale band and a pale ring before the dark tip
    const pale = max(1 - abs(s - 0.57) / 0.06, 1 - abs(s - 0.91) / 0.026),
      [c, o] = [cos(round * 2 * PI), sin(round * 2 * PI)],
      q = noise(s * 11 + 2, c * 1.3 + 5, o * 1.3 + 5) + noise(s * 27, c * 3 + 9, o * 3 + 9) * 0.15;
    if (pale + q * 0.8 > 0.1) return "soft";
    if (s < 0.46 && q > 0.3 - (s < 0.1 ? 0.4 : 0)) return "warm";
    if (s > 0.66 && s < 0.9 && q > 0.42) return "deep";
    return "base";
  }
  if (p.part === "fore") return s > 0.86 + noise(round * 9, right ? 1 : 2) * 0.03 ? "white" : "base";
  if (p.part === "hind") {
    // white foot, a ginger band, and a black heel with a thin ginger edge
    const j = s + noise(round * 7, right ? 3 : 4) * 0.035;
    if (j > 0.86) return "white";
    if (j > 0.74) return "soft";
    if (j > 0.52) return abs(abs(round) - 0.27) < 0.035 ? "warm" : "base";
    return is((right ? 0.6 : 0.25) - abs(s - 0.3) * 2) ? (right ? "soft" : "warm") : "base";
  }
  // right in the middle of all that white, a black strip: down her chest and on to the top of her belly.
  // when she sits it looks like a zipper, or a tie
  if (strip(p) > n * 0.02) return "base";
  if (p.part === "neck" || a > 0.94) {
    // her bib: broad under her chin and up behind her left cheek, narrower between her legs
    const wide =
        p.part === "neck"
          ? -0.02 - (right ? 0 : 0.3) * clamp01(s * 1.4)
          : 0.5 - clamp01((h - 0.4) / 0.4) * 0.45,
      d = p.part === "neck" ? -up - wide : p.front - 0.25 - wide + (0.6 - z) * 0.55 - max(0, up) * 1.4;
    if (d + n * 0.16 + m * 0.03 > 0) return "white";
  }
  if (p.part === "neck") return is(0.34 - max(0, up - 0.5) * 0.7 + n * 0.45) ? "warm" : "base"; // ginger runs down behind her ears
  if (p.part === "trunk" && up < -0.5 + n * 0.12 && a > 0.02) return "white";
  if (p.part === "trunk" && up > 0.55 && is(lies(a, z, [0.86, 0, 1, 0.1, 0.14]))) return "warm"; // between her shoulder blades
  for (const f of right ? RIGHT : LEFT) if (is(lies(a, h, f))) return f[5];
  // licks of it, leaning back as they go down, thickest in the middle of a patch and gone at its edge
  let much = 0;
  for (const [x, y, ra, rh, k] of SCORCHED[right ? "right" : "left"])
    much = max(much, k * (1.25 - hypot((a - x) / ra, (h - y) / rh)));
  if (much > 0) {
    const lean = a - (1 - h) * 0.22 + noise(a * 3.1, h * 3.7, right ? 21 : 27) * 0.09,
      q = noise(lean * 15, h * 4.6, right ? 11 : 17) * 0.8 + noise(lean * 31, h * 11, right ? 13 : 19) * 0.35;
    if (q > 0.56 - much) return q > 0.86 - much || !right ? (right ? "warm" : "deep") : "deep";
  }
  return "base";
}

/** How deep inside her black strip a place on her front is: more than 0 is in it. */
export function strip({ part, a, h, z, up, front, right }: Spot) {
  if (part !== "trunk" || a < 0.42 || (up > -0.3 && front < 0.3)) return -1;
  const down = a > 0.98 ? clamp01((0.66 - h) / 0.28) * 0.4 : 0.4 + (0.98 - a);
  return 0.17 * min(1, down * 6) * min(1, (0.98 - down) * 3.4) - z * (right ? 0.9 : 1.1);
}

/** Seen from the front: ginger and cream round her right eye, black all over the left side, and the smudge on her nose. */
function manukaHead(lon: number, lat: number): Colour {
  const n = noise(lon / 11 + 40, lat / 11 + 40) * 0.2 + noise(lon / 4, lat / 4) * 0.05,
    is = (d: number) => d + n > 0,
    sure = (d: number) => d + n * 0.4 > 0,
    x = abs(lon);
  // the smudge: beside her nose, a little on it, and down to her lip
  if (sure(oval(lon, lat, -14, -27, 9.5, 10.5, 0.35)) || lies(lon, lat, [-14, -34, -4, -40, 5]) > 0) return "base";
  if (sure(oval(lon, lat, 35, -56, 13, 7.5, 0.3))) return "base"; // a thumbprint under her left cheek
  if (lies(lon, lat, [17, -45, 31, -39, 2.6]) + n > 0) return "base"; // and a small one at the corner of her mouth
  if (is(oval(lon, lat, 0, -57, 14, 6)) && lat < -51) return "soft"; // her chin
  // the black comes down over her crown to a ragged point between her eyes, and past her nose on the left
  const peak = 7 + x * 0.55 + n * 34,
    bridge = 11.5 + n * 6;
  if (lon > bridge && lat > -10 - (lon - 12) * 1.05 + n * 16 && lat > -29 + n * 12 && lon < 88) return "base";
  if (x < 12 && lat > -27 && lat < peak) {
    // down her nose: white at the top, ginger from there to the tip, a little to her left
    return lat < 1 + n * 26 && lon > -5 + clamp01((lat + 10) / 12) * 9 + n * 10 && lon < 12 ? "warm" : "white";
  }
  if (lies(lon, lat, [-13, 8, -16, 26, 3]) + n > 0) return "soft"; // one lick up her forehead
  if (lat < -26 + n * 14 && x < 104) return "white"; // her cheeks and her throat
  if (lon < 0 && lon > -92 && lat < 26) {
    if (sure(oval(lon, lat, -66, -19, 21, 9.5, -0.1))) return "base"; // a black patch on her right cheek
    if (sure(lies(lon, lat, [-58, 12, -66, -12, 4.5]))) return "base"; // and a streak up to her temple
    if (sure(oval(lon, lat, -20, -9, 17, 19)) || sure(oval(lon, lat, -46, 1, 9, 9))) return "glow"; // cream round her eye
    if (is(oval(lon, lat, -43, -14, 15, 10, 0.25))) return "warm"; // and ginger under that
    if (is(oval(lon, lat, -48, 8, 36, 17, 0.15))) return n > 0.09 && lat > 9 ? "deep" : "warm";
  }
  // behind: black between her ears, and from there down ginger with black in it
  if (x > 88 && lat < 42 + n * 40) return n > -0.07 ? "warm" : "base";
  if (lon < -60 && lat < 34) return n > 0 ? "warm" : "base";
  return "base";
}

/** Marla: smoky brown, dark along her back, with broken stripes and swirls, and rust where the light gets in. */
export function marla(p: Spot, r: Dice): Colour {
  const { a, h, z, up, right, s, round, lon, lat } = p,
    side = right ? 2.3 : 8.1,
    n = noise(a * 5 + 1, h * 6, side),
    m = noise(a * 15, h * 17, side + 3) * 0.3;
  /** What is between the stripes: grey-brown, paler here, rusty there. */
  const ground = (light = 0): Colour => {
      const q = noise(a * 3.4 + 9, h * 4.4, side + 1) + m * 0.3 + (r() - 0.5) * 0.17;
      return q > 0.36 ? "warm" : q < -0.3 + light * 0.8 ? "soft" : "base";
    },
    band = (v: number, wide: number) => {
      const f = v - floor(v);
      return min(f, 1 - f) * 2 < wide + m * 0.12 + (r() - 0.5) * 0.03;
    };
  if (p.part === "head") return marlaHead(lon, lat, r);
  if (p.part === "ear") return s > 0.78 || r() < 0.25 ? "dark" : r() < 0.3 ? "base" : "back";
  if (p.part === "paw") return r() < 0.07 ? "back" : "paw";
  if (p.part === "tail") {
    // thin and dark, with rings you only just see
    const top = cos(round * 2 * PI);
    if (s > 0.74 + m * 0.05 || band(s * 7.2 + 0.2 + top * 0.05, 0.5 + top * 0.14)) return "dark";
    return top > -0.2 + n * 0.3 || r() < 0.4 ? "back" : ground(0);
  }
  if (p.part === "fore" || p.part === "hind") {
    if (s > 0.93) return "paw";
    const outer = 1 - min(1, abs(round) * 1.7); // the back of a leg is paler, the stripes end there
    if (s > 0.16 && band(s * (p.part === "fore" ? 6.4 : 6) + n * 0.12 + abs(round) * 0.45, 0.2 + outer * 0.3)) return "dark";
    return r() < 0.3 ? "soft" : ground(0.12);
  }
  if (p.part === "neck") {
    if (-up - 0.12 + n * 0.14 + m * 0.1 + (r() - 0.5) * 0.12 > 0 && s > 0.2) return "white";
    if (-up + 0.08 + n * 0.14 > 0) return r() < 0.55 ? "warm" : "soft";
    if (up > 0.72 + n * 0.2) return "dark";
    return band(s * 2.6 + up * 0.35 + n * 0.3, 0.42) ? "dark" : ground(0.1);
  }
  if (a > 0.98 && p.front > 0.2) {
    // a small white bib with rust under it, then grey, with two dark necklaces
    const top = h - 0.52 + n * 0.05 + m * 0.03;
    if (top > 0 && z < 0.72 && up < 0.35) return "white";
    if (top > -0.07 && z < 0.8) return r() < 0.65 ? "warm" : "soft";
    return band(h * 6.5 + z * 0.9 + n * 0.4, 0.34) ? "dark" : ground(0.25);
  }
  if (up < -0.56 + n * 0.14 + (r() - 0.5) * 0.2) return m > 0.42 ? "back" : r() < 0.6 ? "soft" : r() < 0.6 ? "glow" : "warm";
  if (up > 0.965 + n * 0.03) return "dark"; // along her spine
  if (up > 0.8 + n * 0.12) return r() < 0.42 - n * 0.5 ? "dark" : r() < 0.3 + n * 0.5 ? "deep" : "back";
  // round her haunch in arcs, down her ribs in broken stripes, each one wide at the top
  const haunch = hypot((a + 0.02) * 0.95, h - 0.42),
    arcs = p.part === "thigh" || (haunch < 0.36 && a < 0.2);
  if (arcs) return band(haunch * 7.4 + n * 0.22 + 0.35, 0.46) ? "dark" : ground();
  const wide = 0.24 + clamp01((h - 0.42) / 0.5) * 0.36 + noise(a * 9, h * 5, side + 6) * 0.2;
  if (band(a * 5.6 + (1 - h) * 0.6 + n * 0.3 + 0.1, wide)) return h > 0.7 || r() < 0.9 ? "dark" : "back";
  return h > 0.86 && r() < 0.5 ? "back" : ground(a > 0.8 ? 0.2 : 0);
}

function marlaHead(lon: number, lat: number, r: Dice): Colour {
  const n = noise(lon / 9 + 20, lat / 9 + 20) * 0.2 + noise(lon / 3.5, lat / 3.5) * 0.035 + (r() - 0.5) * 0.1,
    is = (d: number) => d + n > 0,
    x = abs(lon),
    ground = (): Colour => (r() < 0.24 ? "soft" : r() < 0.05 ? "back" : "base");
  if (is(oval(x, lat, 9, -40, 17, 12)) || (lat < -47 && x < 62 && is(0.1))) return "white";
  if (lat < -40 && x < 90) return r() < 0.5 ? "soft" : "white";
  if (lat < 9 && lat > -26 && x < 5.6 + n * 7 - clamp01((lat + 6) / 14) * 3) return r() < 0.8 ? "warm" : "deep"; // her nose is ochre
  if (is(oval(x, lat, 12, -12, 5, 12, -0.3))) return "soft";
  // stripes on her forehead that run back into a dark cap, and on from there down her nape
  const v = lat - 24;
  if (v > -4 && x < 80) {
    const lines = [3.2 + v * 0.02, 12 + v * 0.06, 23 + v * 0.2],
      w = 2.2 + v * 0.05;
    for (const [i, l] of lines.entries()) if (v > [8, -4, 0][i] && abs(x - l) < w + n * 3) return "dark";
    if (v > 40 + n * 30 && x < 60) return "dark";
  }
  if (is(oval(lon, lat, -104, -24, 8, 13, 0.4))) return "white"; // one white tuft behind her right cheek, for no reason
  if (x > 100) {
    if (x > 166 + n * 20) return "dark";
    const f = ((x + lat * 0.25) / 17) % 1;
    if (lat > -40 && f < 0.36 + n) return "dark";
    return ground();
  }
  // from the corner of her eye back over her cheek, twice
  if (x > 42 && abs(lat - (4 - (x - 42) * 0.12)) < 3 + (x - 42) * 0.03 + n * 4) return "dark";
  if (x > 38 && abs(lat - (-15 - (x - 38) * 0.1)) < 2.6 + (x - 38) * 0.02 + n * 4) return "dark";
  if (is(oval(x, lat, 27, 19, 15, 6, -0.15)) || is(oval(x, lat, 30, -15, 17, 6, 0.2))) return "soft"; // pale round her eyes
  return ground();
}

export const spotOf = (part: Spot["part"]): Spot => ({
  part,
  right: true,
  a: 0,
  h: 0,
  z: 0,
  up: 0,
  front: 0,
  s: 0,
  round: 0,
  lon: 0,
  lat: 0,
});
export const lonLat = ([x, y, z]: [number, number, number]) => ({
  lon: (atan2(x, z) * 180) / PI,
  lat: (Math.asin(max(-1, min(1, y))) * 180) / PI,
});
