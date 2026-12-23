/** What the two of them do with each other. */
import type { Household } from "../household";
import { calm } from "../../lib/device";
import { ledge } from "../page/ledges";
import { goTo, leap, walk } from "../moves/travel";
import { view } from "../../lib/view";
import { between, clamp } from "../../lib/maths";
import type { Resident } from "../resident";
import { knock, putDown, takeFishy } from "./fishy";
import { nearestPerch } from "../page/places";
import { decide } from "../mind";
import { fright } from "../moves/zoom";
import { chase, zoomies } from "./chase";

const { sign, abs, random, max } = Math;

/** Their eyes meet. The wind drops. One of them is made of felt. */
export function startDuel(home: Household): boolean {
  const { marla: m, toy } = home,
    on = toy.perch;
  if (
    calm.matches ||
    !on ||
    toy.mode !== "lie" ||
    !toy.visible ||
    m.mode !== "ground" ||
    m.busy ||
    m.cat.carrying ||
    performance.now() - home.lastDuel < 9000
  )
    return false;
  const l = ledge(on),
    z = m.size,
    gap = 190 * z,
    fits = (s: number) => toy.along + s * gap > 34 * z && toy.along + s * gap < l.width - 34 * z,
    near = sign(m.x - toy.x) || 1,
    side = fits(near) ? near : fits(-near) ? -near : 0;
  if (!side || l.width < 380 * z) return false;
  const go = goTo(
    m,
    toy.x + side * gap,
    toy.y,
    true,
    () => {
      if (toy.mode !== "lie") return m.do("front", 2);
      home.lastDuel = performance.now();
      home.impact.prepare();
      m.face(-side);
      m.do("crouch", 0.7, () => {
        if (toy.mode !== "lie") return m.do("front", 2);
        home.impact.versus(m.y - view.y - 60 * z - 110); // over their heads, not over the fight
        const n = home.manuka;
        if (n.mode === "ground" && !n.busy && n.visible) {
          n.face(m.x - n.x);
          n.do("sit", 12);
        } // popcorn, please
        m.do("wiggle", 1.1, () => {
          if (toy.mode !== "lie") return m.do("front", 2);
          leap(m, on, "brawl", toy.along, true, true, 1.2);
        });
      });
    },
    on,
  );
  if (go) home.plans.calmFor(between(30, 44));
  return go;
}

/** She has landed on him. Nobody can see anything from here on. */
export function fight(home: Household, m: Resident) {
  const { toy } = home;
  if (toy.mode !== "lie" || abs(toy.x - m.x) > 90 * m.size) return m.do("front", 2);
  takeFishy(home, m);
  home.slam(m, 170);
  m.do("brawl", 2.7, () => {
    for (const x of [-26, 0, 26]) home.fx.puff(m.x + x * m.size, m.y - (30 - abs(x) * 0.6) * m.size, m.size * 1.3, x, true); // what is left of the cloud
    if (toy.mode !== "lap") return m.do("front", 2);
    if (random() < 0.3) {
      // he wins sometimes
      toy.fall(m.x, m.y - 70 * m.size, -m.cat.facing * 130, -720);
      home.fx.pop(m.x, m.y - 50 * m.size, m.size * 1.4);
      m.emote("what");
      m.do("flop", 4.5, () => m.do("front", 2.6));
      return;
    }
    const { perch } = m;
    if (!perch) return m.do("front", 2);
    toy.mode = "fly";
    toy.perch = undefined;
    toy.x = m.x;
    toy.y = m.y - 60 * m.size;
    toy.vx = m.cat.facing * 40;
    toy.vy = -1080;
    m.do("crouch", 0.16, () => {
      m.prize = true;
      leap(
        m,
        perch,
        "hero",
        clamp(m.along + m.cat.facing * 70 * m.size, 40, ledge(perch).width - 40),
        true,
        true,
        6,
      );
    });
  });
}

