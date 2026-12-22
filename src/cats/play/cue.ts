/** Manuka taps the call to action until you click it. */
import type { Household } from "../household";
import { view } from "../../lib/view";
import type { Resident } from "../resident";
import { kindOf, ledge } from "../ledges";
import { goTo, walk } from "../moves/travel";
import { decide } from "../mind/decide";
import { calm } from "../device";
import { clamp } from "../motion";

const { abs, max } = Math;

/** Where the call to action is in the window. Measured a few times a second, not every frame. */
export function buttonBox(home: Household, cue: HTMLElement) {
  const known = home.rects.get(cue),
    now = performance.now();
  if (known && now - known.at < 300) {
    const dy = known.y - view.y;
    return new DOMRect(known.r.x, known.r.y + dy, known.r.width, known.r.height);
  }
  const r = document.querySelector(cue.dataset.cue!)!.getBoundingClientRect();
  home.rects.set(cue, { at: now, r, y: view.y });
  return r;
}

/** The direction from a cue to its call to action. */
export function aimAt(home: Household, cue: HTMLElement) {
  const a = cue.getBoundingClientRect(),
    b = buttonBox(home, cue);
  return b.left + b.width / 2 > a.left + a.width / 2 ? 1 : -1;
}

/** Where her paw has to go to touch the call to action: its near edge, a little below the middle. In her own units, forward and up from her feet. */
export function reach(home: Household, c: Resident) {
  const cue = c.perch?.dataset.cue ? c.perch : home.cue;
  if (!cue) return { x: 40, y: -50 };
  const b = buttonBox(home, cue),
    d = c.cat.facing;
  return {
    x: ((d > 0 ? b.left + 4 : b.right - 4) + view.x - c.x) * (d / c.size),
    y: (b.top + b.height * 0.6 + view.y - c.y) / c.size,
  };
}

/** She touched it. It swings away from her paw and back, on top of any tilt it already has. */
export function knock(home: Household, c: Resident) {
  if (calm.matches) return;
  const cue = c.perch?.dataset.cue ? c.perch : home.cue,
    el = cue && document.querySelector<Element>(cue.dataset.cue!),
    d = -c.cat.facing;
  el?.animate(
    { rotate: ["0deg", `${7 * d}deg`, `${-3 * d}deg`, `${d}deg`, "0deg"] },
    { duration: 900, easing: "ease-out", composite: "add" },
  );
}

/** You have read all of it. There is one thing left to do, and she cannot believe she has to tell you. */
export function showTheWay(home: Household, cue: HTMLElement) {
  const m = home.manuka,
    spot = ledge(cue),
    { marla: a } = home;
  home.cue = cue;
  if (
    a.mode !== "away" &&
    abs(a.spot.y - spot.y) < 60 &&
    abs(a.spot.x - spot.left - spot.width / 2) < 115 * a.size
  ) {
    // Marla is lying exactly there. of course she is
    home.waited.set(cue, parseFloat(cue.dataset.wait ?? "14") - 3);
    if (!a.busy && !a.asleep && a.perch) {
      const w = ledge(a.perch).width,
        d = 190 * a.size * (spot.left + spot.width / 2 > a.x ? -1 : 1);
      walk(a, a.along + d > 40 && a.along + d < w - 40 ? a.along + d : a.along - d);
    }
    return;
  }
  const point = (near = false) => {
    const d = aimAt(home, cue),
      b = buttonBox(home, cue),
      on = m.perch && ledge(m.perch),
      // as far away as her arm is long, not with her nose on it
      at = on ? clamp((d > 0 ? b.left : b.right) + view.x - d * 47 * m.size - on.left, 14, max(14, on.width - 14)) : 0;
    if (!near && on && abs(at - m.along) > 7 * m.size) return walk(m, at, "walk", () => point(true));
    m.face(d);
    m.do("insist", 12.7, () =>
      m.do("front", 1.6, () => {
        m.emote("what");
        m.do("flop", 6, () => decide(home, m));
      }),
    ); // twelve seconds is a lot to ask of her
  };
  if (m.perch === cue) return point();
  const l = ledge(cue),
    here = ledge(m.perch!),
    x = l.left + l.width / 2;
  if (
    abs(l.y - m.y) < 30 &&
    kindOf(m.perch!) !== "text" &&
    x > here.left &&
    x < here.left + here.width
  )
    return walk(m, x - here.left, "walk", () => point());
  goTo(m, x, l.y, false, () => point(), cue);
}
