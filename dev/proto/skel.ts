/**
 * Prototype: one cat skeleton in 3D, shared by both renderers. World units match the site (a standing
 * cat is about 100 tall). x right, y up, z towards the viewer. Heading 0 faces right, π/2 faces you.
 */
export type V = [number, number, number];
const { sin, cos, sqrt, max, min, PI, abs, atan2, hypot } = Math;

export const add = (a: V, b: V): V => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
export const sub = (a: V, b: V): V => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const mul = (a: V, s: number): V => [a[0] * s, a[1] * s, a[2] * s];
export const dot = (a: V, b: V) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const cross = (a: V, b: V): V => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
export const len = (a: V) => hypot(a[0], a[1], a[2]);
export const norm = (a: V): V => mul(a, 1 / (len(a) || 1));
export const lerp = (a: V, b: V, t: number): V => [
  a[0] + (b[0] - a[0]) * t,
  a[1] + (b[1] - a[1]) * t,
  a[2] + (b[2] - a[2]) * t,
];
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const clamp01 = (t: number) => max(0, min(1, t));
export const smooth = (t: number) => {
  const u = clamp01(t);
  return u * u * (3 - 2 * u);
};
/** Ground-plane direction of a heading. */
export const ahead = (h: number): V => [cos(h), 0, sin(h)];
export const leftOf = (h: number): V => [-sin(h), 0, cos(h)];

/** Two bones from `a` towards `b`, the joint pushed towards `pole`. */
export function ik(a: V, b: V, l1: number, l2: number, pole: V): V {
  const d0 = sub(b, a),
    d = max(abs(l1 - l2) + 0.01, min(l1 + l2 - 0.01, len(d0))),
    n = norm(d0),
    along = (l1 * l1 - l2 * l2 + d * d) / (2 * d),
    h = sqrt(max(0, l1 * l1 - along * along));
  let p = sub(pole, mul(n, dot(pole, n)));
  p = norm(len(p) < 1e-4 ? cross(n, [0, 0, 1]) : p);
  return add(add(a, mul(n, along)), mul(p, h));
}

export type Leg = {
  /** Shoulder blade or top of the thigh, inside the body. */
  top: V;
  root: V;
  mid: V;
  low: V;
  toe: V;
  /** Which way the paw points along the ground. */
  paw: V;
  fore: boolean;
  side: number;
  /** Folded away under the chest (loaf): 0 out, 1 tucked. */
  tuck?: number;
};

/** Everything a renderer needs: where every joint is, in the world. */
export type Skel = {
  heading: number;
  pelvis: V;
  waist: V;
  chest: V;
  neck: V;
  head: V;
  /** Which way the face looks: world heading and pitch. */
  look: { yaw: number; pitch: number; roll: number };
  fwd: V;
  up: V;
  left: V;
  legs: Leg[];
  tail: V[];
  tailR: number[];
  /** Radii of the trunk at pelvis, waist and chest, and of the neck. */
  trunk: [number, number, number, number];
  face: { open: number; happy: number; earL: number; earR: number };
};

/** Manuka's numbers, in the same units as the site's rig. */
export const BUILD = {
  spine: 36,
  arm: [15, 15] as [number, number],
  leg: [16.5, 16] as [number, number],
  meta: 10.5,
  tail: { n: 16, step: 6.1, r: 5.3 },
  trunk: [14.5, 12, 13.5, 8.5] as [number, number, number, number],
};

/** What an animation asks for. Everything is in the cat's own frame except the root and the feet. */
export type Want = {
  /** On the ground, under the middle of her. */
  at: V;
  heading: number;
  /** Pelvis and chest, relative to `at`, in her frame: x forwards, y up, z to her left. */
  pelvis: V;
  chest: V;
  /** Head centre relative to the chest, in her frame. */
  head: V;
  look: { yaw: number; pitch: number; roll?: number };
  /** World positions of the four toes, and how far each paw is curled (swing). */
  feet: { lf: V; rf: V; lh: V; rh: V };
  curl?: { lf?: number; rf?: number; lh?: number; rh?: number };
  /** 0 standing on the toes, 1 the whole hind foot flat on the ground (sitting). */
  heel: number;
  tail: { lift: number; sway: number; wrap: number; time: number };
  face?: Partial<Skel["face"]>;
};

