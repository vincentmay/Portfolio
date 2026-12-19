/**
 * A cat that moves itself. Key poses are data; springs carry the body between them; the feet stay
 * planted and step in a cat's lateral sequence, driven by distance so they never skate; the tail is a
 * chain with physics pulled towards the shape the pose asks for. Output is the shared Skel.
 */
import { add, ahead, clamp01, cross, dot, ik, leftOf, len, lerp, mix, mul, norm, smooth, sub, type Leg, type Skel, type V } from "../skel";
import { Follow, Follow3, damp, rng } from "./springs";

const { sin, cos, PI, atan2, abs, max, min, sqrt, sign } = Math;
export type LegKey = "lf" | "rf" | "lh" | "rh";
export const KEYS: LegKey[] = ["lf", "rf", "lh", "rh"];
const FORE = (k: LegKey) => k[1] === "f";
const SIDE = (k: LegKey) => (k[0] === "l" ? 1 : -1);

/** A key pose, in her own frame (x forwards, y up, z to her left) relative to the ground under her. */
export type Pose = {
  pelvis: V;
  chest: V;
  /** Head centre relative to the chest. */
  head: V;
  /** Toe homes; y is a lift off the ground. */
  homes: Record<LegKey, V>;
  /** 0 standing on the toes, 1 the hind foot flat on the ground. */
  heel: number;
  /** Forelegs folded under the chest (loaf). */
  fold: number;
  /** Back arched up (positive) or dipped (negative). */
  arch: number;
  tail: { lift: number; curl: number; wrap: number; sway: number };
};

const homes = (fx: number, fz: number, hx: number, hz: number, fy = 0, hy = 0): Record<LegKey, V> => ({
  lf: [fx, fy, fz],
  rf: [fx, fy, -fz],
  lh: [hx, hy, hz],
  rh: [hx, hy, -hz],
});

export const POSES = {
  stand: {
    pelvis: [-24, 39, 0],
    chest: [24, 38, 0],
    head: [26, 7, 0],
    homes: homes(25, 5.5, -19, 6.5),
    heel: 0,
    fold: 0,
    arch: 1.5,
    tail: { lift: 0.9, curl: 0.6, wrap: 0, sway: 0.3 },
  },
  crouch: {
    pelvis: [-19, 23, 0],
    chest: [25, 19, 0],
    head: [27, 2, 0],
    homes: homes(25, 6.5, -11, 7),
    heel: 0.45,
    fold: 0,
    arch: 2,
    tail: { lift: 0.3, curl: 0.25, wrap: 0, sway: 0.25 },
  },
  sit: {
    pelvis: [-10, 12, 0],
    chest: [13, 44, 0],
    head: [6, 16, 0],
    homes: homes(18, 4, 7, 11.5),
    heel: 1,
    fold: 0,
    arch: 4.5,
    tail: { lift: 0, curl: 0, wrap: 1, sway: 0 },
  },
  loaf: {
    pelvis: [-24, 13, 0],
    chest: [24, 14, 0],
    head: [15, 11, 0],
    homes: homes(20, 4, -14, 8.5),
    heel: 1,
    fold: 1,
    arch: 4,
    tail: { lift: 0, curl: 0, wrap: 1, sway: 0 },
  },
  flight: {
    pelvis: [-26, 34, 0],
    chest: [26, 35, 0],
    head: [25, 5, 0],
    homes: { lf: [58, 16, 5], rf: [55, 13, -5], lh: [-44, 24, 7], rh: [-40, 21, -7] },
    heel: 0,
    fold: 0,
    arch: -1,
    tail: { lift: 0.4, curl: 0.55, wrap: 0, sway: 0 },
  },
} satisfies Record<string, Pose>;
export type PoseName = keyof typeof POSES;

