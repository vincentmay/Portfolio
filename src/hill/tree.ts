/** The tree, the boughs the two of them know about, and where a bird could sit in it. */
import { limb } from "../drawing/alphabet";
import { seeded } from "../lib/random";

type Line = [number, number][];
/** A branch: the line through it, and how thick it is where it begins and where it ends. */
export type Limb = { pts: Line; w0: number; w1: number };

/**
 * Five hand-placed boughs, then they branch on their own. Every screen gets the tree a 390 x 844
 * phone drew when the tree still shared its dice with the grass, which rolls more of them the wider
 * the screen: the seed is where the grass left off there, seeded(21) after 3453 rolls. Every step and
 * offset below grows with s, 1 on that phone (whose radius is 179.4), so that a bigger tree rolls
 * exactly the same dice.
 */
export function growTree(cx: number, ground: number, radius: number) {
  const k = radius / 290,
    r = seeded(-2090074698),
    s = radius / 179.4,
    spots: Line = [],
    limbs: Limb[] = [];
  let d = "",
    perchable = true;
  /** Places on the top edge of a branch where a starling could sit: up in the crown, never on a slope. */
  const roost = (pts: Line, w0: number, w1: number) => {
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, ay] = pts[i],
        [bx, by] = pts[i + 1],
        len = Math.hypot(bx - ax, by - ay),
        thick = w0 + ((w1 - w0) * i) / (pts.length - 1);
      if (Math.abs(by - ay) > Math.abs(bx - ax) * 0.75 || ay > ground - radius * 0.62) continue;
      for (let t = 0.15; t < 1; t += 8 / len)
        spots.push([ax + (bx - ax) * t, ay + (by - ay) * t - thick * 0.42]);
    }
  };
  const grow = (
    x: number,
    y: number,
    a: number,
    len: number,
    w0: number,
    depth: number,
    bend: number,
  ) => {
    const pts: Line = [[x, y]],
      n = 5;
    let px = x,
      py = y,
      dir = a;
    for (let i = 0; i < n; i++) {
      dir += bend / n + (r() - 0.5) * 0.3;
      px += (Math.cos(dir) * len) / n;
      py += (Math.sin(dir) * len) / n;
      pts.push([px, py]);
    }
    const w1 = Math.max(4.2 * k, w0 * 0.56);
    d += limb(pts, w0, w1, r, 0.2, 8 * s);
    limbs.push({ pts, w0, w1 });
    if (perchable) roost(pts, w0, w1);
    if (depth > 0) {
      grow(px, py, dir - 0.34 - r() * 0.3, len * (0.56 + r() * 0.16), w1, depth - 1, 0.3);
      grow(px, py, dir + 0.3 + r() * 0.34, len * (0.5 + r() * 0.2), w1 * 0.9, depth - 1, -0.3);
    }
    if (depth > 0 && len > 70 * k) {
      const m = pts[3];
      grow(m[0], m[1], dir + (r() < 0.5 ? -0.85 : 0.85), len * 0.4, w1 * 0.8, 0, 0.2);
    }
    return pts;
  };
  const top: Line[number] = [cx + 4 * k, ground - 168 * k];
  d += limb(
    [
      [cx - 3 * k, ground + 14 * s],
      [cx + 5 * k, ground - 60 * k],
      [cx - 1 * k, ground - 120 * k],
      top,
    ],
    46 * k,
    31 * k,
    r,
    0.1,
    9 * s,
  );
  d += limb(
    [
      [cx - 34 * k, ground + 12 * s],
      [cx - 12 * k, ground - 10 * k],
      [cx, ground - 44 * k],
    ],
    20 * k,
    22 * k,
    r,
    0.14,
    7 * s,
  );
  d += limb(
    [
      [cx + 38 * k, ground + 13 * s],
      [cx + 14 * k, ground - 8 * k],
      [cx + 5 * k, ground - 44 * k],
    ],
    18 * k,
    22 * k,
    r,
    0.14,
    7 * s,
  );
  perchable = false; // the cats' bough is theirs
  const low = grow(cx - 4 * k, ground - 116 * k, Math.PI + 0.2, 118 * k, 19 * k, 2, 0.1); // nearly level: this is the one they lie on
  perchable = true;
  const right = grow(cx + 6 * k, ground - 134 * k, -0.42, 112 * k, 19 * k, 2, -0.14);
  const kept = d,
    grown = limbs.length;
  perchable = false;
  grow(cx + 8 * k, ground - 80 * k, -0.3, 74 * k, 13 * k, 1, -0.2); // only for its share of the dice, so the crown stays as it is
  limbs.length = grown;
  perchable = true;
  const stub = seeded(9),
    at = (x: number, y: number): Line[number] => [cx + x * k, ground + y * k];
  limbs.push(
    { pts: [at(26, -87), at(42, -97), at(56, -101), at(66, -97)], w0: 11 * k, w1: 5 * k },
    { pts: [at(47, -110), at(51, -126)], w0: 5 * k, w1: 3.6 * k },
  );
  d =
    kept +
    limb([at(8, -80), at(26, -87), at(42, -97), at(56, -101)], 13 * k, 6.4 * k, stub, 0.2, 8 * s) +
    limb([at(40, -96), at(47, -110), at(51, -126)], 6 * k, 3.6 * k, stub, 0.2, 8 * s) +
    limb([at(54, -101), at(66, -97)], 5 * k, 3.4 * k, stub, 0.2, 8 * s); // short: the star hangs right beside it
  grow(cx - 2 * k, ground - 152 * k, Math.PI + 0.86, 92 * k, 15 * k, 1, 0.1);
  grow(top[0], top[1] + 6 * s, -2.22, 108 * k, 20 * k, 2, 0.2);
  grow(top[0], top[1] + 4 * s, -1.52, 104 * k, 20 * k, 2, -0.12);
  grow(top[0], top[1] + 6 * s, -0.94, 112 * k, 20 * k, 2, 0.1);
  return {
    path: d,
    /** The bough they lie on, and the one the star hangs from. */
    low,
    right,
    spots,
    limbs,
    /** The dice as the tree left them, for whatever is drawn after it. */
    r,
  };
}
