/** A fight in a cloud, and the little signs over her head. */
import type { Cat } from "./cat";
import { box, Pencil, poly, type Pt } from "../../drawing/pencil";
import { fish, FISH } from "./fishy";
import { rest } from "./poses";

const { min, sin, abs, PI, cos } = Math;

/** A paw seen from the side or from the front: a mitten, two lines for the toes. */
export function paw(
  cat: Cat,
  k: Pencil,
  x: number,
  y: number,
  angle: number,
  long: number,
  wide: number,
  color: string,
) {
  const c = cos(angle),
    s = sin(angle),
    at = (u: number, v: number): Pt => [x + u * c - v * s, y + u * s + v * c];
  const pts = cat.live(
      k,
      Array.from({ length: 18 }, (_, i) => {
        const a = (i / 18) * PI * 2,
          u = cos(a),
          v = sin(a);
        return at(long * (u > 0 ? abs(u) ** 0.8 : u), wide * Math.sign(v) * abs(v) ** 0.86);
      }),
      0.16,
    ),
    path = poly(pts);
  return {
    path,
    color,
    paint: () => {
      k.c.fillStyle = color;
      k.c.fill(path);
    },
    crease: () => {
      k.c.strokeStyle = cat.look.lead;
      k.c.lineWidth = 0.95;
      k.c.beginPath();
      for (const v of [-0.36, 0.3]) {
        k.c.moveTo(...at(long * 0.9, wide * v));
        k.c.lineTo(...at(long * 0.42, wide * v * 0.9));
      }
      k.c.stroke();
    },
  };
}

/**
 * A fight, as everybody knows it: a cloud, and things sticking out of it. Redrawn twelve
 * times a second from a fresh seed, so nobody can say for sure what is going on in there.
 */
export function drawBrawl(cat: Cat, ctx: CanvasRenderingContext2D, t: number) {
  const k = new Pencil(ctx, cat.look.paper),
    c = ctx,
    beat = Math.floor(t * 12),
    { ink, look } = cat;
  k.seed(beat * 13 + 5);
  c.save();
  c.lineJoin = c.lineCap = "round";
  const r = 44 * min(1, t * 7) * (1 + 0.07 * sin(t * 31)),
    hop = abs(sin(t * 9)) * 7,
    cx = sin(t * 6) * 9,
    cy = -r * 0.82 - hop,
    around = (n: number) => {
      const a = k.r() * PI * 2;
      return { a, x: cx + cos(a) * r * n * 1.12, y: min(-4, cy + sin(a) * r * n * 0.86) };
    };
  for (let i = 0; i < 4; i++) {
    const { a, x, y } = around(0.98),
      from: Pt = [cx + cos(a) * r * 0.5, cy + sin(a) * r * 0.4],
      path = new Path2D();
    path.moveTo(...from);
    path.lineTo(x, y);
    c.strokeStyle = look.lead;
    c.lineWidth = 14;
    c.stroke(path);
    c.strokeStyle = i % 2 ? ink.base : ink.far;
    c.lineWidth = 10.5;
    c.stroke(path);
    const q = paw(cat, k, x + cos(a) * 3, y + sin(a) * 3, a, 7, 5.4, i === 1 ? ink.white : ink.paw);
    c.strokeStyle = look.lead;
    c.lineWidth = 3;
    c.stroke(q.path);
    q.paint?.();
    q.crease?.();
  }
  if (beat % 5 < 2) {
    const { a, x, y } = around(1.02);
    c.save();
    c.translate(x, y);
    c.rotate(a);
    fish(k, FISH, look, t, 0);
    c.restore();
  }
  if (beat % 7 < 3) {
    const side = beat % 2 ? 1 : -1;
    c.save();
    c.translate(cx + side * r * 0.75, cy - r * 0.55);
    c.scale(0.8, 0.8);
    cat.pose = {
      ...rest,
      yaw: side * 0.5,
      roll: side * 0.5,
      open: 1,
      pupil: 0.4,
      jaw: 0.9,
      earL: 0.5,
      earR: 0.5,
    };
    cat.bust(k, 0, 0);
    c.restore();
  }
  const n = 11,
    puffs = Array.from({ length: n }, (_, i): [number, number, number] => {
      const a = (i / n) * PI * 2 + t * 2.4,
        w = r * (0.3 + k.r() * 0.16);
      return [cx + cos(a) * r * 0.74, min(-w * 0.8, cy + sin(a) * r * 0.58), w];
    });
  puffs.push([cx, cy, r * 0.74]);
  const cloud = new Path2D();
  for (const [x, y, w] of puffs) {
    const q = new Path2D();
    q.arc(x, y, w, 0, 7);
    cloud.addPath(q);
  }
  c.strokeStyle = look.lead;
  c.lineWidth = 4.4;
  c.stroke(cloud);
  c.fillStyle = look.paper;
  for (const [x, y, w] of puffs) {
    c.beginPath();
    c.arc(x, y, w, 0, 7);
    c.fill();
  }
  c.strokeStyle = look.lead;
  c.lineWidth = 1.8;
  for (let i = 0; i < 5; i++) {
    const x = cx + (k.r() - 0.5) * r * 1.1,
      y = cy + (k.r() - 0.5) * r * 0.8,
      w = r * (0.12 + k.r() * 0.12),
      a = k.r() * 6;
    c.beginPath();
    c.arc(x, y, w, a, a + 3.6);
    c.stroke();
  }
  for (let i = 0; i < 3; i++) {
    const { x, y } = around(1.34),
      s = 5 + k.r() * 6;
    c.fillStyle = i ? look.lead : look.ginger;
    c.beginPath();
    for (let q = 0; q < 8; q++) {
      const a = (q / 8) * PI * 2 + i,
        w = q % 2 ? s * 0.34 : s;
      c.lineTo(x + cos(a) * w, y + sin(a) * w);
    }
    c.fill();
  }
  c.restore();
}