/** Manuka's build. */
const B = { spine: 52, arm: [15.5, 15] as [number, number], leg: [16, 15.5] as [number, number], meta: 12, trunk: [13, 9.5, 13, 8] as [number, number, number, number] };
const TAIL = { n: 14, seg: 5.2, r: 2.9 };

type Foot = { pos: V; planted: boolean; from: V; s: number; dur: number; lift: number; curl: number };

export type World = { ground(x: number, z: number): number };

export class Cat {
  // root: the ground point under her middle
  at: V = [0, 0, 0];
  heading = 0;
  speed = 0;
  turnRate = 0;
  /** Where she is walking to, or which way she should face. */
  goal: { to?: V; speed?: number; face?: number } = {};
  pose: Pose = POSES.stand;
  /** Gait clock, in strides. */
  phase = 0;
  feet = {} as Record<LegKey, Foot>;
  // springs on the pose
  private pelvis = new Follow3([0, 0, 0], 1.6, 0.8);
  private chest = new Follow3([0, 0, 0], 1.9, 0.75);
  private headF = new Follow3([0, 0, 0], 2.6, 0.75);
  private headW = new Follow3([0, 0, 0], 4.5, 0.85);
  private heel = new Follow(0, 1.4, 1);
  private fold = new Follow(0, 1.3, 1);
  private arch = new Follow(0, 1.5, 0.8);
  private tailP = { lift: 0.9, curl: 0.6, wrap: 0, sway: 0.25 };
  private yawF = new Follow(0, 2.2, 0.8);
  private pitchF = new Follow(0, 2.2, 0.8);
  look = { yaw: 0, pitch: 0 };
  private earL = new Follow(0, 3.2, 0.35);
  private earR = new Follow(0, 3.2, 0.35);
  ears = 0;
  private flick = { t: 0, side: 1 };
  lids = 1;
  private lidF = new Follow(1, 3, 1);
  private blinkAt = 2;
  private blinkT = -1;
  squash = new Follow(1, 2.6, 0.3);
  private supF = new Follow(0, 3, 1);
  private supH = new Follow(0, 3, 1);
  // flight
  air?: { from: V; to: V; t: number; T: number; top: number; landed?: boolean };
  private legF = {} as Record<LegKey, Follow3>;
  // tail chain
  tail: V[] = [];
  private tailPrev: V[] = [];
  time = 0;
  private rand: () => number;
  wiggle = 0;
  breathe = 1;
  happy = 0;
  mouth = 0;

  constructor(
    readonly world: World,
    seed = 1,
  ) {
    this.rand = rng(seed);
  }

  /** Put her somewhere, standing still in a pose. */
  place(at: V, heading: number, pose: PoseName = "stand") {
    this.at = [at[0], this.world.ground(at[0], at[2]), at[2]];
    this.heading = heading;
    this.speed = 0;
    this.pose = POSES[pose];
    const p = this.pose;
    this.pelvis.set(p.pelvis);
    this.chest.set(p.chest);
    this.headF.set(p.head);
    this.heel.set(p.heel);
    this.fold.set(p.fold);
    this.arch.set(p.arch);
    this.tailP = { ...p.tail };
    for (const k of KEYS) {
      const pos = this.home(k);
      this.feet[k] = { pos, planted: true, from: pos, s: 1, dur: 0.25, lift: 0, curl: 0 };
      this.legF[k] = new Follow3(pos, 8, 0.85);
    }
    const s = this.skel();
    this.headW.set(s.head);
    this.tail = [];
    this.tailPrev = [];
  }

  /** A toe home in the world, on the ground. */
  home(k: LegKey, at = this.at, h = this.heading): V {
    const o = this.pose.homes[k],
      p = add(at, add(mul(ahead(h), o[0]), mul(leftOf(h), o[2])));
    return [p[0], this.world.ground(p[0], p[2]) + o[1], p[2]];
  }

  setPose(name: PoseName) {
    this.pose = POSES[name];
  }

