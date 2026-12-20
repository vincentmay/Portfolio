/** Turning round on the spot, seen from every side. */
import type { Cat } from "./cat";
import type { Pencil, Pt } from "./pencil";
import { ease, mix } from "../motion";
import { clamp01 } from "./shapes";
import { trail } from "./tail";
import { seeded } from "../../lib/random";
import { drawHead } from "./head";
import { sweater } from "./outfit";

const { PI, max, sin, cos, min, atan2 } = Math;

/**
 * Her spine, bent along a circle on the ground and looked at slightly from above. Everything on
 * her, stripes included, sits on that spine, so whatever faces away from you is really hidden.
 */
export function circling(cat: Cat, k: Pencil, halo: boolean, dir: number) {
  const { pose: p, ink, build, look } = cat,
    { bend, phi } = cat.whirl!,
    c = k.c,
    calico = cat.coat === "calico",
    w = build.tailWidth,
    TILT = 0.36; // looked at from a little above, so the ring she turns on shows
  const root = p.hipX - p.hipR * 0.5,
    long = 68 * build.tail,
    nose = p.headX + 20,
    R = (nose - root + long) / (2 * PI) + 1.5,
    K = max(0.0001, bend / R);
  type Dot = { x: number; y: number; z: number; r: number };
  type Chain = {
    dots: Dot[];
    color: string;
    order: number;
    z?: number;
    marks?(): void;
    wear?: boolean;
  };
  const at = (s: number, side: number, y: number): [number, number, number] => {
    const u = sin(K * s) / K - sin(K * s) * side,
      v = (1 - cos(K * s)) / K - bend * R + cos(K * s) * side,
      z = u * sin(phi) + v * cos(phi);
    return [u * cos(phi) - v * sin(phi), y + (z - bend * 12) * TILT, z];
  };
  /** A point on the surface of a tube round that spine: 0 is the top, positive is her inner side. Second value: can you see it. */
  const on = (s: number, a: number, y: number, r: number, side = 0): [Pt, boolean] => {
    const q = at(s, side + sin(a) * r, y - cos(a) * r);
    return [[q[0], q[1]], sin(a) * cos(phi + K * s) + cos(a) * 0.3 > 0.04];
  };
  const trace = (pts: [Pt, boolean][], width: number, color: string) => {
    c.beginPath();
    let pen = false;
    for (const [q, seen] of pts) {
      if (seen) pen ? c.lineTo(...q) : c.moveTo(...q);
      pen = seen;
    }
    c.lineWidth = width;
    c.strokeStyle = color;
    c.stroke();
  };
  const steps = (n: number, f: (t: number) => [Pt, boolean]) =>
    Array.from({ length: n + 1 }, (_, i) => f(i / n));
  const spine = (t: number) => {
    const s = mix(p.hipX, p.chestX, t),
      q = clamp01(t),
      r = mix(p.hipR, p.chestR, q) * (0.86 + 0.14 * sin(q * PI)) + sin(q * PI) * build.sag, // a barrel, not a box
      over = t < 0 ? p.hipX - s : t > 1 ? s - p.chestX : 0;
    return {
      s,
      y: mix(p.hipY, p.chestY, q) - 6 * sin(q * PI),
      r: Math.sqrt(max(0.1, r * r - over * over)),
    };
  }; // round at both ends
  const held = ease(bend * 1.7),
    { line } = trail(cat),
    brush = (t: number) => {
      const j = min(21, Math.floor(t * 22)),
        f = t * 22 - j,
        own = [0, 1].map((d) => mix(line[j][d], line[j + 1][d], f)),
        high = mix(p.hipY - p.hipR * 0.35, -15, ease(t / 0.45));
      return {
        s: mix(own[0], root - t * long, held),
        y: mix(
          own[1],
          high - ease((t - 0.7) / 0.3) * 9 + sin(cat.time * 9 - t * 5) * 2.4 * t,
          held,
        ),
        r:
          w *
          (1 + build.brush * (t - 0.3)) *
          (0.84 + 0.28 * sin(t * PI * 0.9)) *
          (0.6 + 0.4 * ease(t / 0.1)),
        side: (sin(cat.time * 6.5 - t * 4) * 3 * t - 2 * t) * held,
      };
    };
  const dot = (s: number, side: number, y: number, r: number): Dot => {
      const [x, v, z] = at(s, side, y);
      return { x, y: v, z, r };
    },
    chains: Chain[] = [];
  // legs first, they disappear into her
  for (const [foot, lift, fore, side] of [
    [p.fnX, p.fnY, 1, 1],
    [p.ffX - 5, p.ffY, 1, -1],
    [p.hnX, p.hnY, 0, 1],
    [p.hfX - 4, p.hfY, 0, -1],
  ] as const) {
    const from = fore ? p.chestX : p.hipX,
      top = fore ? p.chestY + 3 : p.hipY + 3,
      thick = (fore ? 6.4 : 8.4) + build.limb,
      o = fore ? 6.4 : 7.4,
      knee = fore ? 1.5 : -4,
      dots = Array.from({ length: 11 }, (_, i) => {
        const t = i / 10;
        return dot(
          mix(from, foot, t) + sin(t * PI) * knee,
          side * o,
          mix(top, lift - 4.6, t),
          mix(thick, 4.6 + build.limb * 0.4, ease(t * 1.2)),
        );
      });
    const toe = [
        dot(foot + 1, side * o, lift - 4.4, 4.8),
        dot(foot + 4.6, side * o, lift - 4.1, 4.4),
      ],
      z = dots[10].z,
      home = at(from, 0, 0)[2],
      mine = at(from, side * o, 0)[2] - home,
      order = mine > 3 ? 30 + mine : z - 60; // the two on this side of her are in front of her
    const edges = () => {
        for (const d of [-1, 1])
          trace(
            dots.slice(fore ? 4 : 5, 9).map((q) => [[q.x + d * q.r, q.y], true]),
            2.4,
            calico ? ink.seam : look.lead,
          );
      },
      across = (i: number, width: number, color: string) => {
        const q = dots[i];
        trace(
          [
            [[q.x - q.r, q.y + 1], true],
            [[q.x, q.y - 0.5], true],
            [[q.x + q.r, q.y + 1], true],
          ],
          width,
          color,
        );
      };
    const turned = phi + K * foot,
      [fu, fz] = [cos(turned), sin(turned)],
      toes = () => {
        for (const v of [-1.7, 1.7])
          trace(
            steps(3, (t) => {
              const e = 0.35 - t * 0.84,
                [x, y] = at(foot + 4.6 + cos(e) * 4.4, side * o + v, lift - 4.1 - sin(e) * 4.4);
              return [[x, y], fz * 0.9 + v * fu * 0.12 > -0.35];
            }),
            0.95,
            look.lead,
          );
      };
    chains.push(
      {
        dots,
        color: ink.base,
        order,
        z: home,
        marks: () => {
          if (calico) {
            if (side > 0) {
              const r = seeded(fore ? 3 : 6);
              for (let i = 0; i < 7; i++) {
                const a = 2 + r() * 4.5,
                  x = r() * 1.5 - 0.75,
                  on = (q: number): [Pt, boolean] => {
                    const j = Math.floor(q),
                      f = q - j,
                      m = dots[j],
                      n = dots[j + 1];
                    return [[mix(m.x, n.x, f) + x * mix(m.r, n.r, f), mix(m.y, n.y, f)], true];
                  };
                trace([on(a), on(a + 1 + r() * 1.4)], 1.5 + r() * 1.1, i % 3 ? ink.warm : ink.deep);
              }
            }
            across(10, 9, ink.white);
          } else for (const i of [5, 7, 9]) across(i, 3.4, ink.dark);
          if (order > 0) edges();
        },
      },
      {
        dots: toe,
        z: home,
        color: calico || (fore && side > 0) ? ink.white : ink.paw,
        order: order + 1,
        marks: toes,
      },
    );
  }
  const tail = Array.from({ length: 41 }, (_, i) => {
    const q = brush(i / 40);
    return dot(q.s, q.side, q.y, q.r);
  });
  chains.push({
    dots: tail,
    color: ink.base,
    order: tail[12].z > at(p.hipX, 0, 0)[2] ? 20 : -20, // with her back to you it is in front of her, not under her
    marks: () => {
      const band = (t: number, width: number, color: string) => {
        const q = brush(t);
        trace(
          steps(20, (a) => on(q.s, (a * 2 - 1) * PI, q.y, q.r * 1.02, q.side)),
          width,
          color,
        );
      };
      if (calico) {
        for (const [t, width, warm] of [
          [0.16, 2.6, 0],
          [0.24, 5.4, 1],
          [0.32, 2.6, 0],
          [0.41, 6, 1],
          [0.49, 3, 0],
          [0.57, 5, 1],
          [0.66, 6, 1],
          [0.74, 2.8, 0],
          [0.81, 4.6, 1],
        ] as const)
          band(t, width, warm ? ink.warm : ink.deep);
      } else {
        for (const t of [0.2, 0.34, 0.48]) band(t, 5, ink.dark);
        for (let t = 0.62; t < 1.02; t += 0.04) band(t, 5, ink.dark);
        trace(
          steps(5, (t) => {
            const q = brush(0.8 + t * 0.18);
            return on(q.s, 0.7, q.y, q.r, q.side);
          }),
          3,
          ink.white,
        );
      }
    },
  });
  chains.push({
    dots: Array.from({ length: 25 }, (_, i) => {
      const q = spine(i / 24);
      return dot(q.s, 0, q.y, q.r);
    }),
    color: ink.base,
    order: 0,
    wear: true,
    marks: () => {
      const along = (t0: number, t1: number, a: number, width: number, color: string) =>
        trace(
          steps(8, (t) => {
            const q = spine(mix(t0, t1, t));
            return on(q.s, a + sin(t * 3) * 0.06, q.y, q.r);
          }),
          width,
          color,
        );
      const len = p.chestX - p.hipX || 1,
        spot = (s: number) => (s * (len + p.hipR + p.chestR) - p.hipR) / len; // the same places as on the flat picture, so nothing on her moves when she starts to turn
      if (calico) {
        const coat = [ink.warm, ink.deep, ink.warm, ink.soft, ink.deep];
        for (const [s, v, rs, rv, seed, n] of [
          [0.62, -0.42, 0.22, 0.46, 41, 8],
          [0.28, -0.62, 0.17, 0.3, 42, 5],
          [0.86, -0.6, 0.09, 0.28, 43, 4],
          [0.4, 0.22, 0.13, 0.24, 44, 4],
        ])
          for (const side of [1, -1]) {
            const r = seeded(seed);
            for (let i = 0; i < n; i++) {
              const row = (i + 0.5) / n,
                wide = Math.sqrt(max(0.1, 1 - (row * 2 - 1) ** 2)),
                a = s + rs * wide * (0.45 + r() * 0.6),
                b = s - rs * wide * (0.45 + r() * 0.6);
              along(
                spot(b),
                spot(a),
                side * Math.acos(-max(-1, min(1, v + (row * 2 - 1) * rv))),
                ((rv * 1.9) / n) * (0.75 + r() * 0.6) * 12,
                coat[i % 5],
              );
            }
          }
      } else {
        for (const a of [-0.34, 0, 0.34]) along(-0.3, 1.1, a, 9, ink.back);
        along(0.3, 0.46, 1.35, 8, ink.warm);
        along(0.3, 0.46, -1.35, 8, ink.warm);
        for (const side of [-1, 1])
          [0.08, 0.22, 0.34, 0.46, 0.58, 0.7, 0.82].forEach((t, i) => {
            const q = spine(spot(t)),
              end = i % 2 ? 1.8 : 1.5;
            trace(
              steps(9, (a) => on(q.s - a * 2, side * a * end, q.y, q.r)),
              4.6,
              ink.dark,
            );
            trace(
              steps(5, (a) => on(q.s - 2 - a, side * (end + a * 0.26), q.y, q.r)),
              2.2,
              ink.dark,
            );
          });
      }
      for (const side of [-1, 1]) {
        along(0.16, 0.9, side * 2.6, calico ? 5 : 7, calico ? ink.white : ink.soft);
        if (calico)
          for (let i = 0; i < 6; i++)
            along(0.18 + i * 0.12, 0.26 + i * 0.12, side * (2.42 - (i % 2) * 0.1), 2.4, ink.white);
        if (sin(phi + K * p.chestX) > 0.1) along(0.92, 1.25, side * 2.1, 9, ink.white);
      } // and a light belly
      const h = seeded(7);
      for (let i = 0; i < 40; i++) {
        const t = h() * 1.3 - 0.2;
        along(t, t - 0.11, (h() * 2 - 1) * 2, 0.8, calico ? ink.hint : ink.dark);
      }
    },
  });
  const paths = (dots: Dot[]) => {
      const q = new Path2D();
      for (const d of dots) {
        q.moveTo(d.x + d.r, d.y);
        q.arc(d.x, d.y, d.r, 0, 7);
      }
      return q;
    },
    NEAR = -2;
  const turned = phi + K * p.headX,
    [hx, hy, hz] = at(p.headX, bend * 5, p.headY),
    ahead = turned + 0.42 * bend,
    want = atan2(cos(ahead), sin(ahead)),
    from = p.yaw * dir,
    looks = from + atan2(sin(want - from), cos(want - from)) * ease(bend * 2.2),
    gaze = atan2(sin(looks), cos(looks)),
    face = (halo = false) => {
      const { yaw } = p;
      p.yaw = gaze * dir;
      cat.round = true;
      c.save();
      c.scale(dir, 1);
      drawHead(cat, k, hx * dir, hy, dir, halo);
      c.restore();
      cat.round = false;
      p.yaw = yaw;
    };
  /** One outline round everything on this side of her, then the fill. Where she comes round from the other side there is no line. */
  const side = (near: boolean) => {
    const mine = chains
      .map((q) => ({
        ...q,
        index: q.dots.map((d, i) => ((q.z ?? d.z) >= NEAR === near ? i : -1)).filter((i) => i >= 0),
      }))
      .filter((q) => q.index.length)
      .sort((a, b) => a.order - b.order);
    c.strokeStyle = look.lead;
    c.lineWidth = 3;
    for (const q of mine) c.stroke(paths(q.index.map((i) => q.dots[i])));
    for (const q of mine) {
      const all = new Set(q.index);
      if (near && q.dots.length > 20)
        for (const i of q.index) for (let n = -6; n <= 6; n++) if (q.dots[i + n]) all.add(i + n);
      const path = paths([...all].map((i) => q.dots[i]));
      c.fillStyle = q.color;
      c.fill(path);
      const marks = cat.dressed && q.wear ? () => sweater(cat, c) : q.marks; // at work, her sweater or jacket over her coat
      if (marks) {
        c.save();
        c.clip(path);
        marks();
        c.restore();
      }
    }
  };
  c.save();
  c.lineJoin = c.lineCap = "round";
  if (cat.tilt) c.rotate(cat.tilt);
  c.scale(p.sx * dir, p.sy);
  if (halo) {
    c.strokeStyle = look.paper;
    c.lineWidth = 6.4;
    for (const q of chains) c.stroke(paths(q.dots));
    face(true);
  }
  const far = hz < NEAR,
    leaving = sin(turned) < -0.25;
  if (far && leaving) face();
  side(false);
  if (far && !leaving) face();
  if (!far && leaving) face();
  side(true);
  if (!far && !leaving) face();
  c.restore();
}

