/** Her body: trunk, neck and haunches. */
import type { Cat } from "./cat";
import { clamp01, inside, morph, type Part, solid, tufted, wound } from "./shapes";
import { hull, type Pencil, type Pt } from "./pencil";
import { ease, mix } from "../motion";
import { Round, Skin } from "./skin";
import { mittens } from "./legs";
import { type Ring, tube } from "./turned";

const { hypot, max, min, abs, PI, cos, sin, atan2 } = Math;

/** Where her tail leaves her there is no corner. On both sides a bit of fur runs from one into the other. */
export function web(cat: Cat, body: Part, tail: Part): Part[] {
  const p = cat.pose,
    skin = wound(body.edge!),
    edge = tail.edge,
    webs: Part[] = [];
  if (!edge) return webs;
  const n = skin.length,
    grow =
      15 *
      (1 - clamp01(p.stow * 2.5)) *
      (1 - clamp01(p.puff * 5)) *
      (p.lie > 0.5 ? clamp01((p.lie - 0.5) * 4) : 1 - clamp01((p.square - 0.1) * 2.5));
  if (grow < 1) return webs; // it grows and shrinks, it never comes and goes
  /** Along an outline from a point on it, for a given distance: everything on the way, and where it ends. */
  const along = (next: (i: number) => Pt | undefined, from: Pt, far: number) => {
    const way: Pt[] = [];
    let at = from,
      left = far;
    for (let i = 0; i < n; i++) {
      const to = next(i);
      if (!to) break;
      const l = hypot(to[0] - at[0], to[1] - at[1]);
      if (l >= left) {
        at = [mix(at[0], to[0], left / l), mix(at[1], to[1], left / l)];
        break;
      }
      left -= l;
      way.push(to);
      at = to;
    }
    return { way, end: at };
  };
  for (const side of [edge, [...edge].reverse()]) {
    let i = 1;
    while (i < 19 && !(inside(side[i - 1], skin) && !inside(side[i], skin))) i++;
    if (i > 18) continue;
    let a = side[i - 1],
      b = side[i];
    for (let q = 0; q < 7; q++) {
      const m: Pt = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2];
      if (inside(m, skin)) a = m;
      else b = m;
    }
    const corner = b; // exactly where the two outlines cross
    let near = 0,
      best = 1e9;
    for (let q = 0; q < n; q++) {
      const u = skin[q],
        v = skin[(q + 1) % n],
        l = hypot(v[0] - u[0], v[1] - u[1]) || 1,
        d =
          hypot(u[0] - corner[0], u[1] - corner[1]) + hypot(v[0] - corner[0], v[1] - corner[1]) - l;
      if (d < best) {
        best = d;
        near = q;
      }
    }
    const there = along((q) => side[i + q], corner, grow),
      walk = (d: number, far: number) =>
        along((q) => skin[(((d > 0 ? near + 1 + q : near - q) % n) + n) % n], corner, far),
      other = edge[max(0, edge.length - 1 - edge.indexOf(side[min(i + 4, side.length - 1)]))],
      far = (d: number) => {
        const e = walk(d, 3).end;
        return (inside(e, edge) ? 0 : 1000) + hypot(e[0] - other[0], e[1] - other[1]);
      };
    const here = walk(far(1) > far(-1) ? 1 : -1, grow),
      end = there.end,
      foot = here.end;
    const curve = Array.from({ length: 10 }, (_, q): Pt => {
        const t = q / 9,
          v = 1 - t;
        return [
          v * v * end[0] + 2 * v * t * corner[0] + t * t * foot[0],
          v * v * end[1] + 2 * v * t * corner[1] + t * t * foot[1],
        ];
      }),
      m = curve[5],
      l = hypot(corner[0] - m[0], corner[1] - m[1]) || 1,
      by = (min(1, l) * 2) / l,
      deep = ([x, y]: Pt): Pt => [x + (corner[0] - m[0]) * by, y + (corner[1] - m[1]) * by]; // and it reaches a little way into both of them, so no ink is left standing in the corner
    webs.push({
      color: p.square < 0.5 && foot[0] - other[0] > foot[1] - other[1] ? cat.ink.back : body.color,
      marks: body.marks,
      path: solid([
        ...curve,
        ...here.way.reverse().map(deep),
        deep(deep(corner)),
        ...there.way.map(deep),
      ]),
    });
  }
  return webs;
}