  step(dt: number) {
    this.time += dt;
    if (this.air) this.fly(dt);
    else this.locomote(dt);
    this.stepFeet(dt);
    this.stepFace(dt);
  }

  private locomote(dt: number) {
    const g = this.goal;
    let want = 0,
      turn = 0;
    if (g.to) {
      const d = sub(g.to, this.at),
        dist = Math.hypot(d[0], d[2]),
        h = atan2(d[2], d[0]),
        dh = wrap(h - this.heading);
      if (dist > 1.5) {
        // turn first when the goal is behind her; slow down to arrive
        want = (g.speed ?? 34) * clamp01((cos(dh) - 0.2) / 0.6) * clamp01(dist / 22);
        turn = dh;
      } else {
        g.to = undefined;
      }
    } else if (g.face !== undefined) {
      const dh = wrap(g.face - this.heading);
      if (abs(dh) > 0.01) turn = dh;
      else g.face = undefined;
    }
    this.speed = damp(this.speed, want, want > this.speed ? 0.22 : 0.16, dt);
    const rate = clamp(turn * 3, -2.2, 2.2);
    this.turnRate = damp(this.turnRate, rate, 0.12, dt);
    const dHead = this.turnRate * dt;
    this.heading += dHead;
    const f = ahead(this.heading);
    this.at = add(this.at, mul(f, this.speed * dt));
    this.at[1] = damp(this.at[1], this.world.ground(this.at[0], this.at[2]), 0.05, dt);
    // the gait clock runs on distance, so planted feet never slide
    const stride = 46,
      moved = abs(this.speed) * dt + abs(dHead) * 15;
    this.phase += moved / stride;
    this.gaitOn = damp(this.gaitOn, this.speed > 1.5 || abs(this.turnRate) > 0.15 ? 1 : 0, 0.15, dt);
  }
  gaitOn = 0;

  /** Leaps from where she is to a point, landing front paws first. */
  leap(to: V, top: number, T = 0.55) {
    this.air = { from: [...this.at], to, t: 0, T, top };
    for (const k of KEYS) this.legF[k].set(this.feet[k].pos);
    this.squash.v += 6;
  }

  private fly(dt: number) {
    const a = this.air!;
    a.t += dt;
    const u = clamp01(a.t / a.T),
      x = lerp(a.from, a.to, u),
      // parabola through the top: y = from + (to - from) u + 4 top' u (1 - u)
      peak = a.top - max(a.from[1], a.to[1]);
    x[1] = mix(a.from[1], a.to[1], u) + 4 * peak * u * (1 - u);
    this.at = x;
    if (u >= 1) {
      this.air = undefined;
      this.at = [...a.to];
      this.squash.v -= 9;
      this.speed = 0;
      // front paws land where they are; hind paws come down onto their homes just after
      for (const k of KEYS) {
        const f = this.feet[k];
        if (FORE(k)) {
          f.planted = true;
          f.pos = [f.pos[0], this.world.ground(f.pos[0], f.pos[2]), f.pos[2]];
          f.s = 1;
        } else {
          f.planted = false;
          f.from = [...f.pos];
          f.s = 0;
          f.dur = 0.14;
          f.lift = 2;
        }
      }
    }
  }

  /** How far through the flight, -1 on the ground. */
  get flight() {
    return this.air ? clamp01(this.air.t / this.air.T) : -1;
  }

