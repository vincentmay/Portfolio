/** Chasing: each other, zoomies, and a tail that twitches. */
import type { Household } from "../household";
import { between, clamp } from "../../lib/maths";
import type { Resident } from "../resident";
import { view } from "../../lib/view";
import { kindOf, ledge } from "../page/ledges";
import { goTo, leap, race, walk } from "../moves/travel";
import { calm } from "../../lib/device";
import { choosePerch } from "../page/places";
import { signposts } from "./laser";
import { crook, glyphAt, glyphs, hitGlyph, topple } from "./letters";

const { hypot, sin, sign, min, max, abs, random } = Math;

/** Whose tail it is, and who has seen it. */
export type Tease = { m: Resident; n: Resident; next: number; n0: number };

/** Who runs, who runs after her, and for how much longer. */
export type Tag = {
  a: Resident;
  b: Resident;
  t: number;
  laps: number;
  back: boolean;
  /** She is jumping over the other one, and then on to there. */
  over?: number;
};

export function teasing(home: Household, dt: number) {
  const q = home.tease;
  if (!q) return;
  if (q.n.act !== "sit" || q.n.moving || q.m.mode !== "ground") {
    home.tease = undefined;
    return;
  }
  if ((q.next -= dt) < 0) {
    q.next = between(0.36, 0.7);
    q.n.cat.poke((q.n0++ % 2 ? -1 : 1) * between(15, 25));
  }
}

/** What there is to hit, seen from her. */
export function prey(home: Household, c: Resident) {
  const t = c.clock,
    d = c.cat.facing,
    s = c.size,
    at = (x: number, y: number) => ({ x: ((x - c.x) * d) / s, y: (y - c.y) / s, none: false }),
    q = home.tease,
    f = home.fly,
    p = home.pointer;

  if (q?.m === c) return at(q.n.x + q.n.cat.tip[0] * s, q.n.y + q.n.cat.tip[1] * s);
  if (f.alive) return { ...at(f.x, f.y), none: f.from(c.x, c.y - 40 * s) > 170 * s };
  if (home.still < 4 && hypot(p.x + view.x - c.x, p.y + view.y - c.y + 45 * s) < 130 * s)
    return at(p.x + view.x, p.y + view.y);
  return { x: 36 + sin(t * 2.1) * 6, y: -44 + sin(t * 3.3) * 12, none: true };
}

/** And there goes the paw. */
export function swat(home: Household, c: Resident, x: number, y: number, last = true) {
  const q = home.tease,
    f = home.fly;
  if (q?.m === c) {
    const { cat, size } = q.n;
    if (hypot(q.n.x + cat.tip[0] * size - x, q.n.y + cat.tip[1] * size - y) < 46 * size) {
      cat.poke(-between(26, 38));
      q.next = 0.3;
      q.n.irked = 0.7; // ears back. it was not the wind
    }
  } else if (f.alive && f.from(x, y) < 70 * c.size) {
    if (last) return f.dodge(c.x, c.size);
    // a wing's breadth past it, and it is still there
    const o = between(9, 15) * c.size * (random() < 0.5 ? -1 : 1);
    f.lure(x + o, y - abs(o) * 0.7, 0.13, () => f.lure(x, y, 0.5, () => f.dodge(c.x, c.size)));
  }
}

/** Marla after Manuka: from one end to the other, a nose behind her. Then Manuka has had enough, and it goes the other way round. */
export function chase(home: Household) {
  const { marla: m, manuka: n } = home;
  if (
    !n.perch ||
    !m.perch ||
    n.perch !== m.perch ||
    ledge(n.perch).width < 460 * n.size ||
    kindOf(n.perch) === "text"
  )
    return false;
  const s = sign(n.x - m.x) || 1,
    l = ledge(n.perch),
    room = s > 0 ? l.width - n.along : n.along;
  n.face(m.x - n.x);
  n.do("sit", 3);
  m.face(n.x - m.x);
  m.emote("wow");
  m.do("wiggle", 1, () => {
    if (n.mode !== "ground" || n.perch !== m.perch) return m.do("front", 2);
    n.emote("note");
    n.dent(7);
    home.tag = { a: n, b: m, t: 0, laps: 1, back: false };
    walk(
      n,
      room > 200 * n.size
        ? s > 0
          ? l.width - 60 * n.size
          : 60 * n.size
        : s > 0
          ? 60 * n.size
          : l.width - 60 * n.size,
      "run",
    );
    walk(m, n.along - s * 120 * m.size, "run", () => m.do("crouch", 3));
  });
  return true;
}

