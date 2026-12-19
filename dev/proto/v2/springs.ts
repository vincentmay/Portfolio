/**
 * Springs for procedural animation.
 * Damper: Holden's exact exponential follow, stable for any dt (no overshoot).
 * Follow: t3ssel8r's second-order system: f natural frequency (Hz), z damping (below 1 overshoots),
 * r initial response (below 0 winds up the wrong way first, above 1 overshoots at the start).
 */
export const damp = (x: number, goal: number, halflife: number, dt: number) =>
  x + (goal - x) * (1 - Math.pow(2, -dt / Math.max(halflife, 1e-5)));

export class Follow {
  y: number;
  v = 0;
  private xp: number;
  private k1 = 0;
  private k2 = 0;
  private k3 = 0;
  constructor(x0: number, f = 2, z = 0.8, r = 0) {
    this.y = x0;
    this.xp = x0;
    this.tune(f, z, r);
  }
  tune(f: number, z: number, r: number) {
    const w = 2 * Math.PI * f;
    this.k1 = z / (Math.PI * f);
    this.k2 = 1 / (w * w);
    this.k3 = (r * z) / w;
    return this;
  }
  set(x: number) {
    this.y = this.xp = x;
    this.v = 0;
  }
  step(x: number, dt: number) {
    if (dt <= 0) return this.y;
    const xd = (x - this.xp) / dt;
    this.xp = x;
    const k2 = Math.max(this.k2, (dt * dt) / 2 + (dt * this.k1) / 2, dt * this.k1);
    this.y += dt * this.v;
    this.v += (dt * (x + this.k3 * xd - this.y - this.k1 * this.v)) / k2;
    return this.y;
  }
}

/** Three Follows for a point. */
export class Follow3 {
  c: [Follow, Follow, Follow];
  constructor(p: [number, number, number], f = 2, z = 0.8, r = 0) {
    this.c = [new Follow(p[0], f, z, r), new Follow(p[1], f, z, r), new Follow(p[2], f, z, r)];
  }
  set(p: [number, number, number]) {
    this.c.forEach((c, i) => c.set(p[i]));
  }
  step(p: [number, number, number], dt: number): [number, number, number] {
    return [this.c[0].step(p[0], dt), this.c[1].step(p[1], dt), this.c[2].step(p[2], dt)];
  }
  get y(): [number, number, number] {
    return [this.c[0].y, this.c[1].y, this.c[2].y];
  }
}

/** Small seeded random numbers, so a scene plays the same every time. */
export function rng(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