  private stepFeet(dt: number) {
    const v = this.speed,
      brisk = clamp01((v - 30) / 30),
      duty = mix(0.68, 0.6, brisk),
      swing = 1 - duty,
      off: Record<LegKey, number> = { rh: 0, rf: mix(0.25, 0.17, brisk), lh: 0.5, lf: mix(0.75, 0.67, brisk) },
      stride = 46,
      fwd = ahead(this.heading);
    if (this.air) {
      // in the air the legs hang off the body, front paws reaching for the landing
      const u = this.flight,
        landAt = this.air.to;
      for (const k of KEYS) {
        const f = this.feet[k],
          push = !FORE(k) && this.air.t < 0.07;
        if (push) continue;
        f.planted = false;
        const body = this.attach(k),
          land = this.home(k, landAt),
          reach = FORE(k) ? smooth((u - 0.42) / 0.5) : smooth((u - 0.55) / 0.45),
          want = lerp(body, land, reach);
        f.pos = this.legF[k].step(want, dt);
        f.curl = FORE(k) ? 0.7 * (1 - reach) : 0.35;
      }
      return;
    }
    let swinging = KEYS.filter((k) => !this.feet[k].planted).length;
    for (const k of KEYS) {
      const f = this.feet[k],
        home = this.home(k);
      if (this.gaitOn > 0.5) {
        const u = frac(this.phase - off[k]);
        if (f.planted && u < swing * 0.5 && dist2(f.pos, home) > 1) {
          f.planted = false;
          f.from = [...f.pos];
          f.s = 0;
          f.lift = 7;
          f.dur = (swing * stride) / max(v, 12);
        }
        if (!f.planted) {
          const byPhase = u < swing ? u / swing : 1;
          f.s = min(1, max(f.s + dt / max(f.dur, 0.12), byPhase));
          // land where home will be when the paw comes down, half a stance ahead
          const tLeft = (1 - f.s) * f.dur,
            ahead_ = add(this.home(k, add(this.at, mul(fwd, v * tLeft)), this.heading + this.turnRate * tLeft), mul(fwd, (v > 2 ? stride * duty * 0.42 : 0)));
          this.swingTo(f, ahead_);
        }
      } else {
        // standing: finish a step in the air, then settle paws one at a time
        if (!f.planted) {
          f.s = min(1, f.s + dt / f.dur);
          this.swingTo(f, home);
        } else if (swinging === 0 && dist2(f.pos, home) > 9 && this.settleOk(k)) {
          f.planted = false;
          f.from = [...f.pos];
          f.s = 0;
          f.dur = 0.26;
          f.lift = this.pose.heel > 0.5 ? 2.5 : 4;
          swinging++;
        }
      }
    }
  }

  /** Settle steps go front to back, so she never lifts a paw she is about to sit on. */
  private settleOk(k: LegKey) {
    const order: LegKey[] = this.pose.heel > 0.5 ? ["lf", "rf", "lh", "rh"] : ["lh", "lf", "rh", "rf"];
    for (const o of order) {
      if (o === k) return true;
      if (dist2(this.feet[o].pos, this.home(o)) > 9) return false;
    }
    return true;
  }

  private swingTo(f: Foot, to: V) {
    const s = f.s,
      e = s * s * (3 - 2 * s),
      p = lerp(f.from, to, e);
    // the paw lifts early and eases into the ground
    p[1] = mix(f.from[1], to[1], e) + f.lift * sin(PI * Math.pow(s, 0.75));
    f.pos = p;
    f.curl = sin(PI * s) * 0.9;
    if (s >= 1) {
      f.planted = true;
      f.pos = [...to];
      f.curl = 0;
    }
  }

  /** Where a foot hangs from the body in the flight pose. */
  private attach(k: LegKey): V {
    const o = POSES.flight.homes[k],
      pitch = this.flightPitch();
    const [x, y] = rot(o[0], o[1] - 34, pitch);
    return add(this.at, add(add(mul(ahead(this.heading), x), [0, y + 34, 0]), mul(leftOf(this.heading), o[2])));
  }

  private flightPitch() {
    if (!this.air) return 0;
    const a = this.air,
      u = this.flight,
      dx = Math.hypot(a.to[0] - a.from[0], a.to[2] - a.from[2]),
      peak = a.top - max(a.from[1], a.to[1]),
      dy = a.to[1] - a.from[1] + 4 * peak * (1 - 2 * u);
    return clamp(atan2(dy, dx) * 0.95, -0.4, 0.75);
  }

