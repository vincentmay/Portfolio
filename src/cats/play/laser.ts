/** Manuka missed the fly. Her eyes start to glow. */
import type { Household } from "../household";
import type { Fx } from "../effects/fx";
import type { Resident } from "../resident";
import { calm } from "../../lib/device";
import { view } from "../../lib/view";
import { crook, full, glyphs, hitGlyph, reshape, restore, topple } from "./letters";
import { between, ease } from "../../lib/maths";
import { fright } from "../moves/zoom";
import { footing } from "../mind";
import { kindOf, ledge, spot } from "../page/ledges";
import { clawMarks } from "./star";

const { random, max, min, abs, sign, sin, hypot } = Math;

/** Something a laser can knock over, where it is in the document. */
export type Target = {
  l: number;
  t: number;
  r: number;
  b: number;
  hit: (d: number) => void;
  done?: boolean;
};

/** A laser, once in a while, when the fly got away once too often. `cats.fireLaser(home, cat)` in the dev console. */
export type Zap = {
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

/** She missed. She stands very still. Something starts to glow. */
export function fireLaser(home: Household, c: Resident): boolean {
  const f = home.fly;
  if (home.zap || !f.alive || calm.matches || c.mode !== "ground" || !c.perch || !c.visible)
    return false;
  const wx = f.x - view.x,
    wy = f.y - view.y;
  if (wx < 30 || wx > view.w - 30 || wy < 90 || wy > view.h - 30) return false;
  f.stun();
  home.hunt = undefined;
  home.hunted = 30;
  home.zapped = performance.now() + 150000;
  home.plans.calmFor(30);
  c.goal = c.errand = c.target = undefined;
  c.zoomies = 0;
  c.chatter = 0;
  c.face(f.x - c.x);
  c.watch = { x: f.x, y: f.y, t: 3 };
  home.zap = {
    c,
    t: 0,
    glare: 0,
    firing: false,
    power: 0,
    tick: 0,
    boomed: false,
    hit: new Set(),
    things: [],
  };
  c.do("laser", 1e9);
  const m = c.other;
  if (m.visible && m.mode === "ground" && !m.asleep) {
    m.watch = { x: c.x, y: c.y - 60 * m.size, t: 1.4 };
    m.perk = 1.4;
  } // huh?
  return true;
}

/** Seconds until it goes off, and how long it burns. */
const CHARGE = 0.8,
  BURN = 0.9;

/** Where her eyes are, in the document. */
function eyesOf(c: Resident): [number, number][] {
  const { eyes, facing } = c.cat;
  return (eyes.length ? eyes : [[facing * 30, -70]]).map(([x, y]) => [c.x + x * c.size, c.y + y * c.size]);
}

export function zapping(home: Household, dt: number) {
  const z = home.zap;
  if (!z) return;
  const { c } = z,
    f = home.fly,
    s = c.size,
    d = c.cat.facing,
    eyes = eyesOf(c),
    [ox, oy] = eyes[0],
    m = c.other;
  if (c.act !== "laser" || c.mode !== "ground") return unzap(home, false); // somebody picked her up. lucky fly
  c.watch = { x: f.x, y: f.y, t: 0.3 };
  if (z.firing && home.impact.running) return; // time stops for the impact frames
  const t = (z.t += dt);
  if (t < CHARGE) {
    // charging
    z.glare = ease((t - 0.15) / (CHARGE - 0.15));
    if ((z.tick -= dt) < 0 && t > 0.15) {
      z.tick = 0.09;
      home.fx.charge(ox, oy, s);
    }
    if (m.visible && t > 0.3 && m.watch) m.watch = { x: c.x, y: c.y - 60 * m.size, t: 0.4 };
    return;
  }
  if (!z.firing) {
    // and there it goes
    z.firing = true;
    z.glare = 1;
    z.beams = home.fx.beams(s);
    z.things = targets(home, c);
    home.slam(c, 150);
    c.dent(-9);
    c.yell = 0.4;
    if (m.visible && m.mode !== "away") {
      m.aghast = 3;
      m.dent(-7);
      m.emote("wow");
      if (!m.busy) m.do("front", 4.6);
      setTimeout(() => {
        if (m.aghast > -0.6 && m.mode === "ground") {
          m.emote("what");
          m.watch = { x: c.x, y: c.y - 60 * s, t: 1.5 };
          m.perk = 2;
        }
      }, 3100);
    } // what. just. happened
    return;
  }
  const u = t - CHARGE,
    end = u - BURN;
  // it comes all at once, and goes with a splutter
  z.power = min(1, u / 0.05) * (end < 0 ? 1 : max(0, 1 - end / 0.3) * (sin(end * 70) > 0 ? 1 : 0.35));
  z.glare = max(z.power, 1 - max(0, end) / 0.4);
  if (end < 0.3) z.beams!.aim(eyes, f, z.power, dt);
  else if (z.beams) {
    // out. a little smoke, and she does not move
    z.beams.remove();
    z.beams = undefined;
    for (const [i, [x, y]] of eyes.entries()) for (const wait of [0, 620]) home.fx.wisp(x, y - 5 * s, s, wait + i * 180);
  }
  const dx = f.x - ox,
    dy = f.y - oy,
    L = hypot(dx, dy) || 1,
    pad = 13 * s;
  if (z.power > 0.4) {
    // it pushes back
    const edge = 26 * s,
      to = c.along - d * 30 * s * dt;
    if (to > edge && to < ledge(c.perch!).width - edge) c.along = to;
    if ((z.tick -= dt) < 0) {
      z.tick = 0.16;
      home.fx.puff(c.x - d * 20 * s, c.y, s * 0.5, d);
    }
    const near = (x: number, y: number, far: number) => {
        const v = ((x - ox) * dx + (y - oy) * dy) / L;
        return v > 0 && v < L && abs((x - ox) * dy - (y - oy) * dx) / L < pad + far * s;
      },
      once = (key: object, then: () => void) => {
        if (z.hit.has(key)) return;
        z.hit.add(key);
        then();
      };
    if (!z.boomed && u > BURN * 0.55) finish(home); // gone
    for (const q of z.things)
      if (!q.done && crosses(q, ox, oy, dx / L, dy / L, L, pad)) {
        q.done = true;
        q.hit(sign(dx) || d);
      }
    const { toy, star } = home;
    if (toy.visible && near(toy.x, toy.y - 14, 24))
      once(toy, () => {
        toy.thrown = false;
        toy.fall(toy.x, toy.y - 10, (dx / L) * 900, -520 + (dy / L) * 300);
      });
    if (star) {
      const at = star.at();
      if (near(at.x, at.y, 30)) once(star, () => star.hit(d * 2.6));
    }
    if (m.mode === "ground" && near(m.x, m.y - 40 * m.size, 34)) once(m, () => fright(m, ox)); // not her. NOT HER
  }
  if (end > 1.15) unzap(home, true);
}

/** That was the fly. */
function finish(home: Household) {
  const { fly: f, zap: z } = home;
  z!.boomed = true;
  home.fx.boom(f.x, f.y, z!.c.size);
  home.fx.ash(f.x, f.y, 16, 10, z!.c.cat.facing);
  f.vanish();
}

/** Lights off. Did you see that. */
export function unzap(home: Household, done: boolean) {
  const z = home.zap;
  if (!z) return;
  home.zap = undefined;
  z.beams?.remove();
  const { c } = z;
  if (!done) {
    if (!z.boomed) home.fly.wake();
    return;
  }
  c.do("shake", 0.8, () => {
    c.aghast = 1.5;
    c.do("front", 1.5, () => {
      c.emote("what");
      c.do("sit", 1.6, () => c.do("groom", 3.2, () => footing(home, c)));
    });
  }); // ...was that her
}

/** Whether a beam crosses a box, padded by its width. */
export function crosses(
  q: Target,
  ox: number,
  oy: number,
  dx: number,
  dy: number,
  len: number,
  pad: number,
) {
  let t0 = 0,
    t1 = len;
  for (const [o, d, lo, hi] of [
    [ox, dx, q.l - pad, q.r + pad],
    [oy, dy, q.t - pad, q.b + pad],
  ]) {
    if (abs(d) < 1e-6) {
      if (o < lo || o > hi) return false;
      continue;
    }
    let a = (lo - o) / d,
      b = (hi - o) / d;
    if (a > b) [a, b] = [b, a];
    t0 = max(t0, a);
    t1 = min(t1, b);
    if (t0 > t1) return false;
  }
  return true;
}

/** Everything in the window that a beam could take with it, measured once. */
export function targets(home: Household, c: Resident): Target[] {
  const out: Target[] = [],
    add = (el: Element, hit: (d: number) => void) => {
      const r = el.getBoundingClientRect();
      if (r.bottom < 0 || r.top > view.h || !r.width) return;
      out.push({
        l: r.left + view.x,
        t: r.top + view.y,
        r: r.right + view.x,
        b: r.bottom + view.y,
        hit,
      });
    };
  for (const g of home.options.host.querySelectorAll<HTMLElement>(".glyph"))
    if (!g.dataset.down && g.closest(".word") !== c.perch)
      add(g, (d) => {
        if (g.dataset.down) return;
        burn(home, g, d);
      });
  for (const el of signposts(home)) if (!el.dataset.down) add(el, (d) => topple(el, d));
  // a tree does not fall over. it has a mark now, and it smokes
  for (const el of document.querySelectorAll("[data-scratch]"))
    add(el, () => {
      const [ox, oy] = eyesOf(c)[0],
        { x: fx, y: fy } = home.fly,
        r = el.getBoundingClientRect(),
        x = r.left + view.x + r.width / 2,
        y = oy + ((fy - oy) / (fx - ox || 1)) * (x - ox);
      clawMarks(home, x, y, Math.atan2(fy - oy, fx - ox), c.size * 0.9);
      for (const wait of [0, 260, 700]) home.fx.wisp(x + between(-7, 7), y, c.size, wait);
    });
  for (const el of home.perches)
    if (kindOf(el) === "project" && el !== c.perch) add(el, (d) => crook(home, el, d));
  return out;
}

/** Everything between where she was and where she is now. */
export function wipe(home: Household, c: Resident, from: number, to: number) {
  const on = c.perch!,
    s = c.size,
    lo = min(from, to) - 16 * s,
    hi = max(from, to) + 16 * s,
    d = sign(to - from) || c.cat.facing;
  if (abs(to - from) < 0.5) return;
  if (kindOf(on) === "text") {
    const gs = [...glyphs(on)];
    let gone = gs.filter((g) => g.dataset.down).length;
    for (const g of gs) {
      if (g.dataset.down || gone > 2) continue; // three letters at most: the word stays readable
      const gx = spot(g).x;
      if (gx > lo && gx < hi) {
        sweepAway(home, g, d);
        gone++;
      }
    }
  }
  if (kindOf(on) === "project" && random() < 0.08) crook(home, on, d);
  const t = home.toy;
  if (t.mode === "lie" && t.perch === on && t.x > lo && t.x < hi) {
    t.thrown = false;
    t.fall(t.x, t.y - 8, d * 760, -480);
    home.fx.pop(t.x, t.y - 14, s * 0.7);
  }
  const o = c.other;
  if (
    o.perch === on &&
    o.mode === "ground" &&
    !o.sink &&
    o.x > lo - 24 * s &&
    o.x < hi + 24 * s &&
    o.act !== "big"
  ) {
    if (o.spook < 0 && !o.low) fright(o, c.x);
    else if (o.act !== "crouch" && !o.moving) {
      o.watch = { x: c.x + d * 500, y: c.y - 60, t: 1 };
      o.struck = 0.8;
      o.do("crouch", 1, () => o.do("sit", 3));
    }
  } // once is a fright. after that she keeps her head down
  for (const el of signposts(home)) {
    if (el.dataset.down) continue;
    const { x, y } = spot(el);
    if (x > lo && x < hi && abs(y - c.y) < 40 * s) topple(el, d);
  }
  const star = home.star;
  if (star) {
    const a = star.at();
    if (a.x > lo && a.x < hi && c.y - a.y > 0 && c.y - a.y < 150 * s && star.speed < 0.5) star.hit(d * 1.6); // once a pass, not every frame
  }
}

/** Zoomies: not as thorough as a hunt, but signs and Fishy still go flying, and the letters jump. */
export function rush(home: Household, c: Resident, from: number) {
  const on = c.perch!,
    s = c.size,
    lo = min(from, c.x) - 14 * s,
    hi = max(from, c.x) + 14 * s,
    d = c.cat.facing;
  if (hi - lo < 1) return;
  for (const el of signposts(home)) {
    if (el.dataset.down) continue;
    const { x, y } = spot(el);
    if (x > lo && x < hi && abs(y - c.y) < 40 * s) {
      topple(el, d);
      home.fx.puff(x, c.y, s, d);
    }
  }
  const t = home.toy;
  if (t.mode === "lie" && t.perch === on && t.x > lo && t.x < hi) {
    t.thrown = false;
    t.fall(t.x, t.y - 8, d * 620, -420);
  }
  if (kindOf(on) === "text")
    for (const g of glyphs(on)) {
      if (g.dataset.down) continue;
      const { x } = spot(g);
      if (x > lo && x < hi) hitGlyph(home, g, 0.7, d);
    }
}

export function signposts(home: Household) {
  return (home.signs ??= [...home.options.host.querySelectorAll<HTMLElement>("#go, #post")]);
}

/** Knocked clean off. It comes back on its own, from above, a little later. */
export function sweepAway(home: Household, g: HTMLElement, d: number) {
  if (full(g)) return;
  g.dataset.down = "gone";
  const off = g.animate(
    [
      { transform: "none", opacity: 1 },
      {
        transform: `translate(${d * between(50, 120)}px,${-between(30, 80)}px) rotate(${d * between(90, 200)}deg)`,
        opacity: 1,
        offset: 0.35,
      },
      {
        transform: `translate(${d * between(120, 260)}px,${between(170, 300)}px) rotate(${d * between(220, 380)}deg)`,
        opacity: 0,
      },
    ],
    { duration: 950, easing: "cubic-bezier(.3,.1,.7,1)", fill: "forwards" },
  );
  dropBack(home, g, off, 4000, 6000);
}

/** Not knocked over. Gone. A bit of ash. */
export function burn(home: Household, g: HTMLElement, d: number) {
  if (full(g)) return;
  const r = g.getBoundingClientRect();
  g.dataset.down = "gone";
  home.fx.ash(r.left + view.x + r.width / 2, r.top + view.y + r.height / 2, r.width, r.height, d);
  const off = g.animate(
    [
      { filter: "none", opacity: 1, transform: "none" },
      {
        filter: "invert(1) sepia(1) saturate(9) hue-rotate(-25deg)",
        opacity: 1,
        transform: "scale(1.04)",
        offset: 0.3,
      },
      { filter: "brightness(0)", opacity: 0.9, transform: "scale(.98)", offset: 0.55 },
      {
        filter: "brightness(0)",
        opacity: 0,
        transform: `translate(${d * 14}px,-16px) scaleY(.7)`,
      },
    ],
    { duration: 620, easing: "ease-in", fill: "forwards" },
  );
  dropBack(home, g, off, 6000, 9000);
}

/** It is gone, for a while between `least` and `most`, and then it drops back into its place. */
function dropBack(home: Household, g: HTMLElement, off: Animation, least: number, most: number) {
  const word = g.closest<HTMLElement>(".word")!;
  const back = () => {
    if (restore.get(g) !== back || g.dataset.down !== "gone") return;
    restore.delete(g);
    delete g.dataset.down;
    off.cancel();
    g.animate(
      [
        { opacity: 0, transform: "translateY(-120px)" },
        { opacity: 1, transform: "translateY(5px)", offset: 0.6 },
        { transform: "translateY(-3px)", offset: 0.8 },
        { transform: "none" },
      ],
      { duration: 650, easing: "ease-in" },
    );
    reshape(home, word);
  };
  restore.set(g, back);
  reshape(home, word);
  setTimeout(back, between(least, most));
}
