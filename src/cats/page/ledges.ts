/** The things on the page that cats stand on, and where they are. */
import { slopes } from "../../lib/slopes";
import { view } from "../../lib/view";
import { inkOf } from "./ink";
import { clamp } from "../../lib/maths";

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

/**
 * `inset`: how far the first letter that still stands is from the left end of the word.
 * `solid`: where along it there is a letter to stand on, one span per letter. Only words have it.
 */
export type Ledge = {
  left: number;
  width: number;
  y: number;
  at: number;
  inset: number;
  solid?: [number, number][];
  /** How far below the ledge the top of the letters really is, every `EVERY` pixels. */
  tops?: Float32Array;
};
const EVERY = 3;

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
  let standing: HTMLElement[] | undefined;
  if (kindOf(el) === "text" && el.querySelector(".glyph")) {
    // only as far as the letters that are still standing
    const all = [...el.querySelectorAll<HTMLElement>(".glyph")],
      up = el === course ? all : all.filter((g) => !g.dataset.down),
      pad = r.height * 0.2; // from the layout, not from where a letter happens to be swinging
    if (up.length) {
      const a = up[0],
        b = up[up.length - 1];
      left = r.left + a.offsetLeft + pad;
      width = max(0, b.offsetLeft + b.offsetWidth - a.offsetLeft - pad * 2);
    } else width = 0;
    standing = all.filter((g) => !g.dataset.down); // speed carries her over a gap, but she cannot stand on one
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
  const inset = left - r.left,
    solid: [number, number][] = [];
  let tops: Float32Array | undefined;
  if (standing) {
    // the outline of the word from above: that is what she has under her paws
    tops = new Float32Array(max(1, Math.ceil(width / EVERY))).fill(1e9);
    const good = r.height * 0.2;
    for (const g of standing) {
      const x = g.offsetLeft - inset,
        w = g.offsetWidth,
        { tops: own } = inkOf(g);
      for (let i = max(0, Math.ceil(x / EVERY)); i < tops.length && i * EVERY < x + w; i++)
        tops[i] = min(tops[i], own[Math.floor(((i * EVERY - x) / w) * own.length)] * r.height - drop);
    }
    for (let i = 0; i < tops.length; i++)
      if (tops[i] < good) {
        const last = solid[solid.length - 1];
        if (last && last[1] >= i * EVERY) last[1] += EVERY;
        else solid.push([i * EVERY, (i + 1) * EVERY]);
      }
  }
  const l = {
    left: left + view.x,
    width,
    y: r.top + view.y + drop,
    at: now + random() * 120,
    inset,
    solid: standing && solid,
    tops,
  };
  ledges.set(el, l);
  return l;
}

/** Half the distance between her front and her hind paws, in her own units. */
export const PAWS = 18;

/** Whether there is a letter under her paws when she stands `along` it. Anything that is not a word holds everywhere. */
export function holds(el: HTMLElement, along: number, size: number) {
  const solid = ledge(el).solid,
    r = PAWS * size;
  return !solid || solid.some(([a, b]) => a < along + r && b > along - r);
}

/** How far below the ledge there is something to put a paw on, `along` it. Everything but a word is what it looks like. */
export function under(el: HTMLElement, along: number) {
  const { tops } = ledge(el);
  return tops ? tops[clamp(Math.floor(along / EVERY), 0, tops.length - 1)] : 0;
}

/** The nearest place along it with a letter under her, if there is one. */
export function foothold(el: HTMLElement, along: number, size: number) {
  const l = ledge(el);
  if (!l.solid) return along;
  let best: number | undefined;
  for (const [a, b] of l.solid) {
    const w = b - a,
      at = clamp(along, a + w / 4, b - w / 4);
    if (best === undefined || abs(at - along) < abs(best - along)) best = at;
  }
  const edge = 12 * size;
  return best === undefined ? undefined : clamp(best, edge, max(edge, l.width - edge));
}

export let spots = new WeakMap<HTMLElement, { x: number; y: number; at: number }>();
let boxes = new WeakMap<HTMLElement, { r: DOMRect; y: number; at: number }>();

/** The window changed size: everything measured before is somewhere else now. */
export function remeasure() {
  ledges = new WeakMap();
  spots = new WeakMap();
  boxes = new WeakMap();
}

/** Where the call to action beside a cue is in the window. Measured a few times a second, not every frame. */
export function buttonBox(cue: HTMLElement) {
  const known = boxes.get(cue),
    now = performance.now();
  if (known && now - known.at < 300) {
    const dy = known.y - view.y;
    return new DOMRect(known.r.x, known.r.y + dy, known.r.width, known.r.height);
  }
  const r = document.querySelector(cue.dataset.cue!)!.getBoundingClientRect();
  boxes.set(cue, { at: now, r, y: view.y });
  return r;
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

/** A drawn hill: solid earth below its grass, all the way down. */
export const hill = (el: HTMLElement) => kindOf(el) === "ground" && slopes.has(el);

/** How high a ledge is, halfway along if it is curved. */
export const level = (el: HTMLElement) => {
  const l = ledge(el);
  return l.y + dip(el, l.width / 2);
};

export const inView = (el: HTMLElement, head = 96) => {
  const y = level(el) - view.y;
  return y > head && y < view.h - 6;
};

/** The words just above a picture, as boxes in the window: whoever sits in front of them hides them. Measured, so it works off screen too. */
function words(el: HTMLElement, size: number) {
  const l = ledge(el),
    r = document.createRange(),
    out: DOMRect[] = [];
  for (const t of document.querySelectorAll("p,h2,h3,li,figcaption,.cta")) {
    if (el.contains(t)) continue;
    r.selectNodeContents(t);
    for (const b of r.getClientRects())
      if (b.bottom + view.y > l.y - 150 * size && b.top + view.y < l.y) out.push(b);
  }
  return out;
}

/** The nearest place along a picture where she hides none of the words above it, if there is one. `taken`: the other one sits there. */
export function clear(el: HTMLElement, along: number, size: number, taken = -1e9): number | undefined {
  const k = kindOf(el);
  if (k !== "project" && k !== "ground") return along;
  const l = ledge(el),
    x = l.left - view.x,
    near =
      k === "project"
        ? words(el, size)
        : [...document.querySelectorAll("#go,#post")]
            .map((e) => e.getBoundingClientRect())
            .filter((b) => {
              const y = l.y + dip(el, b.left + b.width / 2 - x) - view.y;
              return b.bottom > y - 200 * size && b.top < y + 20;
            }), // not behind the signs
    free = (a: number) =>
      abs(a - taken) > 140 * size &&
      !near.some((b) => b.left < x + a + 80 * size && b.right > x + a - 80 * size); // her and her tail
  for (let d = 0; d < l.width; d += 30 * size)
    for (const a of [along + d, along - d])
      if (a > 30 * size && a < l.width - 30 * size && free(a)) return a;
}
