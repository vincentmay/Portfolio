/** Fishy, the toy fish. */
import type { Resident } from "./resident";
import type { Household } from "./household";
import { drag } from "../lib/drag";
import { startDuel } from "./play/together";
import { between, clamp, toward } from "./motion";
import { view } from "../lib/view";
import { clear, dip, hill, kindOf, ledge } from "./ledges";
import { fetch } from "./play/fishy";
import { lost } from "./play/star";
import { nearestPerch } from "./mind/places";
import { Pencil } from "./rig/pencil";
import { calm } from "./device";
import { fish, FISH } from "./fishy";

const { min, max, abs, sin, hypot, PI } = Math;

/** How deep the drawn earth under a hill is at `x`: from its grass down to its underside. Only hills have earth; he never sinks into it. */
function earth(el: HTMLElement, x: number) {
  if (!hill(el)) return;
  const b = el.parentElement!.getBoundingClientRect(),
    u = (x - view.x - b.left) / (b.width / 2) - 1;
  return b.bottom + view.y + min(110, b.height * 0.11) * max(0, 1 - u * u); // it bulges below its box, most in the middle
}

/** Fishy is a thing, so he is always somewhere: on a ledge, in your hand, in the air or in Marla's mouth. */
export class Toy {
  readonly canvas = document.createElement("canvas");
  readonly handle = document.createElement("div");
  x = 0;
  y = 0;
  vx = 0;
  vy = 0; /** Whose paws he is in, while he is in somebody's. */
  holder?: Resident;
  mode: "away" | "lie" | "held" | "fly" | "mouth" | "lap" = "away";
  perch?: HTMLElement;
  along = 0;
  rested = 0;
  thrown = false;
  /** Still a little above the ground. */ drop = 0;
  angle = 0;
  /** Which way his head points. Whoever last had him in her mouth or her paws decides. */
  facing = 1;
  /** Where he is being shuffled to, and how fast. */ private want?: number;
  private push = 0;
  private va = 0;
  private frame = 1;
  private boil = 0;
  private dpr = 1;
  /** Squeezed short and fat when grabbed (above 0), long and thin when thrown or flattened when he lands (below 0). It wobbles back. */
  private squash = 0;
  private squashV = 0;
  constructor(
    readonly world: Household,
    public size: number,
  ) {
    this.canvas.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;will-change:transform`;
    this.resize(size);
    this.handle.style.cssText = `position:absolute;left:0;top:0;width:44px;height:44px;border-radius:50%;pointer-events:auto;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none`;
    this.handle.title = "Fishy";
    // Not in the tab order: he lives in the cats' layer, which is hidden from assistive technology. The star is the keyboard's toy.
    this.handle.style.zIndex = "3";
    drag(
      this.handle,
      {
        start: () => {
          const from = this.carrier;
          if (from) {
            // you can tug him out of her mouth or her paws. She did not see that coming
            from.cat.carrying = false;
            from.cat.held = undefined;
            from.emote("what");
          }
          this.holder = undefined;
          this.mode = "held";
          this.perch = undefined;
          this.squash = 1;
          for (const c of world.cats) if (!c.asleep) c.perk = 3;
        },
        end: (vx, vy) => {
          this.thrown = true;
          this.squash = -min(0.8, hypot(vx, vy) / 1500);
          this.fall(this.x, this.y, vx, vy);
        },
        tap: () => {
          if (this.carrier) return this.carrier.emote("what"); // hers now. Take him, then
          if (calm.matches) return; // a tap is a toss, and nothing is tossed with reduced motion
          const duel = this.mode === "lie" && startDuel(world);
          if (duel) return;
          this.thrown = true;
          this.squash = 0.8;
          world.fx.pop(this.x, this.y - 12 * this.size, this.size * 0.8);
          for (const c of world.cats) if (!c.asleep) c.perk = 2;
          this.fall(this.x, this.y - 8, between(-160, 160), -860);
        },
      },
      world.options.signal,
    );
  }
  /** A new window: drawn at `size`, and his ledge is `k` times as long as it was. */
  refit(size: number, k: number) {
    this.along *= k;
    if (this.want !== undefined) this.want *= k;
    this.resize(size);
  }
  private resize(size: number) {
    const w = 64 * size,
      dpr = min(2, devicePixelRatio || 1);
    if (size === this.size && dpr === this.dpr && this.canvas.style.width) return;
    this.size = size;
    this.dpr = dpr;
    this.canvas.width = this.canvas.height = Math.round(w * this.dpr);
    Object.assign(this.canvas.style, { width: `${w}px`, height: `${w}px` });
    this.frame = 1;
  }
  get visible() {
    const s = this.y - view.y;
    return (
      this.mode !== "away" && this.mode !== "mouth" && this.mode !== "lap" && s > 30 && s < view.h
    );
  }
  /** Whoever has him in her mouth or her paws, if she is where you can see her. */
  get carrier() {
    const c =
      this.mode === "mouth"
        ? this.world.cats.find((c) => c.cat.carrying)
        : this.mode === "lap"
          ? (this.holder ?? this.world.marla)
          : undefined;
    return c?.visible ? c : undefined;
  }
  get reachable() {
    return this.mode === "lie" || this.mode === "away";
  }
  put(perch: HTMLElement, along: number) {
    const l = ledge(perch),
      on = clamp(along, 14, max(14, l.width - 14));
    this.mode = "lie";
    this.perch = perch;
    this.want = undefined;
    this.push = 0;
    this.along = along; // on a hill that can be past the end of its ledge: he rolls in from there
    this.rested = 0;
    const off = kindOf(perch) === "ground" ? clear(perch, on, this.size) : undefined,
      to = off !== undefined && abs(off - on) > 8 ? off : on; // he rolls out from in front of the sign, and the cats follow
    if (abs(to - along) > 0.5) this.want = to;
  }
  fall(x: number, y: number, vx: number, vy: number) {
    this.mode = "fly";
    this.perch = undefined;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.va = clamp(vx / 120, -9, 9);
    if (calm.matches) this.settle(); // with reduced motion he does not fly
  }
  /** Straight down from where he is to wherever he comes to rest, in no time, even out of sight. If there is nothing below, the nearest ledge in view. */
  private settle() {
    const { x, y } = this,
      end = document.documentElement.scrollHeight;
    this.mode = "fly";
    this.vx = this.vy = this.va = 0;
    for (let i = 0; i < 900 && this.mode === "fly" && this.y < end; i++) this.flight(1 / 60, true);
    if ((this.mode as Toy["mode"]) === "lie") return; // flight() changed it
    const to = nearestPerch(this.world, x, y);
    if (to) this.put(to, x - ledge(to).left);
    else this.mode = "away";
  }
  /** One step through the air. Hills are solid all the way down, so wherever he is in one, he comes up on its grass. */
  private flight(dt: number, far = false) {
    const { world, size } = this,
      before = this.y,
      wide = document.documentElement.clientWidth;
    this.vy = min(this.vy + 2400 * dt, 2000);
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    this.vx *= 0.99;
    this.angle += this.va * dt;
    if (this.x < 24 || this.x > wide - 24) {
      this.vx *= -0.6;
      this.va *= -1;
      this.x = clamp(this.x, 24, wide - 24);
    }
    for (const el of world.perches) {
      if (kindOf(el) === "cue") continue;
      const l = ledge(el),
        y = l.y + dip(el, this.x - l.left),
        deep = earth(el, this.x);
      if (
        this.y < y ||
        (deep === undefined
          ? this.vy <= 0 || before > y + 4 || this.x < l.left || this.x > l.left + l.width
          : this.y > deep)
      )
        continue;
      this.y = y;
      if (this.vy <= 0) break; // thrown up from inside the hill: out he comes
      if (this.vy > 1050 && this.visible) world.fx.puff(this.x, this.y, size * 0.7);
      if (this.vy > 320) {
        if (!calm.matches) this.squash = -min(0.6, this.vy / 2400);
        this.vy *= -0.36;
        this.vx *= 0.7;
        this.va *= 0.5;
      } else {
        this.angle = ((this.angle + PI) % (2 * PI)) - PI;
        this.put(el, this.x - l.left);
        if (this.thrown) {
          this.thrown = false;
          fetch(world);
        }
      }
      break;
    }
    if (!far && this.y > view.y + view.h + 160) {
      this.mode = "away";
      this.thrown = false;
      if (!lost(world)) this.settle(); // nobody goes after him: he is wherever he landed
    }
  }
  update(dt: number) {
    const { world, size } = this;
    this.rested += dt;
    const by =
      this.mode === "mouth"
        ? world.cats.find((c) => c.cat.carrying)
        : this.mode === "lap"
          ? (this.holder ?? world.marla)
          : undefined;
    const way = by && (by.cat.turn < 0 ? -1 : 1); // the way her head is drawn, even halfway through turning round
    if (way && way !== this.facing) {
      this.facing = way;
      this.frame = 1; // so he is the right way round the moment she lets go
    }
    if (this.mode === "lie" && this.perch) {
      const l = ledge(this.perch),
        near = 46 * size,
        low = 14,
        high = max(low, l.width - low),
        taken = world.shunt
          ? []
          : world.cats
              .filter(
                (c) =>
                  c.perch === this.perch &&
                  c.mode === "ground" &&
                  !c.moving &&
                  ![
                    "pick",
                    "bat",
                    "shunt",
                    "crouch",
                    "wiggle",
                    "nudge",
                    "sniff",
                    "front",
                    "circle",
                  ].includes(c.act),
              )
              .map((c) => c.along),
        free = (x: number) => x >= low && x <= high && taken.every((c) => abs(x - c) >= near - 1);
      if (this.want !== undefined ? !free(this.want) : !free(this.along)) {
        // nobody sits on him. he picks one spot and rolls there. if there is none, he stays where he is and puts up with it
        this.want =
          taken
            .flatMap((c) => [c - near - 4, c + near + 4])
            .filter(free)
            .sort((a, b) => abs(a - this.along) - abs(b - this.along))[0] ??
          (this.along < low || this.along > high ? clamp(this.along, low, high) : undefined); // but never off the end of his ledge
      }
      if (calm.matches && this.want !== undefined) this.along = this.want;
      if (this.want !== undefined) {
        const w = 7,
          x = this.along - this.want,
          m = (this.push + w * x) * dt,
          e = Math.exp(-w * dt);
        this.along = this.want + (x + m) * e;
        this.push = (this.push - w * m) * e;
        this.angle += clamp(this.push / (260 * size), -0.5, 0.5) * dt * 9;
        if (abs(x) < 0.5 && abs(this.push) < 4) {
          this.want = undefined;
          this.push = 0;
        }
      } else this.push = 0;
      this.angle = Math.atan2(sin(this.angle), Math.cos(this.angle));
      this.drop += -this.drop * toward(dt, 14);
      this.x = l.left + this.along;
      this.y = l.y + dip(this.perch, this.along) - this.drop;
      if (world.shunt?.c.act !== "shunt") this.angle += -this.angle * toward(dt, 10);
    } else if (this.mode === "held") {
      const k = min(1, dt * 24),
        nx = world.pointer.x + view.x;
      this.angle += (clamp((nx - this.x) / 60, -1, 1) - this.angle) * toward(dt, 12);
      this.x += (nx - this.x) * k;
      this.y += (world.pointer.y + view.y + 10 * size - this.y) * k;
    } else if (this.mode === "fly") this.flight(dt);
    if (this.mode === "lap") {
      const c = this.holder ?? world.marla;
      const h = c.hands;
      this.x = h.x;
      this.y = h.y + 10 * size;
      this.angle = h.a;
      if (!["hug", "kick", "lift", "brood", "patter", "brawl"].includes(c.act)) {
        if (c.mode === "ground" && c.perch && this.y > c.y - 46 * size) {
          const p = c.perch,
            y = this.y;
          this.put(p, h.x - ledge(p).left);
          this.drop = c.y - y;
        } else this.fall(this.x, this.y, c.cat.facing * 60, -60);
      }
    } // whatever happened, he is back, and he is exactly where she let go of him
    if (this.mode === "mouth" && by) {
      const [x, y] = by.cat.held ?? [by.cat.facing * 40, -10];
      this.x = by.x + x * by.size;
      this.y = by.y + y * by.size + 10 * size;
    } // she has him, but he is still there to grab
    const up = this.mode === "held" || this.mode === "fly",
      shown = this.visible || up,
      s = this.y - view.y;
    this.canvas.style.visibility = shown ? "visible" : "hidden";
    this.handle.style.visibility =
      shown || (this.carrier && s > 30 && s < view.h) ? "visible" : "hidden";
    this.handle.style.transform = `translate3d(${this.x - 22}px,${this.y - 32}px,0)`;
    if (!shown) return;
    this.canvas.style.zIndex = up ? "2" : ""; // in your hand or in the air he is in front of the cats
    const rest = this.mode === "held" ? 0.15 : 0;
    if (calm.matches) [this.squash, this.squashV] = [rest, 0];
    this.squashV += (-170 * (this.squash - rest) - 9 * this.squashV) * dt;
    this.squash += this.squashV * dt;
    const q = clamp(this.squash, -0.8, 1) * 0.22,
      w = 64 * size;
    this.canvas.style.transform = `translate3d(${this.x - w / 2}px,${this.y - w / 2 - 10 * size}px,0) rotate(${this.angle}rad) scale(${1 - q},${1 + q})`;
    if ((this.frame += dt * 5) < 1) return;
    this.frame = 0;
    const c = this.canvas.getContext("2d")!,
      k = new Pencil(c, world.theme.paper);
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, 9999, 9999);
    c.setTransform(
      size * this.dpr * this.facing,
      0,
      0,
      size * this.dpr,
      this.canvas.width / 2,
      this.canvas.height / 2,
    );
    c.lineJoin = c.lineCap = "round";
    k.seed(40 + (calm.matches ? 0 : (this.boil = (this.boil + 1) % 3)));
    fish(k, FISH, world.theme, 0, this.mode === "held" ? 1 : 0);
  }
}