/**
 * How far she reaches out to either side, at her hips (0) or her chest (1). From behind or in front
 * a cat is about as wide as her head; a slim one too, she is only slim from the side.
 */
export function broad(cat: Cat, at: 0 | 1) {
  const p = cat.pose,
    head = cat.build.head[0];
  return at ? Math.max(p.chestR * 0.9, head * 0.8) : Math.max(p.hipR * 1.02, head * 0.85);
}

/** The fur on a folded thigh. */
export function trousers(cat: Cat, c: CanvasRenderingContext2D, skin: Skin, wide = 1) {
  const { ink } = cat;
  if (cat.coat === "calico") {
    skin.brindle(c, 0.46, 0.02, 0.36, 0.72, [ink.warm, ink.warm, ink.deep], 21, 9);
    skin.hairs(c, 12, 8, ink.hint, { long: 8 });
    skin.hairs(c, 8, 9, ink.deep, {
      from: [0.2, -0.5],
      to: [0.8, 0.5],
      long: 8,
    });
  } else {
    if (wide > 0.85) skin.patch(c, 0.54, 0.16, 0.24, 0.34, ink.warm); // edge on, the rust would be a sticker
    for (const s of [0.2, 0.42, 0.64])
      skin.stripe(c, s, -1.1, 0.1 - abs(s - 0.42), 4.4, ink.dark, 0.12);
    skin.hairs(c, 16, 8, ink.dark, { long: 8, alpha: 0.4 });
  }
}

/** The line over the top of a thigh. She has the same hips whether she stands, walks or sits, so it is always there. */
export function thigh(
  cat: Cat,
  k: Pencil,
  x: number,
  y: number,
  r: number,
  sits: number,
  wide = Math.sqrt(cat.view.f ** 2 + (0.8 * cat.view.s) ** 2),
) {
  const from = mix(1.46, 1.3, sits),
    to = mix(1.98, 2.08, sits);
  k.line(
    Array.from({ length: 13 }, (_, i): Pt => {
      const a = PI * mix(from, to, i / 12);
      return [x + cos(a) * r * 1.04 * wide, y + sin(a) * r * 0.94];
    }),
    mix(1, 1.2, sits),
    cat.coat === "calico" ? cat.ink.seam : cat.look.lead,
    { passes: 1, wobble: 0.2 },
  );
}

/** The folded hind leg of a sitting cat. It comes up as she goes down. */
export function haunch(cat: Cat, k: Pencil, sits: number, near = true): Part {
  const { pose: p, ink } = cat,
    r = p.hipR * 0.76 * mix(0.94, 1, sits),
    z = broad(cat, 0) * mix(0.5, 0.85, Math.abs(cat.view.s)) * (near ? 1 : -1), // seen along her, they are what makes her a pear
    { f, s } = cat.view,
    wide = Math.sqrt(f * f + (0.62 * s) ** 2), // a folded thigh is a flattish thing along her side
    [x, y] = cat.at(p.hipX + 2.5 * sits, mix(p.hipY + 2, -r * 0.94, sits), z),
    c = k.c;
  const path = solid(
    cat.live(
      k,
      Array.from({ length: 24 }, (_, i): Pt => [
        x + cos((i / 24) * PI * 2) * r * 1.04 * wide,
        y + sin((i / 24) * PI * 2) * r * 0.94,
      ]),
    ),
  );
  const skin = new Skin(
    [
      [x - 1, y - r * 0.02],
      [x + 1, y + r * 0.02],
    ],
    [r, r],
  );
  return {
    path,
    color: ink.base,
    depth: cat.depth(p.hipX, z),
    marks: () => {
      // the fur on it turns with it, like the thigh itself
      c.save();
      c.translate(x, y);
      c.scale(wide, 1);
      c.translate(-x, -y);
      trousers(cat, c, skin, wide);
      c.restore();
    },
    crease: () => thigh(cat, k, x, y, r, sits, cat.at(p.chestX, 0)[0] < x - 0.5 ? -wide : wide), // its line is on the side her body is on
  };
}