/** Legs going so fast they turn into two wheels. Everybody knows this is how running works. */
export function wheels(cat: Cat, k: Pencil) {
  const { pose: p, ink, look } = cat,
    c = k.c,
    t = cat.time;
  for (const [x, r, belly] of [
    [p.hipX - 2, 15, p.hipY + p.hipR],
    [p.chestX + 6, 14, p.chestY + p.chestR],
  ]) {
    const y = min(-r + 1, belly + r - 2);
    c.save();
    c.fillStyle = ink.far;
    c.globalAlpha = 0.16;
    c.beginPath();
    c.ellipse(x, y, r * 1.15, r, 0, 0, 7);
    c.fill();
    c.globalAlpha = 1;
    c.strokeStyle = look.lead;
    c.lineCap = "round";
    for (let i = 0; i < 4; i++) {
      const a = -t * 34 + i * 1.7 + x,
        q = r * (0.55 + i * 0.16);
      c.lineWidth = 2.6 - i * 0.35;
      c.beginPath();
      c.ellipse(x, y, q * 1.15, q, 0, a, a + 2.1);
      c.stroke();
    }
    for (const o of [0, 2.4]) {
      const a = -t * 34 + o + x;
      c.fillStyle = cat.coat === "calico" ? ink.white : ink.paw;
      c.beginPath();
      c.ellipse(x + Math.cos(a) * r, y + Math.sin(a) * r, 4.6, 3.4, a, 0, 7);
      c.fill();
      c.lineWidth = 1.4;
      c.stroke();
    }
    c.restore();
  }
}