/** Her frame in the world. */
export const frame = (h: number) => ({ fwd: ahead(h), left: leftOf(h) });
export const toWorld = (at: V, h: number, [x, y, z]: V): V => {
  const f = ahead(h),
    l = leftOf(h);
  return [at[0] + f[0] * x + l[0] * z, at[1] + y, at[2] + f[2] * x + l[2] * z];
};

export const HOME = {
  lf: [21, 0, 6] as V,
  rf: [21, 0, -6] as V,
  lh: [-16, 0, 7] as V,
  rh: [-16, 0, -7] as V,
};

export function build(w: Want): Skel {
  const B = BUILD,
    h = w.heading,
    pelvis = toWorld(w.at, h, w.pelvis),
    chest0 = toWorld(w.at, h, w.chest),
    spine = sub(chest0, pelvis),
    fwd = norm(spine),
    chest = add(pelvis, mul(fwd, B.spine)),
    left = leftOf(h),
    up = norm(cross(left, fwd)),
    /** A point in the trunk's own frame: x along the spine, y up off it, z to her left. */
    on = (o: V, [x, y, z]: V): V => add(o, add(add(mul(fwd, x), mul(up, y)), mul(left, z))),
    waist = add(lerp(pelvis, chest, 0.5), mul(up, 1.5)),
    neck = on(chest, [6, 8, 0]),
    head = toWorld(chest, h, w.head),
    flat = ahead(h);

  const legs: Leg[] = (["lf", "rf", "lh", "rh"] as const).map((k) => {
    const fore = k[1] === "f",
      side = k[0] === "l" ? 1 : -1,
      toe = w.feet[k],
      curl = w.curl?.[k] ?? 0;
    if (fore) {
      const top = on(chest, [3, 7, side * 5]),
        root = on(chest, [5, -6, side * 7]),
        // the paw: wrist above and behind the toes, curled under in the air
        paw = norm(add(mul(flat, cos(curl * 1.3)), [0, -sin(curl * 1.3), 0])),
        low = add(toe, add(mul(flat, -2.6 * cos(curl * 1.6)), [0, 3.8 + curl * 1.5, 0])),
        mid = ik(root, low, B.arm[0], B.arm[1], add(mul(flat, -1), mul(left, side * 0.25)));
      return { top, root, mid, low, toe, paw, fore, side };
    }
    const top = on(pelvis, [2, 6, side * 6]),
      root = on(pelvis, [-1, -4, side * 7.5]),
      heel = clamp01(w.heel),
      meta: V = add(mul(flat, mix(-0.45, -0.98, heel) - curl * 0.3), [0, mix(0.89, 0.2, heel), 0]),
      low = add(toe, mul(norm(meta), B.meta + heel * 2)),
      mid = ik(root, low, B.leg[0], B.leg[1], add(flat, mul(left, side * 0.2))),
      paw = norm(add(mul(flat, cos(curl)), [0, -sin(curl), 0]));
    return { top, root, mid, low, toe, paw, fore, side };
  });

  // The tail: out of the top of her rump, back and up, swinging; or down and round her paws.
  const T = B.tail,
    root = on(pelvis, [-12, 6, 0]),
    tail: V[] = [root],
    tailR: number[] = [];
  const wrapAt = (i: number): V => {
    // down behind her to the floor, then round her left side to the front
    const t = i / T.n,
      c = toWorld(w.at, h, [w.pelvis[0] + 4, 0, 0]),
      r = 19,
      a = PI - mix(0, 2.6, smooth((t - 0.12) / 0.88)),
      down = smooth(t / 0.22);
    return add(c, add(add(mul(flat, cos(a) * r), mul(left, sin(a) * r)), [0, mix(root[1] - c[1], T.r, down), 0]));
  };
  for (let i = 1; i <= T.n; i++) {
    const t = i / T.n,
      e = w.tail.lift,
      a =
        mix(0.15, 0.55, e) +
        mix(0.2, 1.15, e) * smooth(t / 0.55) +
        mix(0.2, 1.5, e) * smooth((t - 0.68) / 0.32),
      b = w.tail.sway * sin(w.tail.time * 1.3 - t * 2.2) * t,
      d: V = add(add(mul(flat, -cos(a) * cos(b)), [0, sin(a), 0]), mul(left, sin(b))),
      free = add(tail[i - 1], mul(norm(d), T.step));
    free[1] = max(free[1], T.r);
    const wrap = wrapAt(i),
      k = smooth(w.tail.wrap * 1.7 - t * 0.7);
    let p = lerp(free, wrap, k);
    // keep the step length
    p = add(tail[i - 1], mul(norm(sub(p, tail[i - 1])), T.step));
    p[1] = max(p[1], T.r * (1 - k) + T.r * k);
    tail.push(p);
  }
  for (let i = 0; i <= T.n; i++) {
    const t = i / T.n;
    tailR.push(T.r * (0.9 + 0.25 * sin(t * PI * 0.9)) * (t > 0.92 ? 0.85 : 1));
  }

  return {
    heading: h,
    pelvis,
    waist,
    chest,
    neck,
    head,
    look: { yaw: h + w.look.yaw, pitch: w.look.pitch, roll: w.look.roll ?? 0 },
    fwd,
    up,
    left,
    legs,
    tail,
    tailR,
    trunk: B.trunk,
    face: { open: 1, happy: 0, earL: 0, earR: 0, ...w.face },
  };
}

