/** The star on its rope, the trunk, and the pictures. */
import type { Household } from "../household";
import type { Resident } from "../resident";
import { view } from "../../lib/view";
import { dip, hill, inView, kindOf, ledge } from "../ledges";
import { goTo } from "../moves/travel";
import { calm } from "../device";
import { dive } from "../moves/air";
import { between } from "../motion";

const { PI, random, abs, min, sign } = Math;

/** Claw marks. They heal. */
export function clawMarks(home: Household, x: number, y: number, angle: number, size: number) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg"),
    w = 60 * size;
  svg.setAttribute("viewBox", "-30 -30 60 60");
  svg.style.cssText = `position:absolute;left:${x - w / 2}px;top:${y - w / 2}px;width:${w}px;height:${w}px;overflow:visible;rotate:${angle - PI / 2}rad;transition:opacity 2s`;
  svg.innerHTML = [-9, -3, 3, 9]
    .map((o, i) => {
      const a = -12 + random() * 5 + abs(i - 1.5) * 2,
        b = 9 + random() * 8 - abs(i - 1.5) * 3;
      return `<path d="M${o} ${a}Q${o + 2.2} ${(a + b) / 2} ${o - 1} ${b}Q${o - 1.2} ${(a + b) / 2} ${o} ${a}Z" fill="${home.theme.paper}" stroke="${home.theme.lead}" stroke-width=".9"/>`;
    })
    .join("");
  home.layer.prepend(svg);
  while (home.layer.querySelectorAll("svg").length > 14)
    home.layer.querySelector("svg:last-of-type")?.remove();
  setTimeout(() => {
    svg.style.opacity = "0";
  }, 9000);
  setTimeout(() => svg.remove(), 11200);
}

/** The nearest good thing to scratch. If there is none, the floor will do. */
export function scratchTree(home: Household, c: Resident) {
  const posts = [...document.querySelectorAll<HTMLElement>("[data-scratch]")]
    .map((el) => el.getBoundingClientRect())
    .filter((r) => r.width > 0 && r.bottom > 130 && r.top < view.h - 60)
    .sort((a, b) => abs(a.left + view.x - c.x) - abs(b.left + view.x - c.x));
  for (const r of posts) {
    const side = c.x < r.left + view.x + r.width / 2 ? -1 : 1;
    for (const s of [side, -side]) {
      const x = (s < 0 ? r.left : r.right) + view.x + s * 42 * c.size,
        on = home.perches.find((el) => {
          const l = ledge(el),
            y = l.y + dip(el, x - l.left) - view.y;
          return (
            ["ground", "branch"].includes(kindOf(el)) &&
            x > l.left + 26 * c.size &&
            x < l.left + l.width - 26 * c.size &&
            y > r.top + 78 * c.size &&
            y < min(view.h, r.bottom + 60)
          );
        });
      if (!on) continue;
      goTo(
        c,
        x,
        ledge(on).y,
        false,
        () => {
          if (abs(c.x - x) > 12) return c.do("sit", 2);
          c.post = { left: r.left + view.x, right: r.right + view.x };
          c.face(-s);
          c.do("scratch", 3.6, () => (random() < 0.5 ? c.bigStretch() : c.do("sit", 2)));
        },
        on,
      );
      return true;
    }
  }
  if (!["ground", "branch"].includes(kindOf(c.perch!))) return false;
  c.do("claw", 2.6, () => c.bigStretch());
  return true;
}

/** He is out of sight. She ducks behind the ledge and comes back up with him, unless the ledge is a hill: nobody dives into earth. Whether she went. */
export function lost(home: Household) {
  const m = home.marla,
    n = home.manuka,
    x = home.toy.x;
  if (
    m.mode !== "ground" ||
    m.sink ||
    !m.visible ||
    m.cat.carrying ||
    !m.perch ||
    hill(m.perch) ||
    ["hug", "brawl", "hang"].includes(m.act)
  )
    return false;
  if (calm.matches) return false;
  if (n.mode === "ground" && n.visible && !n.busy) {
    n.face(x - n.x);
    n.do("peer", 2.4, () => {
      n.emote("what");
      n.do("sit", 3);
    });
  } // she will not be going after him
  dive(m, x);
  return true;
}

// ---------------------------------------------------------------- things worth looking at
/** Where to stand to reach the star, if it can be reached at all. */
export function starPerch(home: Household): HTMLElement | undefined {
  const s = home.star?.rest,
    z = home.marla.size;
  return (
    s &&
    home.perches.find((el) => {
      const l = ledge(el),
        h = l.y + dip(el, s.x - l.left) - s.y;
      return (
        kindOf(el) !== "cue" &&
        kindOf(el) !== "text" &&
        s.x > l.left + 40 &&
        s.x < l.left + l.width - 40 &&
        h > 70 * z &&
        h < 128 * z &&
        inView(el)
      );
    })
  );
}

/** It dangles. That is enough of a reason. */
export function playStar(home: Household, c: Resident) {
  const star = home.star,
    on = starPerch(home);
  if (!star || !on || (c.other.perch === on && abs(c.other.x - star.rest.x) < 110 * c.size))
    return false;
  const s = star.rest,
    side = sign(c.x - s.x) || 1;
  return goTo(
    c,
    s.x + side * 60 * c.size, // a paw short of it, not under it
    ledge(on).y,
    false,
    () => {
      c.face(-side);
      if (c.energy < 0.35 ? random() < 0.7 : random() < 0.25)
        return c.do("dab", between(4, 6), () => c.do("sit", 2.5)); // not today
      c.do("crouch", 0.5, () =>
        c.do("rear", between(2.8, 4.2), () => {
          star.hit(-side * 3);
          c.do("sit", 0.95, () => {
            if (random() < 0.5 || c.mode !== "ground") return c.do("sit", 2);
            home.fx.pop(c.x - side * 20 * c.size, c.y - 70 * c.size, c.size);
            c.dent(-6);
            c.emote("what");
            c.do("shake", 0.9, () => c.do("front", 1.8, () => c.do("groom", 2.6)));
          }); // it came back. it always comes back.
        }),
      );
    },
    on,
  );
}

/** Oh. Wow. That is actually sort of interesting. */
export function admire(c: Resident) {
  c.do("peer", between(2.2, 3), () => {
    c.emote("wow");
    c.struck = 2.1;
    c.do("front", 2, () => {
      c.do("peer", 1.8, () => {
        c.emote(c.marla ? "heart" : "note");
        c.do("sit", between(2, 4));
      });
      c.struck = 1.2;
    });
  });
}
