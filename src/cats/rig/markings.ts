/**
 * What colour they are, everywhere on them, from photographs of the real ones. A place on her body
 * is given the way you would point at it on a standing cat: `a` is how far from her hips (0) to her
 * shoulders (1), `h` how high between the ground (0) and her back (1), and which side. Her fur is then painted hair by hair: every hair asks here
 * what colour it is, so an edge between two colours is as ragged as real fur.
 */
import type { Ink } from "./look";
import { clamp01 } from "./shapes";

const { hypot, abs, floor, max, min, sin, cos, PI } = Math;

export type Spot = {
  part: "trunk" | "neck" | "thigh" | "fore" | "hind" | "paw" | "tail" | "ear";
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
    [0.56, 0.86, 0.2, 0.3, 0.34],
    [0.4, 0.66, 0.16, 0.2, 0.2],
    [0.2, 1, 0.16, 0.18, 0.2],
  ],
  left: [
    [0.52, 0.86, 0.22, 0.2, 0.34],
    [0.74, 0.62, 0.1, 0.2, 0.22],
  ],
};

/** Manuka: black with ginger burnt through it, a white bib, belly and feet. */
export function manuka(p: Spot): Colour {
  const { a, h, z, up, right, s, round } = p,
    n = noise(a * 7 + 3, h * 9, right ? 1.5 : 7.5),
    m = noise(a * 19, h * 23, right ? 3.1 : 9.7),
    is = (d: number) => d * 2 + n * 0.5 + m * 0.12 > 0;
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

/** Marla: smoky brown, dark along her back, with broken stripes and swirls, and rust where the light gets in. */
export function marla(p: Spot, r: Dice): Colour {
  const { a, h, z, up, right, s, round } = p,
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
    if (-up - 0.5 + n * 0.14 + m * 0.1 + (r() - 0.5) * 0.12 > 0 && s > 0.1) return "white";
    if (-up - 0.2 + n * 0.14 > 0) return r() < 0.4 ? "warm" : "soft";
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
});
