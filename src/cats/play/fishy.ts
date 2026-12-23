/** Games with Fishy. */
import type { Household } from "../household";
import { calm } from "../../lib/device";
import { pounce, startDuel } from "./together";
import { view } from "../../lib/view";
import { choosePerch, nearestPerch } from "../page/places";
import { goTo, leap, walk } from "../moves/travel";
import { ledge } from "../page/ledges";
import { between, clamp, ease, toward } from "../../lib/maths";
import type { Resident } from "../resident";
import type { Act } from "../acts/facts";
import { decide } from "../mind";

const { sign, abs, min, max, random } = Math;

/** Fishy on his way to the edge: by whom, which way, from where, and how far with every push. */
export type Shunt = {
  c: Resident;
  d: number;
  from: number;
  step: number;
  beat(t: number): { u: number; last: boolean; moved: number; look: number };
};

/** You threw him. Marla has been training for this her whole life. */
export function fetch(home: Household) {
  const { marla: m, toy } = home;
  if (calm.matches || toy.mode !== "lie" || !toy.perch || !toy.visible) return;
  if (m.mode !== "ground" || m.busy || m.cat.carrying) {
    home.wanted = toy.rested < 9;
    return;
  }
  home.wanted = false;
  const take = () => {
    if (toy.mode !== "lie") return m.do("front", 1);
    toy.mode = "mouth";
    m.cat.carrying = true;
    m.do("stand", 0.35, () => deliver(home));
  };
  m.emote("wow");
  m.face(toy.x - m.x);
  m.do("wiggle", 0.45, () => {
    if (toy.mode !== "lie" || !pounce(home, m, true, take)) m.do("front", 1);
  });
}

/** Back to your hand, if she can find it. Otherwise Manuka gets him. */
export function deliver(home: Household) {
  const { marla: m, manuka: n } = home,
    here = home.still < 12,
    x = here ? home.pointer.x + view.x : n.x,
    y = here ? home.pointer.y + view.y + 40 : n.y,
    to = nearestPerch(home, x, y),
    drop = () =>
      putDown(home, () => {
        m.emote("heart");
        m.do("front", 4);
      });
  if (!to || !goTo(m, x - (sign(x - m.x) || 1) * 60 * m.size, y, false, drop, to)) drop();
}

/** Whoever has him in her mouth puts him down in front of her paws. */
export function putDown(home: Household, then: () => void, m = home.marla) {
  if (!m.cat.carrying) return m.do("front", 1.4); // you took him off her on the way. She looks at you
  m.do("pick", 0.42, () => {
    release(home, m);
    m.do("sit", 0.5, then);
  });
}

/** Out of her mouth and onto the ledge, right where he was. */
function release(home: Household, c: Resident) {
  if (!c.cat.carrying || !c.perch) return;
  const { toy } = home,
    [x, y] = c.cat.held ?? [c.cat.facing * 40, -10];
  c.cat.carrying = false;
  c.cat.held = undefined;
  toy.put(c.perch, c.along + x * c.size);
  toy.drop = max(0, -y - 10) * c.size;
  toy.angle = 0;
}

/** How far past her usual spot her paw still pushes him, without her taking a step. */
const REACH = 40;

/**
 * Classic. Too far from the edge? She carries him there first. Then she sits still, her paw goes a
 * bit further with every push, and after every push a look at Marla.
 */
export function knock(home: Household) {
  const { manuka: n, marla: m, toy } = home,
    perch = toy.perch,
    s = n.size;
  if (toy.mode !== "lie" || !toy.visible || !perch || n.busy) return false;
  const w = ledge(perch).width,
    d = toy.along < w / 2 ? -1 : 1,
    left = d < 0 ? toy.along : w - toy.along,
    near = left <= REACH * s,
    // where she sits: him right in front of her paws, close to the edge
    at = near ? toy.along - d * 40 * s : (d < 0 ? 0 : w) - d * (max(16, 30 * s) + 40 * s),
    inTheWay = () => m.perch === perch && abs(m.along - at) < 105 * s;
  if (inTheWay()) return false;
  if (near)
    return goTo(
      n,
      ledge(perch).left + at,
      toy.y,
      false,
      () => {
        if (toy.mode !== "lie" || toy.perch !== perch || abs(toy.x - n.x) > 90 * s)
          return n.do("front", 2);
        nudge(home, d);
      },
      perch,
    );
  return reachFor(
    home,
    n,
    () =>
      n.do("pick", 0.42, () => {
        if (toy.mode !== "lie" || toy.perch !== perch) return n.do("front", 1);
        toy.mode = "mouth";
        n.cat.carrying = true;
        walk(n, at, "walk", () => {
          n.face(d);
          n.do("pick", 0.42, () => {
            if (!n.cat.carrying) return n.do("front", 1);
            if (!n.perch) return n.letGo();
            release(home, n);
            // Marla sat down right there in the meantime: not in front of her
            if (n.perch !== perch || inTheWay()) return n.do("front", 2);
            nudge(home, d);
          });
        });
      }),
    false,
  );
}

