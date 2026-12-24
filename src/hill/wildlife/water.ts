/**
 * The pond without its fish: how the water lies on the paper, and everything about it that keeps still.
 * The far bank upside down in it, the jetty, lily pads, reeds and cattails are drawn once for a layout.
 */
import { INK, PAPER } from "../../drawing/colours";
import { box, type Pencil, poly, type Pt } from "../../drawing/pencil";
import { seeded } from "../../lib/random";
import { bank } from "../shore";
import { stroke } from "./doodle";
import { FLAT } from "./fish";

const { cos, max, PI, sin } = Math;

/** The water and the jetty, in the field's coordinates. */
export type Water = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** From the bank (x0) out over the water (x1); `y` is the front edge of its boards, `deep` how far back they reach. */
  jetty: { x0: number; x1: number; y: number; deep: number };
};

/** Room on the canvas for the reeds over the water, for what hangs out under it, and beside it. */
const ABOVE = 120,
  BELOW = 24,
  SIDE = 100;
/** Lily pads: where they float and how big they are, in half pond widths. */
export const PADS = [
  [0.16, -0.42, 0.13],
  [0.34, -0.3, 0.09],
  [0.56, 0.22, 0.15],
  [0.4, 0.46, 0.1],
  [-0.06, 0.5, 0.08],
  [0.72, -0.12, 0.07],
];

/** The water on a canvas of its own. */
export function basin(w: Water) {
  const { x: X, y: Y, rx, ry } = w,
    /** The middle of the water on this canvas. */
    mid: Pt = [SIDE + rx, ABOVE + ry],
    [cx, cy] = mid;
  return {
    ...w,
    mid,
    left: X - rx - SIDE,
    top: Y - ry - ABOVE,
    width: 2 * (rx + SIDE),
    height: 2 * ry + ABOVE + BELOW,
    /** How large it is, next to the pond all of its numbers were tried out on. */
    unit: rx / 300,
    /** From the water's plane (u across, v away from you, z down) to the canvas, and how big things look there. */
    at(u: number, v: number, z = 0) {
      const k = 1 + (0.12 * v) / rx;
      return [cx + u * k, cy + v * (ry / rx) + z * 0.3, k];
    },
    /** And back, for a point on the surface, to where a fish would have to be. */
    plane: (x: number, y: number): Pt => [(x - cx) / (1 + (0.12 * (y - cy)) / ry), (y - cy) / FLAT],
    /** From the field to this canvas, and back. */
    local: (x: number, y: number): Pt => [x - (X - rx - SIDE), y - (Y - ry - ABOVE)],
    field: (x: number, y: number) => ({ x: x + X - rx - SIDE, y: y + Y - ry - ABOVE }),
  };
}
export type Basin = ReturnType<typeof basin>;

/** The edge of the water, all the way round. */
export function outline({ rx, ry, mid }: Basin) {
  const r = seeded(31),
    pts: Pt[] = [],
    [cx, cy] = mid;
  for (let i = 0; i < 96; i++) {
    const [u, v] = bank((i / 96) * PI * 2),
      q = 1 + (r() - 0.5) * 0.012;
    pts.push([cx + rx * q * u, cy + ry * q * v]);
  }
  return pts;
}

/** A polygon with every corner in it twice, so the pencil keeps them instead of rounding them off. */
const sharp = (pts: Pt[]) =>
  pts.flatMap(([x, y], i): Pt[] => {
    const [u, v] = pts[(i + 1) % pts.length];
    return [
      [x, y],
      [x, y],
      [(x + u) / 2, (y + v) / 2],
    ];
  });

/** Where the jetty stands in the water, in the field's coordinates: every 60 or so. */
function posts({ jetty: j, unit }: Basin) {
  const n = max(2, Math.round((j.x1 - j.x0) / (62 * max(0.7, unit)))),
    out: number[] = [];
  for (let i = 1; i <= n; i++) out.push(j.x0 + ((j.x1 - j.x0) * i) / n - 4);
  return out;
}

