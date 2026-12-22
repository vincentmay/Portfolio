/**
 * A pond on the second hill, seen from a little above, with a wooden jetty out over it. Like the
 * signs it is only pencil on paper: the water is the paper, the far bank hangs upside down in it,
 * lily pads float on it and reeds stand at the back. The fish swim on a plane that tilts away
 * from you: they look shorter as they turn towards the back and fade as they go deeper. The
 * minnows are a shy, tight shoal by the rules in `boids.ts`; two koi go their own slow way. A tap
 * on the water, or a cat on the boards, sends them off; a cat sitting still at the end of the
 * jetty, or a still pointer, makes them curious.
 *
 * The water, the jetty and the plants are drawn once. Only the fish move, thirty times a second
 * at most, and only while the pond is on screen.
 */
import { LEAD, PAPER } from "./birds";
import { boid, heed, startle, type Boid, type Rules } from "./boids";
import { FLAT, KOI, MINNOW, PALE, swimming, type Swim } from "./fish";
import { bank, shore } from "./shore";
import { box, Pencil, poly, type Pt } from "../cats/rig/pencil";
import { seeded } from "../lib/random";

/** The water and the jetty, in the field's coordinates. */
export type Water = {
  x: number;
  y: number;
  rx: number;
  ry: number;
  /** From the bank (x0) out over the water (x1); `y` is the front edge of its boards, `deep` how far back they reach. */
  jetty: { x0: number; x1: number; y: number; deep: number };
};
/**
 * A fish swims in kicks: a few beats of its tail, then it glides with its body straight. It only
 * makes up its mind when it kicks, and that is when it turns, by bending.
 */
type Fish = Boid &
  Swim & {
    /** Which way this kick takes it, how fast it goes, how much of the kick is left, and how long until the next. */
    want: number;
    sp: number;
    push: number;
    kick: number;
    /** How frightened it was a moment ago. */
    was: number;
    /** Coming up to the surface, for so many seconds. */
    rise: number;
  };
type Ring = { u: number; v: number; r: number; life: number };
/**
 * Water shaken off a cat, or thrown up out of the pond, on this canvas. One thrown up comes down
 * on the surface at `down` and leaves a ring there, `from` being where it left the water.
 */
type Drop = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  from?: { u: number; v: number; x: number; y: number };
  down?: number;
};

const DEEP = 26,
  ABOVE = 120,
  BELOW = 24,
  SIDE = 100;
const { random, min, max, hypot, sin, cos, atan2, PI, abs, floor } = Math,
  round = (a: number) => atan2(sin(a), cos(a)),
  ease = (rate: number) => 1 - Math.exp(-rate);
/** Lily pads: where they float and how big they are, in half pond widths. */
const PADS = [
  [0.16, -0.42, 0.13],
  [0.34, -0.3, 0.09],
  [0.56, 0.22, 0.15],
  [0.4, 0.46, 0.1],
  [-0.06, 0.5, 0.08],
  [0.72, -0.12, 0.07],
];

/** A polygon with points every few pixels, so the pencil keeps its corners instead of rounding them off. */
const sharp = (pts: Pt[]) =>
  pts.flatMap(([ax, ay], i): Pt[] => {
    const [bx, by] = pts[(i + 1) % pts.length],
      n = max(1, Math.ceil(hypot(bx - ax, by - ay) / 6));
    return Array.from({ length: n }, (_, j): Pt => [ax + ((bx - ax) * j) / n, ay + ((by - ay) * j) / n]);
  });