  private stepFace(dt: number) {
    // blinks, every few seconds
    if (this.time > this.blinkAt && this.blinkT < 0) this.blinkT = 0;
    let blink = 1;
    if (this.blinkT >= 0) {
      this.blinkT += dt;
      blink = this.blinkT < 0.07 ? 1 - this.blinkT / 0.07 : this.blinkT < 0.19 ? (this.blinkT - 0.07) / 0.12 : 1;
      if (this.blinkT > 0.19) {
        this.blinkT = -1;
        this.blinkAt = this.time + 2.5 + this.rand() * 4;
      }
    }
    this.lidF.step(this.lids, dt);
    this.face.open = min(this.lidF.y, blink);
    // ears: the mood, a flick now and then, and a lag when the head turns
    if (this.time > this.flick.t) {
      this.flick = { t: this.time + 3 + this.rand() * 5, side: this.rand() < 0.5 ? 1 : -1 };
      (this.flick.side > 0 ? this.earL : this.earR).v -= 9;
    }
    this.face.earL = this.earL.step(this.ears, dt);
    this.face.earR = this.earR.step(this.ears, dt);
    this.face.happy = this.happy;
  }
  face = { open: 1, happy: 0, earL: 0, earR: 0 };
  private peak = 0;

  /** Everything a renderer needs, for this moment. */
  skel(dt = 0): Skel {
    const p = this.pose,
      h = this.heading,
      fwd0 = ahead(h),
      left = leftOf(h),
      gait = this.gaitOn,
      ph = this.phase * PI * 2;
    // the body rides the legs: hips over the hind paws, shoulders over the front ones, two bobs a stride
    let pel = this.pelvis.step(p.pelvis, dt),
      che = this.chest.step(p.chest, dt);
    const hb = -1.3 * cos(2 * ph) * gait,
      cb = -1.1 * cos(2 * ph - PI * 0.5) * gait,
      breath = sin(this.time * 2 * PI * 0.28) * 0.6 * this.breathe;
    pel = [pel[0], pel[1] + hb, pel[2] + this.wiggle * sin(this.time * 2 * PI * 4.5) * 2.2 + gait * 1.2 * sin(ph)];
    che = [che[0], che[1] + cb + breath * 0.5, che[2]];
    // feet on a ledge lift that end of her
    const hindY = (this.feet.lh.pos[1] + this.feet.rh.pos[1]) / 2 - this.at[1],
      foreY = (this.feet.lf.pos[1] + this.feet.rf.pos[1]) / 2 - this.at[1];
    const supH = this.air ? 0 : this.supH.step(clamp(hindY, -40, 40) * 0.8, dt),
      supF = this.air ? 0 : this.supF.step(clamp(foreY, -40, 40) * 0.8, dt);
    pel[1] += supH;
    che[1] += supF;
    if (this.air) {
      const pitch = this.flightPitch();
      [pel[0], pel[1]] = rot(pel[0], pel[1] - 34, pitch);
      pel[1] += 34;
      [che[0], che[1]] = rot(che[0], che[1] - 34, pitch);
      che[1] += 34;
    }
    const toW = (o: V): V => add(this.at, add(add(mul(fwd0, o[0]), [0, o[1], 0]), mul(left, o[2])));
    const sq = this.squash.step(1, dt),
      pelvis = toW(pel),
      chest0 = toW(che),
      fwd = norm(sub(chest0, pelvis)),
      chest = add(pelvis, mul(fwd, len(sub(chest0, pelvis)) * sq)),
      up = norm(cross(left, fwd)),
      on = (o: V, [x, y, z]: V): V => add(o, add(add(mul(fwd, x), mul(up, y)), mul(left, z))),
      archV = this.arch.step(p.arch, dt),
      waist = add(lerp(pelvis, chest, 0.5), mul(up, archV)),
      neck = on(chest, [6, 8, 0]),
      hd = this.headF.step(p.head, dt),
      headWant = add(chest, add(add(mul(fwd0, hd[0]), [0, hd[1], 0]), mul(left, hd[2]))),
      // the head is steadier than the body: it follows on a stiff spring
      head = dt && !this.air ? this.headW.step(headWant, dt) : (this.headW.set(headWant), headWant);

    // stalking: the shoulder blades stand up above a low back
    this.peak = damp(this.peak, clamp01((30 - p.chest[1]) / 10) * (p.heel < 0.9 ? 1 : 0), 0.2, dt) ;
    const heel = this.heel.step(p.heel, dt),
      fold = this.fold.step(p.fold, dt);
    const legs: Leg[] = KEYS.map((k) => {
      const f = this.feet[k],
        side = SIDE(k),
        toe = f.pos,
        curl = f.curl,
        flat = fwd0;
      if (FORE(k)) {
        // the shoulder blade slides forward with the reaching leg and rises over the planted one
        const u = frac(this.phase - (k === "lf" ? 0.75 : 0.25)),
          slide = gait * 2.5 * cos(2 * PI * u),
          top = on(chest, [3 + slide, 7 + gait * 2.4 * sin(2 * PI * u) + this.peak * 3.5, side * 5]),
          root = add(on(chest, [5 + slide * 0.5, 0, side * 6]), [0, -11, 0]),
          paw = norm(add(mul(flat, cos(curl * 1.3)), [0, -sin(curl * 1.3), 0])),
          low = fold > 0.01
            ? lerp(add(toe, add(mul(flat, -2.6 * cos(curl * 1.6)), [0, 3.8 + curl * 1.5, 0])), add(toe, add(mul(flat, -7), [0, 2.5, 0])), fold)
            : add(toe, add(mul(flat, -2.6 * cos(curl * 1.6)), [0, 3.8 + curl * 1.5, 0])),
          mid = ik(root, low, B.arm[0], B.arm[1], add(mul(flat, -1), mul(left, side * 0.25)));
        return { top, root, mid, low, toe, paw, fore: true, side, tuck: fold };
      }
      const top = on(pelvis, [2, 6, side * 6]),
        // sitting, the knees splay out: that is the haunch you see from the front
        root = on(pelvis, [-1, -4, side * (7 + heel * 3.5)]),
        meta: V = add(mul(flat, mix(-0.45, -0.98, heel) - curl * 0.3), [0, mix(0.89, 0.2, heel), 0]),
        low = add(toe, mul(norm(meta), B.meta + heel * 2)),
        mid = ik(root, low, B.leg[0], B.leg[1], add(flat, mul(left, side * (0.15 + heel * 0.45)))),
        paw = norm(add(mul(flat, cos(curl)), [0, -sin(curl), 0]));
      return { top, root, mid, low, toe, paw, fore: false, side };
    });

    // the tail
    const root = on(pelvis, [-12, 6, 0]);
    for (const key of ["lift", "curl", "wrap", "sway"] as const) this.tailP[key] = damp(this.tailP[key], p.tail[key], 0.35, dt);
    const target = this.tailTarget(root, fwd0, left);
    this.simTail(root, target, dt);
    const tailR: number[] = [];
    for (let i = 0; i <= TAIL.n; i++) {
      const t = i / TAIL.n;
      tailR.push(TAIL.r * mix(1.15, 0.66, Math.pow(t, 0.8)));
    }

    // where she looks: relative to her heading, on springs
    const yaw = this.yawF.step(this.look.yaw, dt),
      pitch = this.pitchF.step(this.look.pitch, dt);
    return {
      heading: h,
      pelvis,
      waist,
      chest,
      neck,
      head,
      look: { yaw: h + yaw, pitch: pitch + (this.air ? this.flightPitch() * 0.25 : 0), roll: 0 },
      fwd,
      up,
      left,
      legs,
      tail: this.tail.map((v) => [...v] as V),
      tailR,
      trunk: B.trunk.map((r, i) => (i < 3 ? r / sqrt(sq) : r)) as Skel["trunk"],
      face: { ...this.face },
    };
  }

