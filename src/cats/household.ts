/**
 * Marla and Manuka on a page, and Fishy.
 *
 * What they do depends on where they are: a branch is for hanging over and for batting at
 * the star, a project is for looking at, warm letters are for biscuits. They do not repeat
 * themselves and they keep changing places. Manuka is the hero of her own film: she sneaks,
 * she swings on things, she lands on one paw and checks that you saw it. Marla wants to be near the pointer and would do
 * anything for Fishy. Manuka also keeps an eye on the call to action.
 *
 * They never fall in or out of the page. While you scroll they are already waiting on the
 * next ledge; if you stop somewhere empty, one of them looks over an edge and climbs up.
 *
 * Cats live in document space. Attributes on the page:
 *   data-perch="4"   a surface to stand on, with an optional offset in pixels
 *   data-kind        branch, project, text or ground. Guessed if it is missing
 *   data-scratch     something upright that is nice to scratch
 *   data-cue="sel"   a spot beside a call to action, and the part of it she taps; data-wait is how long to let people look first
 *   data-for="Marla" her own desk: she likes it, the other one leaves it to her
 *   data-dress       a part of the page where they are at work, and wear their outfits
 *   data-lure="300"  how much more she likes this place than others, as the fish under the jetty
 *   data-walk        she only gets there on foot, never turns up on it out of nowhere or hangs off it
 */
import { Cat } from "./rig/cat";
import { theme, type Theme } from "./rig/look";
import { stage } from "./rig/stage";
import { OX, Resident } from "./resident";
import { Toy } from "./toy";
import { type Actor, Impact } from "./effects/impact";
import { Fly, Fx, type Mark } from "./effects/fx";
import { catScale, look, view } from "../lib/view";
import type { Star } from "../hill/star";
import { between, clamp } from "../lib/maths";
import { calm } from "../lib/device";
import { decide, direct, settle, startle } from "./mind";
import { inkOf } from "./page/ink";
import { inView, kindOf, ledge, ledges, remeasure } from "./page/ledges";
import { admire } from "./play/star";
import { peek, place } from "./moves/travel";
import { drawResident } from "./moves/draw";
import { shunting } from "./play/fishy";
import { lifting, swaying, teetering } from "./play/letters";
import { tagging, teasing } from "./play/chase";
import { buzz, disturb, hunting } from "./play/fly";
import { type Target, zapping } from "./play/laser";
import type { Act } from "./acts";

const { hypot, max, abs, min, sign, random } = Math;

export type Options = {
  /** Everything they add goes in here and disappears with `signal`. */ host: HTMLElement;
  signal: AbortSignal;
  size?: number;
  theme?: Partial<Theme>;
  /** Where in the document cats need a light edge. */ halo?: (y: number) => boolean;
  /** The drawn landscape, and the tree in it that one can hide behind. */ scenery?: {
    canvas: HTMLCanvasElement;
    trunk: HTMLElement;
  };
};

/**
 * Paints both of them, a little at a time, before anybody sees them. False if they are not wanted any
 * more, or if this browser has no WebGL 2 to draw them with: then it is a page without cats.
 */
export async function ready(signal: AbortSignal) {
  if (!(await stage().works())) return false;
  for (const coat of ["calico", "tabby"] as const) await new Cat(coat).prepare(false, signal);
  return !signal.aborted;
}

export class Household {
  readonly theme: Theme;
  readonly marla: Resident;
  readonly manuka: Resident;
  readonly cats: Resident[];
  readonly toy: Toy;
  readonly impact: Impact;
  readonly layer = document.createElement("div");
  readonly perches: HTMLElement[];
  /** Parts of the page where they are at work, and dress for it (`data-dress`). */
  readonly office: HTMLElement[];
  readonly fx: Fx;
  readonly fly: Fly;
  /** When the last one turned up, and the last two ways they did it, so the next one does it differently. */
  appeared = { at: 0, kinds: [] as string[] };
  mouse = false;
  readonly restore = new WeakMap<HTMLElement, () => void>();
  pointer = { x: view.w / 2, y: view.h / 2 };
  /** Seconds since the pointer moved, since anything happened, and since the page was scrolled, and in which direction. */
  still = 99;
  idle = 0;
  scrolled = 99;
  heading = 1;
  /** The star on its thread, if this page has one within reach. */
  star?: Star;
  /** For dev/board.html: how fast time runs, and somebody else who decides what comes next. */
  rate = 1;
  debug?: { rest(cat: Resident): void };
  /** Called whenever a cat starts doing something else. */
  changed?: (cat: Resident) => void;
  speed = 0;
  wary = 0;
  together = between(22, 30);
  spark = between(9, 14);
  waited = new Map<HTMLElement, number>();
  wanted = false;
  last = "";