export function drawBody(cat: Cat, k: Pencil): Part {
  const { pose: p, ink } = cat,
    calico = cat.coat === "calico",
    hip: Pt = [p.hipX, p.hipY],
    chest: Pt = [p.chestX, p.chestY],
    c = k.c,
    folded = p.tuck > 0.5,
    behind = cat.behind;
  /** How far she reaches out to either side, from her hips (0) to her chest (1). */
  const across = (t: number) => mix(broad(cat, 0), broad(cat, 1), t);
  const loaf = () => {
      // flat underneath, nothing sticking out
      const l = hip[0] - p.hipR,
        r = chest[0] + p.chestR,
        t = hip[1] - p.hipR,
        u = chest[1] - p.chestR,
        m: Pt = [(hip[0] + chest[0]) / 2, (t + u) / 2 - 1];
      const curves: [Pt, Pt, Pt, Pt][] = [
        [
          [l + 11, 0],
          [l - 3, 0],
          [l - 2, t * 0.4],
          [l + 3, t * 0.62],
        ],
        [[l + 3, t * 0.62], [l + 10, t * 1.06], [hip[0] + 2, t * 1.06], m],
        [m, [chest[0] + 6, u], [r, u * 0.8], [r + 1, u * 0.4]],
        [
          [r + 1, u * 0.4],
          [r + 2, u * 0.12],
          [r - 2, 0],
          [r - 10, 0],
        ],
      ];
      const edge: Pt[] = curves.flatMap(([a, b, c, d]) =>
        Array.from({ length: 9 }, (_, i): Pt => {
          const t = i / 9,
            v = 1 - t;
          return [
            v ** 3 * a[0] + 3 * v * v * t * b[0] + 3 * v * t * t * c[0] + t ** 3 * d[0],
            v ** 3 * a[1] + 3 * v * v * t * b[1] + 3 * v * t * t * c[1] + t ** 3 * d[1],
          ];
        }),
      );
      const high = (x: number) => {
        let y = -4;
        edge.forEach((q, i) => {
          const n = edge[i + 1];
          if (n && min(q[0], n[0]) <= x && max(q[0], n[0]) >= x) y = min(y, q[1], n[1]);
        });
        return y;
      };
      const line = Array.from({ length: 13 }, (_, i): Pt => {
        const x = mix(l + 2, r - 2, i / 12);
        return [x, high(x) / 2];
      });
      const skin = new Skin(
        line,
        line.map((q) => -q[1]),
        false,
      );
      for (let i = 1; i < 6; i++) edge.push([mix(r - 10, l + 11, i / 6), 0]);
      const rings = line.map(([x, y], i): Ring => [x, y, 0, -y, -y, across(i / 12)]);
      return { edge, skin, rings };
    },
    round = () => {
      // a spine: pelvis, loin, ribs and shoulder blades. her back and her belly are two different lines, and both of them bend
      const [, sy] = cat.slack,
        n = 16,
        sq = clamp01(p.square),
        over = clamp01(p.over),
        dx = chest[0] - hip[0],
        dy = chest[1] - hip[1],
        len = hypot(dx, dy) || 1,
        up: Pt = [(dy / len) * (1 - sq), (-dx / len) * (1 - sq)],
        sits = clamp01(p.haunch),
        walks = (1 - sits) * (1 - sq) * (1 - clamp01(p.tuck)) * (1 - over),
        { sag, waist } = cat.build;
      const bow = max(0, dy / len - 0.3),
        tall = clamp01((-dy / len) * 1.6),
        arc = (3.4 - bow * 34) * walks + sits * mix(4.5, 6.5, tall),
        sway = sits * 2.5 * tall + walks * 0.4,
        bump = (t: number, at: number, wide: number) => Math.exp(-(((t - at) / wide) ** 2)); // a back is a bridge: level, a little round, and no step ever bends it. only stretching hollows it, and only a gallop folds it
      const line = Array.from({ length: n + 1 }, (_, i): Pt => {
          const t = i / n,
            b = 2 * t * (1 - t),
            o = arc * sin(t * PI) + sway * sin(t * 2 * PI);
          return [hip[0] + dx * t + up[0] * o, hip[1] + dy * t - p.arch * b + up[1] * o];
        }),
        r = (t: number) => mix(p.hipR, p.chestR, t);
      const blade = max(
          ...[
            [p.fnX, p.fnY],
            [p.ffX, p.ffY],
          ].map(([x, y]) => clamp01((chest[0] + 6 - x) / 20) * (1 - 0.9 * ease(-y / 5))),
        ),
        high = p.arch > 24 ? 3 : 0; // the shoulder blades go up and down as she walks. it is the most catlike thing about a cat
      const top = (t: number) =>
          r(t) +
          walks * (0.5 + blade * 1.8) * bump(t, 0.96, 0.17) -
          sq * waist * bump(t, 0.62, 0.22) * mix(0.5, 0.9, over) +
          high * sin(t * PI),
        under = (t: number) =>
          r(t) +
          (sag + sy * walks) * sin(t * PI) * (1 - over * 0.5) -
          (1 - sq) * waist * bump(t, 0.3, 0.2) * (1 - sits * 0.6) +
          walks * 1.3 * bump(t, 0.82, 0.18) -
          sq * waist * bump(t, 0.62, 0.22) * mix(0.5, 0.9, over);
      const way = line.map((_, i) => {
          const a = line[max(0, i - 1)],
            b = line[min(n, i + 1)];
          return atan2(b[1] - a[1], b[0] - a[0]);
        }),
        out = (i: number, a: number, q: number): Pt => [
          line[i][0] + cos(way[i] + a) * q,
          line[i][1] + sin(way[i] + a) * q,
        ],
        cap = (i: number, from: number, A: number, B: number) =>
          Array.from({ length: 9 }, (_, q) => {
            const t = (q + 1) / 10;
            return out(i, from + t * PI, mix(A, B, ease(t)));
          });
      const edge = [
          ...line.map((_, i) => out(i, -PI / 2, top(i / n))),
          ...cap(n, -PI / 2, top(1), under(1)),
          ...line.map((_, i) => out(n - i, PI / 2, under(1 - i / n))),
          ...cap(0, PI / 2, under(0), top(0)),
        ],
        floor = p.hipY < 8 && p.hnY < 12 && p.lie < 0.1;
      return {
        edge: floor ? edge.map(([x, y]): Pt => [x, min(y, -0.4)]) : edge,
        skin: new Skin(
          line,
          line.map((_, i) => (top(i / n) + under(i / n)) / 2),
        ),
        rings: line.map(([x, y], i): Ring => [
          x,
          y,
          way[i],
          top(i / n),
          under(i / n),
          across(i / n),
        ]),
      };
    };
  const t = clamp01(p.tuck),
    A = t < 0.98 ? round() : undefined,
    B = t > 0.02 ? loaf() : undefined,
    { f, s } = cat.view,
    turning = s !== 0 || f !== 1;
  let skin = (folded ? (B ?? A) : (A ?? B))!.skin,
    edge = A && B ? morph(A.edge, B.edge, t, [(hip[0] + chest[0]) / 2, -11]) : (A ?? B)!.edge,
    far: Skin | undefined;
  if (turning) {
    // turned: she is round across, all along her spine. she never reaches lower than she does from the side
    const floor = max(...edge.map((q) => q[1])),
      shape = (q: { rings: Ring[] }) =>
        tube(q.rings, f, s, p.lie < 0.1 && floor > -2 ? floor : Infinity);
    edge = (
      A && B ? morph(shape(A), shape(B), t, [((hip[0] + chest[0]) / 2) * f, -11]) : shape((A ?? B)!)
    ).map(([x, y]): Pt => [x, min(y, floor)]);
    // her coat goes round her, and turns with her: the same coat on both flanks
    const rings = (folded ? (B ?? A) : (A ?? B))!.rings,
      wide = rings.map((q) => q[5]),
      up = rings.map((q) => q[3]),
      down = rings.map((q) => q[4]),
      along = clamp01((abs(s) - 0.5) / 0.4),
      turned = (near: boolean) =>
        new Round(
          skin.line,
          skin.radii,
          skin.round,
          wide,
          up,
          down,
          f,
          s,
          near,
          0.7 * along * clamp01(p.haunch),
        );
    far = turned(false);
    skin = turned(true);
  }
  if (p.puff > 0.2)
    edge = tufted(edge, 3.6 * p.puff, (x, y) => {
      const t = max(0, min(1, (x - hip[0]) / (chest[0] - hip[0] || 1)));
      return y < mix(hip[1], chest[1], t) - p.arch * 2 * t * (1 - t) - 3;
    });
  if (p.lump > 0.02) {
    const y = mix(chest[1], hip[1], p.down);
    edge = edge.map((q) => [
      q[0] +
        Math.sign(q[0] - hip[0]) *
          min(1, abs(q[0] - hip[0]) / 8) *
          p.lump *
          8 *
          Math.exp(-(((q[1] - y) / 9) ** 4)),
      q[1],
    ]);
  } // gulp
  if (p.hum > 0.02) {
    const a = sin(cat.time * 5.3) * 1.5 + PI / 2,
      t = cat.time * 130;
    edge = edge.map((q, i) => {
      const x = q[0] - hip[0],
        y = q[1] - hip[1],
        b = atan2(y, x),
        by =
          y < -p.hipR
            ? 0
            : p.hum *
              (sin(i * 2.1 + t) * 1.9 +
                7 * Math.exp(-((atan2(sin(b - a), cos(b - a)) / 0.3) ** 2))),
        l = hypot(x, y) || 1;
      return [q[0] + (x / l) * by, min(q[1] + (y / l) * by, -0.4)];
    });
  } // it wants out
  const bare = p.over > 0.5 || p.lie > 0,
    under = clamp01(p.haunch) * 0.35 + clamp01((p.arch - 12) / 12) * 0.35; // the belly shows

  const end = turning ? clamp01(s > 0 ? (s - 0.85) / 0.12 : (-s - 0.7) / 0.25) : 0, // how much you look along her
    // (from in front, her flank shows a long way round before it is her chest you see)
    look = turning ? clamp01((abs(s) - 0.5) / 0.3) : 0, // and how much of her round ends you see
    bib = turning && s > 0 ? clamp01((s - 0.5) / 0.4) : 0, // from in front, her bib comes up to her chin
    // standing, from behind: her rump is the backs of her two thighs, side by side under her tail
    rear =
      s < 0 && !folded && p.haunch < 0.5 && p.lie < 0.1 && p.arch < 24
        ? clamp01((abs(s) - 0.75) / 0.2)
        : 0,
    cx = cat.at(p.hipX - p.hipR, 0)[0],
    thighs = () => {
      // each one is half of her rump, seen from behind
      let l = Infinity,
        r = -Infinity;
      for (const [x, y] of edge) if (y > p.hipY - p.hipR) ((l = min(l, x)), (r = max(r, x)));
      const half = (r - l) / 2;
      return [-1, 1].map((o) => {
        const x = cx + o * half * 0.5,
          y = p.hipY + half * 0.25;
        return {
          o,
          skin: new Skin(
            [
              [x, y - 1],
              [x, y + 1],
            ],
            [half * 0.55, half * 0.55],
          ),
        };
      });
    },
    k0 = ease(cat.front * 2 - 1),
    off = (1 - k0) * 1.1; // her front comes round from the front, it does not appear on her side
  const path = solid(cat.live(k, edge));
  return {
    path,
    edge,
    skin,
    color: ink.base,
    marks: () => {
      // looked at along her, a patch that stops at a line across her would be a box: it runs out in a point on her middle line instead
      const pointed = (edge: (t: number) => number, by: number) => (t: number) => {
        const v = edge(t);
        return mix(v, mix(1, v, ease(clamp01(t / 0.35))), by);
      };
      const flank = skin,
        side = (sq: boolean, skin: Skin = flank, alt = 0) => {
          if (sq && behind) {
            // her back: the spine runs down the middle of it
            if (calico) {
              const coat = [ink.warm, ink.deep, ink.soft, ink.warm];
              skin.brindle(c, 0.7, -0.4, 0.2, 0.4, coat, 51, 6);
              skin.brindle(c, 0.34, 0.36, 0.22, 0.42, coat, 52, 6);
              skin.brindle(c, 0.9, 0.5, 0.1, 0.3, coat, 53, 3);
              skin.hairs(c, 40, 16, ink.hint, { long: 10 });
              return;
            }
            skin.zone(
              c,
              -0.1,
              1.1,
              () => -0.34,
              () => 0.34,
              ink.back,
              0.07,
            );
            for (const side of [-1, 1])
              [0.12, 0.28, 0.44, 0.6, 0.76].forEach((s) =>
                skin.stripe(c, s, side * 0.1, side * 0.95, 5, ink.dark, -0.05),
              );
            skin.hairs(c, 40, 16, ink.dark, { alpha: 0.42 });
          } else if (sq && calico) {
            // white down the middle, ginger showing at the sides
            const half = (t: number) =>
              (bare ? 0.36 + 0.3 * sin(min(1, t * 1.15) * PI) : 0.42 + 0.2 * sin(t * PI)) +
              (t > 0.85 ? 0.12 : 0);
            for (const side of [off * 0.5 - 1, 1 + off * 0.2]) {
              skin.brindle(
                c,
                0.3,
                side * 0.84,
                0.17,
                0.2,
                [ink.warm, ink.deep, ink.warm],
                Math.sign(side) + 31,
                4,
              );
              skin.brindle(
                c,
                0.66,
                side * 0.86,
                0.12,
                0.16,
                [ink.deep, ink.warm],
                Math.sign(side) + 33,
                3,
              );
              skin.brindle(c, 0.9, side * 0.8, 0.08, 0.16, [ink.warm], Math.sign(side) + 35, 2);
            }
            skin.hairs(c, 26, 14, ink.hint);
            skin.zone(
              c,
              bare ? 0.06 : 0,
              1.02,
              (t) => off - half(t),
              (t) => off + half(t),
              ink.white,
              0.06,
              22,
            );
            skin.hairs(c, 12, 15, ink.soft, {
              from: [0.1, off - 0.34],
              to: [0.98, off + 0.34],
              long: 7,
              alpha: 0.7,
            });
          } else if (sq) {
            for (const side of [-1, 1])
              for (const s of [0.14, 0.3, 0.46, 0.62])
                skin.stripe(
                  c,
                  s,
                  side * 1.12,
                  side > 0 ? off + 0.42 : off * 0.6 - 0.42,
                  4.2 + off,
                  ink.dark,
                  0.05,
                );
            if (bare)
              skin.zone(
                c,
                0.04,
                0.74,
                (t) => off - 0.28 - 0.26 * sin(t * PI),
                (t) => off + 0.28 + 0.26 * sin(t * PI),
                ink.soft,
                0.05,
              );
            skin.patch(c, 0.64, 0.05 + off, 0.06, 0.42, ink.warm);
            skin.zone(
              c,
              0.68,
              1.02,
              (t) => off - 0.34 - t * 0.3,
              (t) => off + 0.34 + t * 0.3,
              ink.white,
              0.07,
              12,
            );
            skin.hairs(c, 30, 14, ink.dark, { alpha: 0.42 });
          } else if (calico) {
            // black, with apricot brushed through it the way the hair lies
            const coat = [ink.warm, ink.deep, ink.warm, ink.soft, ink.deep];
            // her other side is not a mirror of this one: smaller patches, elsewhere
            const [a, b] = alt
              ? [
                  [0.5, -0.66, 0.15, 0.3],
                  [0.84, -0.3, 0.09, 0.26],
                ]
              : [
                  [0.62, -0.42, 0.22, 0.46],
                  [0.28, -0.62, 0.17, 0.3],
                ];
            if (look > 0.05) {
              // looked at along her, the strands of a patch all lie the same way and would be a fan
              // of feathers: under them it is one patch of ginger, the way it is on her
              c.globalAlpha = look;
              skin.patch(c, a[0], a[1], a[2] * 0.9, a[3] * 0.9, ink.warm, 0.12);
              skin.patch(c, b[0], b[1], b[2] * 0.9, b[3] * 0.9, ink.warm, 0.12);
              c.globalAlpha = 1;
            }
            skin.brindle(c, a[0], a[1], a[2], a[3], coat, 41 + alt, 8);
            skin.brindle(c, b[0], b[1], b[2], b[3], coat, 42 + alt, 5);
            skin.brindle(c, 0.86, -0.6, 0.09, 0.28, [ink.deep, ink.warm], 43 + alt, 4);
            skin.brindle(c, 0.4, 0.22, 0.13, 0.24, [ink.warm, ink.deep], 44 + alt, 4);
            skin.hairs(c, 44, 16 + alt, ink.hint, { long: 10 });
            skin.hairs(c, 12, 17 + alt, "#1a1613", {
              from: [0.4, -0.8],
              to: [0.84, 0],
              long: 9,
              width: 1,
              alpha: 0.8,
            });
            if (folded)
              skin.zone(
                c,
                0.82,
                1.02,
                () => 0.06,
                () => 1.3,
                ink.white,
              );
            else {
              if (p.haunch < 0.95 && p.arch < 24 && (s >= 0 || look < 0.45))
                skin.zone(
                  c,
                  mix(0.24, 0.42, end), // from behind, round the bottom of her rump it would be a nappy
                  0.9,
                  (t) =>
                    mix(
                      0.92 + under - 0.3 * sin(t * PI * 0.8),
                      1.3,
                      s < 0 ? clamp01(look * 2.2) : 0,
                    ), // and from behind there is no belly to see at all: it draws in under her as she turns, and is gone before it is a white line along her
                  () => 1.3,
                  ink.white,
                  0.07,
                );
              skin.zone(
                c,
                0.82,
                1.06,
                pointed((t) => 0.7 - mix(0.75, 2, bib) * t, bib), // from in front, her bib runs up to her chin
                pointed(() => 1.4, bib),
                ink.white,
                mix(0.08, 0.03, bib), // edge on its ragged edge is fur. Face on it would be a saw
                10,
              );
            }
            skin.hairs(c, 10, 18 + alt, ink.soft, {
              from: [0.3, 0.72],
              to: [0.98, 0.98],
              long: 7,
              alpha: 0.8,
            });
          } else {
            // tabby, but smoky: a dark back, stripes running down from it, rust showing through
            if (!folded && p.arch < 24 && look < 0.98)
              skin.zone(
                c,
                mix(0.2, 0.38, end),
                0.86,
                (t) => mix(0.96 + under - 0.24 * sin(t * PI), 1.3, look), // looked at along her, the pale of her belly would be a box on her chest or between her legs: it draws in under her
                () => 1.3,
                ink.soft,
                0.06,
              );
            skin.zone(
              c,
              mix(-0.02, 0.12, end), // to where her tail comes out of her
              0.98,
              () => mix(-1.3, -1, end),
              (t) =>
                mix(
                  mix(-0.92 + 0.26 * sin(t * PI), -0.985, end), // seen along her it is one dark line down her spine
                  mix(-1.3, -1, end),
                  s < 0 ? end * (1 - clamp01(t / 0.2)) : 0, // and from right behind it starts in a point, not a cut
                ),
              ink.back,
              mix(0.07, 0.008, end),
              22,
            );
            if (p.arch < 24 && !alt) {
              skin.patch(c, 0.38, 0.26, 0.07, 0.28, ink.warm);
              skin.patch(c, 0.66, 0.1, 0.08, 0.26, ink.warm);
            }
            [0.08, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82].forEach((s, i) => {
              if (s > 0.62 && p.haunch >= 0.5) return; // sitting up, the ones at her chest would only poke out from under her chin
              // seen along her they run down and back from her spine like the bones of a fish, and bow
              // round her the way a hoop round a barrel does. the one round her rump, looked at, is a face
              // (the next two, dead on from behind, would be hoops drawn on her rump.) one that turns
              // out of sight draws in to her spine: faded, it would be a ghost of itself
              const gone = i
                  ? i < 3 && cat.view.s < 0
                    ? clamp01((abs(cat.view.s) - 0.93) / 0.06)
                    : 0
                  : look,
                top = mix(-1.15, -1, end); // the two halves meet in a V at her spine
              if (gone < 0.95)
                skin.stripe(
                  c,
                  s,
                  top,
                  mix(i % 2 ? 0.44 : 0.16, top, gone),
                  mix(5.4, 3.6, max(end, gone)),
                  ink.dark,
                  -0.03 - 0.03 * end,
                  -0.1 * end,
                );
            });
            skin.zone(
              c,
              0.86,
              1.06,
              pointed((t) => 0.6 - mix(0.7, 1.7, bib) * t, bib),
              pointed(() => 1.4, bib),
              ink.white,
              0.08,
              10,
            );
            skin.hairs(c, 46, 16 + alt, ink.dark, { long: 9, alpha: 0.42 });
            skin.hairs(c, 18, 17 + alt, ink.soft, {
              from: [0.1, -0.5],
              long: 8,
              alpha: 0.6,
            });
          }
        },
        v = (cat.front - 0.12) / 0.76;
      if (turning) {
        // round the back of her, the same coat in a mirror: her patches are not a mirror image
        if (far) side(false, far, 100);
        side(false);
        if (rear) {
          c.globalAlpha = rear;
          for (const { o, skin: t } of thighs()) {
            if (calico)
              t.brindle(c, 0.6, 0.5 * o, 0.3, 0.5, [ink.warm, ink.deep, ink.warm], 61 + o, 5);
            else
              for (const s of [0.46, 0.62, 0.78])
                t.stripe(c, s, -0.84 * o, 0.7 * o, 4.6, ink.dark, 0.3, -0.3); // round the thigh, lowest in the middle of it, and run out before her legs begin
          }
          c.globalAlpha = 1;
        }
        return;
      }
      if (v <= 0 || v >= 1) return side(v >= 1);
      side(false); // turning towards you, the front of her comes round from the front
      let l = Infinity,
        r = -Infinity;
      for (const [x] of edge) {
        l = min(l, x - 2);
        r = max(r, x + 2);
      }
      const x = behind ? mix(l, r, v) : mix(r, l, v);
      c.save();
      c.beginPath();
      c.rect(behind ? x - 200 : x, -200, 200, 400);
      c.clip();
      c.fillStyle = ink.base;
      c.fill(path);
      side(true);
      c.restore(); // or whatever she wears over it is cut off at the same line
    },
    crease:
      p.tuck > 0.8 && p.over < 0.5 && p.neat < 0.95
        ? () => mittens(cat, k, hip, chest)
        : rear > 0.3 && !calico // in black fur there is no line to see
          ? () => {
              // and between them, where they meet under her tail
              let low = -Infinity;
              for (const [x, y] of edge) if (abs(x - cx) < 3) low = max(low, y);
              const top = p.hipY + p.hipR * 0.4;
              if (low - top < 4) return;
              c.globalAlpha = rear;
              k.line(
                Array.from({ length: 9 }, (_, i): Pt => {
                  const t = i / 8;
                  return [cx + sin(t * PI) * 0.6, mix(top, low - 0.5, t)];
                }),
                1.1,
                calico ? ink.seam : cat.look.lead,
                { passes: 1, wobble: 0.2 },
              );
              c.globalAlpha = 1;
            }
          : undefined,
  };
}

/** From her shoulders up into her head. Without it she is a head on a cushion. */
export function neck(cat: Cat, body: Part): Part[] {
  const p = cat.pose,
    side = 1 - clamp01(p.square);
  if (side < 0.1 || p.lie > 0.1) return [];
  const cx = p.chestX * cat.view.f,
    x = p.headX - cx,
    y = p.headY + 6 - p.chestY,
    r = p.chestR;
  return [
    {
      color: cat.ink.base,
      marks: body.marks,
      path: solid(
        hull(
          [
            [cx, p.chestY, r * 0.8],
            [cx + x * 0.3, p.chestY + y * 0.3, r * 0.86 * side],
            [cx + x * 0.7, p.chestY + y * 0.7, r * 0.78 * side],
          ],
          -0.4,
        ),
      ),
    },
  ];
}
