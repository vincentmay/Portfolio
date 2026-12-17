/**
 * Boids, after Craig Reynolds and Sebastian Lague: each one only sees its neighbours, keeps
 * its distance, matches their heading and drifts towards their middle. Fright spreads from
 * neighbour to neighbour, which is what sends a wave through a flock.
 */
export type Boid = {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  /** 0 to 1. Passed on, a little weaker, to whoever is close. */
  panic: number;
  /** Which way to get away while it lasts. */
  fx: number;
  fy: number;
  /** Wingbeat or tail beat. */
  beat: number;
};
export type Rules = {
  see: number;
  apart: number;
  align: number;
  cohere: number;
  separate: number;
  min: number;
  max: number;
  /** How hard a boid can turn, in px/s². */
  steer: number;
  /** How much faster than `max` a boid may go when it is as frightened as it gets. 0.6 if not given. */
  burst?: number;
};
/** What the place adds: where to go and what to keep clear of. It writes into `f`. */
export type Push = (b: Boid, f: { x: number; y: number; z: number }) => void;

const { hypot, min, max, random } = Math;

export function boid(x: number, y: number, z: number, vx: number, vy: number, vz = 0): Boid {
  return { x, y, z, vx, vy, vz, panic: 0, fx: 0, fy: 0, beat: random() * 7 };
}

const f = { x: 0, y: 0, z: 0 };
export function step(all: Boid[], rules: Rules, dt: number, push: Push) {
  const { see, apart, steer } = rules,
    see2 = see * see,
    apart2 = apart * apart;
  for (const p of all) {
    let n = 0,
      ax = 0,
      ay = 0,
      az = 0,
      cx = 0,
      cy = 0,
      cz = 0,
      sx = 0,
      sy = 0,
      sz = 0,
      scare = p.panic;
    for (const q of all) {
      if (q === p) continue;
      const dx = q.x - p.x;
      if (dx > see || dx < -see) continue;
      const dy = q.y - p.y,
        dz = q.z - p.z,
        d2 = dx * dx + dy * dy + dz * dz;
      if (d2 > see2) continue;
      n++;
      ax += q.vx;
      ay += q.vy;
      az += q.vz;
      cx += dx;
      cy += dy;
      cz += dz;
      if (d2 < apart2) {
        const k = 1 / max(1, d2);
        sx -= dx * k;
        sy -= dy * k;
        sz -= dz * k;
      }
      if (q.panic - 0.08 > scare) {
        scare = q.panic - 0.08;
        p.fx = q.fx;
        p.fy = q.fy;
      }
    }
    p.panic = scare;
    f.x = f.y = f.z = 0;
    if (n) {
      const m = 1 / n;
      f.x += (ax * m - p.vx) * rules.align + cx * m * rules.cohere * (1 - p.panic);
      f.y += (ay * m - p.vy) * rules.align + cy * m * rules.cohere * (1 - p.panic);
      f.z += (az * m - p.vz) * rules.align + cz * m * rules.cohere * (1 - p.panic);
      f.x += sx * rules.separate * apart;
      f.y += sy * rules.separate * apart;
      f.z += sz * rules.separate * apart;
    }
    if (p.panic > 0.05) {
      f.x += p.fx * p.panic * steer;
      f.y += p.fy * p.panic * steer;
    }
    push(p, f);
    const l = hypot(f.x, f.y, f.z),
      cap = steer * (1 + p.panic);
    if (l > cap) {
      f.x *= cap / l;
      f.y *= cap / l;
      f.z *= cap / l;
    }
    p.vx += f.x * dt;
    p.vy += f.y * dt;
    p.vz += f.z * dt;
    const v = hypot(p.vx, p.vy, p.vz) || 1,
      top = rules.max * (1 + p.panic * (rules.burst ?? 0.6)),
      s = min(top, max(rules.min, v)) / v;
    p.vx *= s;
    p.vy *= s;
    p.vz *= s;
    p.panic = max(0, p.panic - dt * 0.9);
  }
  for (const p of all) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.z += p.vz * dt;
  }
}

/** Frighten everything within `reach` of (x, y): it flees straight away from there. */
export function startle(all: Boid[], x: number, y: number, reach: number, strength = 1) {
  for (const p of all) {
    const dx = p.x - x,
      dy = p.y - y,
      d = hypot(dx, dy);
    if (d > reach) continue;
    const k = strength * (1 - (d / reach) * 0.5);
    if (k <= p.panic) continue;
    p.panic = min(1, k);
    p.fx = dx / (d || 1);
    p.fy = dy / (d || 1);
  }
}
