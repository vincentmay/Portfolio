/** One cat: everything she is, knows and has going on at the moment. How she moves is in `moves/`, what she decides in `mind/`. */
import { Cat, type Emote } from "./rig/cat";
import { type Act, base, brisk, GRAB, heights, type Mode, occupied, ringing, thrill } from "./acts";
import { type Pose, type PoseName, poses, rest, type Shape } from "./rig/poses";
import type { Household } from "./household";
import type { Coat } from "./rig/look";
import { view } from "../lib/view";
import { drag } from "../lib/drag";
import { handed, hangFromHand, land, plunge, release, rescue, soar, vine } from "./moves/air";
import { calm, small } from "../lib/device";
import { type Dream, dreamOf } from "./effects/dream";
import { crooked, dip, foothold, holds, kindOf, ledge, level } from "./page/ledges";
import { between, clamp, ease, toward, track } from "./motion";
import { decide, settle } from "./mind";
import { rush } from "./play/laser";
import { stride } from "./moves/stride";
import { bump } from "./play/letters";
import { hurtle } from "./moves/zoom";
import { gait } from "./rig/gait";
import { climbUp, cling, doze, drop, emerge, freeSpot, passBy, peek, place, scramble, stroll } from "./moves/travel";
import { animate } from "./moves/animate";
import { choosePerch, perchAhead } from "./page/places";

const { sign, min, hypot, sin, max, random, abs } = Math;

/** A feint is an emerge for its first second: to the reader, they are the same way in. */
const family = (way: string) => (way === "feint" ? "emerge" : way);

/** The reader saw her turn up this way: the next one does it differently. */
function arrived(world: Household, way: string) {
  world.appeared = { at: performance.now(), kinds: [family(way), world.appeared.kinds[0] ?? ""] };
}

/** A way to turn up that neither of the last two arrivals the reader saw used, if there is one. */
function fresh<K extends string>(world: Household, can: Record<K, boolean>, pending = "") {
  const all = (Object.keys(can) as K[]).filter((k) => can[k]),
    seen = [...world.appeared.kinds, family(pending)],
    unused = all.filter((k) => !seen.includes(family(k))),
    from = unused.length ? unused : all.filter((k) => family(k) !== seen[0] && family(k) !== seen[2]);
  return from[Math.floor(random() * from.length)] ?? all[0];
}

export type Name = "Marla" | "Manuka";

export const BOX = 340,
  OX = 170,
  OY = 205;

