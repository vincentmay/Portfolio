/**
 * A pond on the second hill, seen from a little above, with a wooden jetty out over it. Like the
 * signs it is only pencil on paper: the water is the paper, the far bank hangs upside down in it,
 * lily pads float on it and reeds stand at the back. The fish swim on a plane that tilts away
 * from you: they look shorter as they turn towards the back and fade as they go deeper. The
 * minnows are a shy, tight shoal by the rules in `boids.ts`; the koi go their own slow way, each
 * with her own temper. Now and then one comes up for a nibble, and when a seed drifts down from
 * the reeds they race for it. A tap on the water, or a cat on the boards, sends them off, and they
 * find each other again; a cat sitting still at the end of the jetty, or a still pointer, makes
 * them curious.
 *
 * The water, the jetty and the plants are drawn once. Only the fish move, and only while the pond
 * is on screen.
 */
import { boid, heed, shun, startle, type Boid, type Rules } from "./boids";
import { INK, PAPER } from "../../drawing/colours";
import { stroke } from "./doodle";
import { FLAT, swimming, type Swim } from "./fish";
import { any, between, clamp, middle, toward, wrapAngle } from "../../lib/maths";
import { bank, shore } from "../shore";
import { stage } from "./canvas";
import { small } from "../../lib/device";
import { box, Pencil, poly, type Pt } from "../../drawing/pencil";
import { seeded } from "../../lib/random";

const { abs, atan2, cos, hypot, max, min, PI, random, sin } = Math;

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
    /** How frightened it was a moment ago, and for how much longer it wants company. */
    was: number;
    shaken: number;
    /** Coming up to the surface, for so many seconds. */
    rise: number;
  };
/** A seed on its way down from the reeds, `up` pixels over the water, or floating on it. */
type Seed = { x: number; y: number; up: number; age: number };
type Ring = { u: number; v: number; r: number; life: number };
/** Water in the air, on this canvas. It comes down at `down` and leaves a ring there, if there is water. */
type Drop = { x: number; y: number; vx: number; vy: number; down: number };

const DEEP = 26,
  ABOVE = 120,
  BELOW = 24,
  SIDE = 100;
/** Lily pads: where they float and how big they are, in half pond widths. */
const PADS = [
  [0.16, -0.42, 0.13],
  [0.34, -0.3, 0.09],
  [0.56, 0.22, 0.15],
  [0.4, 0.46, 0.1],
  [-0.06, 0.5, 0.08],
  [0.72, -0.12, 0.07],
];
/** Open water, clear of the pads, the bank and the jetty: where they like to go. */
const OPEN = [
  [-0.4, 0.42],
  [0.1, 0.1],
  [0.6, 0],
  [-0.2, -0.38],
  [0.2, 0.3],
];
/** The minnows' rules: closer together than the starlings, and quicker to close up. After a fright, more so. */
const SHOAL: Rules = { watch: 6, apart: 62, room: 7, align: 4, cohere: 1.8, depth: 0 },
  HUDDLE: Rules = { ...SHOAL, cohere: 4 };
/**
 * What the minnows are like, and each koi: how fast, how long between two kicks, how easily
 * frightened, how curious, how often up for a nibble and how often under the pads. The one with
 * blotches is bold, the pale one is shy and lives under the leaves, and the old one makes way for
 * nobody.
 */
const TEMPER = [
  { pace: 1, rest: 1, nerve: 1, nosy: 0.55, peck: 0.5, hide: 0.3 },
  { pace: 1.25, rest: 0.7, nerve: 0.8, nosy: 1, peck: 1, hide: 0.15 },
  { pace: 1, rest: 1.2, nerve: 1.3, nosy: 0.1, peck: 0.3, hide: 0.85 },
  { pace: 0.75, rest: 1.4, nerve: 0.4, nosy: 0.5, peck: 0.7, hide: 0.4 },
];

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
const sheet = () => document.createElement("canvas").getContext("2d")!;

