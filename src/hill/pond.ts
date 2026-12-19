/**
 * A pond on the second hill, seen from a little above, with a wooden jetty out over it. Like the
 * signs it is only pencil on paper: the water is the paper, the far bank hangs upside down in it,
 * lily pads float on it and reeds stand at the back. The fish swim on a plane that tilts away
 * from you: they look shorter as they turn towards the back and fade as they go deeper, and they
 * keep together as a school. A tap on the water, or a cat on the boards, sends them off; a cat
 * sitting still at the end of the jetty, or a still pointer, makes them curious.
 *
 * The water, the jetty and the plants are drawn once. Only the fish move, thirty times a second
 * at most, and only while the pond is on screen.
 */
import { boid, startle, type Boid, type Rules } from "./boids";
import { BENDS, drawFish, KOI, MINNOW, PALE } from "./fish";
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
 * A fish swims in bursts: a few beats of its tail, then it coasts with its tail still, turning
 * slowly towards a spot it has picked. Minnows pick theirs near each other; a koi goes its own way.
 */
type Fish = Boid & {
  kind: number;
  /** Seconds until it picks somewhere else to go, and where that is. */
  wander: number;
  tx: number;
  ty: number;
  /** Which way it points, how fast it goes, and how long this burst of tail beats has left. */
  a: number;
  sp: number;
  push: number;
  kick: number;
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

const LEAD = "#14120f",
  PAPER = "#e7e5dc",
  DEEP = 26,
  ABOVE = 120,
  BELOW = 24,
  SIDE = 100;
const { random, min, max, hypot, sin, cos, atan2, PI, abs, floor } = Math;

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
    bed = document.createElement("canvas"),
    top = document.createElement("canvas");
  let w: Water | undefined,
    art: ReturnType<typeof drawFish> | undefined,
    rim = new Path2D(),
    fish: Fish[] = [],
    rings: Ring[] = [],
    drops: Drop[] = [],
    rules: Rules,
    unit = 1,
    /** CSS pixels per drawing unit for a fish. */
    size = 0.6,
    W = 0,
    H = 0,
    d = 1,
    clock = 0,
    kiss = 2,
    /** Where the minnows are heading together, and for how much longer. */
    roam = { u: 0, v: 0, t: 0 },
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
  /** And back, for a point on the surface. */
  const plane = (x: number, y: number) => {
    const [cx, cy] = mid(),
      v = ((y - cy) * w!.rx) / w!.ry,
      k = 1 + (0.12 * v) / w!.rx;
    return { u: (x - cx) / k, v };
  };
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
    size = max(0.38, 0.62 * unit);
    art = drawFish(size * d);
    rules = {
      see: 60 * unit,
      apart: 22 * unit,
      align: 1.5,
      cohere: 1.2,
      separate: 14,
      min: 14 * unit,
      max: 40 * unit,
      steer: 90 * unit,
      burst: 2,
    };
    if (first) {
      const n = next.rx < 180 ? 8 : 13,
        r = seeded(5);
      fish = Array.from({ length: n }, (_, i) => {
        const a = r() * PI * 2,
          q = r() * 0.35 * next.rx;
        return Object.assign(boid(cos(a) * q + next.rx * 0.2, sin(a) * q, 4 + r() * 18, 1, 0.3), {
          kind: i === 0 ? KOI : i === 1 && n > 8 ? PALE : MINNOW,
          wander: r() * 3,
          tx: 0,
          ty: 0,
          a: r() * PI * 2,
          sp: 0,
          push: 0,
          kick: r() * 2,
        });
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
    const pads: [number, number, number][] = [
      [0.16, -0.42, 0.13],
      [0.34, -0.3, 0.09],
      [0.56, 0.22, 0.15],
      [0.4, 0.46, 0.1],
      [-0.06, 0.5, 0.08],
      [0.72, -0.12, 0.07],
    ];
    for (const [u, v, rr] of pads) {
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

  function update(dt: number) {
    const s = w!,
      R = s.rx * 0.76;
    clock += dt;
    if (lure) lure.t -= dt;
    const inside = (u: number, v: number) => {
      const l = hypot(u, v),
        e = R * 0.92 * shore(atan2(v, u));
      return l > e ? [(u / l) * e, (v / l) * e] : [u, v];
    };
    roam.t -= dt;
    if (roam.t < 0) {
      // the minnows' next corner of the pond
      const a = random() * PI * 2;
      [roam.u, roam.v] = inside(cos(a) * R * 0.85, sin(a) * R * 0.85);
      roam.t = 7 + random() * 8;
    }
    const [mu, mv] = [roam.u, roam.v];
    for (const f of fish) {
      const big = f.kind !== MINNOW;
      f.wander -= dt;
      if (f.wander < 0 || hypot(f.tx - f.x, f.ty - f.y) < 10 * unit) {
        f.wander = big ? 4 + random() * 7 : 2 + random() * 4;
        const alone = big || random() < 0.15, // now and then a minnow wanders off on its own
          a = random() * PI * 2,
          r = random() ** 0.5 * R * (alone ? 0.9 : 0.5);
        [f.tx, f.ty] = inside((alone ? 0 : mu) + cos(a) * r, (alone ? 0 : mv) + sin(a) * r);
      }
      let want = atan2(f.ty - f.y, f.tx - f.x),
        turn = big ? 0.9 : 2.2;
      if (lure && lure.t > 0 && f.panic < 0.1) {
        want = atan2(lure.v - f.y, lure.u - f.x);
        turn *= 1.6;
      }
      for (const o of fish) {
        // nobody swims through anybody: whoever is close ahead is gone round
        const dx = o.x - f.x,
          dy = o.y - f.y,
          l = hypot(dx, dy);
        if (o === f || l > 26 * unit || abs(o.z - f.z) > 8) continue;
        const side = Math.sign(cos(f.a) * dy - sin(f.a) * dx) || 1;
        if (cos(f.a) * dx + sin(f.a) * dy > 0) want -= side * 0.8 * (1 - l / (26 * unit));
      }
      const out = hypot(f.x, f.y),
        edge = R * shore(atan2(f.y, f.x));
      if (out > edge * 0.9) want = atan2(-f.y, -f.x); // the bank: round and back in
      if (f.panic > 0.05) {
        want = atan2(f.fy, f.fx);
        turn = 9;
        f.sp = max(f.sp, rules.max * (1 + 2 * f.panic));
        f.push = 0.2;
      }
      const da = atan2(sin(want - f.a), cos(want - f.a)),
        swing = max(-turn * dt, min(turn * dt, da));
      f.a += swing;
      f.kick -= dt;
      if (f.kick < 0) {
        f.kick = big ? 1.6 + random() * 2.6 : 0.7 + random() * 1.4;
        f.push = big ? 0.5 + random() * 0.4 : 0.25 + random() * 0.25;
      }
      if (f.push > 0) {
        f.push -= dt;
        f.sp += (big ? 34 : 60) * unit * dt;
      }
      f.sp = min(f.sp * Math.exp(-dt * (big ? 0.7 : 1.1)), rules.max * (1 + 2 * f.panic));
      f.vx = cos(f.a) * f.sp;
      f.vy = sin(f.a) * f.sp;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (out > edge) {
        f.x *= edge / out;
        f.y *= edge / out;
      }
      const deep = lure && lure.t > 0 ? 2 : 4 + (sin(clock * 0.3 + f.kind * 2 + f.x * 0.01) + 1) * 8;
      f.z += (deep - f.z) * min(1, dt * 0.6);
      f.panic = max(0, f.panic - dt * 0.9);
      // the tail beats in a burst, sweeps when it turns, and rests while it coasts
      f.beat += dt * (f.push > 0 ? (big ? 9 : 16) : abs(swing) > 0.4 * dt ? 5 : 0.8);
    }
    // now and then one comes up and touches the surface
    kiss -= dt;
    if (kiss < 0) {
      kiss = 1.5 + random() * 4;
      const f = fish.reduce((a, b) => (b.z < a.z ? b : a));
      if (f.z < 9) ring(f.x + f.vx * 0.2, f.y + f.vy * 0.2, 0.5);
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
      const v = o.v + ((p.down! - o.y) * s.rx) / s.ry;
      ring(o.u + (p.x - o.x) / (1 + (0.12 * v) / s.rx), v, 0.35);
      p.life = 0;
    }
    drops = drops.filter((p) => p.life > 0);
  }

  function ring(u: number, v: number, life = 1) {
    rings.push({ u, v, r: 3, life });
  }

  /** `n` drops thrown up out of the water at (u, v), at up to `up` px/s. */
  function splash(u: number, v: number, n: number, up: number) {
    const [x, y] = at(u, v);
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
    if (!w || !art) return;
    const s = w,
      boil = floor(clock * 5) % 3,
      q = s.ry / s.rx;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    c.drawImage(bed, 0, 0);
    c.save();
    c.setTransform(d, 0, 0, d, 0, 0);
    c.clip(rim);
    // deepest first; the plane squashes where they are, but less what they look like
    for (const f of [...fish].sort((a, b) => b.z - a.z)) {
      const [x, y] = at(f.x, f.y, f.z),
        a = f.a,
        k = (1 + (0.12 * f.y) / s.rx) * size * (1 - (f.z / DEEP) * 0.15) * d,
        flat = 0.62,
        bend = floor(((sin(f.beat) + 1) / 2) * (BENDS.length - 0.01));
      c.globalAlpha = max(0.35, 0.95 - (f.z / DEEP) * 0.55);
      c.setTransform(k * cos(a), k * flat * sin(a), -k * sin(a), k * flat * cos(a), x * d, y * d);
      art.show(c, f.kind * 3 + boil, bend);
    }
    c.setTransform(d, 0, 0, d, 0, 0);
    c.strokeStyle = LEAD;
    c.lineCap = "round";
    c.lineWidth = 1.2;
    for (const r of rings) {
      const [x, y] = at(r.u, r.v),
        k = 1 + (0.12 * r.v) / s.rx;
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
    const dt = min(0.05, (now - last) / 1000);
    last = now;
    if (dt > 0) update(dt);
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
    return hypot(p.u, p.v) < w.rx * 0.95 ? p : undefined;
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
      startle(fish, x - w.x, -w.rx * 0.9, w.rx * 1.1, 0.9);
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
      // the ones under the paw are off at once, as fast as they go; the rest follow them
      const reach = (how === "dip" ? 75 : 140) * unit;
      startle(fish, p.u, p.v, reach, 1);
      for (const f of fish) {
        const l = hypot(f.x - p.u, f.y - p.v),
          a = l > 0.5 ? atan2(f.y - p.v, f.x - p.u) : random() * PI * 2;
        if (l > reach * 0.6) continue;
        f.panic = 1;
        f.fx = cos(a);
        f.fy = sin(a);
        f.vx = f.fx * rules.max * 2.8;
        f.vy = f.fy * rules.max * 2.8;
      }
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
      const [x, y] = at(u, v);
      return { x: x + w.x - w.rx - SIDE, y: y + w.y - w.ry - ABOVE };
    },
  };
}