/** A run-up, a jump, and both front paws on him. `then` is what she does with him. */
export function pounce(home: Household, m: Resident, hurry: boolean, then: () => void): boolean {
  const { toy } = home,
    on = toy.perch;
  if (!on || toy.mode !== "lie") return false;
  const l = ledge(on),
    z = m.size,
    far = 175 * z,
    dir = sign(toy.x - m.x) || 1,
    side = toy.along - dir * far > 30 * z && toy.along - dir * far < l.width - 30 * z ? -dir : dir;
  const miss = () => toy.mode !== "lie" || toy.perch !== on,
    near = () => {
      if (miss()) return m.do("front", 1.5);
      m.face(toy.x - m.x);
      m.do("pick", 0.3, then);
    };
  if (toy.along + side * far < 30 * z || toy.along + side * far > l.width - 30 * z)
    return goTo(m, toy.x + side * 42 * z, toy.y, hurry, near, on); // no room for a run-up
  const jump = () => {
    if (miss()) return m.do("front", 1.5);
    m.face(toy.x - m.x);
    const fly = () => {
      m.errand = () => {
        if (miss()) return m.do("front", 1.5);
        m.dent(-6);
        m.face(toy.x - m.x);
        m.do("crouch", 0.35, near);
      };
      leap(m, on, "sit", toy.along + side * 34 * z, true, true, 1.5);
      if (m.flight) m.flight.pounce = true;
    };
    if (hurry && random() < 0.6) fly();
    else m.do("wiggle", 0.6, fly);
  };
  if (
    m.perch === on &&
    abs(m.along - toy.along) < far * 1.15 &&
    abs(m.along - toy.along) > far * 0.5
  ) {
    jump();
    return true;
  }
  return goTo(m, toy.x + side * far, toy.y, true, jump, on);
}

// ---------------------------------------------------------------- the two of them
/** Walk or jump to a spot beside Manuka. */
export function visit(
  home: Household,
  gap: number,
  hurry: boolean,
  then: (side: number) => void,
  want = 0,
) {
  const { marla: m, manuka: n } = home,
    perch = n.perch;
  if (!perch) return false;
  const on = perch.dataset.cue ? nearestPerch(home, n.x, n.y + 4) : perch;
  if (!on || abs(ledge(on).y - ledge(perch).y) > 30) return false;
  const l = ledge(on),
    g = gap * m.size,
    fits = (s: number) =>
      n.x + s * g > l.left + 34 * m.size && n.x + s * g < l.left + l.width - 34 * m.size,
    near = sign(m.x - n.x) || 1,
    // on the same ledge she cannot get round him, only through him: then her own side will do
    side =
      want && fits(want) && (want === near || m.perch !== on)
        ? want
        : fits(near)
          ? near
          : fits(-near)
            ? -near
            : 0;
  if (!side) return false;
  return goTo(
    m,
    n.x + side * g,
    n.y,
    hurry,
    () => {
      if (n.mode !== "ground" || abs(abs(n.x - m.x) - g) > 40) return m.do("front", 2);
      then(side);
    },
    on,
  );
}

export function duet(home: Household) {
  const { marla: m, manuka: n, toy } = home;
  if (
    m.busy ||
    n.busy ||
    !m.visible ||
    !n.visible ||
    m.cat.carrying ||
    toy.mode === "held" ||
    home.still < 0.6
  )
    return false;
  const high = max(m.energy, n.energy),
    fishy = toy.mode === "lie" && toy.visible;
  if (high > 0.5 || m.asleep || n.asleep) return false; // one thing at a time
  const all = {
    boop: 3,
    wash: high < 0.3 ? 4 : 0,
    nap: high < 0.15 ? 4 : 0,
    surprise: 2.4,
    chase: 1,
    zoomies: 2.8,
    tail: 2,
    knock: fishy ? 3 : 0,
    gift: fishy ? 3 : 0,
  } as Record<string, number>;
  all[home.lastDuet] = 0;
  let roll = random() * Object.values(all).reduce((a, b) => a + b);
  const pick = Object.keys(all).find((k) => (roll -= all[k]) < 0) ?? "boop";
  const done = playTogether(home, pick);
  if (done) home.lastDuet = pick;
  return done;
}