/** Push, look at Marla, push a bit further, look, and over. She stays where she sits. */
function nudge(home: Household, d: number) {
  const { manuka: n, marla: m, toy } = home,
    perch = toy.perch!,
    s = n.size,
    left = d < 0 ? toy.along : ledge(perch).width - toy.along;
  n.face(d);
  if (m.mode === "ground" && !m.busy && m.visible) {
    m.face(toy.x - m.x);
    m.perk = 6;
    m.watch = { x: toy.x, y: toy.y - 20, t: 6 };
  }
  const times = left > 24 * s ? 4 : 3,
    C = 1.5,
    long = (times - 1) * C + 1.05;
  home.shunt = {
    c: n,
    d,
    from: toy.along,
    step: (left + 3) / times,
    beat: (t) => {
      const i = min(times - 1, Math.floor(t / C)),
        u = t - i * C,
        last = i === times - 1;
      return {
        u,
        last,
        moved:
          i + (last ? ease((u - 0.35) / 0.65) : 1 - (1 - clamp((u - 0.31) / 0.3, 0, 1)) ** 3),
        look: last
          ? ease((u - 0.3) / 0.2)
          : ease((u - 0.62) / 0.2) * (1 - ease((u - 1.26) / 0.2)),
      };
    },
  };
  n.do("shunt", long, () => {
    home.shunt = undefined;
    if (toy.mode === "lie") {
      toy.thrown = true;
      toy.fall(toy.x + d * 5, toy.y + 6, d * 70, 30);
    }
    n.do("peer", 1.6, () => {
      n.face(m.x - n.x);
      n.smirk = 3;
      n.do("front", 2.6, () => n.do("groom", 3));
    });
  });
}

/** He goes as far as her paw does. She stays put. Over the edge he tips. */
export function shunting(home: Household, dt: number) {
  const z = home.shunt,
    { toy } = home;
  if (!z) return;
  const { c, d } = z;
  if (c.act !== "shunt" || toy.mode !== "lie" || !toy.perch) {
    home.shunt = undefined;
    return;
  }
  const { moved } = z.beat(c.clock),
    to = z.from + d * z.step * moved,
    over = (d > 0 ? to - ledge(toy.perch).width : -to) + 16 * c.size;
  toy.angle +=
    (d * clamp(over / (22 * c.size), 0, 0.9) + (to - toy.along) * 0.02 - toy.angle) *
    toward(dt, 14);
  toy.along = to;
  toy.rested = 0;
}

export function takeFishy(home: Household, c: Resident) {
  const { toy } = home;
  c.seize(toy.x, toy.y - 10 * toy.size, toy.angle);
  toy.mode = "lap";
  toy.holder = c;
}

/** Somewhere down there she found him. Up she comes, from below the page, with him in her mouth. */
export function retrieve(home: Household, m: Resident) {
  setTimeout(
    () => {
      m.fetching = false;
      if (m.mode !== "away" || home.options.signal.aborted) return;
      const to = choosePerch(home, m, m.other.perch, true) ?? choosePerch(home, m, undefined, true);
      if (!to) return;
      if (home.toy.mode === "away") {
        home.toy.mode = "mouth";
        m.cat.carrying = true;
      }
      const l = ledge(to),
        along = clamp(l.width * between(0.25, 0.75), 40, max(41, l.width - 40));
      m.x = l.left + along + between(-140, 140);
      m.y = view.y + view.h + 120;
      m.face(l.left + along - m.x);
      m.prize = m.cat.carrying;
      leap(m, to, "hero", along, true, true, 2.4);
    },
    between(1100, 1900),
  );
}

/** A different game every time: each of them once, in no particular order, before any of them comes back. */
export function playFishy(home: Household, kind?: string): boolean {
  if (kind) return fishyGame(home, kind);
  if (!home.bag.length)
    home.bag = ["hug", "kick", "brood", "patter", "parade", "miss", "toss", "duel"].sort(
      () => random() - 0.5,
    );
  const i = home.bag.findIndex((k) => fishyGame(home, k));
  if (i < 0) return false;
  home.bag.splice(i, 1);
  return true;
}

