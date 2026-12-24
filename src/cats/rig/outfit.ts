/**
 * What they wear to work. Marla, who researches snacks, wears a black turtleneck and round glasses.
 * Manuka, who hunts bugs, wears a navy pinstripe jacket, a white shirt and a red tie.
 * Clothes are clothes: every piece is made from the rings of the part of her it covers and stands
 * off her a little, so it bends, sits and rolls over with her and has a hem of its own. What is on
 * the cloth is painted onto a second coat, by the same places on her as her fur.
 */
import { clamp01, mix, rad } from "../../lib/maths";
import type { Bones } from "./bones";
import type { Cat } from "./cat";
import type { Coat } from "./look";
import type { Spot } from "./markings";
import { ribbon } from "./patches";
import { type Pencil, poly, type Pt } from "../../drawing/pencil";
import { add, blend, type Clay, cross, dot, far, mul, type Ring, type Skinned, square, sub, unit, type V3 } from "./solid";

const { cos, sin, PI, abs, atan2, exp, max, min, hypot } = Math;

const WOOL = "#383431",
  RIB = "#57514b",
  NAVY = "#3d4966",
  DARK = "#2c3654",
  CHALK = "#8d97b3",
  SHIRT = "#f7f3ea",
  TIE = "#c94a3c",
  LINE = "#24201f",
  KNOT = "#9d3529";

/** One piece over one part of her: where along that part it starts and ends, and how far it stands off her on the way. */
export type Piece = { from: number; to: number; off: (t: number) => number };
/** A thick bit of it, round `at`. */
const roll = (t: number, at: number, wide: number) => exp(-(((t - at) / wide) ** 2));

/** What she has on: her fur, what she wears to work, or what she wears everywhere else at Christmas. */
export type Outfit = "fur" | "work" | "christmas";
/** The box with the Christmas things, once somebody has fetched it. */
export let festive: typeof import("./festive") | undefined;
/** Fetches it. Without it they are the cats they always are. */
export async function unpack() {
  festive ??= await import("./festive").catch(() => undefined);
}
export const outfitOf = (atWork: boolean): Outfit => (atWork ? "work" : festive ? "christmas" : "fur");

const clothes: Record<Coat, Record<"trunk" | "neck" | "fore", Piece[]>> = {
  tabby: {
    trunk: [{ from: 0.36, to: 1, off: (t) => 1.2 + 1.2 * roll(t, 0.05, 0.08) }],
    neck: [{ from: 0, to: 0.76, off: (t) => 1.2 + 3.2 * roll(t, 0.82, 0.17) }],
    fore: [{ from: 0, to: 0.6, off: (t) => 0.9 + 1.1 * roll(t, 0.94, 0.09) }],
  },
  calico: {
    trunk: [{ from: 0.36, to: 1, off: (t) => 1.4 + (1 - t) ** 5 }],
    neck: [
      { from: 0, to: 0.42, off: () => 1.6 },
      { from: 0.38, to: 0.62, off: (t) => 1.7 + 1.2 * t },
    ],
    fore: [
      { from: 0, to: 0.57, off: (t) => 0.9 + 0.8 * t },
      { from: 0.54, to: 0.69, off: () => 0.7 },
    ],
  },
};

/** Dresses one part of her. */
export function putOn(cat: Cat, clay: Clay, part: "trunk" | "neck" | "fore", rings: Ring[], around: number, skin: Skinned) {
  const pieces = (cat.dressed ? clothes : festive?.clothes)?.[cat.coat][part];
  if (!pieces) return;
  const n = rings.length,
    walked = [0];
  for (let i = 1; i < n; i++) walked.push(walked[i - 1] + far(rings[i].at, rings[i - 1].at));
  const long = walked[n - 1],
    /** The ring at `u` along her, `off` further out than her skin: straight out of it, also where she is round. */
    ring = (u: number, off: number): Ring => {
      const d = u * long;
      let i = 0;
      while (i < n - 2 && walked[i + 1] < d) i++;
      const [a, b] = [rings[i], rings[i + 1]],
        step = walked[i + 1] - walked[i] || 1,
        t = clamp01((d - walked[i]) / step),
        along = unit(sub(b.at, a.at)),
        slope = (b.top + b.low - a.top - a.low) / 2 / step,
        l = hypot(1, slope),
        grow = (v: number, w: number) => mix(v, w, t) + off / l;
      return {
        at: add(blend(a.at, b.at, t), along, (-slope / l) * off),
        up: unit(blend(a.up, b.up, t)),
        out: unit(blend(a.out, b.out, t)),
        top: grow(a.top, b.top),
        low: grow(a.low, b.low),
        wide: grow(a.wide, b.wide),
      };
    };
  pieces.forEach(({ from, to, off }, k) => {
    const between = walked.map((d) => d / long).filter((u) => u > from + 0.015 && u < to - 0.015),
      cloth = [from, ...between, to].map((u) => ring(u, off((u - from) / (to - from)))),
      /** Turned in to her at the edge: that is what makes it a hem. */
      hem = (u: number, by: number) => {
        const q = ring(u, -0.8);
        return { ...q, at: add(q.at, unit(sub(cloth[1].at, cloth[0].at)), by) };
      };
    clay.tube([hem(from, -0.2), ...cloth, ...(to < 1 ? [hem(to, 0.2)] : [])], around, {
      ...skin,
      id: skin.id + 14 + k * 14,
      from,
      to,
    });
  });
}