/** The water: the paper, with the far bank upside down in it and a few strokes for the surface. */
export function drawBed(k: Pencil, s: Basin, pts: Pt[], rim: Path2D, d: number) {
  const x = k.c,
    { at, local, jetty: j } = s,
    r = seeded(17),
    [, cy] = s.mid,
    [jx0, jy] = local(j.x0, j.y),
    [jx1] = local(j.x1, j.y),
    g = max(0.7, s.unit);
  k.seed(2);
  k.fill(rim);
  x.save();
  x.clip(rim);
  // the far bank hangs from the far edge: upright strokes, ragged where the surface breaks them
  const far = pts.filter(([, py]) => py < cy),
    hang = far.map(([px, py], i): Pt => [
      px,
      py + s.ry * (0.26 + 0.06 * sin(i * 0.31) + (r() < 0.3 ? r() * 0.14 : 0)),
    ]),
    band = [...far.map(([px, py]): Pt => [px, py - 8]), ...hang.reverse()];
  k.shade(poly(band), box(band), 0.03, 2.6, 1.1, INK, 0.5);
  const close = [
    ...far.map(([px, py]): Pt => [px, py - 8]),
    ...far.map(([px, py]): Pt => [px, py + s.ry * 0.1]).reverse(),
  ];
  k.shade(poly(close), box(close), -0.04, 2, 1, INK, 0.5);
  for (let i = 0; i < 7; i++) {
    const v = -0.88 + i * 0.07 + r() * 0.03,
      [gx, gy] = at((r() - 0.5) * 0.6 * s.rx, v * s.rx),
      l = (0.3 + r() * 0.5) * s.rx;
    k.line(
      [
        [gx - l, gy],
        [gx, gy + (r() - 0.5) * 2],
        [gx + l, gy],
      ],
      2.2,
      PAPER,
      { passes: 1, alpha: 0.9, wobble: 0.8 },
    );
  }
  // the jetty upside down, and its shadow
  for (const px of posts(s)) {
    const [lx] = local(px, j.y);
    k.line(
      [
        [lx, jy + 6],
        [lx + 1, jy + s.ry * 0.28],
        [lx - 1, jy + s.ry * 0.42],
      ],
      2.4 * g,
      INK,
      { passes: 1, alpha: 0.35, wobble: 1.2 },
    );
  }
  const under: Pt[] = [
    [jx0, jy + 2],
    [jx1, jy + 2],
    [jx1 - 6, jy + j.deep * 0.7],
    [jx0, jy + j.deep * 0.7],
  ];
  k.shade(poly(under), box(under), 0.02, 2.4, 1, INK, 0.4);
  // the surface: a few level strokes, closer together towards the back
  for (let i = 0; i < 30; i++) {
    const u = (r() * 2 - 1) * 0.85,
      v = -0.3 + r() * 1.1;
    const [px, py] = at(u * s.rx, v * s.rx),
      l = (8 + r() * 26) * g;
    stroke(
      k,
      [
        [px, py],
        [px + l * 0.5, py + (r() - 0.5) * 1.2],
        [px + l, py + (r() - 0.5) * 1.2],
      ],
      1,
      0.4,
    );
  }
  x.restore();
  k.line(pts, 2.4, INK, { closed: true, wobble: 1.1 });
  // grass from the near bank leans out over the water
  for (let i = 0; i < pts.length; i += 2) {
    const [px, py] = pts[i];
    if (py < cy + s.ry * 0.45 || r() < 0.75) continue;
    for (let n = 0; n < 3; n++) {
      const l = (3 + r() * 8) * g,
        lean = (r() - 0.5) * 6;
      stroke(
        k,
        [
          [px + n * 2 - 2, py + 3],
          [px + n * 2 - 2 + lean * 0.4, py - l * 0.5],
          [px + n * 2 - 2 + lean, py - l],
        ],
        1.3,
      );
    }
  }
  k.tooth(0.13, d * 0.62);
}