export function tagging(home: Household, dt: number) {
  const q = home.tag;
  if (!q) return;
  const { a, b } = q,
    s = a.size;
  q.t += dt;
  if (q.over !== undefined) {
    if (a.mode === "air" && b.mode === "ground") return;
    if (a.mode === "ground" && a.perch) race(a, q.over); // down on the other side, and on
    q.over = undefined;
  }
  if (
    a.mode !== "ground" ||
    b.mode !== "ground" ||
    !a.perch ||
    a.perch !== b.perch ||
    (a.act !== "run" && a.act !== "crouch") ||
    (b.act !== "run" && b.act !== "crouch")
  ) {
    home.tag = undefined;
    for (const c of [a, b]) if (c.act === "run" || c.act === "crouch") c.do("sit", 2);
    return;
  }
  const l = ledge(a.perch),
    gap = a.along - b.along,
    d = sign(gap) || 1,
    w = l.width,
    hi = min(w, view.x + view.w - l.left) - 70 * s,
    lo = max(0, view.x - l.left) + 70 * s;
  a.watch = undefined;
  b.watch = { x: a.x, y: a.y - 40 * s, t: 0.2 };
  if (a.goal === undefined || abs(a.goal - a.along) < 30 * s) {
    // the end of the ledge
    if (--q.laps >= 0) race(a, a.along > (lo + hi) / 2 ? lo : hi);
    else if (!q.back) {
      home.tag = undefined;
      a.goal = b.goal = undefined;
      skid(home, a);
      skid(home, b);
      a.face(b.x - a.x);
      b.face(a.x - b.x);
      a.emote("note");
      a.do("bow", 1.5, () =>
        a.do("wiggle", 0.4, () => {
          b.emote("wow");
          home.tag = { a: b, b: a, t: 0, laps: 1, back: true };
          walk(b, b.along > (lo + hi) / 2 ? lo : hi, "run");
          walk(a, b.along, "run", () => a.do("crouch", 3));
        }),
      );
      b.struck = 1.5;
      b.do("crouch", 9);
      return;
    } // now it is her turn to run
    else {
      home.tag = undefined;
      for (const c of [a, b]) {
        c.goal = undefined;
        skid(home, c);
        c.do("crouch", 0.4, () => c.do("flop", between(3.5, 5), () => c.do("groom", 3)));
      }
      return;
    }
  }
  if (a.goal !== undefined && sign(a.goal - a.along) !== d) {
    if (abs(gap) < 290 * s) {
      const land = b.along - d * 150 * s;
      if (b.act !== "crouch") {
        b.goal = undefined;
        skid(home, b);
        b.do("crouch", 3);
      }
      b.face(gap);
      b.struck = 0.2;
      if (abs(gap) < 170 * s && land > lo - 30 * s && land < hi + 30 * s) {
        q.over = a.goal;
        leap(a, a.perch, "crouch", land, true, true, 1.5);
      }
      return;
    }
  } // she has turned round and is coming straight at her. duck, and over she goes, and then after her
  race(b, clamp(a.along - d * 92 * s, lo, hi));
  if (abs(gap) < 120 * s && q.t > 0.8) b.reachy = 0.2;
  if (q.t > 14) q.laps = -1;
}