  constructor(readonly options: Options) {
    this.theme = { ...theme, ...options.theme };
    this.layer.setAttribute("aria-hidden", "true");
    this.layer.className = "cats"; // hidden while the page changes, so no cat is caught in two places
    this.layer.style.cssText =
      "position:absolute;inset:0;overflow:clip;pointer-events:none;z-index:40";
    options.host.append(this.layer);
    this.perches = [...options.host.querySelectorAll<HTMLElement>("[data-perch]")];
    this.office = [...options.host.querySelectorAll<HTMLElement>("[data-dress]")];
    const size = this.scale;
    this.marla = new Resident(this, "Marla", "tabby", size);
    this.manuka = new Resident(this, "Manuka", "calico", size);
    this.cats = [this.marla, this.manuka];
    this.toy = new Toy(this, size);
    this.impact = new Impact(options.host, this.theme);
    const { signal } = options;
    for (const c of [this.toy, ...this.cats]) this.layer.append(c.canvas, c.handle);
    this.fx = new Fx(this.layer, this.theme, () => calm.matches);
    this.fly = new Fly(this.layer, this.theme, signal, () => (this.impact.running ? 0 : this.rate));
    let moved = 0,
      top = view.y;
    for (const type of ["pointermove", "pointerdown"] as const)
      addEventListener(
        type,
        (e) => {
          this.speed =
            hypot(e.clientX - this.pointer.x, e.clientY - this.pointer.y) /
            max(1, e.timeStamp - moved);
          moved = e.timeStamp;
          this.pointer.x = e.clientX;
          this.pointer.y = e.clientY;
          this.still = this.idle = 0;
          this.mouse = e.pointerType === "mouse";
          if (this.mouse) startle(this);
        },
        { passive: true, signal },
      );
    addEventListener(
      "scroll",
      () => {
        look();
        this.idle = this.scrolled = 0;
        if (abs(view.y - top) > 3) {
          this.heading = view.y > top ? 1 : -1;
          top = view.y;
        }
      },
      { passive: true, signal },
    );
    addEventListener(
      "keydown",
      () => {
        this.idle = 0;
      },
      { signal },
    );
    addEventListener(
      "resize",
      () => this.refit(),
      { signal },
    );
    for (const el of this.perches) {
      if (kindOf(el) === "project")
        el.addEventListener(
          "pointerenter",
          () => {
            const c = this.cats.find((q) => q.perch === el && !q.busy && q.act !== "peer");
            if (c && c.energy < 0.6) admire(c);
          },
          { signal },
        );
      if (!el.dataset.cue) continue;
      this.waited.set(el, 0);
      const part = document.querySelector(el.dataset.cue)!;
      (part.closest("a, button") ?? part).addEventListener(
        "click",
        () => {
          // finally
          this.waited.set(el, -90);
          const m = this.manuka;
          if (!m.visible || m.mode !== "ground") return;
          this.slam(m, 170);
          m.do("front", 3);
          m.perk = 3;
          m.emote("heart");
        },
        { signal },
      );
    }
  }
  /** Manuka is already there when you arrive. Marla turns up a moment later, with Fishy. */
  start(marla: HTMLElement | null, manuka: HTMLElement | null, delay = 0) {
    if (marla) this.toy.put(marla, ledge(marla).width * (view.w < 700 ? 0.2 : 0.3));
    // what they wear to work is ready before they get there
    if (this.office.length)
      void (async () => {
        for (const { cat } of this.cats) await cat.prepare(true, this.options.signal);
      })();
    this.layer.animate([{ opacity: 0 }, { opacity: 1 }], 250);
    const begun = performance.now();
    let last = begun,
      met = false;
    if (manuka && !calm.matches && inView(manuka)) {
      place(this.manuka, manuka);
      settle(this.manuka);
    }
    let gear = 30;
    /** Reading the letters takes a moment, so it is one at a time, before anybody needs them. */
    const unread = [...this.options.host.querySelectorAll<HTMLElement>(".glyph")].reverse();
    const loop = (now: number) => {
      if (this.options.signal.aborted) return;
      requestAnimationFrame(loop);
      const beat = this.impact.running ? 7.6 : this.beat;
      if (now - last < beat) return;
      if (beat < gear) last = max(last, now - 17);
      gear = beat;
      /* no leap starts with a jolt */ const dt = clamp((now - last) / 1000, 0, 0.05) * this.rate;
      if (dt <= 0) return this.fly.update(0); // the fly stops with everybody else
      last = now;
      if (this.impact.running) {
        this.fly.update(0);
        return this.impact.update(dt);
      } // time stands still
      this.still += dt;
      this.idle += dt;
      this.scrolled += dt;
      this.wary -= dt;
      this.star?.update(dt);
      const g = unread.pop();
      if (g) inkOf(g);
      if (!met && (calm.matches || now - begun > delay)) {
        met = true;
        if (marla && !calm.matches && inView(marla)) peek(this.marla, marla, -1);
      }
      for (const c of this.cats) {
        if (!met && c === this.marla) continue;
        c.update(dt);
        // with reduced motion nobody sees her lie down: she is lying there, and that is one picture
        if (calm.matches && c.visible && c.mode === "ground" && c.since < 2.2) {
          c.frame = 1;
          for (let i = 0; i < 60; i++) {
            c.blink = 9; // and not one with her eyes half shut
            c.update(0.04);
          }
        }
        drawResident(c, dt);
      }
      this.toy.update(dt);
      if (!calm.matches) {
        direct(this, dt);
        shunting(this, dt);
        lifting(this, dt);
        tagging(this, dt);
        teasing(this, dt);
        this.fly.update(dt);
        buzz(this, dt);
        hunting(this, dt);
        zapping(this, dt);
        teetering(this, dt);
        swaying(this, dt);
      }
    };
    requestAnimationFrame(loop);
    return this;
  }
  /** How big they are drawn: in step with the hill, which grows with the window. */
  private get scale() {
    return (this.options.size ?? 1) * catScale();
  }
  /**
   * The window changed size, and the page with it. Everybody stays where she was on her ledge,
   * as far along it as before, at the new scale. Whoever was behind the tree stays behind it,
   * where it stands now.
   */
  private refit() {
    look();
    const before = ledges,
      now = performance.now();
    remeasure();
    this.rects = new WeakMap();
    const size = this.scale,
      tree = this.tree(),
      /** How much longer a ledge got. Only what was measured just now says how long it was. */
      stretch = (el?: HTMLElement) => {
        const was = el && before.get(el);
        return el && was?.width && now - was.at < 1000 ? ledge(el).width / was.width : 1;
      };
    for (const c of this.cats) {
      const k = stretch(c.perch),
        grow = size / c.size,
        v = c.veil,
        left = c.x - c.along;
      // behind the tree she keeps her distance from the trunk, not her share of the ledge
      const at =
        v && tree && c.perch
          ? (a: number) => tree.x - ledge(c.perch!).left + (left + a - v.x) * grow
          : (a: number) => a * k;
      c.along = at(c.along);
      if (c.goal !== undefined) c.goal = at(c.goal);
      if (v && tree) c.veil = { ...v, x: tree.x, half: tree.half };
      if (c.flight) {
        c.flight.along *= stretch(c.flight.to);
        c.flight.lift *= grow;
        if (c.flight.low) c.flight.low *= grow;
      }
      c.low *= grow;
      c.resize(size);
    }
    const k = stretch(this.toy.perch);
    this.toy.refit(size, k);
    if (this.shunt) {
      this.shunt.from *= k;
      this.shunt.step *= k;
    }
  }
  /** Milliseconds between two looks. Whatever crosses the page gets every picture the screen can show up to 120 a second, a paw gets 60, and a sleeping cat 30. */
  private get beat() {
    const ms = min(...this.cats.map((c) => c.beat));
    if (
      ms < 10 ||
      this.hunt ||
      this.zap ||
      this.toy.mode === "fly" ||
      this.toy.mode === "held" ||
      this.star?.held
    )
      return 7.6;
    return min(ms, this.teeter || (this.star && !this.star.quiet) ? 15 : 30);
  }
  /** The trunk, if it is in view. */
  tree() {
    const r = this.options.scenery?.trunk.getBoundingClientRect();
    return r && r.width && r.bottom > 160 && r.bottom < view.h + 10
      ? { x: r.left + view.x + r.width / 2, y: r.bottom + view.y, half: r.width / 2 }
      : undefined;
  }
  leave() {
    this.layer.remove();
    this.impact.remove();
  }
  /** Impact frames around something. Small, short, and not often: there is a page to read. */
  slam(at: Resident | Toy, reach = 130) {
    if (calm.matches) return;
    disturb(this, at.x, at.y, reach > 180);
    const s = (at as Resident).size,
      x = at.x - view.x,
      y = at.y - view.y - (at instanceof Toy ? 8 : 46) * s,
      cast: Actor[] = this.cats
        .filter((c) => c.visible && (c === at || hypot(c.x - at.x, c.y - at.y) < reach * 0.9))
        .map((c) => ({
          canvas: c.canvas,
          x: c.x - view.x,
          y: c.y - view.y - 46 * s,
          left: c.x - OX * s - view.x,
          top: c.y - c.oy * s - view.y,
        }));
    if (at instanceof Toy)
      cast.push({ canvas: at.canvas, x, y, left: x - 32 * s, top: y - 32 * s });
    this.impact.hit(x, y, cast, reach * s);
  }