// ------------------------------------------------------------------ animations

/** Feet that stay where they are put and step when the body has moved on. */
export class Gait {
  feet: Record<keyof typeof HOME, V> = { lf: [0, 0, 0], rf: [0, 0, 0], lh: [0, 0, 0], rh: [0, 0, 0] };
  from: Record<keyof typeof HOME, V> = { lf: [0, 0, 0], rf: [0, 0, 0], lh: [0, 0, 0], rh: [0, 0, 0] };
  swing: Record<keyof typeof HOME, number> = { lf: -1, rf: -1, lh: -1, rh: -1 };
  curl = { lf: 0, rf: 0, lh: 0, rh: 0 };
  phase = 0;
  place(at: V, h: number) {
    for (const k of Object.keys(HOME) as (keyof typeof HOME)[]) {
      this.feet[k] = toWorld(at, h, HOME[k]);
      this.swing[k] = -1;
    }
  }
  /** Lateral-sequence walk: left hind, left fore, right hind, right fore. */
  step(dt: number, at: V, h: number, speed: number, turning: number) {
    const moving = speed > 0.5 || abs(turning) > 0.05,
      stride = 26,
      rate = moving ? max(speed / stride, abs(turning) * 0.9, 0.9) : 0,
      duty = 0.62,
      swingTime = (1 - duty) / max(rate, 0.01);
    this.phase = (this.phase + dt * rate) % 1;
    const offs = { lh: 0, lf: 0.25, rh: 0.5, rf: 0.75 };
    for (const k of Object.keys(HOME) as (keyof typeof HOME)[]) {
      const home = toWorld(at, h, HOME[k]),
        u = (this.phase - offs[k] + 1) % 1,
        inSwing = moving && u >= duty;
      if (inSwing) {
        if (this.swing[k] < 0) {
          this.from[k] = [...this.feet[k]];
          this.swing[k] = 0;
        }
        const s = (u - duty) / (1 - duty),
          reach = mul(ahead(h + turning * swingTime * 0.5), speed * swingTime * 0.55),
          land = add(home, reach),
          f = smooth(s);
        this.feet[k] = [mix(this.from[k][0], land[0], f), sin(PI * s) * 5.5, mix(this.from[k][2], land[2], f)];
        this.curl[k] = sin(PI * s) * 0.9;
      } else {
        if (this.swing[k] >= 0) this.feet[k][1] = 0;
        this.swing[k] = -1;
        this.curl[k] = 0;
        if (!moving) {
          // settle: drift home when standing still
          this.feet[k] = lerp(this.feet[k], home, min(1, dt * 3));
        }
      }
    }
  }
}