/** One of the things they do together. */
export function playTogether(home: Household, kind: string): boolean {
  const { marla: m, manuka: n, toy } = home,
    meet = (side: number) => {
      m.face(-side);
      n.face(side);
    },
    part = (c: Resident) => () => decide(home, c);
  switch (kind) {
    case "boop":
      n.do("sit", 9);
      return visit(home, 108, false, (s) => {
        // foreheads together, and then a long rub
        meet(s);
        m.fond = n.fond = 4.2;
        m.purred = n.purred = 1.2;
        m.do("sit", 4.4, part(m));
        n.do("sit", 1.2, () => {
          n.emote("heart");
          n.do("sit", 3.5, part(n));
        });
      });
    case "wash":
      n.do("sit", 9);
      return visit(home, 95, false, (s) => {
        meet(s);
        m.do("loaf", 5.5);
        m.fond = 5;
        n.do("wash", 4.6, () => n.do("sit", 2));
      });
    case "nap":
      n.do("sit", 12);
      return visit(home, 104, false, (s) => {
        // forehead to forehead. and a yawn goes round
        meet(s);
        m.do("yawn", 1.9, () => {
          m.groggy = 3;
          m.do("loaf", 2, () => m.do("sleep", 12));
        });
        n.do("sit", 1.1, () =>
          n.do("yawn", 2, () => {
            n.groggy = 2;
            n.do("loaf", 1.2, () => n.do("sleep", 11));
          }),
        );
      });
    case "tail":
      n.do("sit", 14);
      n.face(n.x - m.x); // her tail towards Marla, so Marla does not walk through her to get to it
      return visit(
        home,
        170,
        false,
        (s) => {
          m.face(-s);
          n.do("sit", 9);
          home.tease = { m, n, next: 0.3, n0: 0 };
          m.do("peer", 0.8, () => {
            // there is a tail here and nobody is using it. an arm's length away is close enough
            const at = n.x + n.cat.tip[0] * n.size + s * 40 * m.size,
              go = () => {
                m.face(-s);
                m.do("bat", 3.9, () => {
                  home.tease = undefined;
                  n.yell = 0.45;
                  n.face(s);
                  n.emote("what");
                  n.do("sit", 2.6);
                  m.emote("note");
                  m.face(s);
                  m.do("stargaze", 3);
                });
              };
            if (!m.perch || abs(at - m.x) < 8 * m.size) return go();
            walk(m, at - ledge(m.perch).left, "sneak", go);
          });
        },
        -n.cat.facing,
      );
    case "surprise":
      n.do("loaf", 14);
      n.face(n.x - m.x); // looking the other way, or it is no surprise
      return (
        visit(
          home,
          190,
          false,
          (s) => {
            n.face(-s);
            m.face(-s);
            walk(m, m.along - s * 40 * m.size, "sneak", () =>
              m.do("wiggle", 1.3, () =>
                walk(m, m.along - s * 32 * m.size, "run", () => {
                  fright(n, m.x);
                  m.do("crouch", 0.5, () => {
                    m.do("front", 4, () => m.do("groom", 5));
                    m.emote("what");
                  });
                }),
              ),
            );
          },
          -n.cat.facing,
        ) || chase(home)
      );
    case "chase":
      return chase(home);
    case "zoomies":
      return zoomies(home);
    case "knock":
      return knock(home);
    case "gift":
      return goTo(
        m,
        toy.x - (sign(toy.x - m.x) || 1) * 42 * m.size,
        toy.y,
        false,
        () => {
          if (toy.mode !== "lie") return m.do("front", 2);
          m.face(toy.x - m.x);
          m.do("pick", 0.5, () => {
            if (toy.mode !== "lie") return m.do("front", 1);
            toy.mode = "mouth";
            m.cat.carrying = true;
            n.do("sit", 14);
            const give = () =>
              putDown(home, () => {
                // for you. really. have him. ... just for a bit
                m.do("sit", 9);
                m.perk = 2;
                n.face(toy.x - n.x);
                const near = () => {
                  n.face(toy.x - n.x);
                  n.do("sniff", 2.3, () => {
                    n.struck = 1;
                    n.emote("heart");
                    m.fond = 3;
                    n.do("sit", 1, () => {
                      n.fond = 5;
                      n.do("loaf", 8);
                      m.emote("heart");
                    });
                  });
                };
                if (close) near(); // right there already: she leans over from where she sits
                else if (
                  toy.mode !== "lie" ||
                  !goTo(
                    n,
                    toy.x + (sign(n.x - toy.x) || 1) * 46 * n.size,
                    toy.y,
                    false,
                    near,
                    toy.perch,
                  )
                )
                  n.do("front", 2);
              });
            const close = abs(toy.x - n.x) < 150 * m.size; // he is at her feet already: give him straight back
            if (close) m.face(n.x - m.x); // and down between them, not under her
            if (
              close ||
              !visit(home, 150, false, (s) => {
                m.face(-s);
                give();
              })
            )
              give();
          });
        },
        toy.perch,
      );
  }
  return false;
}