export function fishyGame(home: Household, kind: string): boolean {
  const { marla: m, toy } = home,
    on = toy.perch,
    s = m.size;
  if (
    calm.matches ||
    toy.mode !== "lie" ||
    !toy.visible ||
    !on ||
    m.mode !== "ground" ||
    m.cat.carrying
  )
    return false;
  const l = ledge(on);
  switch (kind) {
    case "patter":
      return l.width > 300 * s && playPatter(home, m, 1 + Math.floor(random() * 3));
    case "toss":
      return toss(home, m);
    case "duel":
      return startDuel(home);
    case "brood":
      return reachFor(home, m, () =>
        m.do("sniff", 1.1, () => {
          if (toy.mode !== "lie") return m.do("front", 2);
          const d = m.cat.facing;
          m.emote("note");
          grabFishy(home, m, "brood");
          m.glide = d * 150 * s;
        }),
        false,
      ); // and she sits down, on him
    case "parade":
      return (
        l.width > 420 * s &&
        reachFor(home, m, () => {
          // round of honour
          if (toy.mode !== "lie") return m.do("front", 1);
          toy.mode = "mouth";
          m.cat.carrying = true;
          const d = m.along < l.width / 2 ? 1 : -1,
            span = min(l.width * 0.5 - 40 * s, 330 * s),
            mid = clamp(m.along, 40 * s + span * 0.5, l.width - 40 * s - span * 0.5);
          walk(m, mid + d * span * 0.5, "strut", () =>
            m.do("front", 1.1, () =>
              walk(m, mid - d * span * 0.5, "strut", () =>
                putDown(home, () => {
                  m.emote("heart");
                  m.do("front", 3);
                }),
              ),
            ),
          );
        })
      );
    case "miss": {
      // wiggle, wiggle, wiggle, and straight over the top of him
      const d = sign(toy.x - m.x) || 1,
        run = toy.along - d * 150 * s,
        end = toy.along + d * 120 * s;
      if (min(run, end) < 40 * s || max(run, end) > l.width - 40 * s) return false;
      return goTo(
        m,
        l.left + run,
        toy.y,
        false,
        () => {
          m.face(d);
          m.do("wiggle", 1.7, () => {
            if (toy.mode !== "lie") return m.do("front", 2);
            m.errand = () => {
              home.fx.puff(m.x, m.y, s, d);
              m.dent(-8);
              m.do("crouch", 0.4, () => {
                m.emote("what");
                m.do("front", 1.5, () => {
                  m.face(-d);
                  m.do("peer", 1, () => {
                    if (!playPatter(home, m, 1)) m.do("sit", 2);
                  });
                });
              });
            };
            leap(m, on, "crouch", end, true, true, 1.5);
          });
        },
        on,
      );
    }
    default:
      return reachFor(home, m, () => grabFishy(home, m, kind as Act));
  }
}

/** Over to him: sometimes at a stroll, sometimes through the air. */
export function reachFor(
  home: Household,
  c: Resident,
  then: () => void,
  hurry = random() < 0.4,
  side = 0,
): boolean {
  const { toy } = home;
  if (toy.mode !== "lie" || !toy.perch) return false;
  if (hurry && !side) return pounce(home, c, true, then);
  const l = ledge(toy.perch),
    at = (d: number) => toy.along + d * 44 * c.size,
    fits = (d: number) => at(d) > 30 * c.size && at(d) < l.width - 30 * c.size,
    near = side || sign(c.x - toy.x) || 1,
    d = fits(near) ? near : -near;
  return goTo(
    c,
    l.left + at(d),
    toy.y,
    hurry,
    () => {
      if (toy.mode !== "lie" || abs(toy.x - c.x) > 100 * c.size) return c.do("front", 1.5);
      const back = (toy.x - c.x) * c.cat.facing < 0;
      c.face(toy.x - c.x);
      if (back) c.do("stand", 0.4, then); // she has to turn round to him first
      else then();
    },
    toy.perch,
  );
}