/** Bits of her tie from the knot to its point. */
const BITS = 7;
/** What hangs from her neck: how wide each bit of it is, how long, how thick, and how big its knot is. */
export type Strip = { wide: number[]; bit: number; thick: number; knot: V3 };
const necktie: Strip = { wide: [1.5, 1.9, 2.3, 2.7, 3, 3.2, 0.1], bit: 4, thick: 0.7, knot: [2.5, 1.9, 2.8] };
/** Something a tie can lie on. */
type Ball = [at: V3, r: number];
/** Her tie between two pictures: where every bit of it is and was, when that was, and how fast she went. */
export type Strand = { at: V3[]; was: V3[]; time: number; vx: number; vy: number };

/**
 * Her tie, or at Christmas the end of her scarf. It is a strip of cloth and nobody poses it: it hangs from its knot, has some weight, is
 * held back by the air, and lies on whatever it meets: her chest, her sleeves, her paws, the floor.
 */
export function hangTie(cat: Cat, clay: Clay, bones: Bones, floor: number) {
  const strip = cat.coat === "tabby" ? undefined : cat.dressed ? necktie : festive?.scarf;
  if (!strip) {
    cat.tie = undefined;
    return;
  }
  const BIT = strip.bit,
    { bow, chest, head, trunk, neck, legs } = bones,
    lies = clamp01(cat.pose.lie),
    /** Her body as balls, without the rings that round off its end: the last ball is her breast already. */
    body = trunk.slice(7, -5).map((r): Ball => [r.at, r.low + 2.4]),
    /** Everything it can lie on. */
    balls = [...body, ...neck.slice(2, 6).map((r): Ball => [r.at, r.low + 1.6])];
  for (const { fore, j, toes } of legs) {
    if (!fore) continue;
    for (const t of [0.6, 0.8, 1]) balls.push([blend(j[0], j[1], t), mix(7.8, 5.5, t) + 2]);
    for (const t of [0.33, 0.66, 1]) balls.push([blend(j[1], j[2], t), mix(5.5, 3.5, t) + 2]);
    balls.push([blend(j[2], j[3], 0.5), 5], [add(j[3], toes, 2.5), 6]);
  }
  /** Out of all of them. Returns how near the nearest is, and which way is away from it. */
  const out = (p: V3): [V3, near: number, away: V3] => {
    let near = 1e9,
      away: V3 = [0, 0, 1];
    for (const [c, r] of balls) {
      const d = sub(p, c),
        l = hypot(...d) || 1;
      if (l - r < near) {
        near = l - r;
        away = [d[0] / l, d[1] / l, d[2] / l];
      }
      if (l < r) p = add(c, d, r / l);
    }
    if (floor - 1.2 - p[1] < near) ((near = floor - 1.2 - p[1]), (away = [0, -1, 0]));
    return [[p[0], min(p[1], floor - 1.2), p[2]], near, away];
  };
  // the knot is on her breast, right below where her neck comes out of it
  const [breast, r] = body[body.length - 1],
    neckward = sub(head, breast),
    low = min(mix(0.45, -0.6, clamp01(cat.pose.haunch) * (1 - clamp01(cat.pose.tuck))), max(-1, atan2(dot(neckward, bow.up), dot(neckward, bow.along)) - 0.95)),
    knot = add(add(breast, bow.along, cos(low) * r), bow.up, sin(low) * r),
    down = unit(sub(add(trunk[10].at, trunk[10].up, -trunk[10].low), knot)),
    // on her back it lies along her
    pull = unit(blend([0, 1, 0], down, 0.85 * lies)),
    hanging = (): V3[] => Array.from({ length: BITS }, (_, i) => add(knot, pull, BIT * i)),
    /** As long as it is, out of everything, and without a kink. */
    settle = (at: V3[]) => {
      at[0] = knot;
      for (let k = 0; k < 3; k++) {
        for (let i = 1; i < BITS; i++) {
          if (i < BITS - 1) at[i] = blend(at[i], blend(at[i - 1], at[i + 1], 0.5), 0.3);
          at[i] = add(at[i - 1], unit(sub(at[i], at[i - 1])), BIT);
        }
        for (let i = 1; i < BITS; i++) [at[i]] = out(at[i]);
      }
    };
  let tie = cat.tie,
    dt = tie ? cat.time - tie.time : 1;
  const vx = cat.vx * (cat.turn < 0 ? -1 : 1),
    { vy } = cat;
  if (!tie || dt < 0 || dt > 0.6) {
    const at = hanging();
    tie = cat.tie = { at, was: at.map((p) => p), time: 0, vx, vy };
    dt = 0.5;
  }
  // what her body does it hears about through the knot, how fast she goes it feels in the air
  const jolt: V3 = [max(-120, min(120, vx - tie.vx)), max(-120, min(120, vy - tie.vy)), 0];
  for (let left = dt, first = true; left > 1e-4; left -= 1 / 90, first = false) {
    const h = min(left, 1 / 90);
    for (let i = 1; i < BITS; i++) {
      const p = tie.at[i],
        move = sub(p, tie.was[i]),
        speed = hypot(...move),
        keep = min(1, (260 * h) / (speed || 1)) * exp(-5 * h);
      tie.was[i] = p;
      tie.at[i] = [0, 1, 2].map(
        (k) =>
          p[k] +
          move[k] * keep -
          (first ? jolt[k] * 0.35 * h : 0) +
          (pull[k] * 1500 - (k === 0 ? vx * 3.2 : k === 1 ? vy * 1.5 : 0)) * h * h,
      ) as V3;
    }
    settle(tie.at);
    // the knot does not pull it along faster than cloth goes
    tie.was[0] = knot;
  }
  Object.assign(tie, { time: cat.time, vx, vy });
  const line = tie.at;
  let last: V3 | undefined;
  clay.tube(
    line.map((at, i): Ring => {
      const [, near, away] = out(at),
        t = unit(sub(line[min(BITS - 1, i + 1)], line[max(0, i - 1)])),
        side = square(bow.out, t),
        /** Its broad side goes where her chest goes, and turns a little on the way down. */
        front = add(mul(cross(t, side), cos(0.07 * i)), side, sin(0.07 * i)),
        flat = mul(away, dot(away, front) < 0 ? -1 : 1),
        /** Where it lies on something, it lies flat on it. */
        up = square(blend(blend(front, flat, 0.8 * (1 - clamp01(near / 2.5))), last ?? front, 0.35), t);
      last = up;
      return { at, up, out: cross(up, t), top: strip.thick, low: strip.thick, wide: strip.wide[i] };
    }),
    8,
    { patch: ribbon, id: 43, floor, from: 0.25 },
  );
  const along = unit(sub(line[1], knot)),
    up = square(unit(sub(knot, chest)), along);
  clay.ball(knot, along, up, cross(up, along), strip.knot, 6, 10, { patch: ribbon, id: 44, floor, to: 0.2 });
}

