/** Fishy, the toy fish. */
import type { Resident } from "./resident";
import type { Household } from "./household";
import { drag } from "../lib/drag";
import { startDuel } from "./play/together";
import { between, clamp, toward } from "./motion";
import { view } from "../lib/view";
import { clear, dip, kindOf, ledge } from "./ledges";
import { fetch } from "./play/fishy";
import { lost } from "./play/star";
import { Pencil } from "./rig/pencil";
import { calm } from "./device";
import { fish, FISH } from "./fishy";

const { min, max, abs, sin, PI } = Math;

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
  constructor(
    readonly world: Household,
    public size: number,
  ) {
    this.canvas.style.cssText = `position:absolute;left:0;top:0;pointer-events:none;will-change:transform`;
    this.resize(size);
    this.handle.style.cssText = `position:absolute;left:0;top:0;width:44px;height:44px;border-radius:50%;pointer-events:auto;cursor:grab;touch-action:none;-webkit-tap-highlight-color:transparent;user-select:none`;
    this.handle.title = "Fishy";
    this.handle.style.zIndex = "1";
    drag(
      this.handle,
      {
        start: () => {
          this.mode = "held";
          this.perch = undefined;
          for (const c of world.cats) if (!c.asleep) c.perk = 3;
        },
        end: (vx, vy) => {
          this.thrown = true;
          this.fall(this.x, this.y, vx, vy);
        },
        tap: () => {
          const duel = this.mode === "lie" && startDuel(world);
          if (duel) return;
          this.thrown = true;
          this.fall(this.x, this.y - 8, between(-120, 120), -520);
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
  get reachable() {
    return this.mode === "lie" || this.mode === "away";
  }
  put(perch: HTMLElement, along: number) {
    const l = ledge(perch);
    this.mode = "lie";
    this.perch = perch;
    this.want = undefined;
    this.push = 0;
    this.along = clamp(along, 14, max(14, l.width - 14));
    this.rested = 0;
    const off = kindOf(perch) === "ground" ? clear(perch, this.along, this.size) : undefined;
    if (off !== undefined && abs(off - this.along) > 8) this.want = off; // he rolls out from in front of the sign, and the cats follow
  }
  fall(x: number, y: number, vx: number, vy: number) {
    this.mode = "fly";
    this.perch = undefined;
    this.x = x;
    this.y = y;
    this.vx = vx;
    this.vy = vy;
    this.va = clamp(vx / 120, -9, 9);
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
        this.want = taken
          .flatMap((c) => [c - near - 4, c + near + 4])
          .filter(free)
          .sort((a, b) => abs(a - this.along) - abs(b - this.along))[0];
      }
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
      this.y = l.y + dip(this.perch, clamp(this.along, 0, l.width)) - this.drop;
      if (world.shunt?.c.act !== "shunt") this.angle += -this.angle * toward(dt, 10);
    } else if (this.mode === "held") {
      const k = min(1, dt * 24),
        nx = world.pointer.x + view.x;
      this.angle += (clamp((nx - this.x) / 60, -1, 1) - this.angle) * toward(dt, 12);
      this.x += (nx - this.x) * k;
      this.y += (world.pointer.y + view.y + 10 * size - this.y) * k;
    } else if (this.mode === "fly") {
      const before = this.y,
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
      if (this.vy > 0)
        for (const el of world.perches) {
          if (kindOf(el) === "cue") continue;
          const l = ledge(el),
            y = l.y + dip(el, this.x - l.left);
          if (before > y + 4 || this.y < y || this.x < l.left || this.x > l.left + l.width)
            continue;
          this.y = y;
          if (this.vy > 1050 && this.visible) world.fx.puff(this.x, this.y, size * 0.7);
          if (this.vy > 320) {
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
      if (this.y > view.y + view.h + 160) {
        this.mode = "away";
        this.thrown = false;
        lost(world);
      }
    }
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
    const shown = this.visible || this.mode === "held" || this.mode === "fly";
    this.canvas.style.visibility = this.handle.style.visibility = shown ? "visible" : "hidden";
    if (!shown) return;
    const w = 64 * size;
    this.canvas.style.transform = `translate3d(${this.x - w / 2}px,${this.y - w / 2 - 10 * size}px,0) rotate(${this.angle}rad)`;
    this.handle.style.transform = `translate3d(${this.x - 22}px,${this.y - 32}px,0)`;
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
    fish(k, FISH, world.theme, 0, this.mode === "held" ? 0.7 : 0);
  }
}
