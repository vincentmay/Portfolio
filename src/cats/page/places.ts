/** Where to go next. */
import type { Household } from "../household";
import type { Resident } from "../resident";
import { clear, inView, kindOf, ledge, level } from "./ledges";
import { view } from "../../lib/view";
import { clamp } from "../../lib/maths";
import { glyphs } from "../play/letters";

const { abs, random, hypot, max } = Math;

// ---------------------------------------------------------------- where next?
/** A word right under another word. Whoever sits there hides the line above. */
export function roofed(home: Household, el: HTMLElement) {
  if (kindOf(el) === "project") return clear(el, ledge(el).width / 2, home.marla.size) === undefined; // a caption all the way along
  if (el.dataset.kind !== "text") return false;
  const b = el.getBoundingClientRect();
  return (
    home.perches.reduce((sum, q) => {
      if (q === el || q.dataset.kind !== "text") return sum;
      const r = q.getBoundingClientRect();
      return r.top < b.top - 8 && b.top - r.bottom < 60
        ? sum + Math.max(0, Math.min(r.right, b.right) - Math.max(r.left, b.left))
        : sum;
    }, 0) >
    b.width * 0.4
  );
}

/** There is one cat on it already and no room for a second one. */
export function isTaken(home: Household, cat: Resident, el: HTMLElement) {
  const l = ledge(el),
    s = cat.size,
    o = cat.other.spot,
    room = el.dataset.for ? 0 : 60 * s; // the desks stand close together: only the one she sits on is taken
  return (
    roofed(home, el) ||
    // beside the caption there is room for one
    (kindOf(el) === "project" &&
      (cat.other.perch ?? cat.other.flight?.to) === el &&
      clear(el, o.x - l.left, s, o.x - l.left) === undefined) ||
    (cat.other.mode !== "away" &&
      l.width < 285 * s &&
      abs(o.y - level(el)) < 90 * s &&
      o.x > l.left - room &&
      o.x < l.left + l.width + room)
  );
}

export function jumpCost(cat: Resident, el: HTMLElement) {
  const l = ledge(el),
    s = cat.size,
    o = cat.other.spot,
    kind = kindOf(el),
    near =
      abs(o.y - level(el)) < 90 * s && o.x > l.left - 70 * s && o.x < l.left + l.width + 70 * s,
    been = cat.places.indexOf(el);
  return (
    (near ? 170 : 0) +
    (been < 0 ? 0 : [420, 300, 170, 80][been]) +
    (kind === "text" ? 70 : 0) -
    (parseFloat(el.dataset.lure ?? "") || 0) +
    (el.dataset.for ? (el.dataset.for !== cat.name ? 260 : been < 0 ? -380 : 0) : 0) + // somebody else's desk, and her own when she has not been there for a while
    random() * 330
  );
}

/**
 * A good place in view that she has not been to for a while. `appear` leaves out the places she
 * only gets to on foot (`data-walk`), for when she turns up there out of nowhere.
 */
export function choosePerch(home: Household, cat: Resident, except?: HTMLElement, appear = false) {
  const mid = view.h * 0.55;
  return home.perches
    .filter(
      (el) =>
        el !== except &&
        kindOf(el) !== "cue" &&
        !(appear && el.dataset.walk !== undefined) &&
        inView(el, 112 * cat.size) &&
        ledge(el).width > 40 &&
        !isTaken(home, cat, el), // the most work, so it comes last
    )
    .map((el) => ({
      el,
      cost:
        jumpCost(cat, el) +
        abs(level(el) - view.y - mid) * 0.25 +
        abs(clamp(cat.x, ledge(el).left, ledge(el).left + ledge(el).width) - cat.x) * 0.12,
    }))
    .sort((a, b) => a.cost - b.cost)[0]?.el;
}

/** Somewhere the reader is about to be. */
export function perchAhead(home: Household, cat: Resident) {
  const h = view.h,
    down = home.heading > 0;
  return home.perches
    .filter((el) => {
      const y = level(el) - view.y;
      return (
        kindOf(el) !== "cue" &&
        el.dataset.walk === undefined &&
        (down ? y > h + 100 * cat.size && y < h * 2 : y < -6 && y > -h) &&
        ledge(el).width > 60 &&
        !isTaken(home, cat, el)
      );
    })
    .map((el) => {
      const y = level(el) - view.y;
      return { el, cost: jumpCost(cat, el) + (down ? y - h : -y) * 0.3 };
    })
    .sort((a, b) => a.cost - b.cost)[0]?.el;
}

export function nearestPerch(home: Household, x: number, y: number) {
  let best: HTMLElement | undefined,
    cost = Infinity;
  for (const el of home.perches) {
    const l = ledge(el),
      kind = kindOf(el);
    if (l.width < 80 || kind === "cue" || !inView(el)) continue;
    const d = hypot(
      max(l.left - x, 0, x - l.left - l.width),
      (level(el) - y) * (level(el) < y - 30 ? 1.7 : 1),
    );
    if (d < cost) {
      cost = d;
      best = el;
    }
  }
  return best;
}

/** The nearest place in view. If there is none, because everything has been knocked over, the letters get up for her. */
export function refuge(home: Household, x: number, y: number) {
  const there = nearestPerch(home, x, y);
  if (there) return there;
  for (const el of home.perches)
    if (kindOf(el) === "text" && inView(el))
      for (const g of glyphs(home, el)) if (g.dataset.down) home.restore.get(g)?.();
  return nearestPerch(home, x, y) ?? closestPerch(home, y);
}

export function closestPerch(home: Household, y: number) {
  return home.perches
    .filter((el) => kindOf(el) !== "cue" && ledge(el).width > 80)
    .sort((a, b) => abs(level(a) - y) - abs(level(b) - y))[0];
}