  // ---------------------------------------------------------------- showing the way
  rects = new WeakMap<HTMLElement, { at: number; r: DOMRect; y: number }>();
  cue?: HTMLElement;
  dangled = false;
  lured = 0;
  asked = 0;
  /** Most of the time they are cats on a hill. Something big happens, and then nothing does for a while. */
  calmFor(seconds: number) {
    this.spark = max(this.spark, seconds);
    this.together = max(this.together, seconds * 0.8);
  }

  // ---------------------------------------------------------------- Fishy
  lastDuel = -1e9;
  /** Fishy on his way to the edge: by whom, which way, from where, and how far with every push. */
  shunt?: {
    c: Resident;
    d: number;
    from: number;
    step: number;
    beat(t: number): { u: number; last: boolean; moved: number; look: number };
  };
  /** Manuka purrs. Whatever is near her joins in. */
  rumble(c: Resident) {
    if (calm.matches || !c.perch) return;
    const { toy, marla: m } = this,
      s = c.size;
    this.fx.rumble(c.x, c.y - 9 * s, s);
    if (
      toy.mode === "lie" &&
      toy.drop < 0.3 &&
      toy.perch === c.perch &&
      abs(toy.x - c.x) < 210 * s
    ) {
      const d = sign(toy.x - c.x) || 1;
      toy.drop = between(1, 3) * s;
      toy.angle += d * 0.05;
    }
    for (const g of c.perch.querySelectorAll<HTMLElement>(".glyph")) {
      const r = g.getBoundingClientRect();
      if (abs(r.left + r.width / 2 + view.x - c.x) < 170 * s)
        g.animate(
          [
            { translate: "0 0" },
            { translate: `${between(-0.8, 0.8)}px ${between(-0.7, 0)}px` },
            { translate: "0 0" },
          ],
          { duration: 120, iterations: 2 },
        );
    }
    if (
      c === this.manuka &&
      m.irked < -9 &&
      m.mode === "ground" &&
      m.visible &&
      !m.busy &&
      !m.asleep &&
      !m.moving &&
      abs(m.x - c.x) < 720 * s
    ) {
      m.face(c.x - m.x);
      m.irked = 3.2;
      m.do("sit", 3.4);
    } // really?
  }
  /** She is happy. One of them you can hear. */
  content(c: Resident, seconds: number) {
    c.fond = seconds;
    c.do(random() < 0.5 ? "loaf" : "front", seconds, () => decide(this, c));
  }
  /** A shooting star. Everybody looks up, and then it is gone. */
  shooting(x: number, y: number, tx: number, ty: number) {
    if (calm.matches) return;
    this.fx.streak(x, y, tx, ty);
    for (const c of this.cats)
      if (c.visible && !c.asleep && !this.hunt && !this.zap && !c.low) {
        c.watch = { x, y, t: 1.2 };
        c.struck = 1.9;
        if (!c.busy)
          c.do("sit", 2.4, () => {
            // did you see that? and one of them is sure she could have had it
            c.watch = c.other.visible ? { x: c.other.x, y: c.other.y - 50 * c.size, t: 1.5 } : undefined;
            if (c.marla) (c.emote("heart"), c.do("front", 2.6));
            else (c.face(tx - c.x), c.do("stargaze", 5.2));
          });
        setTimeout(() => {
          if (c.watch) c.watch = { x: tx, y: ty, t: 1.6 };
        }, 260);
      }
  }
  /** Whose tail it is, and who has seen it. */
  tease?: { m: Resident; n: Resident; next: number; n0: number };