/** What is painted at this place on her clothes, if she wears any there. `w` is how long that part of her coat is, in her own units. */
export function wears(coat: Coat, { part, a, up, s, round }: Spot, w: number): string | undefined {
  if (part !== "trunk" && part !== "neck" && part !== "fore") return;
  const pieces = clothes[coat][part],
    last = pieces[pieces.length - 1],
    lines = (n: number, thick: number) => abs((((round + 1) * n) % 1) - 0.5) < thick;
  if ((pieces[0].from && s < pieces[0].from - 0.02) || s > last.to + 0.02) return;
  // the hem of every piece
  const hem = (part !== "trunk" ? 0.9 : coat === "tabby" ? 1.2 : 1.8) / w;
  if (pieces.some(({ from, to }, i) => (from && !i && s < from + hem) || (to < 1 && s > to - hem && s < to))) return LINE;
  // her breast from the front: how far out to the side a place is, and how far up
  const X = (1 - s) * abs(sin(round * 2 * PI)),
    Y = (1 - s) * cos(round * 2 * PI);
  if (coat === "tabby") {
    const [{ from, to }] = pieces,
      t = (s - from) / (to - from),
      // ribbed at the edges, and the collar is rolled down once
      edge = part === "trunk" ? 0.13 - t : part === "fore" ? t - 0.84 : t - 0.5,
      many = part === "trunk" ? 38 : part === "neck" ? 26 : 16;
    if (part === "neck" && abs(edge) < 0.02) return LINE;
    if (edge > 0) return lines(many, 0.16) ? WOOL : RIB;
    // plain in between, and no ribs where they would all run together
    return lines(many, part === "trunk" && s > 0.78 ? 0 : 0.1) ? RIB : WOOL;
  }
  if (part === "fore") return s > last.from + 0.02 ? SHIRT : lines(7, 0.055) ? CHALK : NAVY;
  if (part === "neck") {
    return s > pieces[0].to || abs(round) > 0.33 ? SHIRT : DARK;
  }
  // open down to its button, with a lapel on either side
  const open = 0.15 * clamp01((Y + 0.27) / 0.3) * clamp01((0.09 - Y) / 0.08),
    lapel = open + 0.085 * clamp01((Y + 0.27) / 0.12) * (Y > -0.02 && Y < 0.015 ? 0.5 : 1);
  if (s > 0.62) {
    if (X < open - 0.008) return SHIRT;
    if (Y > -0.27 && (X < open + 0.008 || abs(X - lapel) < 0.008)) return LINE;
    if (Y > -0.27 && X < lapel) return DARK;
  }
  if (up < -0.3) {
    if ([0.42, 0.62].some((q) => hypot((a - q) * 45, X * w) < 1.5)) return CHALK;
    if (X * w < 0.7) return LINE; // where it closes
  }
  return lines(17, 0.055) ? CHALK : NAVY;
}