  /** The shape the tail wants: up and hooked, low and swishing, or round her paws. */
  private tailTarget(root: V, flat: V, left: V): V[] {
    const T = this.tailP,
      out: V[] = [root],
      n = TAIL.n;
    // round her: from the rump, along her left side outside the haunch, ending in front of her paws
    const x0 = this.pose.pelvis[0] - 7,
      x1 = this.pose.homes.lf[0] + 6,
      c = add(this.at, mul(flat, (x0 + x1) / 2)),
      rx = (x1 - x0) / 2,
      rz = 15,
      wrapAt = (i: number): V => {
        const t = i / n,
          a = PI - mix(0, PI - 0.25, smooth((t - 0.08) / 0.92)),
          down = smooth(t / 0.22);
        return add(c, add(add(mul(flat, cos(a) * rx), mul(left, sin(a) * rz)), [0, mix(root[1] - c[1], TAIL.r, down), 0]));
      };
    for (let i = 1; i <= n; i++) {
      const t = i / n,
        e = T.lift,
        // angle from straight back (0) through straight up (pi/2): low J when relaxed, a hooked
        // question mark when happy; the tip always lifts a little
        base = mix(-0.75, 0.8, e),
        body = mix(-0.35, 1.5, e),
        a = mix(base, body, smooth(t / 0.45)) + T.curl * mix(1.3, 1.05, e) * smooth((t - 0.7) / 0.3),
        // a slow wave that travels to the tip, bigger at the tip
        b = T.sway * (sin(this.time * 1.4 - t * 2.6) * 0.8 + sin(this.time * 2.3 - t * 3.1) * 0.25) * t * t,
        d: V = add(add(mul(flat, -cos(a) * cos(b)), [0, sin(a), 0]), mul(left, sin(b))),
        free = add(out[i - 1], mul(norm(d), TAIL.seg));
      const k = smooth(T.wrap * 1.6 - t * 0.6);
      out.push(lerp(free, wrapAt(i), k));
    }
    return out;
  }