/** A small doodle that pops up above her and leaves again. */
export function drawBubble(cat: Cat, k: Pencil) {
  const { kind, age } = cat.emote!,
    { pose: p, look } = cat,
    c = k.c,
    pop = min(1, age * 5),
    x = p.headX * cat.turn + 34,
    y = p.headY - 34 - age * 5;
  c.save();
  c.globalAlpha = 1;
  c.translate(x, y);
  c.scale(pop, pop);
  c.rotate(sin(age * 3) * 0.1);
  const l = (pts: Pt[], w = 2.2) => k.line(pts, w, look.lead);
  if (kind === "heart") {
    const h: Pt[] = Array.from({ length: 20 }, (_, i) => {
      const t = (i / 20) * PI * 2;
      return [
        0.62 * 16 * sin(t) ** 3,
        -0.62 * (13 * cos(t) - 5 * cos(2 * t) - 2 * cos(3 * t) - cos(4 * t)),
      ];
    });
    k.fill(poly(h), 4);
    k.shade(poly(h), box(h), 0.9, 1.8, 1.6, look.ginger);
    k.line(h, 1.6, look.lead, { closed: true });
  }
  if (kind === "what") {
    l([
      [-5, -6],
      [-3, -11],
      [3, -11],
      [5, -6],
      [0, -1],
      [0, 3],
    ]);
    l(
      [
        [0, 8],
        [0.4, 8.6],
      ],
      3,
    );
  }
  if (kind === "wow") {
    l(
      [
        [0, -13],
        [0, 2],
      ],
      3,
    );
    l(
      [
        [0, 8],
        [0.4, 8.6],
      ],
      3.4,
    );
  }
  if (kind === "note") {
    l([
      [-4, 6],
      [-4, -9],
      [6, -12],
      [6, 3],
    ]);
    l(
      [
        [-7, 6],
        [-4, 5],
      ],
      4,
    );
    l(
      [
        [3, 3],
        [6, 2],
      ],
      4,
    );
  }
  c.restore();
}

/** Legs that go too fast to be drawn one at a time: whoever tries ends up with a wheel, gone round and round with the pencil. */
export function wheels(cat: Cat, k: Pencil, phi: number) {
  const { pose: p, look } = cat,
    c = k.c,
    t = cat.time;
  for (const [x, r, belly] of [
    [p.hipX - 2, 15, p.hipY + p.hipR],
    [p.chestX + 6, 14, p.chestY + p.chestR],
  ].slice(0, p.blur > 1.5 ? 2 : 1)) {
    const y = min(-r + 1, belly + r - 2),
      high = belly < -20;
    c.save();
    c.scale(cos(phi), 1);
    c.strokeStyle = look.lead;
    c.lineCap = "round";
    if (high) {
      // standing still at full speed there is time to see all of it
      const from = -t * 27;
      k.seed(Math.floor(t * 24) + 1);
      for (const [n, wide] of [
        [2.3, 1.18],
        [1.5, 0.86],
      ])
        k.line(
          Array.from({ length: 40 }, (_, i): Pt => {
            const a = from * (wide > 1 ? 1 : 1.3) + (i / 39) * n * PI * 2,
              q = r * wide * (1 + 0.07 * sin(a * 2.7 + from));
            return [x + cos(a) * q * 1.3, min(0.5, y + sin(a) * q)];
          }),
          1.1,
          look.lead,
          { passes: 1, wobble: 0.6, alpha: 0.62 },
        );
    }
    for (let i = 0; i < 3; i++) {
      const a = -t * 34 + i * 2.1 + x,
        q = r * (1.05 + i * 0.12);
      c.lineWidth = 1.5 - i * 0.25;
      c.beginPath();
      c.ellipse(x, y, q * 1.3, q, 0, a, a + 0.9);
      c.stroke();
    }
    c.restore();
  }
}
