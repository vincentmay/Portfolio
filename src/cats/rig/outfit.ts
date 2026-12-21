/**
 * What they wear to work. Marla, who researches snacks, wears a black turtleneck and round glasses.
 * Manuka, who hunts bugs, wears a navy pinstripe jacket, a white shirt and a red tie.
 * Clothes are clothes: every piece is made from the rings of the part of her it covers and stands
 * off her a little, so it bends, sits and rolls over with her and has a hem of its own. What is on
 * the cloth is painted onto a second coat, by the same places on her as her fur.
 */
import { clamp01, mix } from "../motion";
import type { Bones } from "./bones";
import type { Cat } from "./cat";
import type { Coat } from "./look";
import type { Spot } from "./markings";
import { ribbon } from "./patches";
import { type Pencil, poly, type Pt } from "./pencil";
import { add, blend, type Clay, cross, far, type Ring, type Skinned, square, sub, unit, type V3 } from "./solid";

const { cos, sin, PI, abs, exp, min, hypot } = Math;
const rad = PI / 180;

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
type Piece = { from: number; to: number; off: (t: number) => number };
/** A thick bit of it, round `at`. */
const roll = (t: number, at: number, wide: number) => exp(-(((t - at) / wide) ** 2));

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
  if (!cat.dressed) return;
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
  clothes[cat.coat][part].forEach(({ from, to, off }, k) => {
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

/**
 * Her tie. It hangs from its knot, over whatever of her is in the way, and swings when she stops.
 * Its broad side is always a little towards you.
 */
export function hangTie(cat: Cat, clay: Clay, bones: Bones, floor: number) {
  if (!cat.dressed || cat.coat === "tabby") return;
  const q = bones.neck[4],
    chest = bones.trunk.slice(7),
    view: V3 = [sin(bones.phi), 0, cos(bones.phi)],
    knot = add(q.at, q.up, -q.low - 2.2),
    lies = clamp01(cat.pose.lie),
    // on her back it lies down along her, it does not fall through her
    down = unit(sub(add(chest[3].at, chest[3].up, -chest[3].low), knot)),
    [swing] = cat.slack,
    pull = unit(blend([sin(swing), cos(swing), 0], down, 0.8 * lies)),
    long = 3.9;
  const line = [add(knot, pull, 0.5)];
  for (let i = 1; i < 7; i++) {
    const last = line[i - 1];
    let at = add(last, pull, long);
    for (const r of chest) {
      const d = sub(at, r.at),
        l = hypot(...d),
        gap = r.low + 2.6;
      if (l < gap) at = add(r.at, d, gap / (l || 1));
    }
    at = [at[0], min(at[1], floor - 1), at[2]];
    line.push(add(last, unit(sub(at, last)), long));
  }
  const middle = bones.chest,
    face = (at: V3) => unit(blend(unit(sub(at, middle)), view, 0.6));
  clay.tube(
    line.map((at, i): Ring => {
      const t = unit(sub(line[min(6, i + 1)], line[Math.max(0, i - 1)])),
        up = square(face(at), t);
      return { at, up, out: cross(up, t), top: 0.8, low: 0.8, wide: [1.5, 2.1, 2.5, 2.9, 3.3, 3.5, 0.1][i] };
    }),
    8,
    { patch: ribbon, id: 43, floor, from: 0.25 },
  );
  const up = square(face(knot), pull);
  clay.ball(knot, pull, up, cross(up, pull), [2.6, 1.9, 2.9], 6, 10, { patch: ribbon, id: 44, floor, to: 0.2 });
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
  const open = 0.15 * clamp01((Y + 0.27) / 0.3) * clamp01((0.16 - Y) / 0.1),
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