export type Anim = { name: string; length: number; at(t: number, dt: number): Want };

const stand = {
  pelvis: [-18, 40, 0] as V,
  chest: [18, 42, 0] as V,
  head: [14, 25, 0] as V,
};

/** Stands still and turns all the way round. */
export function turntable(): Anim {
  return {
    name: "Turntable",
    length: 8,
    at(t) {
      const h = (t / 8) * PI * 2,
        at: V = [0, 0, 0];
      return {
        at,
        heading: h,
        ...stand,
        look: { yaw: 0.25, pitch: 0.05 },
        feet: {
          lf: toWorld(at, h, HOME.lf),
          rf: toWorld(at, h, HOME.rf),
          lh: toWorld(at, h, HOME.lh),
          rh: toWorld(at, h, HOME.rh),
        },
        heel: 0,
        tail: { lift: 1, sway: 0.35, wrap: 0, time: t },
      };
    },
  };
}

/** Walks across, turns round towards you, walks back, turns round away from you. */
export function walk(): Anim {
  const g = new Gait(),
    L = 70,
    speed = 34,
    rate = 1.7;
  let x = -L,
    h = 0,
    stage = 0,
    last = -1;
  return {
    name: "Walk and turn",
    length: 2 * ((2 * L) / speed + PI / rate) + 0.2,
    at(t, dt) {
      if (last < 0 || t < last) {
        x = -L;
        h = 0;
        stage = 0;
        g.place([x, 0, 0], h);
      }
      last = t;
      let v = 0,
        turning = 0;
      if (stage === 0 || stage === 2) {
        const d = stage === 0 ? 1 : -1;
        v = speed;
        x += d * speed * dt;
        if (d * x >= L) {
          x = d * L;
          stage++;
        }
      } else {
        // the first time round she turns towards you, the second time away from you
        const goal = stage === 1 ? PI : 2 * PI;
        turning = rate;
        h = min(goal, h + rate * dt);
        if (h >= goal) {
          h = goal % (2 * PI);
          stage = (stage + 1) % 4;
        }
      }
      const at: V = [x, 0, 0];
      g.step(dt, at, h, v, turning);
      const bob = v ? sin(g.phase * PI * 4) * 0.8 : 0;
      return {
        at,
        heading: h,
        pelvis: [-18, 39 + bob, 0],
        chest: [18, 41 + bob * 0.6, 0],
        head: [14, 23, 0],
        look: { yaw: turning ? 0.35 : 0.05, pitch: -0.05 },
        feet: g.feet,
        curl: g.curl,
        heel: 0,
        tail: { lift: 0.85, sway: 0.25, wrap: 0, time: t },
      };
    },
  };
}

