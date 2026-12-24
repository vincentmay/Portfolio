/**
 * A pond on the second hill, seen from a little above, with a wooden jetty out over it. Like the
 * signs it is only pencil on paper: the water is the paper, the far bank hangs upside down in it,
 * lily pads float on it and reeds stand at the back. The fish swim on a plane that tilts away
 * from you: they look shorter as they turn towards the back and fade as they go deeper. The
 * minnows are a shy, tight shoal by the rules in `boids.ts`; the koi go their own slow way, each
 * with her own temper. Now and then one comes up for a nibble, and when a seed drifts down from
 * the reeds they race for it. A tap on the water, or a cat on the boards, sends them off, and they
 * find each other again; a cat sitting still at the end of the jetty, or a still pointer, makes
 * them curious. At Christmas it is frozen over: they go on under the ice, and nothing goes in.
 *
 * This is the fish and what happens on the water. The water itself, the jetty and the plants are in
 * water.ts: they are drawn once. Only the fish move, and only while the pond is on screen.
 */
import { boid, heed, shun, startle, type Boid, type Rules } from "./boids";
import { INK, PAPER } from "../../drawing/colours";
import { stroke } from "./doodle";
import { FLAT, swimming, type Swim } from "./fish";
import { any, between, clamp, middle, toward, wrapAngle } from "../../lib/maths";
import { shore } from "../shore";
import type { Winter } from "../land";
import { stage } from "./canvas";
import { small } from "../../lib/device";
import { Pencil, poly, type Pt } from "../../drawing/pencil";
import { seeded } from "../../lib/random";
import { type Basin, basin, drawBed, drawTop, outline, PADS, type Water } from "./water";

export type { Water };

const { abs, atan2, cos, hypot, max, min, PI, random, sin } = Math;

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
/** Where somebody knocked on the ice, on this canvas, how hard, and how much of it is left to see. */
type Knock = { at: Pt; size: number; left: number; n: number };
/** Water in the air, on this canvas. It comes down at `down` and leaves a ring there, if there is water. */
type Drop = { x: number; y: number; vx: number; vy: number; down: number };

const DEEP = 26;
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

const sheet = () => document.createElement("canvas").getContext("2d")!;