export class Resident {
  readonly cat: Cat;
  readonly canvas = document.createElement("canvas");
  readonly handle = document.createElement("div");
  x = 0;
  y = -999;
  mode: Mode = "away";
  act: Act = "sit";
  perch?: HTMLElement;
  /** Position along the perch, so a moving element carries its cat. */
  along = 0;
  clock = 0;
  until = 1;
  /** Seconds left of meowing, being fond of someone, perking up and staring at nothing. */
  yell = 0;
  fond = 0;
  perk = 0;
  stare = 0;
  blep = 0;
  smirk = 0;
  /** Somebody is being loud. */
  irked = 0;
  /** How wound up she is, 0 to 1. Decides what makes sense next. */
  energy = 0.35;
  /** What she did and where she was lately, so she does something else. */
  readonly recent: string[] = [];
  readonly places: HTMLElement[] = [];
  /** How much of her is hidden behind the ledge, 0 to 1. */
  sink = 0;
  /** In the water: the page y of its surface, under which nothing of her shows. 0 when dry. */
  wade = 0;
  /** The tree she is behind, and the side she comes out on. */
  veil?: { x: number; half: number; side: number; out?: boolean };
  /** The edges of the post she is scratching. */
  post?: { left: number; right: number };
  vx = 0;
  vy = 0;
  /** She is jumping for him right now. */
  prize = false;
  /** Seconds of zoomies left, of chattering at a fly, and whether she is off fetching Fishy from below the page. */
  zoomies = 0;
  chatter = 0;
  fetching = false;
  /** Sliding, in pixels a second: what is left of her speed when her legs have already stopped. */
  glide = 0;
  slid = 0;
  /** One eye open, seconds left. Something she is keeping an eye on. Seconds of being dizzy. Paws held together over something. */
  eye = 0;
  watch?: { x: number; y: number; t: number };
  dizzy = 0;
  clap = 0;
  /** Seconds left of not believing what she just saw, of being very impressed, of mouth wide open, and until she can be startled again. */
  aghast = 0;
  struck = 0;
  bite = 0;
  spook = 0;
  reachy = 0;
  /** How far below the ledge she stands, beside a letter that fell down. And whether she may step off the end of it. */
  low = 0;
  loose = false;
  /** Faster than she has any right to be: the direction, how many times round the page, and where she stops. */
  bolt?: { d: number; laps: number; home: number; wait: number };
  /** The letter she is working on. */
  target?: HTMLElement;
  diving = false;
  private dashed = 0;
  purred = 0;
  ghosted = 0;
  private fizz = 0;
  goal?: number;
  phase = 0;
  pace = 0;
  /** Braking, after somebody, just arrived. */ brake = 0;
  keen = 0;
  came = 0;
  treads = false;
  hush = 0;
  tread0: Partial<Record<keyof Pose, number>> = {};
  after?: () => void;
  errand?: () => void;
  flight?: {
    x: number;
    y: number;
    to: HTMLElement;
    along: number;
    t: number;
    time: number;
    lift: number;
    then?: Act;
    short?: boolean;
    /** Seconds of pushing off before she leaves the ground, how far it is in her own units, and whether it ends on top of somebody. */ push: number;
    far: number;
    pounce?: boolean;
    /** Down beside the word instead of on top of it. */ low?: number;
    /** Where she was going to come down when last looked at. */ aim?: number;
    /** She will only just catch the edge: 1 if she has been reaching for it all along, 2 if she finds out on the way. */ grab?:
      1 | 2;
  };
  /** Seconds since she came down, and how hard. */
  landed = 9;
  hit = 0;
  from = { x: 0, y: 0 };
  squash = 0;
  squashV = 0;
  spin = 0;
  swing = 0;
  lag = 0;
  lagV = 0;
  late = 0;
  gripV = 0;
  zed?: Element;
  dream?: Dream;
  /** One dream is enough for one sleep. */
  dreamt = false;
  petting = 0;
  folded = 0;
  pulls = 0;
  blink = 2;
  shut = 0;
  slow = 0;
  private gone = 0;
  dpr = 1;
  frame = 1;
  high = 0;
  reachOf = 0;
  ctx = this.canvas.getContext("2d")!;
  /** The pose she is heading for this frame. One object, filled again every frame. */
  readonly heading: Pose = { ...rest };
  /** How fast every part of the pose is changing. Nothing on her starts or stops moving from one picture to the next. */
  readonly pace2 = Object.fromEntries(Object.keys(rest).map((k) => [k, 0])) as Pose;
  readonly looseV = [0, 0];
  /** Which way she is turned, as an angle: 0 is to the right, half a turn is to the left, and on the way she faces you. */
  phi = 0;
  phiV = 0;
  /** The board's turntable: her heading, held there whatever she is doing. */
  view?: number;
  was = { x: 0, y: 0 };
  /** Seconds since she began to sit down, lie down or get up, how much of her that moves, and whether it goes down. */
  since = 9;
  weight = 0;
  sinks = false;
  going: 0 | 1 = 0;
  /** Seconds since her weight arrived, and how much of it. Seconds until she has to shift it a little. On her side, all of her. */
  thud = 9;
  heft = 0;
  fidget = 4;
  flat = false;

  /** Where her head is pointed and whether it is still on its way there. It waits for `t`: the eyes go first. */
  nod = { yaw: 0, pitch: 0, tilt: 0, t: 0, on: false };
  /** Something crossed her mind: a place to look at, and how long until it is gone, or until the next one. */
  mull?: { x: number; y: number; you: boolean };
  musing = 2;
  /** One ear is listening to something else. Which one, how far back, how long. */
  ear = { s: 1, v: 0, w: 0, t: 1 };
  /** Seconds left of licking her lips. */
  lips = 0;
  /** Which version of an act this is. */
  variant = 0;

