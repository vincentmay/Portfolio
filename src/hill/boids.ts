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
  /** Where the others would have it go. */
  to: Way;
};
export type Way = { x: number; y: number; z: number };
export type Rules = {
  /** How many neighbours it watches. */
  watch: number;
  /** The distance it likes. */
  apart: number;
  room: number;
  align: number;
  cohere: number;
  /** How much of the distance away from you counts: seen from the side, somebody straight behind is still in the way. */
  depth: number;
};
const { hypot, min, random } = Math;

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
  look: random() * 0.2,
  to: { x: 0, y: 0, z: 0 },
});

/** `p` looks up. */
export function heed(p: Boid, all: Boid[], { watch, apart, room, align, cohere, depth }: Rules) {
  const near = all
      .filter((q) => q !== p)
      .map((q) => ({ q, x: q.x - p.x, y: q.y - p.y, z: (q.z - p.z) * depth, d: 0 }))
      .map((o) => ((o.d = hypot(o.x, o.y, o.z) || 1), o))
      .sort((a, b) => a.d - b.d)
      .slice(0, watch),
    to = p.to;
  to.x = to.y = to.z = 0;
  const n = near.length;
  for (const { q, x, y, z, d } of near) {
    const v = (hypot(q.vx, q.vy, q.vz) || 1) * n,
      // too close: away from it. Too far: towards it, and more so the further it is
      pull = d < apart ? -room * (1 - d / apart) ** 2 : (min(1, d / apart - 1) * cohere) / n;
    to.x += (q.vx / v) * align + (x / d) * pull;
    to.y += (q.vy / v) * align + (y / d) * pull;
    to.z += (q.vz / v) * align + (z / d) * pull;
    if (q.panic * 0.88 > p.panic + 0.05) {
      p.panic = q.panic * 0.88;
      p.fx = q.fx;
      p.fy = q.fy;
    }
  }
}

/** Frighten everything within `reach` of (x, y). */
export function startle(all: Boid[], x: number, y: number, reach: number, strength = 1) {
  for (const p of all) {
    const k = strength * (1 - (hypot(p.x - x, p.y - y) / reach) * 0.5);
    if (k < strength * 0.5 || k <= p.panic) continue;
    p.panic = min(1, k);
    p.fx = x;
    p.fy = y;
    p.look = 0;
  }
}
