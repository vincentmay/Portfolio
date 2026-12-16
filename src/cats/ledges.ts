/** The things on the page that cats stand on, and where they are. */
import { slopes } from "../hill/slopes";
import { view } from "../lib/view";

const { PI, max, abs, min, random } = Math;

export type Kind = "branch" | "project" | "text" | "ground" | "cue";

/** Pictures that hang crooked at the moment: how far, in degrees, how fast that changes, where it is going, and how long it stays. */
export const crooked = new Map<HTMLElement, { a: number; v: number; to: number; t: number }>();

export const dip = (el: HTMLElement, along: number) => {
  const q = crooked.get(el);
  if (q) {
    const a = (q.a * PI) / 180,
      h = el.offsetHeight / 2;
    return (along - el.offsetWidth / 2) * Math.tan(a) + h - h / Math.cos(a);
  }
  return slopes.get(el)?.(along) ?? 0;
};

/** `inset`: how far the first letter that still stands is from the left end of the word. */
export type Ledge = { left: number; width: number; y: number; at: number; inset: number };

export let ledges = new WeakMap<HTMLElement, Ledge>();

/** The word somebody is running across at the moment. Whoever runs fast enough does not notice what is missing. */
export let course: HTMLElement | undefined;
/** Make this the word she runs along. Letters that fall out of it do not change how long it is. */
export const runAlong = (word?: HTMLElement) => {
  course = word;
};

/** Where a ledge is in the document. Measured a few times a second at most, and only as wide as its text really is. */
export function ledge(el: HTMLElement): Ledge {
  const now = performance.now(),
    known = ledges.get(el);
  if (known && now - known.at < 400) return known;
  let r = el.getBoundingClientRect();
  if (crooked.has(el)) {
    const w = el.offsetWidth,
      h = el.offsetHeight;
    r = new DOMRect(r.left + (r.width - w) / 2, r.top + (r.height - h) / 2, w, h);
  }
  /* where it would hang if it hung straight */ let left = r.left,
    width = r.width;
  const drop = parseFloat(el.dataset.perch || "0") || 0;
  if (kindOf(el) === "text" && el.querySelector(".glyph")) {
    // only as far as the letters that are still standing
    const up = [...el.querySelectorAll<HTMLElement>(".glyph")].filter(
        (g) => el === course || !g.dataset.down,
      ),
      pad = r.height * 0.2; // from the layout, not from where a letter happens to be swinging
    if (up.length) {
      const a = up[0],
        b = up[up.length - 1];
      left = r.left + a.offsetLeft + pad;
      width = max(0, b.offsetLeft + b.offsetWidth - a.offsetLeft - pad * 2);
    } else width = 0;
  } else if (kindOf(el) === "text" && !el.querySelector("svg") && el.firstChild) {
    const range = document.createRange();
    range.selectNodeContents(el);
    const line = [...range.getClientRects()].filter(
      (q, _, all) => abs(q.top - all[0].top) < q.height * 0.5,
    );
    if (line.length) {
      left = min(...line.map((q) => q.left));
      width = max(...line.map((q) => q.right)) - left;
    }
  }
  const l = {
    left: left + view.x,
    width,
    y: r.top + view.y + drop,
    at: now + random() * 120,
    inset: left - r.left,
  };
  ledges.set(el, l);
  return l;
}

export let spots = new WeakMap<HTMLElement, { x: number; y: number; at: number }>();

/** The window changed size: everything measured before is somewhere else now. */
export function remeasure() {
  ledges = new WeakMap();
  spots = new WeakMap();
}

/** Where a letter or a sign stands: its middle and its foot, in the document. Good for half a second, unless somebody knocks it over. */
export function spot(el: HTMLElement) {
  const now = performance.now(),
    known = spots.get(el);
  if (known && now - known.at < 500) return known;
  const r = el.getBoundingClientRect(),
    s = { x: r.left + view.x + r.width / 2, y: r.bottom + view.y, at: now };
  spots.set(el, s);
  return s;
}

export const kindOf = (el: HTMLElement): Kind =>
  (el.dataset.kind as Kind) ??
  (el.dataset.cue
    ? "cue"
    : el.matches("h1,h2,h3,p")
      ? "text"
      : el.matches(".shot")
        ? "project"
        : "ground");

/** How high a ledge is, halfway along if it is curved. */
export const level = (el: HTMLElement) => {
  const l = ledge(el);
  return l.y + dip(el, l.width / 2);
};

export const inView = (el: HTMLElement, head = 96) => {
  const y = level(el) - view.y;
  return y > head && y < view.h - 6;
};
