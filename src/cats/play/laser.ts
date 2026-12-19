/** Manuka missed the fly. Her eyes start to glow. */
import type { Household } from "../household";
import type { Resident } from "../resident";
import { calm } from "../device";
import { view } from "../../lib/view";
import { CHARGE, crook, full, glyphs, hitGlyph, reshape, topple } from "./letters";
import { between, clamp, ease, mix } from "../motion";
import { fright } from "../moves/zoom";
import { footing } from "../mind/decide";
import { kindOf, spot } from "../ledges";

const { random, max, min, abs, sign } = Math;

/** Something a laser can knock over, where it is in the document. */
export type Target = {
  l: number;
  t: number;
  r: number;
  b: number;
  hit: (d: number) => void;
  done?: boolean;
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
  home.calmFor(30);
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
    a0: 0,
    a1: 0,
    beat: -1,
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

/** Where the beam comes out. Roughly between her eyes, a little forward. */
export function eyesOf(c: Resident) {
  const p = c.cat.pose,
    s = c.size,
    d = c.cat.facing;
  return { x: c.x + (p.headX + 7) * d * s, y: c.y + (p.headY + 3) * s };
}

export function zapping(home: Household, dt: number) {
  const z = home.zap;
  if (!z) return;
  const { c } = z,
    f = home.fly,
    s = c.size,
    o = eyesOf(c),
    m = c.other;
  if (c.act !== "laser" || c.mode !== "ground") return unzap(home, false); // somebody picked her up. lucky fly
  if (!(z.firing && home.impact.running)) z.t += dt;
  const t = z.t; // time stops for the impact frames
  if (t < CHARGE) {
    // charging
    z.glare = ease(t / CHARGE);
    c.watch = { x: f.x, y: f.y, t: 0.3 };
    if ((z.tick -= dt) < 0) {
      z.tick = 0.09;
      home.fx.charge(o.x, o.y, s);
    }
    if (m.visible && t > 0.3 && m.watch) m.watch = { x: c.x, y: c.y - 60 * m.size, t: 0.4 };
    return;
  }
  if (!z.firing) {
    // and there it goes
    z.firing = true;
    z.glare = 1;
    const aim = Math.atan2(f.y - o.y, f.x - o.x),
      side = random() < 0.5 ? 1 : -1;
    z.a0 = aim - side * 0.035;
    z.a1 = aim + side * 0.015; // a small sweep: the scar is as wide as the sweep, far away
    z.beam = home.fx.beam(o.x, o.y, s);
    z.things = targets(home, c);
    home.slam(c, 150);
    c.dent(-9);
    c.yell = 0.4;
    z.scar = home.fx.scar(beamLength(o.x, o.y, Math.cos(aim), Math.sin(aim)) + 260, s);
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
  }
  const u = t - CHARGE,
    k = clamp(u / 0.75, 0, 1),
    a = mix(z.a0, z.a1, ease(k)),
    power = u < 0.06 ? u / 0.06 : u < 0.8 ? 1 : max(0, 1 - (u - 0.8) / 0.22),
    dx = Math.cos(a),
    dy = Math.sin(a),
    L = beamLength(o.x, o.y, dx, dy),
    pad = 13 * s * power + 6;
  z.beam!.aim(o.x, o.y, a, L, max(0.03, power), dt);
  c.watch = { x: o.x + dx * 300, y: o.y + dy * 300, t: 0.3 };
  if (m.aghast > 0) m.watch = { x: o.x + dx * min(L, 400), y: o.y + dy * min(L, 400), t: 0.3 };
  if (power > 0.4) {
    z.scar?.cut(o.x, o.y, a);
    const off = (x: number, y: number) => {
        const u = (x - o.x) * dx + (y - o.y) * dy;
        return u < 0 || u > L ? 1e9 : abs((x - o.x) * dy - (y - o.y) * dx);
      },
      d = sign(dx) || c.cat.facing,
      once = (key: object, then: () => void) => {
        if (!z.hit.has(key)) {
          z.hit.add(key);
          then();
        }
      };
    if (!z.boomed && (off(f.x, f.y) < pad + 12 || k > 0.85)) {
      z.boomed = true;
      home.fx.boom(f.x, f.y, s);
      f.vanish();
    } // gone
    for (const q of z.things)
      if (!q.done && crosses(q, o.x, o.y, dx, dy, L, pad)) {
        q.done = true;
        q.hit(d);
      }
    const toy = home.toy;
    if (toy.visible && off(toy.x, toy.y - 14) < pad + 24 * s)
      once(toy, () => {
        toy.thrown = false;
        toy.fall(toy.x, toy.y - 10, dx * 900, -520 + dy * 300);
      });
    const star = home.star;
    if (star) {
      const at = star.at();
      if (off(at.x, at.y) < pad + 30 * s) once(star, () => star.hit(d * 2.6));
    }
    if (m.mode === "ground" && off(m.x, m.y - 40 * m.size) < pad + 34 * m.size)
      once(m, () => fright(m, o.x)); // not her. NOT HER
  }
  if (u > 1.1) unzap(home, true);
}

/** Lights off. A little smoke. Did you see that. */
export function unzap(home: Household, done: boolean) {
  const z = home.zap;
  if (!z) return;
  home.zap = undefined;
  z.beam?.remove();
  const { c } = z,
    s = c.size,
    o = eyesOf(c);
  z.scar?.heal();
  if (!done) {
    home.fly.wake();
    return;
  }
  if (!z.boomed) {
    home.fx.boom(home.fly.x, home.fly.y, s);
    home.fly.vanish();
  }
  home.fx.puff(o.x, o.y - 6 * s, s * 0.5, -c.cat.facing);
  setTimeout(() => home.fx.puff(o.x, o.y - 14 * s, s * 0.4), 260);
  c.do("shake", 0.8, () => {
    c.aghast = 1.5;
    c.do("front", 1.5, () => {
      c.emote("what");
      c.do("sit", 1.6, () => c.do("groom", 3.2, () => footing(home, c)));
    });
  }); // ...was that her
}

/** How far a beam goes from here before it leaves the window. */
export function beamLength(x: number, y: number, dx: number, dy: number) {
  let t = 4000;
  const l = view.x - 40,
    r = view.x + view.w + 40,
    top = view.y - 40,
    b = view.y + view.h + 40;
  if (dx > 1e-3) t = min(t, (r - x) / dx);
  else if (dx < -1e-3) t = min(t, (l - x) / dx);
  if (dy > 1e-3) t = min(t, (b - y) / dy);
  else if (dy < -1e-3) t = min(t, (top - y) / dy);
  return max(60, t);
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
    const gs = [...glyphs(home, on)];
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
    for (const g of glyphs(home, on)) {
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
  const word = g.closest<HTMLElement>(".word")!;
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
  const back = () => {
    if (home.restore.get(g) !== back || g.dataset.down !== "gone") return;
    home.restore.delete(g);
    delete g.dataset.down;
    off.cancel();
    g.animate(
      [
        { transform: "translateY(-120px)", opacity: 0 },
        { transform: "translateY(5px)", opacity: 1, offset: 0.6 },
        { transform: "translateY(-3px)", offset: 0.8 },
        { transform: "none" },
      ],
      { duration: 650, easing: "ease-in" },
    );
    reshape(home, word);
  };
  home.restore.set(g, back);
  reshape(home, word);
  setTimeout(back, between(4000, 6000));
}

/** Not knocked over. Gone. A bit of ash. */
export function burn(home: Household, g: HTMLElement, d: number) {
  if (full(g)) return;
  const word = g.closest<HTMLElement>(".word")!,
    r = g.getBoundingClientRect();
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
  const back = () => {
    if (home.restore.get(g) !== back || g.dataset.down !== "gone") return;
    home.restore.delete(g);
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
  home.restore.set(g, back);
  reshape(home, word);
  setTimeout(back, between(6000, 9000));
}