  /** Who runs, who runs after her, and for how much longer. */
  tag?: { a: Resident; b: Resident; t: number; laps: number; back: boolean; /** She is jumping over the other one, and then on to there. */ over?: number };

  // ---------------------------------------------------------------- letters, and other things that fall over
  readonly letters = new WeakMap<HTMLElement, HTMLElement[]>();
  shock = new WeakMap<HTMLElement, { e: number; at: number }>();
  /** When somebody first landed on a word, and when a letter of it last went over. */
  met = new WeakMap<HTMLElement, number>();
  fell = new WeakMap<HTMLElement, number>();
  readonly falls = new WeakMap<HTMLElement, Animation>();
  /** The letter that is being helped along: how far it is over, by whom, and while she does what. */
  teeter?: { g: HTMLElement; c: Resident; d: number; a: number; act: Act; k: number };

  // ---------------------------------------------------------------- the fly
  flyIn = between(12, 20);
  flyBeat = 0;
  readonly marks = new Map<Resident, Mark>();

  // ---------------------------------------------------------------- the hunt
  hunt?: {
    c: Resident;
    t: number;
    last: number;
    prey: "fly" | "hand";
    aim: number;
    to?: number;
    run: number;
    going: boolean;
    tries: number;
    hops: number;
    pin?: boolean;
  };
  hunted = 3;
  lured2 = 0;
  caught?: { c: Resident; how: "eat" | "clap"; t: number };
  /** Seconds until the fly is given up for lost, if whoever has it gets called away in the middle of it. */
  lostFor = 0;
  // ---------------------------------------------------------------- the eyes
  /** A laser, once in a while, when the fly got away once too often. `cats.fireLaser(home, cat)` in the dev console. */
  zap?: {
    c: Resident;
    t: number;
    glare: number;
    firing: boolean;
    /** How much of it is coming out, 0 to 1. */
    power: number;
    beams?: ReturnType<Fx["beams"]>;
    tick: number;
    boomed: boolean;
    hit: Set<object>;
    things: Target[];
  };
  zapped = 0;
  /** Signs and posts standing about, that a cat in a hurry takes with her. */
  signs?: HTMLElement[];
  /** A letter on its way back up: whose back it is on, how far over it still is, and how hard that is. */
  lift?: {
    c: Resident;
    g: HTMLElement;
    d: number;
    a: number;
    px: number;
    base: number;
    h: number;
    strain: number;
    under: number;
    step: number;
    was: number;
    /** How far it lay over, and how steep her back is against it. */
    rest: number;
    lean: number;
  };

  // ---------------------------------------------------------------- games with Fishy
  bag: string[] = [];
}