  constructor(
    readonly world: Household,
    readonly name: Name,
    coat: Coat,
    public size: number,
  ) {
    this.cat = new Cat(coat, world.theme);
    this.canvas.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;will-change:transform`;
    this.handle.style.cssText = `position:absolute;left:0;top:0;border-radius:40%;pointer-events:auto;cursor:grab;touch-action:pan-y;will-change:transform;-webkit-tap-highlight-color:transparent;user-select:none`;
    this.handle.title = name;
    this.resize(size);
    this.handle.addEventListener("pointermove", (e) => {
      if (this.mode !== "ground" || e.buttons) return;
      if (this.petting < 0.05 && this.ear.t < 5)
        Object.assign(this.ear, {
          s: sign(world.pointer.x + view.x - this.x) || 1,
          v: 0.6,
          w: 0.3,
          t: 0.07,
        });
      this.petting = min(1.8, this.petting + hypot(e.movementX, e.movementY) / 200);
      if (this.petting > 1.5 && this.act === "flop" && !this.marla) this.trap();
    });
    drag(
      this.handle,
      {
        start: () => {
          this.letGo();
          this.mode = "held";
          this.sink = this.wade = 0;
          this.perch = this.flight = this.goal = this.errand = this.veil = this.bolt = undefined;
          this.low = 0;
          this.loose = this.diving = this.fetching = this.prize = false;
          this.gripV = this.swing = this.lagV = 0;
          this.lag = this.late = this.spin;
          this.squashV = 4;
          this.do("held", 1e9);
        },
        end: (vx, vy) => {
          this.vx = vx;
          this.vy = vy;
          if (!handed(this, vx, vy)) release(this);
        },
        tap: () => {
          if (this.mode !== "ground" || this.sink) return;
          this.squashV = -5;
          if (this.act === "flop" && !this.marla) this.trap();
          else if (this.asleep) this.bigStretch();
          else {
            this.petting = 1.8;
            this.emote("heart");
          }
        },
      },
      world.options.signal,
    );
  }
  /** Where her feet are on her canvas. When her tail hangs down a long way they move up, so that it always fits. */
  oy = OY;
  /** A new window: she is drawn at `size` from now on, and nothing gets the old one again. */
  resize(size = this.size) {
    const dpr = min(small ? 1.5 : 2, devicePixelRatio || 1);
    if (size === this.size && dpr === this.dpr && this.canvas.style.width) return;
    this.size = size;
    this.dpr = dpr;
    this.canvas.width = this.canvas.height = Math.round(BOX * size * this.dpr);
    Object.assign(this.canvas.style, { width: `${BOX * size}px`, height: `${BOX * size}px` });
    Object.assign(this.handle.style, { width: `${78 * size}px`, height: `${88 * size}px` });
    this.frame = 1;
  }
  get marla() {
    return this.name === "Marla";
  }
  get asleep() {
    return this.act === "sleep" || this.act === "drape" || this.act === "nap";
  }
  get moving() {
    return this.goal !== undefined || this.mode === "air";
  }
  get busy() {
    return (
      this.mode !== "ground" ||
      this.goal !== undefined ||
      this.sink > 0 ||
      this.fond > 0 ||
      occupied.has(this.act)
    );
  }
  get other() {
    return this.marla ? this.world.manuka : this.world.marla;
  }
  get visible() {
    const s = this.y - view.y;
    return this.mode !== "away" && s > 20 * this.size && s < view.h + 70 * this.size;
  }
  /** Where she is, or will be in a moment. */
  get spot() {
    if (!this.flight) return { x: this.x, y: this.y };
    const l = ledge(this.flight.to);
    return { x: l.left + this.flight.along, y: l.y + dip(this.flight.to, this.flight.along) };
  }

  /** A small push from above, or from below. */
  dent(by: number) {
    this.squashV = by;
  }
  emote(kind: Emote) {
    this.cat.emote = { kind, age: 0 };
  }
  /** No two of them alike: how fast she does it this time, the dice for it, and how she happens to hold herself. */
  private tempo = 1;
  luck = 0;
  step = 0;
  gait = 1;
  quirk: Shape = {};
  /** The same answer for the same number, until she starts something else. */
  dice(n: number) {
    const v = sin(n * 127.1 + this.luck * 311.7) * 43758.5453;
    return v - Math.floor(v);
  }
  /** Counts up about every `pace` seconds, but never like a clock. */
  turn(t: number, pace: number) {
    const n = Math.floor(t / pace);
    return max(0, t - n * pace < (this.dice(n) - 0.15) * 0.62 * pace ? n - 1 : n);
  }
  do(act: Act, seconds: number, after?: () => void) {
    if (act !== this.act) {
      this.variant = random();
      this.pulls = 0;
      this.since = 0;
    }
    this.luck = random();
    this.tempo = act === "big" ? 1 : between(0.9, 1.1);
    const a = (v: number) => between(-v, v);
    this.quirk = {
      tail: a(0.16),
      curl: a(0.26),
      hook: a(0.9),
      headX: a(1.3),
      headY: a(1.1),
      chestX: a(0.8),
      chestY: a(0.7),
      roll: a(0.045),
      fnX: a(1.1),
      ffX: a(1.1),
      hnX: a(1),
      hfX: a(1),
      hipR: a(0.35),
    };
    this.act = act;
    this.clock = 0;
    this.until = seconds;
    this.after = after;
    this.energy = max(this.energy, thrill[act] ?? 0);
    this.world.changed?.(this);
  }
  note(what: string) {
    this.recent.unshift(what);
    this.recent.length = min(this.recent.length, 6);
  }
  face(dir: number) {
    const to = dir < 0 ? -1 : 1;
    if (!dir || to === this.cat.facing) return;
    this.cat.facing = to;
    if (!this.moving) this.blink = min(this.blink, 0.12);
  } // the eyes are there first, then nobody turns their head with them open
  /** The way in she is holding at its start until the reader scrolls to her, and what she does then. */
  waits?: { act: Act; hold: number; then?: () => void; way?: string };
  /** Her first look over the edge is only a look. */
  feint = false;
  /** The belly was never for you. */
  private trap() {
    this.petting = 0;
    this.world.slam(this, 125);
    this.emote("what");
    this.do("big", 3.9, () => this.do("shake", 0.9, () => this.do("groom", 3)));
  }
  /** First the front half, then the back half. It takes as long as it takes. */
  bigStretch(then: () => void = () => decide(this.world, this)) {
    const go = () => this.do("stretch", 3.4, () => this.do("reach", 1.9, then));
    if (!this.asleep) return go();
    // one eye. no. both of them, more or less. what day is it
    this.groggy = this.marla ? 4 : 2.7;
    this.do("loaf", this.groggy - 0.9, go);
  }
  /** Not awake yet, for this much longer. */
  groggy = 0;
  /** Whatever is in her mouth falls out. */
  letGo() {
    if (!this.cat.carrying) return;
    this.cat.carrying = false;
    this.world.toy.fall(
      this.x + this.cat.facing * 30 * this.size,
      this.y - 30 * this.size,
      this.cat.facing * 60,
      -60,
    );
  }

  update(dt: number) {
    const { world } = this;
    this.treads = false;
    this.keen -= dt;
    this.came -= dt;
    this.tick = dt;
    this.step =
      dt *
      this.tempo *
      (this.act === "big" ? 1 : 1 + 0.13 * sin(this.cat.time * 1.1 + this.luck * 9));
    this.clock += this.step;
    this.landed += dt;
    this.energy *= Math.exp(-dt / (this.act === "groom" || this.act === "loaf" ? 11 : 20));
    this.cat.time += dt * (this.asleep ? 0.5 : 1);
    if (this.cat.emote) {
      this.cat.emote.age += dt;
      if (this.cat.emote.age > (this.asleep ? 3 : 1.7)) this.cat.emote = undefined;
    }
    this.zoomies -= dt;
    this.chatter -= dt;
    this.eye -= dt;
    this.dizzy -= dt;
    this.clap -= dt;
    this.aghast -= dt;
    this.struck -= dt;
    this.bite -= dt;
    this.spook -= dt;
    if ((this.act === "sleep" || this.act === "nap") && this.mode === "ground") {
      if (!this.dreamt && !this.waits && this.visible && this.clock > 2.2 && this.cat.pose.open < 0.2) {
        this.dreamt = true;
        this.dream = dreamOf(this);
      }
    } else {
      this.dreamt = false;
      this.dream?.wake();
    }
    if (this.dream && !this.dream.update(dt)) this.dream = undefined;
    if (this.act === "sleep" && !this.dream && this.cat.pose.open < 0.2 && (this.fizz -= dt) < 0) {
      this.fizz = between(3.4, 5);
      this.zed = world.fx.snooze(
        this.x + (this.cat.pose.headX + 20) * this.cat.facing * this.size,
        this.y - 52 * this.size,
        this.size,
      );
    }
    if (this.act !== "sleep") {
      this.zed?.remove(); // nobody says that awake
      this.zed = undefined;
    }
    if (this.watch) {
      this.watch.t -= dt;
      if (this.watch.t < 0) this.watch = undefined;
    }
    if (this.act === "buzzed" && ringing(this.clock) && (this.fizz -= dt) < 0) {
      this.fizz = between(0.2, 0.3);
      world.fx.bzz(this.x - this.cat.facing * 4 * this.size, this.y - 26 * this.size, this.size);
    }
    if (
      this.zoomies > 0 &&
      this.act === "run" &&
      this.goal !== undefined &&
      this.perch &&
      world.hunt?.c !== this
    )
      rush(world, this, this.x - this.vx * dt);
    if (
      this.zoomies > 0 &&
      this.act === "run" &&
      this.goal !== undefined &&
      (this.dashed -= dt) < 0
    ) {
      this.dashed = 0.06;
      world.fx.dash(
        this.x - this.cat.facing * 34 * this.size,
        this.y - 34 * this.size,
        this.cat.facing,
        this.size,
      );
    }
    const drawn = (): Shape =>
      poses[this.act in base ? base[this.act as keyof typeof base] : (this.act as PoseName)];
    let target = drawn(),
      rate = 11,
      lean = 0;
    if (this.mode === "ground" && this.perch) {
      const l = ledge(this.perch);
      const w = this.waits,
        s = this.y - view.y,
        there = (s > 70 && s < view.h - 130 * this.size) || (this.visible && world.scrolled > 0.8);
      if (w && this.act !== w.act) this.waits = undefined;
      else if (w && there) {
        this.waits = undefined;
        if (w.way) arrived(world, w.way);
        if (w.then) {
          this.after = w.then;
          this.until = 0;
        }
      } else if (w) this.clock = min(this.clock, w.hold); // the reader has to be there to see her arrive, or has stopped where she can
      if (!this.perch.isConnected || !l.width) rescue(this);
      else {
        if (this.goal !== undefined && passBy(this)) return;
        if (this.goal !== undefined) {
          target = stride(this, this.cat.pose.lie > 0.08 || this.cat.pose.tuck > 0.4 ? 0 : dt);
          rate = this.brake
            ? 15
            : this.act === "run"
              ? min(70, 12 + this.clock * 110)
              : min(36, 8 + this.clock * 40);
        }
        if (abs(this.glide) > 20) {
          this.along += this.glide * dt;
          this.glide *= Math.exp(-dt * 6);
          if (abs(this.glide) > 160 * this.size && (this.slid -= dt) < 0) {
            this.slid = 0.07;
            world.fx.puff(
              this.x + sign(this.glide) * 16 * this.size,
              this.y,
              this.size * 0.7,
              -sign(this.glide),
            );
          }
        } else this.glide = 0;
        if (this.act === "emerge") {
          const t = this.clock;
          this.sink = track(
            t,
            0,
            1,
            0.26,
            0.46,
            0.4,
            0.51,
            1.08,
            0.51,
            1.22,
            0.66,
            1.48,
            0.29,
            1.64,
            0.36,
            1.86,
            0,
          );
          if (this.feint && t > 0.8) {
            this.sink = max(this.sink, ease((t - 0.8) / 0.25));
            if (t > 1.1) {
              this.feint = false;
              this.clock = -between(0.7, 1.3);
            }
          } // nobody there. back down. wait. and then properly
          if (t > 1.86 && t - this.step <= 1.86) {
            this.squashV = -5;
            bump(world, this.perch, this.x, 0.5, 0, this);
          } // a look, a run-up, two elbows, a leg, and over
        } else this.sink = this.act === "duck" ? ease(this.clock / 0.42) : 0;
        if (this.bolt) {
          hurtle(this, dt, l.left);
          target = {
            ...gait(this.phase, 1),
            blur: 2,
            sx: 1.15, // no more than this, or her head is a seal's
            sy: 0.93,
            headX: 40,
            headY: -49,
            earL: 1,
            earR: 1,
            tail: 3.1,
            curl: -0.1,
            hook: 0,
            wave: 0.7,
            lock: 1,
          };
          rate = 60;
        } else if (!this.low && !this.loose)
          this.along += clamp(
            clamp(this.along, 12, max(12, l.width - 12)) - this.along,
            -1100 * dt,
            1100 * dt,
          );
        const was = this.x;
        this.x = l.left + this.along;
        this.vx = (this.x - was) / max(dt, 0.001);
        this.y = l.y + this.low + dip(this.perch, clamp(this.along, 0, l.width));
        if (!this.bolt) this.follow(dt);
      }
      if (this.clock > this.until && this.mode === "ground") {
        const next = this.after;
        this.after = undefined;
        if (next) next();
        else if (calm.matches) this.do("loaf", 1e9);
        else decide(world, this);
        target = drawn();
        rate = 11;
        this.treads = false;
      } // what comes next starts now, not with one more picture of what is over
    } else if (this.mode === "air" && this.flight) {
      const f = this.flight,
        l = ledge(f.to);
      if (!f.low && !holds(f.to, f.along, this.size))
        f.along = foothold(f.to, f.along, this.size) ?? f.along; // no letter there: the next one along
      f.t += dt / f.time;
      const aim = l.left + f.along,
        before = f.t - dt / f.time;
      if (before > 0 && f.aim !== undefined && abs(aim - f.aim) > 3) {
        if (before < 0.75) f.x = (this.x - aim * before) / (1 - before);
        else
          Object.assign(f, { x: this.x, y: this.y, lift: 26 * this.size, time: 0.3, t: dt / 0.3 });
      }
      f.aim = aim; // the letter she was aiming for fell over: from here on she flies somewhere else, with a small hop if need be
      if (before < 0 && f.t >= 0) this.squashV = f.then === "big" ? 7 : 2 + min(4, f.far / 90);
      const s = clamp(f.t, 0, 1);
      const y =
          f.y +
          (l.y + (f.low ?? 0) + dip(f.to, clamp(f.along, 0, l.width)) - f.y) * s -
          4 * f.lift * s * (1 - s),
        x = f.x + (l.left + f.along - f.x) * s,
        big = f.then === "big";
      this.vx = (x - this.x) / max(dt, 0.001);
      this.vy = (y - this.y) / max(dt, 0.001);
      this.x = x;
      this.y = y;
      target = soar(this, f);
      if (f.grab === 1) this.spin = 0;
      rate = f.t < 0 ? (this.marla ? 22 : 30) : 20;
      if (this.clap > 0)
        target = {
          ...target,
          fnX: 26,
          fnY: -66,
          ffX: 29,
          ffY: -63,
          wrist: -0.5,
          pupil: 1,
          open: 1,
        };
      /* CLAP */ if (!big && f.grab !== 1)
        lean = (f.grab ? 1 - ease((f.t - 0.3) / 0.32) : 1) *
          (f.t < 0
            ? -0.12
            : clamp(
                Math.atan2(this.vy, max(abs(this.vx), 230 * this.size)) * 0.6,
                -0.72,
                f.pounce ? 0.62 : 0.46,
              )) * this.cat.facing; // nose along the curve
      if (this.prize && !this.cat.carrying && s > 0.5) {
        world.toy.mode = "mouth";
        this.cat.carrying = true;
        world.slam(this, 160);
      }
      if (s >= 1 && !f.short) {
        land(this, f.to, f.along, f.then);
        this.low = f.low ?? 0;
      } else if (s >= 1) {
        // not quite
        this.mode = "ground";
        this.perch = f.to;
        this.along = f.along;
        this.flight = undefined;
        if (f.grab) {
          for (const k of heights) this.cat.pose[k] += GRAB;
          this.y -= f.low ?? 0;
          this.was.y = this.y;
          this.frame = 1;
        }
        bump(world, f.to, this.x, 0.5, 0, this); // the very same picture, measured from the edge
        const next = this.errand ?? (() => this.do("front", 1.6));
        this.errand = undefined;
        climbUp(this, next);
      }
    } else if (this.mode === "held") target = hangFromHand(this, dt);
    else if (this.mode === "swing") target = vine(this, dt);
    else if (this.mode === "drop") {
      plunge(this, dt);
      const k = this.clock * 21,
        w = this.marla ? 4 : 7;
      target = {
        ...poses.fall,
        fnX: 27 + sin(k) * w,
        ffX: 34 - sin(k) * w,
        fnY: -5 + Math.cos(k) * w,
        ffY: -9 - Math.cos(k) * w,
        hnY: -20 + sin(k + 1) * w,
        hfY: -15 - sin(k + 1) * w,
        wide: 0.5,
      };
      rate = 18;
      if (!this.diving) lean = 0.16 * this.cat.facing;
    } // running on nothing
    else this.follow(dt);
    // On a slope she leans with it, from the feet, so both paws and the tail stay on the branch
    const on = this.mode === "ground" && this.perch && !this.sink ? this.perch : undefined,
      slope = on ? Math.atan2(dip(on, this.along + 8) - dip(on, this.along - 8), 16) : 0;
    const sitting = [
      "sit",
      "front",
      "loaf",
      "groom",
      "wash",
      "peer",
      "insist",
      "bat",
      "yawn",
      "knead",
      "tail",
      "hero",
      "push",
    ].includes(this.act)
      ? 0.45
      : 0.9; // sitting, she keeps her head level
    this.cat.tilt +=
      (clamp(slope * sitting, -0.42, 0.42) - this.cat.tilt) *
      toward(dt, on && !crooked.has(on) && !this.moving ? 5 : 14);
    animate(this, target, rate, dt, lean);
  }
  /** Landed. Did you see that? */
  pose() {
    this.squashV = -9;
    this.world.fx.puff(this.x, this.y, this.size * 0.8); // and the dust comes up round her
    this.do("hero", 1.5, () => {
      this.smirk = 2.4;
      this.do("front", 2.2);
    });
  }
  /** Keep up with the reader: be on the next ledge before they are, or climb up where they stopped. */
  private follow(dt: number) {
    if (this.fetching) return;
    if (this.visible) {
      this.gone = 0;
      return;
    }
    this.gone += dt;
    if (this.gone < (this.marla ? 0.25 : 0.4)) return;
    const { world } = this,
      { toy } = world;
    if (calm.matches) {
      const to = choosePerch(world, this, this.other.perch, true);
      if (to) {
        place(this, to);
        this.along = freeSpot(this, to, ledge(to).width * (this.marla ? 0.4 : 0.68));
        this.do("loaf", 1e9);
      }
      return;
    }
    const bring = () => {
      if (
        this.marla &&
        !this.cat.carrying &&
        toy.reachable &&
        !toy.visible &&
        (toy.mode === "away" || random() < 0.35)
      ) {
        toy.mode = "mouth";
        this.cat.carrying = true;
      }
    }; // she went back for him
    if (world.scrolled < 1.3) {
      const s = this.y - view.y;
      if (
        this.mode !== "away" &&
        (world.heading > 0 ? s > view.h && s < view.h * 2.1 : s < 0 && s > -view.h * 1.1)
      )
        return; // already waiting there
      const to = perchAhead(world, this);
      if (!to) return;
      bring();
      const width = ledge(to).width / this.size,
        kind = kindOf(to),
        down = world.heading > 0,
        free = !this.cat.carrying,
        hides = kind !== "text" || width <= 160,
        roomy = ["project", "ground"].includes(kind),
        can = {
          cling: down && free && width > 160 && ["project", "text"].includes(kind),
          drop: !down,
          emerge: hides,
          feint: hides,
          doze: free && roomy,
          stroll: roomy && width > 360 && this.other.perch !== to,
          settle: true,
        }, // from below scrolling down, from above scrolling up: always from where the reader is going
        way = fresh(world, can, this.other.waits?.way);
      if (way === "cling") cling(this, to);
      else if (way === "drop") drop(this, to);
      else if (way === "doze") doze(this, to);
      else if (way === "stroll") stroll(this, to);
      else if (way === "settle") {
        place(this, to);
        settle(this);
      } else {
        emerge(this, to);
        this.feint = way === "feint";
        this.waits = { act: "emerge", hold: 0 };
      }
      if (this.waits) this.waits.way = way; // it only counts once somebody sees it
      else arrived(world, way);
      return;
    }
    if (this.gone < (this.marla ? 1 : 1.8)) return;
    if (performance.now() - world.appeared.at < between(900, 1600)) return; // never both at once
    const to = choosePerch(world, this, undefined, true);
    if (!to) return;
    bring();
    this.gone = 0;
    const tree = world.tree(),
      l = ledge(to);
    const hides = kindOf(to) !== "branch" && kindOf(to) !== "text"; // letters have gaps: nobody can hide behind them
    const can = {
      peek:
        !!tree &&
        kindOf(to) === "ground" &&
        abs(level(to) - tree.y) < 80 &&
        tree.x > l.left + 200 &&
        tree.x < l.left + l.width - 200 &&
        abs(this.other.x - tree.x) > 230 * this.size,
      climb: ["project", "text"].includes(kindOf(to)) && l.width > 160 * this.size,
      emerge: hides,
      feint: hides,
      drop: level(to) - view.y < view.h * (small ? 0.3 : 0.5), // not all the way down the window
      bound: true,
    };
    const way = fresh(world, can, this.other.waits?.way);
    arrived(world, way);
    if (way === "peek") peek(this, to, this.other.x > tree!.x ? -1 : 1);
    else if (way === "climb") scramble(this, to);
    else if (way === "drop" || way === "bound") drop(this, to, way === "bound");
    else {
      emerge(this, to);
      this.feint = way === "feint";
    }
  }

  /** Out of the water, whose surface is at `surface`, onto her ledge just above it: paws on the edge, a lot of kicking, and over. */
  haulOut(surface: number, then?: () => void) {
    if (!this.perch) return;
    scramble(this, this.perch, then, surface + 40 * this.size);
    this.wade = surface;
  }

  /** What she is aiming at. She made up her mind when she drew back. */
  aim: { x: number; y: number; far?: boolean } = { x: 30, y: -40 };

  punch = 0;
  starX = 0;
  /** How long she can wait for the next picture, in milliseconds. */
  get beat() {
    if (!this.visible) return 30;
    if (this.mode !== "ground" || this.act === "run" || this.act === "spin" || this.glide)
      return 7.6;
    return this.goal !== undefined ||
      this.sink > 0 ||
      this.petting > 0 ||
      abs(this.squash) > 0.004 ||
      this.since < 1.4 ||
      brisk.has(this.act)
      ? 15
      : 30;
  }
  tick = 0;
  /** Her paws close on him exactly where he is. From there on he goes where they go. */
  seize(x: number, y: number, a: number) {
    const p = this.cat.pose,
      d = this.cat.facing;
    p.pX = ((x - this.x) * d) / this.size;
    p.pY = (y - this.y) / this.size;
    p.pA = a * d;
    this.pace2.pX = this.pace2.pY = this.pace2.pA = 0;
  }
  /** Where he is in the document while she has him. */
  get hands() {
    const p = this.cat.pose,
      d = this.cat.facing,
      s = this.size;
    const [x, y] = p.lie > 0.02 ? this.cat.grip : [p.pX * d, p.pY];
    return { x: this.x + x * s, y: this.y + y * s, a: p.pA * d };
  }
  /** It was there the whole time. It moves. It must be caught. */
  tailPlay() {
    this.pulls = 0;
    this.do("tail", 5.6, () => {
      this.do("front", 2.6);
      this.emote("what");
    });
  }
}