// ---------------------------------------------------------------- zoomies
/** Out of nowhere, both of them, everywhere, for no reason. It ends the way it always ends. */
export function zoomies(home: Household): boolean {
  const { marla: m, manuka: n } = home;
  if (!m.perch || !n.perch || calm.matches) return false;
  const runner = random() < 0.6 ? n : m,
    chaser = runner.other,
    run = { on: true },
    z = runner.size;
  let legs = 3 + Math.floor(random() * 2);
  for (const c of home.cats) c.zoomies = 12;
  home.fx.puff(runner.x, runner.y, z);
  const calmDown = () => {
    run.on = false;
    for (const c of home.cats) {
      c.zoomies = 0;
      if (c.mode === "ground") c.do("sit", 1.2, () => c.do("groom", between(3, 5)));
    }
  };
  /** The side of the runner with room to run into her and bounce off again, the near one first. */
  const side = () => {
    if (!runner.perch) return 0;
    const near = sign(chaser.x - runner.x) || 1,
      w = ledge(runner.perch).width;
    return [near, -near].find((d) => runner.along + d * 122 * z > 34 * z && runner.along + d * 122 * z < w - 34 * z) ?? 0;
  };
  const finale = () => {
    // she stops. he does not.
    if (!run.on) return;
    run.on = false;
    const s = side();
    if (runner.mode !== "ground" || chaser.mode !== "ground" || !runner.perch || !s) return calmDown();
    runner.face(chaser.x - runner.x);
    runner.do("sit", 8);
    const bonk = () => {
      for (const c of home.cats) c.zoomies = 0;
      if (abs(chaser.x - runner.x) > 150 * z) return calmDown();
      home.slam(chaser, 150);
      home.fx.daze(chaser.x, chaser.y - 96 * z, z);
      runner.dent(5);
      chaser.dent(-8);
      chaser.glide = s * 360 * z;
      runner.emote("what");
      chaser.emote("what");
      chaser.do("flop", 2.6, () => chaser.do("shake", 0.9, () => chaser.do("groom", 4)));
      runner.do("shake", 0.9, () => runner.do("groom", 4.5)); // nothing happened. nobody saw that
    };
    // any nearer and she would only be passing by, and stop in time
    if (!goTo(chaser, runner.x + s * 62 * z, runner.y, true, bonk, runner.perch)) calmDown();
  };
  const leg = () => {
    if (!run.on) return;
    if (runner.mode !== "ground" || !runner.perch) return calmDown();
    if (--legs < 0 && (side() || legs < -4)) return finale(); // not on a branch with room for one
    const next = random() < 0.4 ? choosePerch(home, runner, runner.perch) : undefined;
    if (next) {
      runner.errand = leg;
      leap(runner, next, undefined, undefined, false, false, 1.3);
      return;
    }
    const l = ledge(runner.perch),
      far = runner.along < l.width / 2 ? l.width - 110 * z : 110 * z;
    walk(runner, far, "run", () => {
      skid(home, runner);
      runner.do("crouch", 0.28, leg);
    });
  };
  const chase = () => {
    if (!run.on) return;
    const s = runner.spot,
      d = sign(chaser.x - s.x) || 1;
    // she has stopped for something else, or hangs off a letter: that was the last lap
    if (runner.mode === "ground" && !["run", "crouch", "rev", "wiggle"].includes(runner.act)) return finale();
    if (chaser.perch === runner.perch && abs(s.x - chaser.x) < 170 * z) return chaser.do("crouch", 0.4, chase);
    if (
      !goTo(chaser, s.x + d * 140 * z, s.y, true, () => {
        skid(home, chaser);
        chaser.do("crouch", 0.12, chase);
      })
    )
      setTimeout(chase, 300);
  };
  runner.do("wiggle", 0.5, () => runner.do("rev", 0.75, leg));
  chaser.do("crouch", 0.6, () => chaser.do("rev", 0.7, chase));
  setTimeout(finale, 10000);
  return true;
}

/** Somebody just went past at a speed that moves the furniture. */
export function gust(home: Household, c: Resident, d: number) {
  const s = c.size;
  home.fx.boomlet(c.x, c.y - 34 * s, s);
  home.fx.puff(c.x, c.y, s * 1.6, d);
  home.star?.hit(d * 1.6);
  for (const el of signposts(home)) if (!el.dataset.down) topple(el, d);
  const o = c.other;
  if (o.mode === "ground" && o.visible && abs(o.y - c.y) < 60 * s && !o.low) {
    o.glide = d * 300 * s;
    o.dent(-6);
    o.struck = 1.2;
    o.watch = { x: c.x + d * 900, y: c.y - 40, t: 0.8 };
    if (!o.busy) o.do("crouch", 0.9, () => o.do("front", 2.4));
  }
}

/** Brakes. Dust. And if it was the end of a word, maybe the end of the word. */
export function skid(home: Household, c: Resident) {
  home.fx.puff(c.x, c.y, c.size, c.cat.facing);
  c.dent(-5);
  if (c.zoomies > 0) c.glide = c.cat.facing * 560 * c.size;
  const on = c.perch;
  if (!on) return;
  if (kindOf(on) === "project" && c.zoomies > 0 && random() < 0.3)
    return crook(home, on, c.cat.facing);
  if (kindOf(on) !== "text") return;
  const l = ledge(on),
    d = c.along > l.width / 2 ? 1 : -1,
    gs = glyphs(on).filter((g) => !g.dataset.down),
    g = gs[d > 0 ? gs.length - 1 : 0],
    under = glyphAt(on, c.x); // brakes, hard, right at the end of the word
  if (g && abs(c.along - (d > 0 ? l.width : 0)) < 70 * c.size)
    hitGlyph(home, g, c.zoomies > 0 ? between(1.6, 3.2) : 1.2, d, c);
  else if (under) hitGlyph(home, under, 1.2, d);
}