  private simTail(root: V, target: V[], dt: number) {
    const n = TAIL.n;
    if (this.tail.length !== n + 1 || !dt) {
      if (this.tail.length !== n + 1) {
        this.tail = target.map((v) => [...v] as V);
        this.tailPrev = target.map((v) => [...v] as V);
      }
      return;
    }
    this.tail[0] = root;
    this.tailPrev[0] = root;
    for (let i = 1; i <= n; i++) {
      const p = this.tail[i],
        q = this.tailPrev[i],
        t = i / n,
        vel = mul(sub(p, q), 0.86),
        next = add(add(p, vel), [0, -60 * dt * dt, 0]),
        k = mix(0.42, 0.09, Math.pow(t, 0.7)) * (60 * dt);
      this.tailPrev[i] = p;
      this.tail[i] = lerp(next, target[i], min(1, k));
    }
    for (let it = 0; it < 3; it++)
      for (let i = 1; i <= n; i++) {
        const a = this.tail[i - 1],
          d = sub(this.tail[i], a),
          l = len(d) || 1;
        this.tail[i] = add(a, mul(d, TAIL.seg / l));
        const g = this.world.ground(this.tail[i][0], this.tail[i][2]) + TAIL.r * 0.9;
        if (this.tail[i][1] < g && !this.air) this.tail[i][1] = g;
      }
  }
}

export const frac = (x: number) => x - Math.floor(x);
export const wrap = (a: number) => atan2(sin(a), cos(a));
const clamp = (x: number, a: number, b: number) => max(a, min(b, x));
const dist2 = (a: V, b: V) => (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2;
const rot = (x: number, y: number, a: number): [number, number] => [x * cos(a) - y * sin(a), x * sin(a) + y * cos(a)];
export { sign, dot };