/** Into her paws, and what she does with him there. */
export function grabFishy(home: Household, c: Resident, how: Act) {
  const { toy } = home,
    s = c.size;
  if (toy.mode !== "lie" && toy.mode !== "fly") return c.do("front", 1);
  takeFishy(home, c);
  const d = c.cat.facing;
  switch (how) {
    case "kick":
      return c.do("kick", between(3.6, 5), () => {
        // one kick too many. what goes up
        const h = c.hands;
        toy.fall(h.x, h.y, d * 60 * s, -1060);
        c.do("kick", 0.95, () => {
          if (toy.mode !== "fly") return decide(home, c);
          toy.fall(toy.x, toy.y, -d * 130, -330);
          c.dent(-7);
          home.fx.daze(c.x + d * 34 * s, c.y - 62 * s, s);
          c.emote("what");
          c.do("shake", 0.9, () => c.do("groom", 3));
        });
      });
    case "brood":
      return c.do("brood", between(6.5, 9), () => {
        c.emote("wow");
        toy.mode = "lie";
        toy.put(c.perch!, c.hands.x - ledge(c.perch!).left);
        walk(c, c.along - d * 34 * s, "walk", () => {
          c.face(d);
          c.do("sniff", 1.8, () => {
            c.emote("heart");
            c.do("sit", 3);
          });
        });
      }); // where is he. oh. THERE he is
    default:
      c.purred = 1.6;
      return c.do("hug", between(4.6, 6.4), () => c.do("loaf", between(8, 12)));
  }
}

/** Both paws, very fast, and then one a bit too hard. After him. */
export function playPatter(home: Household, c: Resident, n: number): boolean {
  const { toy } = home,
    on = toy.perch,
    s = c.size;
  if (toy.mode !== "lie" || !on) return false;
  const d = toy.along < ledge(on).width / 2 ? 1 : -1;
  return reachFor(
    home,
    c,
    () => {
      const go = c.cat.facing;
      takeFishy(home, c);
      // it ends with a paw on him
      c.do("patter", 0.6 * Math.round(between(3, 4.4)) + 0.35, () => {
        const h = c.hands;
        toy.thrown = false;
        toy.fall(h.x, h.y + 6 * s, go * between(260, 520), -between(220, 420));
        c.dent(-4);
        c.emote("wow");
        home.fx.puff(toy.x, c.y, s * 0.6, go);
        const next = () => {
          if (toy.mode === "fly") return c.do("crouch", 0.15, next);
          c.zoomies = 3;
          const end = () => {
            c.zoomies = 0;
            if (n > 1) {
              if (!playPatter(home, c, n - 1)) c.do("front", 2);
            } else if (c.marla) grabFishy(home, c, random() < 0.5 ? "kick" : "hug");
            else c.do("groom", 3);
          };
          if (toy.mode !== "lie" || !reachFor(home, c, end, true, random() < 0.5 ? -go : 0)) {
            c.zoomies = 0;
            c.do("front", 2);
          }
        };
        c.do("wiggle", 0.35, next);
      });
    },
    c.zoomies > 0,
    -d,
  );
}

/** Picked up, flung over her head, and caught. More or less. */
export function toss(home: Household, m: Resident): boolean {
  const { toy } = home;
  return reachFor(
    home,
    m,
    () =>
      m.do("pick", 0.4, () => {
        if (toy.mode !== "lie") return m.do("front", 1);
        toy.mode = "mouth";
        m.cat.carrying = true;
        m.do("await", 0.46, () => {
          const [x, y] = m.cat.held ?? [m.cat.facing * 24, -66];
          m.cat.carrying = false;
          m.dent(7);
          toy.thrown = false;
          toy.fall(
            m.x + x * m.size,
            m.y + (y + 10) * m.size,
            m.cat.facing * between(-30, 46),
            -between(960, 1120),
          );
          let n = 0; // up he goes, she sits down under him and waits
          const wait = () => {
            if (m.mode !== "ground") return;
            if (toy.mode === "fly" && toy.vy < 0) return m.do("await", 0.05, wait);
            m.glide = clamp((toy.x - m.x) * 5, -260, 260);
            if (
              toy.mode === "fly" &&
              toy.y > m.y - 128 * m.size &&
              abs(toy.x - m.x) < 46 * m.size
            ) {
              m.glide = 0;
              m.dent(-8);
              m.emote("heart");
              if (random() < 0.3) {
                toy.fall(toy.x, toy.y, -m.cat.facing * 120, -300);
                home.fx.daze(m.x, m.y - 92 * m.size, m.size);
                m.emote("what");
                return m.do("shake", 0.9, () => m.do("front", 2));
              }
              return grabFishy(home, m, "hug");
            } // got him. or he got her
            if (toy.mode === "fly" && n++ < 120) return m.do("await", 0.03, wait);
            if (
              toy.mode !== "lie" ||
              !reachFor(home, m, () => grabFishy(home, m, "hug"), true)
            )
              m.do("front", 2);
          };
          m.do("await", 0.2, wait);
        });
      }),
    false,
  );
}
