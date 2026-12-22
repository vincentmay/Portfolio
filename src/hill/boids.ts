/**
 * Boids, after Craig Reynolds and Sebastian Lague: keep your distance, go the way your neighbours
 * go, do not get left behind. Two things are different from the textbook, because starlings and
 * minnows do them differently: each one watches its few nearest neighbours however far away they
 * are, not everybody within a circle, and it only looks up now and then. In between it carries on.
 * Nobody is pushed around: this only says where somebody would like to go, and a bird has to
 * bank and a fish has to bend to get there. So a turn, or a fright, takes a moment to run
 * through all of them.
 */
export type Boid = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0 to 1. Passed on, a little weaker, to whoever is watching. */
  panic: number;
  /** Where the fright came from. */
  fx: number;
  fy: number;
  /** Seconds until it looks up again. */
  look: number;
  /** Where it would like to go, all things considered. */
  to: { x: number; y: number; z: number };
};
export type Rules = {
  /** How many neighbours it watches, and the distance it likes. */
  watch: number;
  apart: number;
  room: number;
  align: number;
  cohere: number;
  /** How much of the distance away from you counts: seen from the side, somebody straight behind is still in the way. */
  depth: number;
};
const { hypot, min, max, random, atan2, sin, cos, exp } = Math;
export const clamp = (v: number, a: number) => max(-a, min(a, v)),
  /** The short way round. */
  round = (a: number) => atan2(sin(a), cos(a)),
  /** How much of the way to go in this step, for something that eases at `rate`. */
  ease = (rate: number) => 1 - exp(-rate),
  between = (a: number, b: number) => a + random() * (b - a),
  any = <T>(all: T[]) => all[(random() * all.length) | 0],
  middle = (all: { x: number; y: number }[]) => {
    let x = 0,
      y = 0;
    for (const p of all) {
      x += p.x / all.length;
      y += p.y / all.length;
    }
    return { x, y };
  };

export const boid = (x: number, y: number, z = 0): Boid => ({
  x,
  y,
  z,
  vx: 0,
  vy: 0,
  vz: 0,
  panic: 0,
  fx: 0,
  fy: 0,
  look: 0,
  to: { x: 0, y: 0, z: 0 },
});

/** `p` looks up. */
export function heed(p: Boid, all: Boid[], { watch, apart, room, align, cohere, depth }: Rules, size: number) {
  const near = all
      .filter((q) => q !== p)
      .map((q) => {
        const [x, y, z] = [q.x - p.x, q.y - p.y, (q.z - p.z) * depth];
        return { q, x, y, z, d: hypot(x, y, z) || 1 };
      })
      .sort((a, b) => a.d - b.d)
      .slice(0, watch),
    n = near.length;
  p.to = { x: 0, y: 0, z: 0 };
  for (const { q, x, y, z, d } of near) {
    const v = (hypot(q.vx, q.vy, q.vz) || 1) * n,
      l = d / apart / size,
      // too close: away from it. Too far: towards it, and more so the further it is
      pull = (l < 1 ? -room * (1 - l) ** 2 : (min(1, l - 1) * cohere) / n) / d;
    p.to.x += (q.vx / v) * align + x * pull;
    p.to.y += (q.vy / v) * align + y * pull;
    p.to.z += (q.vz / v) * align + z * pull;
    if (q.panic * 0.88 > p.panic + 0.05) {
      p.panic = q.panic * 0.88;
      p.fx = q.fx;
      p.fy = q.fy;
    }
  }
}
/** Rather not near (x, y), the less so the further away. Seen from `ahead`, where it will be in a moment. */
export function shun(p: Boid, x: number, y: number, reach: number, force: number, ahead = p) {
  const dx = ahead.x - x,
    dy = ahead.y - y,
    l = hypot(dx, dy) || 1,
    push = (force * max(0, 1.1 - l / reach)) / l;
  p.to.x += dx * push;
  p.to.y += dy * push;
}

/** Frighten everything within `reach` of (x, y). */
export function startle(all: Boid[], x: number, y: number, reach: number, strength = 1) {
  for (const p of all) {
    const k = strength * (1 - (hypot(p.x - x, p.y - y) / reach) * 0.5);
    if (k > strength * 0.5 && k > p.panic) Object.assign(p, { panic: k, fx: x, fy: y, look: 0 });
  }
}