/** Her tie, laid out flat: the knot, and then the rest of it with its stripes. */
export function paintTie(c: CanvasRenderingContext2D, [x, y, w, h]: number[]) {
  c.fillStyle = TIE;
  c.fillRect(x, y, w, h);
  c.fillStyle = KNOT;
  c.fillRect(x, y, w * 0.24, h);
  c.lineWidth = 0.9;
  c.strokeStyle = KNOT;
  for (let i = 0; i < 4; i++) {
    const u = x + w * (0.36 + i * 0.17);
    c.beginPath();
    for (let j = 0; j <= 8; j++) c.lineTo(u + (j % 4) * 0.7, y + (h * j) / 8);
    c.stroke();
  }
}

type Face = {
  /** A point on her head, by longitude and latitude in degrees. */
  place: (lon: number, lat: number, r?: number) => Pt;
  /** Round the other side of her head. */
  gone: (lon: number, lat: number) => boolean;
  yaw: number;
};

/** Round frames over both eyes, a bridge over her nose, and the arms back to her ears. */
export function glasses(cat: Cat, k: Pencil, { place, gone, yaw }: Face) {
  const { build, look } = cat,
    ctx = k.c,
    gap = build.gap,
    a = build.eye[0] + 6,
    b = build.eye[1] + 5,
    lat = 2;
  for (const side of [-1, 1]) {
    const lon = side * gap;
    if (cat.round && cos(yaw + lon * rad) < 0.16) continue;
    const rim: Pt[] = Array.from({ length: 24 }, (_, i) => {
      const t = (i / 24) * PI * 2;
      return place(lon + cos(t) * a, lat + sin(t) * b);
    });
    ctx.save();
    ctx.globalAlpha = 0.16;
    ctx.fillStyle = look.paper;
    ctx.fill(poly(rim));
    ctx.restore();
    k.line(
      [place(lon - a * 0.45, lat + b * 0.55), place(lon - a * 0.15, lat + b * 0.72)],
      1.3,
      look.paper,
      { passes: 1, wobble: 0.1, alpha: 0.9 },
    ); // a little glare in the glass
    k.line(rim, 2.1, look.lead, { closed: true, wobble: 0.2, passes: 2 });
    if (!gone(side * (gap + a + 30), lat + 4))
      k.line(
        [
          place(side * (gap + a), lat + 3),
          place(side * (gap + a + 16), lat + 7),
          place(side * 86, lat + 10),
        ],
        1.6,
        look.lead,
        { passes: 1, wobble: 0.2 },
      );
  }
  if (!gone(0, lat + 9))
    k.line([place(-gap + a, lat + 4), place(0, lat + 9), place(gap - a, lat + 4)], 1.8, look.lead, {
      passes: 1,
      wobble: 0.15,
    });
}
