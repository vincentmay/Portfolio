/** One cat: everything she is, knows and has going on at the moment. What she does with a moment is in `moves/live.ts`, what she decides in `mind.ts`. */
import { Cat, type Emote } from "./rig/cat";
import { type Act, acts, type Mode } from "./acts/facts";
import { type Pose, rest, type Shape } from "./rig/poses";
import type { Household } from "./household";
import type { Coat } from "./rig/look";
import { view } from "../lib/view";
import { drag } from "../lib/drag";
import { handed, release } from "./moves/air";
import { small } from "../lib/device";
import type { Dream } from "./effects/dream";
import { dip, ledge } from "./page/ledges";
import { between } from "../lib/maths";
import { decide } from "./mind";
import { live } from "./moves/live";
import { scramble } from "./moves/travel";

const { sign, min, hypot, sin, max, random, abs } = Math;

type Name = "Marla" | "Manuka";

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
  /**
   * The tree she is behind, and the side she comes out on: nothing of her shows on the other one. 0 is
   * past the trunk, with some of her on either side. `next` is what she has planned after hiding.
   */
  veil?: { x: number; half: number; side: number; out?: boolean; next?: () => void };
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
  dashed = 0;
  purred = 0;
  ghosted = 0;
  fizz = 0;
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
  gone = 0;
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
    this.cat = new Cat(coat);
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
  /** Everything that is true of what she is doing. */
  get facts() {
    return acts[this.act];
  }
  /** She is on ice. */
  get slick() {
    return this.perch?.dataset.slick !== undefined;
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
      this.facts.busy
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
  tempo = 1;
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
    this.energy = max(this.energy, acts[act].thrill ?? 0);
    this.world.wake();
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

  /** One moment of her life. */
  update(dt: number) {
    live(this, dt);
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
  /** Out of the water, whose surface is at `surface`, onto her ledge just above it: paws on the edge, a lot of kicking, and over. */
  haulOut(surface: number, then?: () => void) {
    if (!this.perch) return;
    scramble(this, this.perch, then, surface + 40 * this.size);
    this.wade = surface;
  }

  /** On ice: off she goes, at `speed` pixels a second, and there is nothing she can do about it. */
  slither(speed: number, then?: () => void) {
    this.goal = undefined;
    this.glide = speed;
    this.do("skate", 0.7 + min(0.7, abs(speed) / (300 * this.size)), then);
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
      this.facts.brisk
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
