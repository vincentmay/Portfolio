/** The fly, and the hunt for it. */
import type { Household } from "../household";
import { fright } from "../moves/zoom";
import type { Resident } from "../resident";
import type { Mark } from "../effects/fly";
import { between, clamp } from "../../lib/maths";
import { view } from "../../lib/view";
import { course, dip, inView, kindOf, ledge, ledges, level, runAlong } from "../page/ledges";
import { bump, reshape } from "./letters";
import { fireLaser, wipe } from "./laser";
import { leap, race } from "../moves/travel";
import { footing } from "../mind";

const { hypot, random, max, abs, sign, min, sin } = Math;

/** Who is after what, and how it is going. */
export type Hunt = {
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

export type Catch = { c: Resident; how: "eat" | "clap"; t: number };

/** The fly, as far as the cats are concerned. */
export class Flies {
  /** Seconds until the next one, and until everybody looks where it is again. */
  next = between(12, 20);
  beat = 0;
  readonly marks = new Map<Resident, Mark>();
  /** Seconds until it is given up for lost, if whoever has it gets called away in the middle of it. */
  lostFor = 0;
}

/** Something went bang nearby. Whoever is asleep there opens an eye, or jumps out of her skin. */
export function disturb(home: Household, x: number, y: number, loud: boolean) {
  for (const c of home.cats) {
    if (!c.asleep || c.mode !== "ground" || hypot(c.x - x, c.y - y) > 420 * c.size) continue;
    if (loud && random() < 0.6) {
      fright(c, x);
      c.emote("what");
    } else rouse(home, c, false);
  }
}

/** One eye. Then, perhaps, the rest of her. */
export function rouse(home: Household, c: Resident, sure: boolean) {
  if (c.eye > 0) return;
  c.eye = 1.7;
  c.cat.pose.earL += 0.6;
  setTimeout(() => {
    if (!c.asleep || c.mode !== "ground") return;
    const f = home.fly,
      near = f.alive && f.from(c.x, c.y - 60 * c.size) < 480 * c.size;
    if (near && (sure || random() < 0.75)) {
      c.eye = 0;
      c.emote("wow");
      c.dent(7);
      c.do("crouch", 0.3, () => {
        if (!chaseAfter(home, c, "fly", true)) c.do("front", 2);
      });
    } // up. UP. where is it
  }, 1400);
}

export function flyMark(home: Household, c: Resident): Mark {
  let m = home.flies.marks.get(c);
  if (m) return m;
  m = {
    get x() {
      return c.x;
    },
    get y() {
      return c.y;
    },
    size: c.size,
    head: () => ({
      x: c.x + c.cat.pose.headX * c.cat.facing * c.size,
      y: c.y + (c.cat.pose.headY - 27) * c.size,
    }),
  };
  home.flies.marks.set(c, m);
  return m;
}

/** Who can drop everything for a fly. Manuka can always. Marla, when she is not doing anything. */
export function huntable(c: Resident) {
  return (
    c.mode === "ground" &&
    !!c.perch &&
    !c.sink &&
    !c.cat.carrying &&
    !c.asleep &&
    !c.fetching &&
    !c.facts.rapt &&
    !c.low &&
    (!c.marla || !c.busy || c.act === "crouch")
  );
}

/** Now and then a fly. They take it very seriously. */
export function buzz(home: Household, dt: number) {
  const f = home.fly;
  if (import.meta.env.DEV && home.debug && !f.alive) return;
  if (!f.alive) {
    if (f.mode === "leave" || f.mode === "held" || f.mode === "stun") return;
    if ((home.flies.next -= dt) > 0) return;
    const near = home.cats.filter((c) => c.visible && c.mode === "ground" && !c.sink);
    if (!near.length || home.impact.running) {
      home.flies.next = 6;
      return;
    }
    home.flies.next = between(40, 75);
    f.start(flyMark(home, near[Math.floor(random() * near.length)]));
    return;
  }
  if ((home.flies.beat -= dt) > 0) return;
  home.flies.beat = 0.2;
  let best: Resident | undefined,
    bd = 1e9;
  for (const c of home.cats) {
    if (!c.visible || c.mode === "away") continue;
    const d = f.from(c.x, c.y - 60 * c.size);
    if (d < bd) {
      bd = d;
      best = c;
    }
  }
  if (best) f.near = flyMark(home, best);
  for (const c of home.cats) {
    if (c.mode !== "ground" || !c.visible || c.sink) continue;
    const me = flyMark(home, c),
      h = me.head(),
      d = f.from(h.x, h.y);
    if (f.mode === "sit" && f.on === me) {
      // on her head
      if (c.asleep) {
        if (random() < 0.3) rouse(home, c, true);
        else c.cat.pose.earL += 0.7;
        continue;
      }
      if (f.firefly) {
        // it sits there and glows, and she does not dare to move
        c.struck = 0.6;
        if (f.sitting < 0.3) c.emote(c.marla ? "heart" : "note");
      } else if (f.sitting > 1.1 && home.hunt?.c !== c && c.act !== "groom") {
        c.emote("what");
        c.do("groom", 0.9, () => {
          f.dodge(c.x, c.size);
          c.do("front", 1.6);
        });
      }
      continue;
    }
    if (
      f.mode === "buzz" &&
      d < 150 &&
      random() < 0.05 &&
      c.facts.rests &&
      !c.moving
    ) {
      f.land(me);
      continue;
    }
    if (c.asleep) {
      if (d < 340 * c.size && random() < 0.1) rouse(home, c, false);
      continue;
    }
    if (!huntable(c)) continue;
    if (f.firefly) {
      if (d < 420 * c.size && !c.busy) c.struck = max(c.struck, 0.6);
      continue;
    } // nobody eats a star
    if (d < 420) c.chatter = max(c.chatter, 0.5);
    const above = c.y - f.y,
      side = abs(f.x - c.x);
    if (
      side < 520 * c.size &&
      above > -30 * c.size &&
      above < 340 * c.size &&
      random() < (c.marla ? 0.14 : 0.32) &&
      !home.hunt &&
      home.hunted < 0
    ) {
      chaseAfter(home, c, "fly");
      continue;
    } // that is it. that is the one
    if (
      !c.busy &&
      c.act !== "bat" &&
      side < 100 * c.size &&
      above > 40 * c.size &&
      above < 230 * c.size &&
      random() < 0.4
    ) {
      batAt(home, c);
    }
  }
}

/** She bats at the fly: it comes past her nose, and it is somewhere else when the paw gets there. */
export function batAt({ fly: f }: Household, c: Resident, then?: () => void) {
  const side = sign(f.x - c.x) || 1;
  c.face(side);
  c.chatter = 0;
  c.do("bat", 1.95, then);
  const x = c.x + side * between(36, 48) * c.size,
    y = c.y - between(50, 74) * c.size;
  f.lure(x, y, 0.5, () =>
    f.lure(x + side * 3, y - 5, 0.9, () => f.dodge(c.x, c.size)), // unless a paw gets there first
  );
}

/** Who has something alive in her mouth. */
export function mouthful(home: Household) {
  return home.caught?.how === "eat" ? home.caught.c : undefined;
}

/** Prey. Full speed after it, along the ledge and over to the next one, and whatever is in the way goes over. */
export function chaseAfter(home: Household, c: Resident, prey: "fly" | "hand", force = false) {
  if (home.hunt || c.mode !== "ground" || !c.perch || (!force && !huntable(c))) return false;
  c.goal = c.errand = c.target = undefined;
  c.eye = 0;
  home.hunt = {
    c,
    t: 0,
    last: c.x,
    prey,
    aim: 0,
    run: between(2.4, 4.2),
    going: false,
    tries: 0,
    hops: 0,
  };
  c.chatter = 0;
  c.emote("wow");
  c.face((prey === "fly" ? home.fly.x : home.pointer.x + view.x) - c.x);
  c.do("wiggle", prey === "fly" ? 0.35 : 0.8, () => {
    if (home.hunt?.c === c)
      c.do("rev", 0.62, () => {
        if (home.hunt?.c === c) {
          home.hunt.going = true;
          c.zoomies = 12;
          c.do("crouch", 3);
        }
      });
  });
  return true;
}

export function hunting(home: Household, dt: number) {
  home.hunted -= dt;
  const got = home.caught;
  if (got) {
    // she has it. the hunt is over, and she eats as soon as she has her feet on the ground
    got.t += dt;
    if (
      got.t > 2 &&
      got.c.goal === undefined &&
      got.c.mode === "ground" &&
      got.c.perch &&
      got.c.visible
    )
      feast(home, got.c);
    else if (got.t > 4 && !got.c.visible) {
      home.caught = home.hunt = undefined;
      got.c.zoomies = 0;
      home.fly.vanish();
    }
    return;
  }
  if (home.fly.mode === "held" && (home.flies.lostFor -= dt) < 0) home.fly.vanish();
  const h = home.hunt;
  if (!h) return;
  const { c } = h,
    s = c.size,
    f = home.fly;
  h.t += dt;
  if (!h.going) {
    if (c.act !== "wiggle" && c.act !== "rev") home.hunt = undefined;
    return;
  }
  if (c.mode === "air" || h.pin) return;
  if (c.perch && kindOf(c.perch) === "text" && course !== c.perch) {
    runAlong(c.perch);
    ledges.delete(course!);
    reshape(home, course!);
  }
  if (c.mode !== "ground" || !c.perch || h.t > 13 || (h.prey === "fly" && !f.alive))
    return endHunt(home, false);
  if (c.act === "front" || c.act === "hero" || (c.act === "crouch" && c.landed < 0.3)) return; // just landed from a jump
  const px = h.prey === "fly" ? f.x : home.pointer.x + view.x,
    py = h.prey === "fly" ? f.y : home.pointer.y + view.y,
    l = ledge(c.perch),
    edge = 30 * s,
    want = clamp(px - l.left, edge, max(edge + 1, l.width - edge)),
    dir = sign(px - c.x) || c.cat.facing;
  if (h.prey === "fly") {
    // from one end to the other, right over her head, and back again
    if (h.to === undefined || abs(px - h.to) < 70 * s) {
      const lo = max(l.left, view.x) + 50 * s,
        hi = min(l.left + l.width, view.x + view.w) - 50 * s,
        wide = hi - lo > 460 * s,
        d = px > (lo + hi) / 2 ? -1 : 1;
      h.to = clamp(
        wide ? (d < 0 ? lo : hi) : c.x + d * between(320, 560) * s,
        view.x + 40,
        view.x + view.w - 40,
      );
    }
    f.steer(h.to, c.y - (90 + sin(h.t * 6) * 40) * s);
  }
  wipe(home, c, h.last, c.x);
  h.last = c.x;
  if (!c.perch) return; // she wiped away what she stood on
  const tired = h.t > h.run,
    close =
      (tired || h.prey === "hand") &&
      abs(px - c.x) < 110 * s &&
      c.y - py > 10 * s &&
      c.y - py < 260 * s,
    stuck =
      (want <= edge + 1 || want >= l.width - edge - 1) &&
      abs(c.along - want) < 10 &&
      (tired || abs(px - c.x) > 190 * s);
  if (stuck && !close && h.hops < 2) {
    // it got away over the edge. so does she
    const to = home.perches
      .filter(
        (el) => el !== c.perch && kindOf(el) !== "cue" && ledge(el).width > 110 * s && inView(el),
      )
      .map((el) => {
        const q = ledge(el),
          x = clamp(px, q.left + 40 * s, q.left + q.width - 40 * s);
        return { el, x, d: hypot(x - px, level(el) - py - 140 * s) };
      })
      .sort((a, b) => a.d - b.d)[0];
    if (to && to.d < 420 * s && hypot(to.x - c.x, level(to.el) - c.y) < 760 * s) {
      h.hops++;
      c.errand = () => c.do("crouch", 3);
      leap(c, to.el, "crouch", to.x - ledge(to.el).left, true, true, 1.25);
      return;
    }
  }
  if (close || (stuck && tired) || h.t > 8) {
    // and jump
    if (h.prey === "fly" && h.tries < 3 && random() < 0.34 && pin(home, c)) return;
    const on = c.perch,
      v = c.act === "run" ? abs(c.vx) : 0,
      quick = v > 420 * s,
      way = quick ? sign(c.vx) : dir;
    c.goal = undefined;
    c.face(way);
    h.tries++;
    const last = h.tries >= 3 || h.t > 9,
      odds = [0.3, 0.45, 0.65][h.tries - 1] ?? 0.65;
    const then = () => {
      if (home.caught?.c === c) return feast(home, c);
      if (!last && f.alive && home.hunt === h) return c.do("crouch", 3);
      endHunt(home, false);
    };
    c.errand = () => {
      if (!quick) return then();
      c.glide = way * 520 * s;
      c.dent(-7);
      bump(home, on, c.x, 1.4, way);
      c.do("crouch", 0.42, then);
    }; // her speed comes along: through the air, and a good way past it
    const o = c.other;
    let to = c.along + way * (quick ? clamp(v * 0.5, 190 * s, 430 * s) : 60 * s);
    if (o.perch === on && abs(o.along - to) < 100 * s) to = o.along + way * 110 * s; // over her, not into her
    leap(
      c,
      on,
      "front",
      clamp(to, edge, max(edge + 1, l.width - edge)),
      true,
      true,
      quick ? 1.5 : 2.4,
    );
    if (quick && c.flight) c.flight.time = 0.52;
    if (h.prey === "fly" && f.alive && c.flight) {
      // where her mouth, or her paws, will be at the top of the jump. the fly will be there too. for a moment
      const j = c.flight,
        T = j.time * (0.5 - j.t),
        eat = random() < (c.marla ? 0.45 : 0.6),
        win = random() < odds,
        jl = ledge(j.to),
        x = (j.x + jl.left + j.along) / 2 + way * (eat ? 47 : 32) * s,
        y = (j.y + jl.y + dip(j.to, j.along)) / 2 - j.lift - (eat ? 55 : 64) * s;
      c.watch = { x, y, t: T };
      if (eat) c.bite = T + 0.07;
      else
        setTimeout(() => {
          if (c.mode === "air") c.clap = j.time * 0.55;
        }, T * 620);
      f.lure(x, y, T, () => {
        if (!win || c.mode !== "air") {
          f.dodge(c.x, s);
          c.yell = 0.2;
          return;
        }
        home.caught = { c, how: eat ? "eat" : "clap", t: 0 };
        f.grab();
        c.dent(5);
        home.fx.pop(x, y, s);
        home.fx.bzz(x, y - 16 * s, s, eat ? "snap!" : "clap!");
      });
    }
    return;
  }
  if (abs(want - c.along) > 12) race(c, want);
}

/** It has sat down. On the ground. Right in front of her. Nobody move. */
export function pin(home: Household, c: Resident, sure = false) {
  const on = c.perch,
    f = home.fly,
    s = c.size;
  if (!on || !f.alive || kindOf(on) === "text") return false;
  const l = ledge(on),
    d = c.cat.facing,
    fits = (q: number) =>
      c.along + q * 175 * s > 40 * s && c.along + q * 175 * s < l.width - 40 * s,
    side = fits(d) ? d : fits(-d) ? -d : 0;
  if (!side) return false;
  const along = c.along + side * 165 * s,
    x = l.left + along,
    y = l.y + dip(on, along) - 5 * s,
    h = home.hunt;
  if (h) h.pin = true;
  c.goal = undefined;
  c.zoomies = 0;
  c.face(side);
  f.lure(x, y, 0.75, () => f.settle());
  c.watch = { x, y, t: 3.4 };
  const on2 = () => c.perch === on && c.mode === "ground",
    off = () => {
      if (h) {
        h.pin = false;
        h.tries++;
      }
      if (!f.alive || !home.hunt) return endHunt(home, false, c, "fly");
      c.zoomies = 12;
      c.do("crouch", 3);
    };
  c.do("crouch", 0.85, () =>
    c.do("wiggle", 1, () => {
      if (!on2() || !f.alive) return off();
      c.errand = () => {
        if (f.alive && f.from(x, y) < 40 * s && (sure || random() < 0.7)) {
          f.grab();
          c.dent(-7);
          home.fx.puff(x, y, s * 0.7);
          home.caught = { c, how: "clap", t: 0 };
          feast(home, c, true);
        } else {
          f.dodge(c.x, s);
          c.yell = 0.2;
          off();
        }
      };
      leap(c, on, "crouch", along - side * 37 * s, true, true, 1.5);
      if (c.flight) c.flight.pounce = true;
    }),
  );
  return true;
}

/** Got it. Now what. */
export function feast(home: Household, c: Resident, seated = false) {
  c.zoomies = 0;
  if (c.mode !== "ground") return;
  home.hunt = undefined;
  ashore(home, c); // the run is over: the word is only as wide as its letters again
  if (
    home.caught &&
    !seated &&
    (c.mode !== "ground" || footing(home, c, () => feast(home, c, true)))
  ) {
    home.caught.t = -4;
    return;
  } // first somewhere to sit. it stays in her cheeks until then
  const f = home.fly,
    s = c.size,
    how = home.caught?.how;
  home.caught = undefined;
  home.flies.lostFor = 10;
  c.goal = c.errand = undefined;
  home.hunted = between(10, 16);
  c.zoomies = 0;
  if (how === "clap") {
    // between two paws. a little look
    c.do("cupped", 2.5, () => {
      c.emote("what");
      c.do("front", 1.8, () => c.do("groom", 3));
    });
    setTimeout(() => {
      if (f.mode !== "held") return; // it got out already
      f.free(c.x + c.cat.facing * 24 * s, c.y - 72 * s, s);
      c.watch = { x: c.x, y: c.y - 340 * s, t: 1.4 };
    }, 1850);
  } else {
    // gulp
    c.do("chomp", 3.5, () =>
      c.do("front", 0.9, () => {
        c.emote("what");
        c.do("buzzed", 3.9, () => {
          if (random() < 0.6) {
            // hic
            home.fx.bzz(c.x + c.cat.facing * 30 * s, c.y - 84 * s, s * 1.3, "hic!");
            c.yell = 0.35;
            c.dent(9);
            f.free(c.x + c.cat.facing * 16 * s, c.y - 60 * s, s);
            c.watch = { x: c.x + c.cat.facing * 200 * s, y: c.y - 300 * s, t: 1.8 };
            c.do("front", 2.4, () => c.do("groom", 3));
          } else {
            f.mode = "gone";
            home.fx.bzz(c.x + c.cat.facing * 34 * s, c.y - 62 * s, s * 1.2, "burp");
            home.fx.puff(c.x + c.cat.facing * 26 * s, c.y - 48 * s, s * 0.6, -c.cat.facing, true);
            c.yell = 0.3;
            c.do("front", 0.7, () => {
              c.blep = 2.4;
              c.emote("heart");
              c.do("front", 2.8);
            });
          } // it stays down there. delicious
        });
      }),
    );
  }
}

export function endHunt(
  home: Household,
  got: boolean,
  c = home.hunt?.c,
  prey: "fly" | "hand" = home.hunt?.prey ?? "fly",
) {
  const tries = home.hunt?.tries ?? 0;
  if (home.hunt) {
    home.hunt.c.zoomies = 0;
    home.hunt.c.goal = undefined;
    home.hunt = undefined;
    home.hunted = between(10, 18);
  }
  if (!c) return;
  if (footing(home, c)) return; // nothing under her: that first
  ashore(home, c);
  if (c.loose || c.mode === "drop") return; // the run is over, and so is the word she ran along
  if (
    !got &&
    prey === "fly" &&
    !c.marla &&
    tries > 0 &&
    performance.now() > home.zapped &&
    random() < 0.4 &&
    fireLaser(home, c)
  )
    return; // fine. FINE
  if (got || (prey === "hand" && abs(home.pointer.x + view.x - c.x) < 90 * c.size)) {
    home.slam(c, 140);
    c.smirk = 2.4;
    c.do("hero", 1.6, () =>
      c.do("front", 1.4, () => {
        c.emote("heart");
        c.do("groom", 3);
      }),
    );
  } else {
    c.emote("what");
    c.do("front", 1.4, () => c.do("groom", 3.2));
  } // nothing happened. nobody saw that
}

/** The run is over: a word is only as wide again as the letters that are left of it. */
export function ashore(home: Household, c: Resident) {
  if (!course || (home.hunt && home.hunt.c.perch === course)) return;
  const on = course;
  runAlong();
  reshape(home, on);
  if (c.perch !== on) return;
}