/** Sits down, wraps her tail round her paws, gets up again. */
export function sit(): Anim {
  return {
    name: "Sit down",
    length: 7,
    at(t) {
      const s = smooth((t - 1) / 1) * (1 - smooth((t - 5.2) / 1)),
        h = 0.55,
        at: V = [0, 0, 0],
        // sitting: the pelvis goes down and back, the chest up, the spine nearly upright
        pelvis: V = [mix(-18, -12, s), mix(40, 14, s), 0],
        chest: V = [mix(18, 5, s), mix(42, 49, s), 0],
        hind = (side: number): V => toWorld(at, h, [mix(-19, -1, s), 0, side * mix(7, 8.5, s)]),
        fore = (side: number): V => toWorld(at, h, [mix(11, 9, s), 0, side * mix(6, 4.5, s)]);
      return {
        at,
        heading: h,
        pelvis,
        chest,
        head: [mix(13, 6, s), mix(25, 21, s), 0],
        look: { yaw: mix(0.2, 0.7, s), pitch: mix(0, 0.12, s) },
        feet: { lf: fore(1), rf: fore(-1), lh: hind(1), rh: hind(-1) },
        heel: s,
        tail: { lift: mix(1, 0.2, s), sway: 0.2 * (1 - s), wrap: smooth((t - 1.6) / 1.4) * (1 - smooth((t - 5) / 0.6)), time: t },
        face: { happy: s * 0.6 },
      };
    },
  };
}

/** Crouches, leaps forwards and up, lands front paws first. */
export function leap(): Anim {
  return {
    name: "Leap",
    length: 4.2,
    at(t) {
      const h = 0.3,
        T0 = 0.9, // crouch
        T1 = 1.5, // take off
        T2 = 2.25, // land
        crouch = smooth((t - 0.3) / 0.6) * (1 - smooth((t - T0) / 0.25)),
        air = clamp01((t - T1 + 0.15) / (T2 - T1 + 0.15)),
        flying = t > T1 - 0.15 && t < T2,
        absorb = smooth((t - T2) / 0.12) * (1 - smooth((t - T2 - 0.15) / 0.5)),
        dist = 150,
        x0 = -dist / 2,
        x = x0 + dist * smooth(air * 1.02),
        y = flying ? sin(PI * air) * 55 : 0,
        at: V = [...toWorld([0, 0, 0], h, [x, 0, 0])] as V,
        stretch = flying ? sin(PI * min(1, air * 1.3)) : 0,
        tuck = flying ? smooth((air - 0.45) / 0.3) : 0;
      // feet: planted where she was or where she lands; in the air they reach and trail
      const startAt = toWorld([0, 0, 0], h, [x0, 0, 0]),
        endAt = toWorld([0, 0, 0], h, [x0 + dist, 0, 0]),
        base = t < T1 - 0.05 ? startAt : endAt,
        pitch = flying ? mix(0.35, -0.35, air) : 0,
        foot = (k: keyof typeof HOME, f: boolean) => {
          if (!flying) return toWorld(base, h, HOME[k]);
          const reach = f ? mix(14, 26, stretch) - tuck * 6 : mix(-22, -40, stretch) + tuck * 14,
            drop = f ? mix(10, 18, 1 - stretch) - pitch * 25 : mix(8, 14, 1 - stretch) + pitch * 25;
          void drop;
          return toWorld([at[0], y, at[2]], h, [reach, f ? mix(10, 17, stretch) : mix(7, 16, stretch), HOME[k][2]]);
        };
      return {
        at: [at[0], y, at[2]],
        heading: h,
        pelvis: [-18, 40 - crouch * 15 - absorb * 8 + (flying ? -pitch * 12 : 0), 0],
        chest: [18, 42 - crouch * 11 - absorb * 10 + (flying ? pitch * 12 : 0), 0],
        head: [13 + stretch * 3, 25 - crouch * 4, 0],
        look: { yaw: 0.1, pitch: flying ? -0.1 : crouch * 0.2 },
        feet: { lf: foot("lf", true), rf: foot("rf", true), lh: foot("lh", false), rh: foot("rh", false) },
        curl: flying
          ? { lf: 0.6 * (1 - stretch), rf: 0.6 * (1 - stretch), lh: 0.3, rh: 0.3 }
          : undefined,
        heel: 0,
        tail: { lift: flying ? 0.05 : 0.9, sway: 0.15, wrap: 0, time: t },
        face: { open: flying ? 1.15 : 1 },
      };
    },
  };
}

export const ANIMS = [turntable, walk, sit, leap];
export { atan2 };