export function pond(field: HTMLElement, signal: AbortSignal, calm: boolean) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:absolute;pointer-events:none;z-index:1";
  field.querySelector("canvas")!.after(canvas);
  const c = canvas.getContext("2d")!,
    pencil = new Pencil(c, PAPER),
    /** Where each kind is heading, and for how much longer. The minnows share theirs. */
    roam = [MINNOW, KOI, PALE].map(() => ({ x: 0, y: 0, t: 0 })),
    bed = document.createElement("canvas"),
    top = document.createElement("canvas");
  let w: Water | undefined,
    rim = new Path2D(),
    fish: Fish[] = [],
    rings: Ring[] = [],
    drops: Drop[] = [],
    /** The minnows' rules. */
    rules: Rules,
    /** A fish's plane tilts less than the pond does, or it would only be a line when it points away. */
    tilt = 1,
    unit = 1,
    /** CSS pixels per drawing unit for a fish. */
    size = 0.6,
    W = 0,
    H = 0,
    d = 1,
    clock = 0,
    kiss = 2,
    seen = false,
    running = false,
    last = 0,
    drawn = 0,
    lure: { u: number; v: number; t: number } | undefined;

  /** The middle of the water on this canvas. */
  const mid = () => [SIDE + w!.rx, ABOVE + w!.ry];
  /** From the water's plane (u across, v away from you, z down) to the canvas. */
  const at = (u: number, v: number, z = 0): [number, number] => {
    const [cx, cy] = mid(),
      k = 1 + (0.12 * v) / w!.rx;
    return [cx + u * k, cy + v * (w!.ry / w!.rx) + z * 0.3];
  };
  /** And back, for a point on the surface, to where a fish would have to be. */
  const plane = (x: number, y: number) => {
    const [cx, cy] = mid(),
      k = 1 + (0.12 * (y - cy)) / w!.ry;
    return { u: (x - cx) / k, v: (y - cy) / FLAT };
  };
  /** How far out a fish at (u, v) is: 1 is as near to the bank as it goes. */
  const out = (u: number, v: number) =>
    hypot(u, v * tilt) / (w!.rx * 0.76 * shore(atan2(v * tilt, u)));
  /** From the field to this canvas. */
  const local = (x: number, y: number): Pt => [
    x - (w!.x - w!.rx - SIDE),
    y - (w!.y - w!.ry - ABOVE),
  ];

  function fit(next: Water) {
    const first = !w,
      same =
        w && w.rx === next.rx && w.ry === next.ry && JSON.stringify(w.jetty) === JSON.stringify(next.jetty);
    w = next;
    W = next.rx * 2 + SIDE * 2;
    H = next.ry * 2 + ABOVE + BELOW;
    Object.assign(canvas.style, {
      left: `${next.x - next.rx - SIDE}px`,
      top: `${next.y - next.ry - ABOVE}px`,
      width: `${W}px`,
      height: `${H}px`,
    });
    // only moved, as when a picture further up loads: nothing to draw again
    if (same && d === min(2, devicePixelRatio || 1)) return;
    d = min(2, devicePixelRatio || 1);
    drops = []; // in the air over a pond that is not there any more
    for (const k of [canvas, bed, top]) {
      k.width = W * d;
      k.height = H * d;
    }
    unit = next.rx / 300;
    tilt = (FLAT * next.rx) / next.ry;
    size = max(0.46, 0.62 * unit);
    rules = { watch: 5, apart: 46 * size, room: 3, align: 1, cohere: 1.5, depth: 0 };
    if (first) {
      const n = next.rx < 180 ? 8 : 13,
        r = seeded(5);
      fish = Array.from({ length: n }, (_, i) => {
        const kind = i === 0 ? KOI : i === 1 && n > 8 ? PALE : MINNOW,
          a = r() * PI * 2,
          q = r() * 0.16 * next.rx,
          [x, y] = kind ? [(0.35 - 0.6 * i) * next.rx, 0.12 * next.rx] : [cos(a) * q - next.rx * 0.05, sin(a) * q - 0.05 * next.rx];
        return {
          ...boid(x, y, 4 + r() * 14),
          kind,
          a: kind ? a : 0.3 * a - 0.9,
          want: 0,
          bend: 0,
          beat: r() * 7,
          amp: 0,
          sp: 0,
          push: 0,
          kick: r(),
          was: 0,
          rise: 0,
        };
      });
    }
    const r = seeded(31),
      pts: Pt[] = [],
      [cx, cy] = mid();
    for (let i = 0; i < 96; i++) {
      const [u, v] = bank((i / 96) * PI * 2),
        q = 1 + (r() - 0.5) * 0.012;
      pts.push([cx + next.rx * q * u, cy + next.ry * q * v]);
    }
    rim = poly(pts);
    drawBed(pts);
    drawTop();
    paint();
    wake();
  }

  /** Where the jetty stands in the water, in the field's coordinates: every 60 or so. */
  function posts() {
    const j = w!.jetty,
      n = max(2, Math.round((j.x1 - j.x0) / (62 * max(0.7, unit)))),
      out: number[] = [];
    for (let i = 1; i <= n; i++) out.push(j.x0 + ((j.x1 - j.x0) * i) / n - 4);
    return out;
  }

  /** The water: the paper, with the far bank upside down in it and a few strokes for the surface. */
  function drawBed(pts: Pt[]) {
    const s = w!,
      x = bed.getContext("2d")!,
      k = new Pencil(x, PAPER),
      r = seeded(17),
      [, cy] = mid(),
      j = s.jetty,
      [jx0, jy] = local(j.x0, j.y),
      [jx1] = local(j.x1, j.y),
      g = max(0.7, unit);
    k.seed(2);
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, W, H);
    x.lineCap = x.lineJoin = "round";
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
    k.shade(poly(band), box(band), 0.03, 2.6, 1.1, LEAD, 0.5);
    const close = [
      ...far.map(([px, py]): Pt => [px, py - 8]),
      ...far.map(([px, py]): Pt => [px, py + s.ry * 0.1]).reverse(),
    ];
    k.shade(poly(close), box(close), -0.04, 2, 1, LEAD, 0.5);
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
    for (const px of posts()) {
      const [lx] = local(px, j.y);
      k.line(
        [
          [lx, jy + 6],
          [lx + 1, jy + s.ry * 0.28],
          [lx - 1, jy + s.ry * 0.42],
        ],
        2.4 * g,
        LEAD,
        { passes: 1, alpha: 0.35, wobble: 1.2 },
      );
    }
    const under: Pt[] = [
      [jx0, jy + 2],
      [jx1, jy + 2],
      [jx1 - 6, jy + j.deep * 0.7],
      [jx0, jy + j.deep * 0.7],
    ];
    k.shade(poly(under), box(under), 0.02, 2.4, 1, LEAD, 0.4);
    // the surface: a few level strokes, closer together towards the back
    for (let i = 0; i < 30; i++) {
      const u = (r() * 2 - 1) * 0.85,
        v = -0.3 + r() * 1.1;
      const [px, py] = at(u * s.rx, v * s.rx),
        l = (8 + r() * 26) * g;
      k.line(
        [
          [px, py],
          [px + l * 0.5, py + (r() - 0.5) * 1.2],
          [px + l, py + (r() - 0.5) * 1.2],
        ],
        1,
        LEAD,
        { passes: 1, alpha: 0.4, wobble: 0.5 },
      );
    }
    x.restore();
    k.line(pts, 2.4, LEAD, { closed: true, wobble: 1.1 });
    // grass from the near bank leans out over the water
    for (let i = 0; i < pts.length; i += 2) {
      const [px, py] = pts[i];
      if (py < cy + s.ry * 0.45 || r() < 0.75) continue;
      for (let n = 0; n < 3; n++) {
        const l = (3 + r() * 8) * g,
          lean = (r() - 0.5) * 6;
        k.line(
          [
            [px + n * 2 - 2, py + 3],
            [px + n * 2 - 2 + lean * 0.4, py - l * 0.5],
            [px + n * 2 - 2 + lean, py - l],
          ],
          1.3,
          LEAD,
          { passes: 1, wobble: 0.2 },
        );
      }
    }
    k.tooth(0.13, d * 0.62);
  }

  /** What floats or stands over the fish: lily pads and their flowers, the jetty, reeds and cattails. */
  function drawTop() {
    const s = w!,
      x = top.getContext("2d")!,
      k = new Pencil(x, PAPER),
      r = seeded(12),
      q = (s.ry / s.rx) * 1.25,
      g = max(0.7, unit);
    k.seed(4);
    x.setTransform(d, 0, 0, d, 0, 0);
    x.clearRect(0, 0, W, H);
    x.lineCap = x.lineJoin = "round";

    // Lily pads: a disc with a notch, lying flat, veined, shaded a little
    for (const [u, v, rr] of PADS) {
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
      k.shade(path, box(pts), 0.7 + r(), 3.4, 0.9, LEAD, 0.3);
      for (let i = 0; i < 7; i++) {
        const a = notch + 0.7 + (i / 6) * (PI * 2 - 1.4);
        k.line(
          [
            [px, py],
            [px + cos(a) * R * 0.85, py + sin(a) * R * q * 0.85],
          ],
          0.7,
          LEAD,
          { passes: 1, alpha: 0.45 },
        );
      }
      k.line(pts, 1.6, LEAD, { closed: true, wobble: 0.6 });
    }
    // Two water lilies: pointed petals in a cup, the ones at the back shaded, dots for a heart
    for (const [u, v, open] of [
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
        if (behind) k.shade(path, box(petal), 1.2, 2.4, 0.8, LEAD, 0.4);
        k.line(petal, 1.1, LEAD, { closed: true, passes: 1, wobble: 0.25 });
      }
      x.fillStyle = LEAD;
      for (let i = 0; i < 5; i++) {
        x.beginPath();
        x.arc(fx + (r() - 0.5) * P * 0.35, fy - P * 0.15 + (r() - 0.5) * P * 0.15, 0.9, 0, 7);
        x.fill();
      }
    }

    // Where the jetty stands
    const j = s.jetty,
      [x0, y0] = local(j.x0, j.y),
      [x1] = local(j.x1, j.y),
      back = y0 - j.deep,
      face = max(4, j.deep * 0.28),
      post = 7 * g,
      water = y0 + s.ry * 0.16,
      legs = posts().map((px) => local(px, j.y)[0]);
    // Reeds and cattails at the back right, where it is shallow, and a few behind the jetty:
    // drawn before it, so its boards go over them
    const [cx, cy] = mid();
    /** Paper round it first, so it shows against the hill as well as the water. */
    const stalk = (pts: Pt[], width: number) => {
      k.line(pts, (width + 2.6) * g, PAPER, { passes: 1, wobble: 0.4, alpha: 1 });
      k.line(pts, width * g, LEAD, { passes: 1, wobble: 0.4 });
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
        x.fillStyle = LEAD;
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
      k.shade(path, box(p), angle, 2.2, 1, LEAD, alpha);
      k.line(sharp(p), 1.3, LEAD, { closed: true, wobble: 0.5 });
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
    k.shade(dp, box(deck), 0.08, 6, 0.8, LEAD, 0.22);
    for (let bx = x0 + 9 * g; bx < x1 - 3; bx += (9 + r() * 3) * g)
      k.line(
        [
          [bx + j.deep * 0.2, back + 0.5],
          [bx, y0 - 0.5],
        ],
        0.9,
        LEAD,
        { passes: 1, alpha: 0.7, wobble: 0.3 },
      );
    k.line(sharp(deck), 1.7, LEAD, { closed: true, wobble: 0.6 });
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
      x.strokeStyle = LEAD;
      x.lineWidth = 1;
      x.beginPath();
      x.ellipse(lx, water, post * 1.1, post * 0.3, 0, 0.15, PI - 0.15);
      x.stroke();
    }
    // the last post is taller: something to tie a boat to
    upright(legs[legs.length - 1], back - 18 * g, back + 2, 0.7);

    k.tooth(0.13, d * 0.62);
  }

  /** Somewhere else to go: open water, away from the bank and not under a leaf. */
  function wander(kind: number) {
    const to = roam[kind],
      R = w!.rx;
    to.t = 5 + random() * 7;
    for (let i = 0; i < 12; i++) {
      to.x = (random() * 2 - 1) * 0.72 * R;
      to.y = ((random() * 2 - 1) * 0.5 * R) / tilt;
      // not under the jetty either, where nobody would see them
      const [u, v] = [to.x / R, (to.y * tilt) / R];
      if ((u > -0.2 || v > 0.35) && out(to.x, to.y) < 0.75 && PADS.every(([a, b, r]) => hypot(a - u, b - v) > r + 0.12)) return;
    }
  }

  /** It is about to kick: which way, how hard, and how long will it glide afterwards? */
  function decide(f: Fish) {
    const big = f.kind !== MINNOW,
      flee = f.panic > 0.45,
      to = roam[f.kind],
      curious = !flee && f.panic < 0.2 && lure && lure.t > 0,
      [gx, gy] = curious ? [lure!.u - f.x, lure!.v - f.y] : [to.x - f.x, to.y - f.y],
      g = hypot(gx, gy) || 1,
      // a minnow is curious from a little way off
      pull = (big ? 1 : 0.55) * (curious && !big && g < 30 * unit ? -1 : min(1, g / (30 * unit)));
    let x = (gx / g) * pull,
      y = (gy / g) * pull;
    if (!big) {
      x += f.to.x;
      y += f.to.y;
    }
    // whoever is close ahead is gone round
    for (const o of fish) {
      const dx = o.x - f.x,
        dy = o.y - f.y,
        l = hypot(dx, dy) || 1,
        reach = (big && o.kind !== MINNOW ? 100 : big || o.kind !== MINNOW ? 62 : 0) * size;
      if (o === f || l > reach) continue;
      x -= (dx / l) * 3 * (1 - l / reach);
      y -= (dy / l) * 3 * (1 - l / reach);
    }
    if (flee) {
      const dx = f.x - f.fx,
        dy = f.y - f.fy,
        l = hypot(dx, dy) || 1;
      x = x * 0.3 + (dx / l) * 2.4;
      y = y * 0.3 + (dy / l) * 2.4;
    }
    // the bank, before it gets there: along it, and back in
    const far = max(0, out(f.x + cos(f.a) * 34 * unit, f.y + sin(f.a) * 34 * unit) - 0.82) * 9,
      l = hypot(f.x, f.y) || 1;
    x -= (f.x / l) * far;
    y -= (f.y / l) * far;
    f.want = atan2(y, x) + (random() - 0.5) * (big ? 0.5 : 0.7);
    // not right round in one go, unless it is running for its life
    const da = round(f.want - f.a);
    if (!flee) f.want = f.a + max(-1.5, min(1.5, da));
    f.push = big ? 0.7 + random() * 0.5 : 0.18 + random() * 0.12;
    f.kick = f.push + (big ? 0.9 + random() * 1.6 : (0.3 + random() * 0.8) * (1 - f.panic * 0.7));
  }

  function swim(f: Fish, dt: number) {
    const big = f.kind !== MINNOW,
      flee = f.panic > 0.45;
    f.look -= dt;
    if (!big && f.look < 0) {
      f.look = 0.1 + random() * 0.08;
      heed(f, fish.filter((o) => o.kind === MINNOW), rules);
    }
    if (f.panic > f.was + 0.2) {
      // a fright: into a C, away from it, and off, all in a fifth of a second
      f.kick = min(f.kick, random() * 0.07);
      f.sp *= 0.4;
    }
    f.was = f.panic;
    f.kick -= dt;
    if (f.kick < 0) decide(f);
    const kicking = f.push > 0,
      da = round(f.want - f.a),
      // it turns while it kicks, and hardly at all while it glides
      quick = kicking ? (flee ? (big ? 7 : 16) : big ? 1.5 : 7) : 0.4,
      turn = da * ease(dt * quick),
      top = (big ? (flee ? 130 : 27) : flee ? 235 : 64) * unit;
    f.a += turn;
    if (kicking) {
      f.push -= dt;
      f.sp += (top - f.sp) * ease(dt * (flee ? 12 : big ? 1.6 : 9));
    } else f.sp *= 1 - ease(dt * (big ? 0.45 : f.sp > 90 * unit ? 2.6 : 1.25));
    // the head goes round first and the rest of it follows
    f.bend = max(-1.7, min(1.7, f.bend + turn * (big ? 1.5 : 1.2)));
    f.bend -= f.bend * ease(dt * (big ? 1.7 : flee ? 9 : 5));
    f.amp += ((kicking ? (big ? 0.75 : 1) : 0.08) - f.amp) * ease(dt * (kicking ? 9 : big ? 2.2 : 5));
    f.beat += dt * 2 * PI * (kicking ? (big ? 1.3 : 5.5) * (flee ? 1.6 : 1) : 0.7);
    f.vx = cos(f.a) * f.sp;
    f.vy = sin(f.a) * f.sp;
    f.x += f.vx * dt;
    f.y += f.vy * dt;
    const o = out(f.x, f.y);
    if (o > 1) {
      f.x /= o;
      f.y /= o;
    }
    f.rise -= dt;
    const deep = f.rise > 0 ? 0 : lure && lure.t > 0 ? 3 : 5 + (big ? 4 : 0) + (sin(clock * 0.3 + f.kind * 2 + f.x * 0.01) + 1) * 6;
    f.z += (deep - f.z) * ease(dt * (f.rise > 0 ? 2.5 : 0.6));
    if (f.rise > 0 && f.z < 1.2) {
      // it touches the surface with its nose, and goes down again
      f.rise = 0;
      ring(f.x + cos(f.a) * 12 * size, f.y + sin(f.a) * 12 * size, 0.6);
    }
    f.panic = max(0, f.panic - dt * (f.panic > 0.45 ? 0.6 : 0.16));
  }

  function update(dt: number) {
    const s = w!;
    clock += dt;
    if (lure) lure.t -= dt;
    roam.forEach((to, kind) => {
      to.t -= dt;
      let x = 0,
        y = 0,
        n = 0;
      for (const f of fish)
        if (f.kind === kind) {
          x += f.x;
          y += f.y;
          n++;
        }
      if (n && (to.t < 0 || hypot(x / n - to.x, y / n - to.y) < 26 * unit)) wander(kind);
    });
    for (const f of fish) swim(f, dt);
    // now and then one comes up and touches the surface
    kiss -= dt;
    if (kiss < 0) {
      kiss = 1.5 + random() * 4;
      const f = fish[floor(random() * fish.length)];
      if (!f.panic) f.rise = 2;
    }
    for (const r of rings) {
      r.r += dt * 26 * unit;
      r.life -= dt * 0.55;
    }
    rings = rings.filter((r) => r.life > 0);
    for (const p of drops) {
      p.vy += (p.from ? 600 * unit : 600) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.life -= dt * 1.6;
      const o = p.from;
      if (!o || p.vy < 0 || p.y < p.down!) continue;
      const v = o.v * tilt + ((p.down! - o.y) * s.rx) / s.ry;
      ring(o.u + (p.x - o.x) / (1 + (0.12 * v) / s.rx), v / tilt, 0.35);
      p.life = 0;
    }
    drops = drops.filter((p) => p.life > 0);
  }

  function ring(u: number, v: number, life = 1) {
    rings.push({ u, v, r: 3, life });
  }

  /** `n` drops thrown up out of the water at (u, v), at up to `up` px/s. */
  function splash(u: number, v: number, n: number, up: number) {
    const [x, y] = at(u, v * tilt);
    for (let i = 0; i < n; i++) {
      const a = -PI / 2 + (random() - 0.5) * 1.9,
        k = up * unit * (0.45 + random() * 0.55);
      drops.push({
        x: x + (random() - 0.5) * 10 * unit,
        y,
        vx: cos(a) * k,
        vy: sin(a) * k,
        life: 3,
        from: { u, v, x, y },
        down: y + (random() - 0.35) * 10 * unit,
      });
    }
  }

  function paint() {
    if (!w) return;
    const s = w,
      boil = floor(clock * 5) % 3,
      q = s.ry / s.rx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(bed, 0, 0);
    c.save();
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clip(rim);
    // deepest first
    fish
      .map((f, i) => ({ f, i }))
      .sort((p, q) => q.f.z - p.f.z)
      .forEach(({ f, i }) => {
        const [x, y] = at(f.x, f.y * tilt, f.z),
          deep = f.z / DEEP,
          k = (1 + (0.12 * f.y * tilt) / s.rx) * size * (1 - deep * 0.12) * d;
        pencil.seed(i * 13 + boil);
        c.setTransform(k, 0, 0, k, x * d, y * d);
        swimming(pencil, f, max(0.45, 1 - deep * 0.65), 15 - deep * 13);
      });
    c.setTransform(d, 0, 0, d, 0, 0);
    c.strokeStyle = LEAD;
    c.lineCap = "round";
    c.lineWidth = 1.2;
    for (const r of rings) {
      const [x, y] = at(r.u, r.v * tilt),
        k = 1 + (0.12 * r.v * tilt) / s.rx;
      c.globalAlpha = max(0, r.life) * 0.7;
      c.beginPath();
      // broken, as a pencil would leave it
      for (let i = 0; i < 4; i++) {
        const a = i * 1.57 + 0.2;
        c.moveTo(x + cos(a) * r.r * k, y + sin(a) * r.r * k * q);
        c.ellipse(x, y, r.r * k, r.r * k * q, 0, a, a + 1.05);
      }
      c.stroke();
    }
    c.restore();
    c.globalAlpha = 1;
    c.drawImage(top, 0, 0);
    // over everything: drops of water, in the air
    c.setTransform(d, 0, 0, d, 0, 0);
    c.fillStyle = PAPER;
    c.strokeStyle = LEAD;
    c.lineWidth = 1;
    for (const p of drops) {
      c.globalAlpha = min(1, p.life * 2);
      c.beginPath();
      c.ellipse(p.x, p.y, 1.6, 2.4, atan2(p.vy, p.vx) + PI / 2, 0, 7);
      c.fill();
      c.stroke();
    }
    c.globalAlpha = 1;
  }

  function wake() {
    if (running || calm || !seen || !w) return;
    running = true;
    last = drawn = performance.now();
    requestAnimationFrame(frame);
  }
  function frame(now: number) {
    if (signal.aborted) return;
    if (!seen) {
      running = false;
      return;
    }
    requestAnimationFrame(frame);
    if (now - drawn < 32) return;
    drawn = now;
    const dt = min(0.1, (now - last) / 1000),
      n = Math.ceil(dt / 0.034);
    last = now;
    for (let i = 0; i < n; i++) update(dt / n);
    paint();
  }

  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  });
  watch.observe(canvas);

  /** The pointer, on the water: where on the plane, or nothing. */
  const onWater = (e: PointerEvent) => {
    if (!w) return;
    const b = canvas.getBoundingClientRect(),
      p = plane(e.clientX - b.left, e.clientY - b.top);
    return hypot(p.u, p.v * tilt) < w.rx * 0.95 ? p : undefined;
  };
  if (!calm) {
    let px = 0,
      py = 0;
    addEventListener(
      "pointermove",
      (e) => {
        if (!seen) return;
        const p = onWater(e),
          fast = hypot(e.clientX - px, e.clientY - py) > 30;
        px = e.clientX;
        py = e.clientY;
        if (!p) return;
        if (fast) startle(fish, p.u, p.v, 60 * unit, 0.7);
        else lure = { ...p, t: 2.5 };
      },
      { passive: true, signal },
    );
    addEventListener(
      "pointerdown",
      (e) => {
        const p = seen && onWater(e);
        if (!p) return;
        ring(p.u, p.v);
        startle(fish, p.u, p.v, 160 * unit, 1);
        lure = undefined;
      },
      { passive: true, signal },
    );
  }
  signal.addEventListener("abort", () => {
    watch.disconnect();
    canvas.remove();
  });

  return {
    fit,
    /**
     * A cat at (x, y) in the field. Walking on the boards or along the bank she frightens them;
     * sitting still on the jetty she is the most interesting thing in the world.
     */
    cat(x: number, y: number, moving: boolean) {
      if (!w || calm) return;
      const j = w.jetty,
        onJetty = x > j.x0 - 10 && x < j.x1 + 10 && abs(y - (j.y - j.deep / 2)) < 30;
      if (onJetty) {
        const p = plane(...local(x, j.y + w.ry * 0.25));
        if (moving) startle(fish, p.u, p.v, 120 * unit, 0.9);
        else lure = { ...p, t: 1.5 };
        return;
      }
      if (!moving || abs(x - w.x) > w.rx * 1.1 || abs(y - (w.y - w.ry)) > 70) return;
      startle(fish, x - w.x, (-w.rx * 0.9) / tilt, w.rx * 1.1, 0.9);
    },
    /**
     * A paw comes down into the water in front of the jetty at x. On a `dip` the ones right under
     * it dart off and the rest stay to look; a `miss` sends them all off, and so does a cat
     * falling in, which throws the water up high.
     */
    swipe(x: number, how: "dip" | "miss" | "fall" = "miss") {
      if (!w || calm) return;
      const p = plane(...local(x, w.jetty.y + w.ry * 0.3));
      ring(p.u, p.v);
      if (how === "fall") {
        ring(p.u + 6 * unit, p.v + 4 * unit, 1.4);
        ring(p.u - 5 * unit, p.v - 3 * unit, 1.2);
        splash(p.u, p.v, 26, 330);
      } else splash(p.u, p.v, how === "dip" ? 4 : 7, 150);
      // the ones under the paw are off at once, and the rest follow them
      startle(fish, p.u, p.v, (how === "dip" ? 60 : 140) * unit, 1);
      if (how !== "dip") lure = undefined;
      wake();
    },
    /** The field y of the jetty's front edge: under it there is only water. */
    edge: () => w?.jetty.y,
    /** Whether a cat at field x on the jetty is out over the water, and not still over the bank. */
    out: (x: number) => !!w && x > w.x - w.rx * 0.75,
    /** A wet cat shakes herself at (x, y) in the field: drops fly off her both ways. */
    spray(x: number, y: number) {
      if (!w || calm) return;
      const [px, py] = local(x, y);
      for (let i = 0; i < 18; i++) {
        const a = -PI / 2 + (random() - 0.5) * 2.6,
          v = 90 + random() * 140;
        drops.push({ x: px + (random() - 0.5) * 30, y: py + (random() - 0.5) * 20, vx: cos(a) * v, vy: sin(a) * v, life: 1 });
      }
      wake();
    },
    /** Where the school is, in the field's coordinates, for a cat to stare at. */
    school() {
      if (!w || !fish.length) return;
      let u = 0,
        v = 0;
      for (const f of fish) {
        u += f.x / fish.length;
        v += f.y / fish.length;
      }
      const [x, y] = at(u, v * tilt);
      return { x: x + w.x - w.rx - SIDE, y: y + w.y - w.ry - ABOVE };
    },
  };
}