export function pond(field: HTMLElement, signal: AbortSignal, calm: boolean, winter?: Winter) {
  const on = stage(field.querySelector("canvas")!, signal, calm, { every: () => (small ? 32 : 13), step, paint, poke }),
    { c, k: pencil } = on,
    /** Where each kind is heading, and for how much longer. The minnows share theirs. */
    roam = TEMPER.map(() => ({ x: 0, y: 0, t: 0 })),
    /** What is drawn only once: the water below them, the ice on it, and what floats or stands above. */
    bed = sheet(),
    ice = sheet(),
    top = sheet();
  let w: Basin | undefined,
    rim = new Path2D(),
    fish: Fish[] = [],
    /** The minnows among them. */
    shoal: Fish[] = [],
    rings: Ring[] = [],
    drops: Drop[] = [],
    knocks: Knock[] = [],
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

  /** How far out a fish at (u, v) is: 1 is as near to the bank as it goes. */
  const out = (u: number, v: number) =>
    hypot(u, v * tilt) / (w!.rx * 0.76 * shore(atan2(v * tilt, u)));

  function fit(water: Water) {
    const { rx, ry, jetty } = water,
      key = JSON.stringify([rx, ry, jetty]);
    w = basin(water);
    // only moved, as when a picture further up loads: nothing to draw again
    if (!on.place(w.left, w.top, w.width, w.height) && key === drawn) return;
    drawn = key;
    drops = []; // in the air over a pond that is not there any more
    for (const x of [bed, ice, top]) {
      x.canvas.width = w.width * on.d;
      x.canvas.height = w.height * on.d;
      x.scale(on.d, on.d);
      x.lineCap = x.lineJoin = "round";
    }
    unit = w.unit;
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
    const edge = outline(w);
    rim = poly(edge);
    drawBed(new Pencil(bed, PAPER), w, edge, rim, on.d);
    winter?.freeze(new Pencil(ice, PAPER), w, edge, rim, on.d);
    drawTop(new Pencil(top, PAPER), w, on.d, !!winter);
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
      splash(...(w!.at(nx, ny * tilt).slice(0, 2) as Pt), 3, 70);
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
    if (!winter) drift(dt);
    for (const k of knocks) k.left -= dt * 0.22;
    knocks = knocks.filter((k) => k.left > 0);
    for (const r of rings) {
      if (!winter) r.r += dt * 26 * unit;
      r.life -= dt * 0.55;
    }
    rings = rings.filter((r) => r.life > 0);
    drops = drops.filter((p) => {
      p.vy += 600 * unit * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const up = p.vy < 0 || p.y < p.down;
      if (!up) ring(...w!.plane(p.x, p.down), 0.35);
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

  /** A ring on the water. Under the ice it is air that has come up and stays there. */
  function ring(u: number, v: number, life = 1) {
    rings.push({ u, v, r: 3, life });
  }
  /** Somebody knocks on the ice at (x, y) on the canvas. */
  function knock(at: Pt, size: number) {
    knocks = [...knocks.slice(-5), { at, size: size * max(0.7, unit), left: 1, n: (at[0] + at[1]) | 0 }];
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
      const [x, y, k] = w!.at(f.x, f.y * tilt, f.z),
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
      const [x, y, k] = w!.at(u, v * tilt),
        l = r * k;
      c.globalAlpha = life * 0.7;
      c.beginPath();
      if (winter) for (const [o, s] of [[0, 1], [2.2, 0.6], [-1.7, 0.45]]) c.ellipse(x + o * l, y - abs(o) * l * 0.4, l * s, l * s * 0.8, 0, 0.01, 6.28);
      // broken, as a pencil would leave it
      else for (let a = 0.2; a < 6; a += 1.57) {
        c.moveTo(x + cos(a) * l, y + sin(a) * l * q);
        c.ellipse(x, y, l, l * q, 0, a, a + 1.05);
      }
      c.stroke();
    }
    if (seed && seed.up <= 0) fluff(seed);
    c.restore();
    c.globalAlpha = 1;
    if (winter) {
      c.drawImage(ice.canvas, 0, 0);
      c.save();
      c.setTransform(d, 0, 0, d, 0, 0);
      c.clip(rim);
      for (const { at, size, left, n } of knocks) winter.crack(pencil, at, size, min(1, left * 2), n);
      c.restore();
      c.globalAlpha = 1;
    }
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
    const [px, y] = w!.at(u, v * tilt),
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
    const [x, y] = w!.plane(px, py);
    if (out(x, y) > 1.2) return;
    if (press) winter ? knock([px, py], 26) : ring(x, y);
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
        onIce = winter && y > j.y && abs(x - w.x) < w.rx && y < w.y + w.ry,
        onJetty = x > j.x0 - 10 && x < j.x1 + 10 && abs(y - (j.y - j.deep / 2)) < 30;
      if (onIce || onJetty) {
        const [px, py] = w.plane(...w.local(x, onIce ? y : j.y + w.ry * 0.25));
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
     * falling in, which throws the water up high. On ice she only knocks.
     */
    swipe(x: number, how: "dip" | "miss" | "fall" = "miss") {
      if (!w) return;
      const to = w.local(x, w.jetty.y + w.ry * 0.3),
        [px, py] = w.plane(...to);
      if (winter) knock(to, how === "dip" ? 9 : 15);
      else {
        ring(px, py);
        if (how === "fall") ring(px + 6 * unit, py + 4 * unit, 1.4);
        splash(...to, how === "fall" ? 26 : how === "dip" ? 4 : 7, how === "fall" ? 330 : 150);
      }
      // the ones under the paw are off at once, and the rest follow them
      startle(fish, px, py, (how === "dip" ? 60 : how === "miss" ? 140 : 320) * unit);
      if (how !== "dip") lure.t = 0;
    },
    /** The field y of the jetty's front edge: under it there is only water. */
    edge: () => w?.jetty.y,
    /** The field y of the ice where a paw comes down on it from the jetty, if there is ice. */
    ice: () => (winter && w ? w.jetty.y + w.ry * 0.16 : undefined),
    /** Whether a cat at field x on the jetty is out over the water, and not still over the bank. */
    out: (x: number) => !!w && x > w.x - w.rx * 0.75,
    /** A wet cat shakes herself at (x, y) in the field: drops fly off her both ways. */
    spray(x: number, y: number) {
      if (w) splash(...w.local(x, y), 18, 230, 40);
    },
    /** Where the school is, in the field's coordinates, for a cat to stare at. */
    school() {
      if (!w || !fish.length) return;
      const { x: u, y: v } = middle(fish),
        [x, y] = w.at(u, v * tilt);
      return w.field(x, y);
    },
  };
}