/** What floats or stands over the fish: lily pads and their flowers, the jetty, reeds and cattails. Nothing floats once it is `frozen`. */
export function drawTop(k: Pencil, s: Basin, d: number, frozen: boolean) {
  const x = k.c,
    { at, local, jetty: j } = s,
    r = seeded(12),
    q = (s.ry / s.rx) * 1.25,
    g = max(0.7, s.unit);
  k.seed(4);

  // Lily pads: a disc with a notch, lying flat, veined, shaded a little
  for (const [u, v, rr] of frozen ? [] : PADS) {
    const [px, py] = at(u * s.rx, v * s.rx),
      R = rr * s.rx * (1 + 0.12 * v),
      notch = r() * PI * 2,
      pts: Pt[] = [[px, py]];
    for (let i = 0; i <= 20; i++) {
      const a = notch + 0.3 + (i / 20) * (PI * 2 - 0.6),
        wob = 1 + (r() - 0.5) * 0.06;
      pts.push([px + cos(a) * R * wob, py + sin(a) * R * q * wob]);
    }
    const path = poly(pts);
    k.fill(path, 1.5);
    k.shade(path, box(pts), 0.7 + r(), 3.4, 0.9, INK, 0.3);
    for (let i = 0; i < 7; i++) {
      const a = notch + 0.7 + (i / 6) * (PI * 2 - 1.4);
      stroke(
        k,
        [
          [px, py],
          [px + cos(a) * R * 0.85, py + sin(a) * R * q * 0.85],
        ],
        0.7,
        0.45,
      );
    }
    k.line(pts, 1.6, INK, { closed: true, wobble: 0.6 });
  }
  // Two water lilies: pointed petals in a cup, the ones at the back shaded, dots for a heart
  for (const [u, v, open] of frozen
    ? []
    : [
        [0.56, 0.19, 1],
        [0.18, -0.44, 0.75],
      ]) {
    const [fx, fy] = at(u * s.rx + 6 * g, v * s.rx - 4 * g),
      P = 15 * g * open;
    for (const [a, l, behind] of [
      [-2.6, 0.9, 1],
      [-0.5, 0.9, 1],
      [-2.0, 1, 1],
      [-1.1, 1, 1],
      [-1.57, 1.1, 0],
      [-2.3, 0.85, 0],
      [-0.85, 0.85, 0],
    ]) {
      const tip: Pt = [fx + cos(a) * P * l, fy + sin(a) * P * l * (behind ? 0.8 : 1.15)],
        side = (o: number): Pt => [
          fx + cos(a + o) * P * 0.38,
          fy + sin(a + o) * P * 0.3 + P * 0.1,
        ],
        petal: Pt[] = [side(-0.5), tip, side(0.5), [fx, fy + P * 0.15]];
      const path = poly(petal);
      k.fill(path, 1);
      if (behind) k.shade(path, box(petal), 1.2, 2.4, 0.8, INK, 0.4);
      k.line(petal, 1.1, INK, { closed: true, passes: 1, wobble: 0.25 });
    }
    x.fillStyle = INK;
    for (let i = 0; i < 5; i++) {
      x.beginPath();
      x.arc(fx + (r() - 0.5) * P * 0.35, fy - P * 0.15 + (r() - 0.5) * P * 0.15, 0.9, 0, 7);
      x.fill();
    }
  }

  // Where the jetty stands
  const [x0, y0] = local(j.x0, j.y),
    [x1] = local(j.x1, j.y),
    back = y0 - j.deep,
    face = max(4, j.deep * 0.28),
    post = 7 * g,
    water = y0 + s.ry * 0.16,
    legs = posts(s).map((px) => local(px, j.y)[0]);
  // Reeds and cattails at the back right, where it is shallow, and a few behind the jetty:
  // drawn before it, so its boards go over them
  const [cx, cy] = s.mid;
  /** Paper round it first, so it shows against the hill as well as the water. */
  const stalk = (pts: Pt[], width: number) => {
    k.line(pts, (width + 2.6) * g, PAPER, { passes: 1, wobble: 0.4, alpha: 1 });
    stroke(k, pts, width * g);
  };
  const reed = (bx: number, by: number, h: number, lean: number, head: boolean) => {
    const tx = bx + sin(lean) * h,
      ty = by - cos(lean) * h;
    stalk(
      [
        [bx, by],
        [bx + sin(lean) * h * 0.45, by - h * 0.5],
        [tx, ty],
      ],
      1.6,
    );
    if (head) {
      const hx = bx + sin(lean) * h * 0.78,
        hy = by - cos(lean) * h * 0.78,
        p = new Path2D();
      p.ellipse(hx, hy, 2.4 * g, 7 * g, lean, 0, 7);
      k.fill(p, 2.6);
      x.fillStyle = INK;
      x.fill(p);
    } else {
      // a leaf that bends over
      const s2 = r() < 0.5 ? -1 : 1;
      stalk(
        [
          [bx, by],
          [bx + s2 * h * 0.1, by - h * 0.6],
          [bx + s2 * h * 0.38, by - h * 0.5],
        ],
        1.3,
      );
    }
  };
  for (let i = 0; i < 8; i++) {
    const a = -0.45 + r() * 0.6,
      e = 0.82 + r() * 0.12,
      [u, v] = bank(a),
      bx = cx + u * s.rx * e,
      by = cy + v * s.ry * e + 2;
    reed(bx, by, (40 + r() * 55) * g, (r() - 0.55) * 0.35, r() < 0.5);
  }
  // on the bank behind the boards, so they stand behind them, not through them
  for (let i = 0; i < 4; i++)
    reed(
      x0 + (r() * 30 - 12) * g,
      back + 1,
      (30 + r() * 30) * g,
      (r() - 0.5) * 0.4,
      r() < 0.4,
    );

  // The jetty
  const timber = (p: Pt[], angle: number, alpha: number) => {
    const path = poly(p);
    k.fill(path);
    k.shade(path, box(p), angle, 2.2, 1, INK, alpha);
    k.line(sharp(p), 1.3, INK, { closed: true, wobble: 0.5 });
  };
  const upright = (lx: number, from: number, to: number, alpha: number) =>
    timber(
      [
        [lx - post / 2, from],
        [lx + post / 2, from],
        [lx + post / 2, to],
        [lx - post / 2, to],
      ],
      1.3,
      alpha,
    );
  // back posts first: only a little shows between the boards and the water
  for (const lx of legs) upright(lx, back, back + s.ry * 0.18, 0.7);
  // the boards, seen from above at a slant: across the jetty, each a little different
  const deck: Pt[] = [
      [x0, y0],
      [x0 + j.deep * 0.25, back],
      [x1 + j.deep * 0.15, back],
      [x1, y0],
    ],
    dp = poly(deck);
  k.fill(dp, 2);
  k.shade(dp, box(deck), 0.08, 6, 0.8, INK, 0.22);
  for (let bx = x0 + 9 * g; bx < x1 - 3; bx += (9 + r() * 3) * g)
    stroke(
      k,
      [
        [bx + j.deep * 0.2, back + 0.5],
        [bx, y0 - 0.5],
      ],
      0.9,
      0.7,
    );
  k.line(sharp(deck), 1.7, INK, { closed: true, wobble: 0.6 });
  // its front edge, in shadow
  timber(
    [
      [x0, y0],
      [x1, y0],
      [x1, y0 + face],
      [x0, y0 + face],
    ],
    0.3,
    0.75,
  );
  // front posts, down into the water, with a ring where they go in
  for (const lx of legs) {
    upright(lx, y0 + face, water, 0.75);
    x.strokeStyle = INK;
    x.lineWidth = 1;
    x.beginPath();
    x.ellipse(lx, water, post * 1.1, post * 0.3, 0, 0.15, PI - 0.15);
    x.stroke();
  }
  // the last post is taller: something to tie a boat to
  upright(legs[legs.length - 1], back - 18 * g, back + 2, 0.7);

  k.tooth(0.13, d * 0.62);
}