export function pond(field: HTMLElement, signal: AbortSignal, calm: boolean) {
  const on = stage(field.querySelector("canvas")!, signal, calm, { every: () => (small ? 32 : 13), step, paint, poke }),
    { c, k: pencil } = on,
    /** Where each kind is heading, and for how much longer. The minnows share theirs. */
    roam = TEMPER.map(() => ({ x: 0, y: 0, t: 0 })),
    /** What is drawn only once: the water below them, and what floats or stands above. */
    bed = sheet(),
    top = sheet();
  let w: Water | undefined,
    rim = new Path2D(),
    fish: Fish[] = [],
    /** The minnows among them. */
    shoal: Fish[] = [],
    rings: Ring[] = [],
    drops: Drop[] = [],
    /** A fish's plane tilts less than the pond does, or it would only be a line when it points away. */
    tilt = 1,
    unit = 1,
    /** CSS pixels per drawing unit for a fish. */
    size = 0.6,
    drawn = "",
    lure = { x: 0, y: 0, t: 0 },
    seed: Seed | undefined,
    /** Seconds until the next one. */
    due = 7;

  /** The middle of the water on this canvas. */
  const mid = () => [SIDE + w!.rx, ABOVE + w!.ry];
  /** From the water's plane (u across, v away from you, z down) to the canvas, and how big things look there. */
  const at = (u: number, v: number, z = 0) => {
    const [cx, cy] = mid(),
      k = 1 + (0.12 * v) / w!.rx;
    return [cx + u * k, cy + v * (w!.ry / w!.rx) + z * 0.3, k];
  };
  /** And back, for a point on the surface, to where a fish would have to be. */
  const plane = (x: number, y: number): Pt => {
    const [cx, cy] = mid();
    return [(x - cx) / (1 + (0.12 * (y - cy)) / w!.ry), (y - cy) / FLAT];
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
    const { rx, ry, jetty } = next,
      width = 2 * (rx + SIDE),
      height = 2 * ry + ABOVE + BELOW,
      key = JSON.stringify([rx, ry, jetty]);
    w = next;
    // only moved, as when a picture further up loads: nothing to draw again
    if (!on.place(next.x - rx - SIDE, next.y - ry - ABOVE, width, height) && key === drawn) return;
    drawn = key;
    drops = []; // in the air over a pond that is not there any more
    for (const x of [bed, top]) {
      x.canvas.width = width * on.d;
      x.canvas.height = height * on.d;
      x.scale(on.d, on.d);
      x.lineCap = x.lineJoin = "round";
    }
    unit = rx / 300;
    tilt = (FLAT * rx) / ry;
    size = max(0.46, 0.62 * unit);
    if (!fish.length) {
      const koi = rx < 180 ? 2 : 3,
        r = seeded(5);
      fish = Array.from({ length: koi + min(26, 5 + rx / 17) }, (_, i) => {
        const kind = i < koi ? i + 1 : 0,
          a = r() * 6.3,
          q = r() * 0.26;
        return {
          ...boid(
            (kind ? 0.4 - 0.45 * i : cos(a) * q - 0.05) * rx,
            (kind ? 0.14 - 0.08 * i : sin(a) * q - 0.05) * rx,
            5 + r() * 12,
          ),
          kind,
          a: kind ? a : 0.3 * a - 0.9,
          want: 0,
          bend: 0,
          beat: a,
          amp: 0,
          sp: 0,
          push: 0,
          kick: r(),
          was: 0,
          shaken: 0,
          rise: 0,
          nip: 0,
        };
      });
    }
    shoal = fish.filter((f) => !f.kind);
    const r = seeded(31),
      pts: Pt[] = [],
      [cx, cy] = mid();
    for (let i = 0; i < 96; i++) {
      const [u, v] = bank((i / 96) * PI * 2),
        q = 1 + (r() - 0.5) * 0.012;
      pts.push([cx + rx * q * u, cy + ry * q * v]);
    }
    rim = poly(pts);
    drawBed(pts);
    drawTop();
    on.paint();
    on.wake();
  }

  /** Two of them side by side look closer together than they are, because the water tilts. */
  const seen = (f: Fish) => ({ x: f.x, y: f.y * 0.7 }),
    /** The nearest lily pad. */
    cover = (f: Fish) =>
      PADS.map(([u, v]) => ({ x: u * w!.rx, y: (v * w!.rx) / tilt })).reduce((p, q) =>
        hypot(q.x - f.x, q.y - f.y) < hypot(p.x - f.x, p.y - f.y) ? q : p,
      );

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
      x = bed,
      k = new Pencil(x, PAPER),
      r = seeded(17),
      [, cy] = mid(),
      j = s.jetty,
      [jx0, jy] = local(j.x0, j.y),
      [jx1] = local(j.x1, j.y),
      g = max(0.7, unit);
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
    for (const px of posts()) {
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
    k.tooth(0.13, on.d * 0.62);
  }

  /** What floats or stands over the fish: lily pads and their flowers, the jetty, reeds and cattails. */
  function drawTop() {
    const s = w!,
      x = top,
      k = new Pencil(x, PAPER),
      r = seeded(12),
      q = (s.ry / s.rx) * 1.25,
      g = max(0.7, unit);
    k.seed(4);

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

    k.tooth(0.13, on.d * 0.62);
  }

  /** It is about to kick: which way, how hard, and how long will it glide afterwards? */
  function decide(f: Fish) {
    const { kind, to } = f,
      { rest, nosy } = TEMPER[kind],
      flee = f.panic > 0.45,
      food = hungry(f),
      curious = !food && lure.t > 0 && f.panic < 0.2 && nosy > 0.2,
      goal = food ? seed! : curious ? lure : roam[kind],
      dx = goal.x - f.x,
      dy = goal.y - f.y,
      l = hypot(dx, dy) || 1,
      near = l / 30 / unit,
      // a minnow is curious from a little way off
      pull = food
        ? 4 / l
        : ((curious || kind ? 1 : 0.55) * (curious && !kind && near < 1 ? -1 : min(1, near)) * (flee ? 0.3 : 1)) / l,
      // the bank, before it gets there: along it, and back in
      edge = max(0, out(f.x + cos(f.a) * 50 * unit, f.y + sin(f.a) * 50 * unit) - 0.82) * 18;
    to.x += dx * pull;
    to.y += dy * pull;
    // whoever else is close is gone round, and the old one goes round nobody
    if (kind !== 3 && !food)
      for (const o of fish) if (o.kind !== kind) shun(f, o.x, o.y, (kind && o.kind ? 100 : 62) * size, 3);
    if (flee) shun(f, f.fx, f.fy, 1e4, 3);
    shun(f, 0, 0, 1e4, -edge);
    f.want = atan2(to.y, to.x) + between(-0.2, 0.2);
    // not right round in one go, unless it is running for its life
    if (!flee) f.want = f.a + clamp(wrapAngle(f.want - f.a), -1.5, 1.5);
    f.push = kind ? between(0.7, 1.2) : between(0.18, 0.3);
    f.kick =
      f.push + (kind ? between(0.6, 2.4) * rest : between(0.3, 1.1) * (1 - f.panic * 0.7)) * (food ? 0.25 : 1);
  }
  /** There is a seed on the water, and it is near enough. */
  const hungry = (f: Fish) =>
    !!seed &&
    seed.up <= 0 &&
    f.panic < 0.2 &&
    TEMPER[f.kind].nosy > 0.2 &&
    hypot(seed.x - f.x, seed.y - f.y) < 170 * unit;

  function swim(f: Fish, dt: number) {
    const { kind } = f,
      { pace, nerve } = TEMPER[kind],
      food = hungry(f);
    f.look -= dt;
    if (f.look < 0) {
      f.look = between(0.1, 0.18);
      heed(f, kind ? [] : shoal, f.shaken > 0 ? HUDDLE : SHOAL, size, seen);
    }
    const scared = f.panic > f.was + 0.2;
    if (scared) f.panic = min(1.1, f.panic * nerve);
    const flee = f.panic > 0.45,
      // a minnow is quick about everything, a koi is not
      by = (minnow: number, koi: number) => (kind ? koi : minnow);
    if (scared && flee) {
      // a fright: into a C, away from it, and off, all in a fifth of a second
      f.kick = min(f.kick, between(0, 0.07));
      f.sp *= 0.4;
      f.shaken = 6;
      f.nip = f.rise = 0;
      // the shy one makes for the nearest leaf
      if (kind === 2) roam[2] = { ...cover(f), t: 9 };
    }
    if (!flee) f.shaken -= dt;
    f.was = f.panic;
    f.kick -= dt;
    if (f.kick < 0) decide(f);
    f.push -= dt;
    const kicking = f.push > 0,
      // it turns while it kicks, and hardly at all while it glides
      turn = wrapAngle(f.want - f.a) * toward(dt, !kicking ? 0.4 : flee ? by(16, 7) : by(7, 1.5));
    f.a += turn;
    if (kicking)
      f.sp +=
        ((flee ? by(235, 130) : by(64, 27) * (food ? 1.7 : 1)) * pace * unit - f.sp) *
        toward(dt, flee ? 12 : by(9, 1.6) * (food ? 2 : 1));
    else f.sp *= 1 - toward(dt, by(1.25 + f.panic * 1.4, 0.45));
    // the head goes round first and the rest of it follows
    f.bend = clamp(f.bend + turn * 1.3, -1.7, 1.7) * (1 - toward(dt, by(flee ? 9 : 5, 1.7)));
    f.amp += ((kicking ? by(1, 0.75) : 0.08) - f.amp) * toward(dt, kicking ? 9 : by(5, 2.2));
    f.beat += dt * (kicking ? by(35, 8) * (flee ? 1.6 : 1) : 4.4);
    f.vx = cos(f.a) * f.sp;
    f.vy = sin(f.a) * f.sp;
    const o = max(1, out(f.x + f.vx * dt, f.y + f.vy * dt));
    f.x = (f.x + f.vx * dt) / o;
    f.y = (f.y + f.vy * dt) / o;
    if (o > 1) f.kick = min(f.kick, 0.2); // nose against the bank: think again
    f.rise -= dt;
    const up = f.rise > 0 || food || f.nip > 0,
      deep = up ? 0 : lure.t > 0 && !flee ? 3 : by(11, 15) + sin(f.beat * 0.03 + f.x * 0.01) * 6;
    f.z += (deep - f.z) * toward(dt, food ? 5 : up ? 2.5 : 0.6);
    const nose = by(12, 27) * size,
      nx = f.x + cos(f.a) * nose,
      ny = f.y + sin(f.a) * nose;
    if (f.nip > 0) {
      // it hangs there and nibbles, a small ring for every bite
      const bites = (f.nip / 0.22) | 0;
      f.nip -= dt;
      f.sp *= 1 - toward(dt, 4);
      f.kick = max(f.kick, 0.1);
      if (((f.nip / 0.22) | 0) < bites) ring(nx, ny, by(0.4, 0.55));
    } else if (f.rise > 0 && f.z < 1.2) {
      f.rise = 0;
      f.nip = by(between(0.2, 0.6), between(0.7, 1.6));
      ring(nx, ny, 0.6);
    }
    if (food && f.z < 5 && hypot(seed!.x - nx, seed!.y - ny) < by(7, 11) * size) {
      // got it, and down again before the others arrive
      ring(seed!.x, seed!.y, 0.9);
      splash(...(at(nx, ny * tilt).slice(0, 2) as Pt), 3, 70);
      seed = undefined;
      f.nip = 0.2;
    }
    f.panic = max(0, f.panic - dt * (flee ? 0.6 : 0.16));
  }

  function step(dt: number) {
    lure.t -= dt;
    roam.forEach((to, kind) => {
      const { x, y } = middle(fish.filter((f) => f.kind === kind));
      to.t -= dt;
      if (to.t > 0 && hypot(x - to.x, y - to.y) > 26 * unit) return;
      const [u, v] = any(random() < TEMPER[kind].hide ? PADS : OPEN);
      to.t = between(5, 12);
      to.x = u * w!.rx;
      to.y = (v * w!.rx) / tilt;
    });
    for (const f of fish) swim(f, dt);
    // now and then one comes up for a nibble, a koi as often as all the minnows together
    const f = random() < 0.5 ? any(shoal) : any(fish.filter((f) => f.kind));
    if (random() < dt * 0.7 * TEMPER[f.kind].peck && !f.panic) f.rise = 3;
    drift(dt);
    for (const r of rings) {
      r.r += dt * 26 * unit;
      r.life -= dt * 0.55;
    }
    rings = rings.filter((r) => r.life > 0);
    drops = drops.filter((p) => {
      p.vy += 600 * unit * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const up = p.vy < 0 || p.y < p.down;
      if (!up) ring(...plane(p.x, p.down), 0.35);
      return up;
    });
  }

  /** A seed lets go of the reeds, sways down on to open water, floats for a while and sinks. */
  function drift(dt: number) {
    due -= dt;
    if (!seed) {
      if (due > 0) return;
      const [u, v] = any(OPEN.filter(([u]) => u > 0)); // clear of the boards
      due = between(9, 18);
      seed = {
        x: (u + between(-0.08, 0.08)) * w!.rx,
        y: (v * w!.rx) / tilt,
        up: 90 * unit,
        age: 0,
      };
    }
    seed.age += dt;
    seed.x -= dt * 2 * unit;
    if (seed.up > 0) {
      seed.up -= dt * 26 * unit;
      if (seed.up <= 0) ring(seed.x, seed.y, 0.35);
    } else if (seed.age > 16) seed = undefined;
  }

  function ring(u: number, v: number, life = 1) {
    rings.push({ u, v, r: 3, life });
  }

  /** `n` drops thrown up from (x, y) on the canvas, at up to `up` px/s, coming down `fall` below it. */
  function splash(x: number, y: number, n: number, up: number, fall = 0) {
    while (n--) {
      const a = between(-2.6, -0.55),
        v = up * unit * between(0.4, 1);
      drops.push({
        x: x + between(-1, 1) * (5 + fall / 4) * unit,
        y,
        vx: cos(a) * v,
        vy: sin(a) * v,
        down: y + (fall + between(-3, 7)) * unit,
      });
    }
  }

  function paint(boil: number) {
    const { d } = on,
      q = w!.ry / w!.rx;
    c.drawImage(bed.canvas, 0, 0);
    c.save();
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clip(rim);
    // deepest first
    for (const f of [...fish].sort((a, b) => b.z - a.z)) {
      const [x, y, k] = at(f.x, f.y * tilt, f.z),
        deep = f.z / DEEP,
        s = k * size * d;
      pencil.seed(fish.indexOf(f) * 13 + boil);
      c.setTransform(s, 0, 0, s, x * d, y * d);
      swimming(pencil, f, max(0.45, 1 - deep * 0.65), 15 - deep * 13);
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.strokeStyle = INK;
    c.lineCap = "round";
    c.lineWidth = 1.2;
    for (const { u, v, r, life } of rings) {
      const [x, y, k] = at(u, v * tilt),
        l = r * k;
      c.globalAlpha = life * 0.7;
      c.beginPath();
      // broken, as a pencil would leave it
      for (let a = 0.2; a < 6; a += 1.57) {
        c.moveTo(x + cos(a) * l, y + sin(a) * l * q);
        c.ellipse(x, y, l, l * q, 0, a, a + 1.05);
      }
      c.stroke();
    }
    if (seed && seed.up <= 0) fluff(seed);
    c.restore();
    c.globalAlpha = 1;
    c.drawImage(top.canvas, 0, 0);
    // over everything: drops of water, in the air, and a seed on its way down
    c.setTransform(d, 0, 0, d, 0, 0);
    if (seed && seed.up > 0) fluff(seed);
    c.globalAlpha = 1;
    c.fillStyle = PAPER;
    c.strokeStyle = INK;
    c.lineWidth = 1;
    for (const p of drops) {
      c.beginPath();
      c.ellipse(p.x, p.y, 1.6, 2.4, atan2(p.vy, p.vx) + PI / 2, 0, 7);
      c.fill();
      c.stroke();
    }
  }

  /** A cattail seed: a speck, and the hairs that carry it. */
  function fluff({ x: u, y: v, up, age }: Seed) {
    const [px, y] = at(u, v * tilt),
      air = up > 0,
      x = px + (air ? sin(age * 2.2) * min(9, up / 5) * unit : 0),
      s = max(0.75, unit);
    pencil.fade = min(1, age * 2, (16 - age) / 2);
    pencil.seed(((age * 5) | 0) % 3);
    for (const a of air ? [-0.7, -0.25, 0.2, 0.65] : [-1.2, 1.2])
      stroke(
        pencil,
        [
          [x, y - up],
          [x + sin(a + sin(age * 2.2) * 0.3) * 6 * s, y - up - (air ? cos(a) * 6 * s : 1)],
        ],
        0.8,
        0.6,
      );
    stroke(pencil, [[x, y - up], [x + 0.3, y - up + 1.6 * s]], 2.2 * s);
  }

  function poke(px: number, py: number, fast: boolean, press: boolean) {
    const [x, y] = plane(px, py);
    if (out(x, y) > 1.2) return;
    if (press) ring(x, y);
    if (press || fast) startle(fish, x, y, (press ? 160 : 60) * unit, press ? 1 : 0.7);
    lure = { x, y, t: press ? 0 : fast ? lure.t : 2.5 };
  }

  return {
    fit,
    /**
     * A cat at (x, y) in the field. Walking on the boards or along the bank she frightens them;
     * sitting still on the jetty she is the most interesting thing in the world.
     */
    cat(x: number, y: number, moving: boolean) {
      if (!w) return;
      const j = w.jetty,
        onJetty = x > j.x0 - 10 && x < j.x1 + 10 && abs(y - (j.y - j.deep / 2)) < 30;
      if (onJetty) {
        const [px, py] = plane(...local(x, j.y + w.ry * 0.25));
        if (moving) startle(fish, px, py, 120 * unit, 0.9);
        else lure = { x: px, y: py, t: 1.5 };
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
      if (!w) return;
      const to = local(x, w.jetty.y + w.ry * 0.3),
        [px, py] = plane(...to);
      ring(px, py);
      if (how === "fall") ring(px + 6 * unit, py + 4 * unit, 1.4);
      splash(...to, how === "fall" ? 26 : how === "dip" ? 4 : 7, how === "fall" ? 330 : 150);
      // the ones under the paw are off at once, and the rest follow them
      startle(fish, px, py, (how === "dip" ? 60 : how === "miss" ? 140 : 320) * unit);
      if (how !== "dip") lure.t = 0;
    },
    /** The field y of the jetty's front edge: under it there is only water. */
    edge: () => w?.jetty.y,
    /** Whether a cat at field x on the jetty is out over the water, and not still over the bank. */
    out: (x: number) => !!w && x > w.x - w.rx * 0.75,
    /** A wet cat shakes herself at (x, y) in the field: drops fly off her both ways. */
    spray(x: number, y: number) {
      if (w) splash(...local(x, y), 18, 230, 40);
    },
    /** Where the school is, in the field's coordinates, for a cat to stare at. */
    school() {
      if (!w || !fish.length) return;
      const { x: u, y: v } = middle(fish),
        [x, y] = at(u, v * tilt);
      return { x: x + w.x - w.rx - SIDE, y: y + w.y - w.ry - ABOVE };
    },
  };
}
