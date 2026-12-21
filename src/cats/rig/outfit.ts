/**
 * What they wear to work. Marla, who researches snacks, wears a black turtleneck and round glasses.
 * Manuka, who hunts bugs, wears a navy pinstripe jacket, a white shirt and a red tie.
 * Clothes are a second coat: they are painted onto the same sheet as her fur, by the same places on
 * her, so they bend, sit, roll over and stretch with her, and leave her legs, paws and tail bare.
 */
import { clamp01 } from "../motion";
import type { Cat } from "./cat";
import type { Coat } from "./look";
import type { Spot } from "./markings";
import { type Pencil, poly, type Pt } from "./pencil";

const { cos, sin, PI, abs } = Math;
const rad = PI / 180;

const WOOL = "#2b292d",
  RIB = "#46424a",
  NAVY = "#3d4966",
  DARK = "#27304a",
  CHALK = "#8d97b3",
  SHIRT = "#f7f3ea",
  FOLD = "#d8d2c4",
  TIE = "#c94a3c",
  KNOT = "#9d3529";

/** Every other one of `n` thin ribs. */
const ribs = (v: number, n: number) => abs(((v * n) % 1) - 0.5) < 0.17;

/** What she has on at this place on her, if anything. */
export function wears(coat: Coat, { part, a, h, z, up, front, s, round }: Spot): string | undefined {
  const sleeve = part === "fore",
    neck = part === "neck";
  if (!sleeve && !neck && part !== "trunk") return;
  if (coat === "tabby") {
    if (sleeve) return s > 0.66 ? undefined : s > 0.56 ? (ribs(round, 16) ? WOOL : RIB) : WOOL;
    if (neck) return s > 0.42 ? (ribs(round, 26) ? WOOL : RIB) : WOOL;
    return a < 0.1 ? undefined : a < 0.18 ? (ribs(round, 34) ? WOOL : RIB) : WOOL;
  }
  const stripe = (n: number) => abs((((round + 1) * n) % 1) - 0.5) < 0.055;
  if (sleeve) return s > 0.7 ? undefined : s > 0.655 ? SHIRT : s > 0.63 ? DARK : stripe(7) ? CHALK : NAVY;
  if (neck) {
    if (s > 0.62) return;
    // the knot sits in her collar, and the tie comes out of it
    const middle = 0.5 - abs(round);
    if (s > 0.44 && s < 0.56 && middle < 0.05) return KNOT;
    if (s <= 0.44 && middle < 0.034) return TIE;
    if (up < 0.15 || s > 0.4) return s > 0.36 && s < 0.4 ? FOLD : SHIRT;
    return s > 0.36 ? DARK : NAVY;
  }
  if (a < 0.12) return;
  // down the middle of her front, from under her chin to where the jacket is buttoned
  const down = a > 0.98 ? clamp01((0.68 - h) / 0.28) * 0.4 : 0.4 + (0.98 - a);
  if (front > 0.25 || up < -0.3) {
    const open = 0.52 * (1 - down / 0.5),
      tie = down < 0.36 ? 0.09 + down * 0.2 : (0.44 - down) * 2.05;
    if (z < tie && down < 0.44) return TIE;
    if (z < open) return SHIRT;
    if (z < open + 0.16 && down < 0.56) return DARK; // her lapels
    if (z < 0.02) return DARK; // where it closes
    if (z < 0.1 && abs(down - 0.66) < 0.022) return CHALK; // a button
  }
  return a < 0.15 ? DARK : stripe(17) ? CHALK : NAVY;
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
