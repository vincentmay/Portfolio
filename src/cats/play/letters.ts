/** Letters that get pushed over, and Marla, who puts them back. */
import { between, clamp, ease, mix, spring, toward } from "../../lib/maths";
import type { Household } from "../household";
import { view } from "../../lib/view";
import { inkOf, sideAt, tips } from "../page/ink";
import type { Resident } from "../resident";
import { course, crooked, foothold, holds, kindOf, ledge, ledges, runAlong, under } from "../page/ledges";
import { calm } from "../../lib/device";
import { chaseAfter, disturb, rouse } from "./fly";
import { fright } from "../moves/zoom";
import type { Act } from "../acts/facts";
import { goTo, leap, walk } from "../moves/travel";

const { random, abs, max, sign, PI, sin, min } = Math;

/** The letter that is being helped along: how far it is over, by whom, and while she does what. */
export type Teeter = { g: HTMLElement; c: Resident; d: number; a: number; act: Act; k: number };

/** A letter on its way back up: whose back it is on, how far over it still is, and how hard that is. */
export type Lift = {
  c: Resident;
  g: HTMLElement;
  d: number;
  a: number;
  px: number;
  base: number;
  h: number;
  strain: number;
  under: number;
  step: number;
  was: number;
  /** How far it lay over, and how steep her back is against it. */
  rest: number;
  lean: number;
};

/** The letters of every word, and what has happened to them lately. */
const rows = new WeakMap<HTMLElement, HTMLElement[]>(),
  shock = new WeakMap<HTMLElement, { e: number; at: number }>(),
  falls = new WeakMap<HTMLElement, Animation>(),
  /** When somebody first landed on a word, and when a letter of it last went over. */
  met = new WeakMap<HTMLElement, number>(),
  lastFall = new WeakMap<HTMLElement, number>();
/** How to put a letter back where it was, for every one that is not. */
export const restore = new WeakMap<HTMLElement, () => void>();

/** For dev/board.html: nothing has ever happened to this word, and everything may. */
export const forget = (word: HTMLElement) => {
  met.set(word, -1e9);
  lastFall.delete(word);
};

/** How she gets a letter over the edge, second by second: her paw on it or not, her eyes on you or not, and how many degrees that makes. */
export const SHOVE = 4.9;

export const shove = (at: number) => {
  const t = at * 1.4, // the same three pushes, without the wait
    on = (a: number, b: number, w = 0.25) => ease((t - a) / w) * (1 - ease((t - b) / w)),
    tap = t > 6.4 ? ease((t - 6.4) / 0.22) : 0;
  return {
    hold: on(1.2, 3.1) + on(3.9, 5.5) + ease((t - 6.3) / 0.15),
    you: on(2.1, 3.2, 0.42) + on(4.7, 6.3, 0.42),
    a:
      8 * ease((t - 1.4) / 0.8) * (1 - ease((t - 3.1) / 0.35)) +
      11 * ease((t - 4.1) / 0.8) * (1 - 0.35 * on(5.5, 6.3, 0.12)) +
      tap * 5,
  };
};

export function glyphs(el: HTMLElement) {
  let g = rows.get(el);
  if (!g) rows.set(el, (g = [...el.querySelectorAll<HTMLElement>(".glyph")]));
  return g;
}

export function glyphAt(el: HTMLElement, x: number) {
  return glyphs(el).find((q) => {
    const r = q.getBoundingClientRect();
    return x - view.x >= r.left && x - view.x <= r.right;
  });
}

/** Biscuits. Not on the point of an A and not over a gap: she goes where both paws have something to press on. */
export function knead(c: Resident, seconds: number, after?: () => void) {
  const { perch, size } = c;
  let to = c.along,
    best = 1e9;
  if (perch && ledge(perch).tops)
    for (let d = -90; d <= 90; d += 3) {
      const x = c.along + d * size,
        way = d ? sign(d) : c.cat.facing,
        low = max(...[8, 14, 20, 26, 31].map((p) => under(perch, x + way * p * size))),
        cost = low / size + abs(d) / 20;
      if (x > 34 * size && x < ledge(perch).width - 34 * size && cost < best) ((best = cost), (to = x));
    }
  const go = () => c.do("knead", seconds, after);
  if (abs(to - c.along) < 5 * size) go();
  else walk(c, to, "walk", go);
}

/** A paw presses into a letter, and the letter gives. */
export function dough(c: Resident, x: number, k: number) {
  if (!c.perch || kindOf(c.perch) !== "text") return;
  const g = glyphAt(c.perch, x);
  if (!g || g.dataset.down) return;
  g.style.transformOrigin = "50% 100%";
  g.animate(
    [
      { transform: "none" },
      { transform: `translateY(1.5px) scaleY(.955) rotate(${k * 1.1}deg)`, offset: 0.35 },
      { transform: "scaleY(1.012)", offset: 0.75 },
      { transform: "none" },
    ],
    { duration: 430, easing: "ease-out" },
  );
}

/** Something landed on a word: the letter under it takes the knock. */
export function bump(home: Household, el: HTMLElement, x: number, k = 1, d = 0, by?: Resident) {
  if (calm.matches) return;
  if (kindOf(el) === "project" && k > 2.2) return crook(home, el, d || (random() < 0.5 ? -1 : 1));
  if (kindOf(el) !== "text") return;
  if (!met.has(el)) met.set(el, performance.now());
  if (!rested(el)) k = min(k, 1.2);
  const g = glyphAt(el, x);
  if (g) hitGlyph(home, g, k, d || (random() < 0.5 ? -1 : 1), by);
}

/** A letter of this word may go over: it has been read for a while, and the last one is a while back. */
export function rested(word: HTMLElement) {
  const now = performance.now(),
    first = met.get(word) ?? met.set(word, now).get(word)!;
  return now - first > 20000 && now - (lastFall.get(word) ?? -1e9) > 60000;
}

/** Three letters down in one heading is a gag. More, from both cats at once, and it cannot be read. */
export function full(g: HTMLElement) {
  const h = g.closest("h1,h2,h3") ?? g.parentElement!;
  return (
    h.querySelectorAll("[data-down]").length >=
    min(3, max(1, Math.floor(h.querySelectorAll(".glyph").length / 3))) // one in LEMMA, two in KIMING
  );
}

/** A knock on a letter. Small ones rock it. A big one, or a few small ones in a row, and over it goes. */
export function hitGlyph(
  home: Household,
  g: HTMLElement,
  force: number,
  d: number,
  by?: Resident,
): boolean {
  if (calm.matches || g.dataset.down || full(g)) return false;
  const now = performance.now(),
    was = shock.get(g),
    word = g.closest<HTMLElement>(".word")!,
    e = min(
      (was ? was.e * Math.exp(-(now - was.at) / 3500) : 0) + force,
      rested(word) ? 99 : 3,
    ); // a heading is for reading first, and one gag a minute is plenty
  shock.set(g, { e, at: now });
  if (e < 3.2) {
    const a = clamp(2 + force * 3 + e * 2.4, 2, 15) * d;
    g.animate(
      [
        { rotate: "0deg" },
        { rotate: `${a}deg`, offset: 0.22 },
        { rotate: `${-a * 0.5}deg`, offset: 0.55 },
        { rotate: `${a * 0.2}deg`, offset: 0.8 },
        { rotate: "0deg" },
      ],
      { duration: 600 + e * 160, easing: "ease-out" },
    );
    return false;
  }
  shock.delete(g);
  lastFall.set(word, now);
  const gs = glyphs(word),
    i = gs.indexOf(g),
    end = d > 0 ? i === gs.length - 1 : i === 0;
  if (end && roomBeside(home, word, d)) tipOver(home, g, d);
  else if (!end) leanOn(home, g, d, gs[i + d]);
  else return false;
  const r = g.getBoundingClientRect();
  disturb(home, r.left + view.x, r.bottom + view.y, false);
  if (by) setTimeout(() => knocked(home, by, g), 40);
  return true;
}

/** Room beside the word on that side for a letter to lie down. */
export function roomBeside(home: Household, word: HTMLElement, d: number) {
  const r = word.getBoundingClientRect(),
    reach = r.height * 1.08;
  if (d > 0 ? r.right + reach > view.w - 8 : r.left - reach < 8) return false;
  return ![...home.options.host.querySelectorAll<HTMLElement>(".word")].some((w) => {
    if (w === word) return false;
    const q = w.getBoundingClientRect();
    return (
      abs(q.top - r.top) < r.height * 0.6 &&
      (d > 0
        ? q.left > r.right - 4 && q.left < r.right + reach
        : q.right < r.left + 4 && q.right > r.left - reach)
    );
  });
}

/** Over it goes, round its bottom corner. It gets up again after a while, when you tap it, or when Marla sees it. */
export function tipOver(home: Household, g: HTMLElement, d: number, from = 0) {
  g.dataset.flat = "1";
  const { x, y, rest, reach } = tips(g, d),
    r = g.closest(".word")!.getBoundingClientRect(),
    lands = [r.left + view.x + g.offsetLeft + x + d * reach * 0.8, r.top + view.y + y];
  const fall = fell(
    home,
    g,
    d,
    [
      { rotate: `${from}deg`, easing: "cubic-bezier(.6,0,1,.6)" },
      { rotate: `${d * rest}deg`, offset: 0.58, easing: "ease-out" }, // it does not go through whatever it lands on
      { rotate: `${d * (rest - 11)}deg`, offset: 0.73, easing: "ease-in" },
      { rotate: `${d * rest}deg`, offset: 0.88, easing: "ease-out" },
      { rotate: `${d * (rest - 2)}deg`, offset: 0.94, easing: "ease-in" },
      { rotate: `${d * rest}deg` },
    ],
    1000,
    d * rest,
  );
  setTimeout(() => g.dataset.flat && home.fx.puff(lands[0], lands[1], 0.8), 580);
  return fall;
}

/** In the middle of a word there is no room to fall: it leans on the next one, which does not like it either. */
export function leanOn(home: Household, g: HTMLElement, d: number, next?: HTMLElement, from = 0) {
  const a = d * between(14, 20);
  fell(
    home,
    g,
    d,
    [
      { rotate: `${from}deg` },
      { rotate: `${a * 1.3}deg`, offset: 0.55 },
      { rotate: `${a * 0.85}deg`, offset: 0.78 },
      { rotate: `${a}deg` },
    ],
    560,
    a,
  );
  if (next && !next.dataset.down) setTimeout(() => hitGlyph(home, next, 0.6, d), 300);
}

/** It turns round the foot it stands on. */
const onFoot = (g: HTMLElement, d: number) => {
  const { x, y } = tips(g, d);
  g.style.transformOrigin = `${x}px ${y}px`;
};

export function fell(
  home: Household,
  g: HTMLElement,
  d: number,
  frames: Keyframe[],
  duration: number,
  angle: number,
) {
  g.dataset.down = String(d);
  onFoot(g, d);
  const word = g.closest<HTMLElement>(".word")!;
  const fall = g.animate(frames, {
    duration,
    fill: "forwards",
  });
  falls.set(g, fall);
  const up = () => {
    g.removeEventListener("pointerdown", up);
    if (restore.get(g) !== up || !g.dataset.down) return;
    restore.delete(g);
    delete g.dataset.down;
    delete g.dataset.flat;
    reshape(home, word);
    g.animate(
      [
        { rotate: `${angle}deg` },
        { rotate: `${-sign(angle) * 7}deg`, offset: 0.7 },
        { rotate: "0deg" },
      ],
      { duration: 620, easing: "cubic-bezier(.3,1.3,.5,1)" },
    );
    fall.cancel();
  };
  g.addEventListener("pointerdown", up);
  restore.set(g, up);
  reshape(home, word);
  setTimeout(up, between(5000, 8000)); // long enough to see, short enough not to look broken
  return fall;
}

/** It fell over. She did that. She cannot believe she did that. */
export function knocked(home: Household, c: Resident, g: HTMLElement) {
  if (c.mode !== "ground" || !c.perch || home.hunt?.c === c) return;
  const r = g.getBoundingClientRect(),
    x = r.left + view.x + r.width / 2;
  c.watch = { x, y: r.top + view.y + r.height * 0.7, t: 1.6 };
  c.target = undefined;
  const d = sign(x - c.x) || 1;
  if (random() < 0.3)
    c.do("front", 0.35, () => fright(c, x)); // the halloween cat. it attacked first
  else
    c.do("peer", between(1, 1.4), () => {
      c.face(-d);
      c.emote("note");
      c.do("stargaze", between(2.4, 3.4), () => c.do("groom", 3));
    }); // what letter
}

/** Where her paw goes on that letter: on the side of it, if there is room for a paw between it and the next one, or else at its top corner. */
function spotOn(g: HTMLElement, d: number, size: number) {
  const before = glyphs0(g)[glyphs0(g).indexOf(g) - d];
  for (const y of [0.32, 0.24, 0.17]) {
    const x = sideAt(g, y, -d),
      wall = before && !before.dataset.down ? sideAt(before, y, d) : undefined;
    if (x === undefined) continue;
    const gap = wall === undefined ? 1e9 : (g.offsetLeft + x - before.offsetLeft - wall) * d;
    if (gap > 13 * size) return { x, y: y * g.offsetHeight };
  }
  const y = min(...inkOf(g).pts.map((p) => p[1]));
  return { x: sideAt(g, y + 0.03, -d) ?? 0, y: y * g.offsetHeight };
}
const glyphs0 = (g: HTMLElement) => [...g.parentElement!.children] as HTMLElement[];

/** The same place while it leans, seen from her. */
export function giveWay({ g, c, d, a }: { g: HTMLElement; c: Resident; d: number; a: number }) {
  const l = ledge(g.closest<HTMLElement>(".word")!),
    { x, y } = spotOn(g, d, c.size),
    foot = tips(g, d),
    r = (d * a * PI) / 180,
    [u, v] = [x - foot.x, y - foot.y],
    X = l.left - l.inset + g.offsetLeft + foot.x + u * Math.cos(r) - v * sin(r),
    Y = l.y - perchDrop(g) + foot.y + u * sin(r) + v * Math.cos(r);
  return { x: ((X - c.x) * d) / c.size, y: (Y - c.y) / c.size };
}
/** How far below the top of its word a cat stands on it. */
const perchDrop = (g: HTMLElement) =>
  parseFloat(g.closest<HTMLElement>(".word")!.dataset.perch ?? "0") || 0;

/** Manuka does it on purpose, with eye contact. Marla just wanted to sit there. */
export function pushLetter(home: Household, c: Resident): boolean {
  const word = c.perch;
  if (!word || kindOf(word) !== "text" || home.teeter) return false;
  const gs = glyphs(word).filter((g) => !g.dataset.down);
  if (gs.length < 3 || full(gs[0]) || !rested(word)) return false;
  const sides = [1, -1].filter((d) => roomBeside(home, word, d)),
    d = sides.length ? sides[Math.floor(random() * sides.length)] : random() < 0.5 ? 1 : -1,
    i = d > 0 ? gs.length - 1 : 0,
    g = sides.length ? gs[i] : gs[i - d],
    s = c.size;
  const l = ledge(word),
    edge = g.offsetLeft + spotOn(g, d, s).x - l.inset,
    goal = edge - d * 43 * s;
  if (goal < 30 * s || goal > l.width - 30 * s) return false;
  if (
    c.other.perch === word &&
    (abs(c.other.along - goal) < 110 * s || c.other.along > c.along !== c.other.along > goal)
  )
    return false; // somebody is in the way
  const ready = () => !g.dataset.down && c.perch === word && c.mode === "ground",
    start = (act: Act) => {
      onFoot(g, d);
      home.teeter = { g, c, d, a: 0, act, k: sides.length ? 1 : 0.75 };
    };
  walk(c, goal, "walk", () => {
    if (!ready()) return c.do("sit", 2);
    c.face(d);
    if (!c.marla) {
      start("nudge");
      return c.do("nudge", SHOVE, () => letGoOver(home, c));
    }
    c.errand = () => {
      if (!ready()) return c.do("sit", 2);
      start("front");
      c.do("front", 3.1, () => {
        c.emote("wow");
        c.errand = () => {
          c.face(d);
          c.do("peer", 1.6, () => {
            c.emote("what");
            c.do("front", 2.2, () => c.do("groom", 3));
          });
        };
        leap(c, word, "crouch", goal, true, true, 0.8);
        setTimeout(() => letGoOver(home), 120);
      });
    };
    const { pts } = inkOf(g),
      top = min(...pts.map((p) => p[1])),
      peak = pts.filter((p) => p[1] < top + 0.04);
    leap(
      c,
      word,
      "front",
      g.offsetLeft - l.inset + (peak.reduce((a, p) => a + p[0], 0) / peak.length) * g.offsetWidth,
      true,
      true,
      0.6,
    ); // right on top of it
  });
  return true;
}

/** That was the last push. */
export function letGoOver(home: Household, by?: Resident) {
  const q = home.teeter;
  if (!q) return;
  home.teeter = undefined;
  const { g, d } = q,
    word = g.closest<HTMLElement>(".word")!,
    gs = glyphs(word),
    i = gs.indexOf(g);
  g.style.rotate = "";
  if (g.dataset.down) return;
  lastFall.set(word, performance.now());
  if (!gs[i + d] && roomBeside(home, word, d)) tipOver(home, g, d, d * q.a);
  else leanOn(home, g, d, gs[i + d], d * q.a);
  const r = g.getBoundingClientRect();
  disturb(home, r.left + view.x, r.bottom + view.y, false);
  if (by) knocked(home, by, g);
}

/** It leans as far as she pushes it, and comes back when she stops. */
export function teetering(home: Household, dt: number) {
  const q = home.teeter;
  if (!q) return;
  const { c, g } = q,
    on = c.act === q.act && c.mode === "ground",
    t = c.clock,
    want = !on
      ? 0
      : q.act === "nudge"
        ? shove(t).a * q.k
        : 7 * ease((t - 0.3) / 0.25) * 0.4 +
          7 * ease((t - 1.5) / 0.3) * 0.5 +
          sin(t * 9) * ease(t - 1.5) * 1.1;
  if (on && q.act === "front") {
    c.cat.tilt = ((q.d * q.a * PI) / 180) * 0.8;
    if (t > 1.5) {
      c.aghast = 0.2;
      c.watch = { x: c.x + q.d * 60, y: c.y + 80, t: 0.2 };
    }
  } // uh. oh no
  q.a += (want - q.a) * toward(dt, want < q.a ? 8 : 16);
  g.style.rotate = `${(q.d * q.a).toFixed(2)}deg`;
  if (!on && q.a < 0.2) {
    g.style.rotate = "";
    home.teeter = undefined;
  }
}

/** A picture got knocked crooked. It stays like that until somebody looks at it, or for a while. */
export function crook(home: Household, el: HTMLElement, d: number) {
  if (crooked.has(el)) return;
  const q = { a: 0, v: d * between(34, 52), to: d * between(1.6, 3.2), t: between(5, 8) };
  crooked.set(el, q);
  ledges.delete(el);
  const fix = () => {
    q.t = min(q.t, 0);
  };
  for (const type of ["pointerenter", "focus"])
    el.addEventListener(type, fix, { once: true, signal: home.options.signal });
}

/** It swings there, and it swings back. Whoever lies on it comes along, and opens one eye. */
export function swaying(home: Household, dt: number) {
  for (const [el, q] of crooked) {
    if (!el.isConnected) {
      crooked.delete(el);
      continue;
    }
    q.t -= dt;
    if (q.to && !home.cats.some((c) => c.perch === el)) q.t = min(q.t, 1.5); // nobody on it to keep it crooked
    if (q.t <= 0 && q.to) {
      q.to = 0;
      for (const c of home.cats) if (c.perch === el && c.asleep) rouse(home, c, false);
    }
    [q.a, q.v] = spring(q.a, q.v, q.to, 110, 7, dt);
    if (!q.to && q.t < -1.2 && abs(q.a) < 0.02 && abs(q.v) < 0.1) {
      crooked.delete(el);
      el.style.rotate = "";
    } else el.style.rotate = `${q.a.toFixed(3)}deg`;
  }
}

/** It leans over. It straightens itself out again. */
export function topple(el: HTMLElement, d: number) {
  el.dataset.down = "1";
  const lean = el.animate(
    [
      { transform: "rotate(0deg)" },
      { transform: `rotate(${d * 34}deg)`, offset: 0.5 },
      { transform: `rotate(${d * 22}deg)` },
    ],
    { duration: 700, easing: "cubic-bezier(.3,1.4,.5,1)", fill: "forwards" },
  );
  setTimeout(
    () => {
      delete el.dataset.down;
      el.animate(
        [
          { transform: `rotate(${d * 22}deg)` },
          { transform: `rotate(${-d * 5}deg)`, offset: 0.7 },
          { transform: "rotate(0deg)" },
        ],
        { duration: 600, easing: "ease-out" },
      );
      lean.cancel();
    },
    between(6000, 9000),
  );
}

/** The letters moved: so does the ledge, and nobody is left standing on air. */
export function reshape(home: Household, word: HTMLElement) {
  if (!word) return;
  const old = ledges.get(word);
  ledges.delete(word);
  const now = ledge(word),
    d = old ? old.inset - now.inset : 0; // everything on it is counted from its first letter
  if (home.toy.perch === word) home.toy.along += d;
  for (const c of home.cats) {
    if (c.flight?.to === word && !c.flight.low)
      c.flight.along = clamp(c.flight.along + d, 12, max(12, now.width - 12));
    if (c.perch !== word || c.mode !== "ground") continue;
    c.along += d;
    if (c.goal !== undefined)
      c.goal += c.loose ? d : clamp(c.goal + d, 12, max(12, now.width - 12)) - c.goal;
    if ((word === course && home.hunt?.c === c) || c.low) continue; // speed carries the hunter, nobody else
    if (c.goal !== undefined && !holds(word, c.goal, c.size))
      c.goal = foothold(word, c.goal, c.size) ?? c.goal; // where she was going is gone: the next letter along
    if (c.loose) continue;
    const e = 10 * c.size;
    if (c.along < e || c.along > now.width - e || !holds(word, c.along, c.size)) stumble(home, c);
  }
}

/** The letter under her is gone. She jumps for the nearest one that is still there, and then has a look down the hole. Or down she goes. */
export function stumble(home: Household, c: Resident, then?: () => void) {
  const on = c.perch;
  if (!on) return;
  c.loose = true; // nobody moves her about while she finds her feet
  c.goal = c.errand = undefined;
  c.zoomies = 0;
  c.emote("what");
  if (["chomp", "buzzed", "cupped"].includes(c.act) && home.fly.mode === "held")
    home.fly.free(c.x + c.cat.facing * 16 * c.size, c.y - 60 * c.size, c.size); // her mouth falls open. out it gets
  if (course === on) {
    runAlong();
    reshape(home, on);
  }
  c.loose = false;
  const l = ledge(on),
    best = foothold(on, c.along, c.size),
    hole = { x: c.x, y: c.y + 30 * c.size };
  if (best !== undefined && l.width > 70 * c.size && abs(best - c.along) < 420 * c.size) {
    c.face(best - c.along);
    c.errand =
      then ??
      (() => {
        c.face(hole.x - c.x);
        c.watch = { ...hole, t: 1.4 };
        c.do("peer", 1.2, () => c.do("phew", 2.1, () => c.do("front", 2)));
      }); // where was that
    leap(c, on, undefined, best, true, true, 0.6);
    return;
  }
  c.perch = undefined;
  c.mode = "drop";
  c.vx = c.vy = 0;
  c.do("fall", 1e9); // gravity remembers
}

/** A letter that fell over and can be put back, in view. */
export function fallen(home: Household) {
  return [...home.options.host.querySelectorAll<HTMLElement>(".glyph[data-flat]")].find((q) => {
    const r = q.getBoundingClientRect();
    return r.top > 90 && r.bottom < view.h - 30;
  });
}

/** Down beside the word, her back against the thing, and push. */
export function putBack(home: Household, c: Resident) {
  const g = fallen(home),
    word = g?.closest<HTMLElement>(".word");
  if (!g || !word?.dataset.perch || home.lift) return false;
  const d = +g.dataset.down!,
    s = c.size;
  const spot = () => {
      const l = ledge(word),
        { x, y, rest, reach } = tips(g, d);
      return { l, px: l.left - l.inset + g.offsetLeft + x, base: l.y + y - perchDrop(g), h: reach, rest };
    },
    at = spot(),
    x = at.px + d * (at.h + 20 * s);
  if (x < view.x + 20 || x > view.x + view.w - 20) return false;
  // it waits for her
  const up = restore.get(g);
  restore.delete(g);
  setTimeout(() => {
    if (!up || !g.dataset.flat || home.lift?.g === g || restore.has(g)) return; // it fell over again since, and gets up by itself
    restore.set(g, up);
    up();
  }, 16000);
  const down = () => {
    const { l, px, base, h, rest } = spot();
    if (!g.dataset.flat || c.mode !== "ground") return c.do("sit", 2);
    c.errand = () => {
      if (!g.dataset.flat || home.lift) {
        c.low = 0;
        return backOnTop(c, word);
      }
      falls.get(g)?.cancel();
      g.style.rotate = `${d * rest}deg`;
      c.cat.facing = d;
      home.lift = { c, g, d, a: rest, rest, px, base, h, strain: 0, under: 1, step: 0, was: rest, lean: 0 };
      c.do("heave", 6.4, () => stood(home, c, word));
    };
    c.face(d);
    leap(c, word, "crouch", px + d * (h + 20 * s) - l.left, true, true, 0.8);
    if (c.flight) c.flight.low = base - l.y;
  }; // beside it, not on it
  if (c.perch === word)
    return (
      walk(c, d > 0 ? at.l.width : 0, "walk", () => {
        c.face(d);
        c.do("peer", 1.1, down);
      }),
      true
    );
  return goTo(
    c,
    at.l.left + (d > 0 ? at.l.width : 0),
    at.l.y,
    false,
    () => {
      c.face(d);
      c.do("peer", 1.1, down);
    },
    word,
  );
}

/** Three goes. The first one hardly counts. */
export function lifting(home: Household, dt: number) {
  const q = home.lift;
  if (!q) return;
  const { c, g, d, px, h } = q,
    t = c.clock,
    s = c.size,
    word = g.closest<HTMLElement>(".word")!;
  if (c.act !== "heave" || c.mode !== "ground") {
    home.lift = undefined;
    g.style.rotate = "";
    delete g.dataset.down;
    tipOver(home, g, d, d * q.a);
    return;
  } // she let go
  const go = (a: number, b: number) => ease((t - a) / (b - a)),
    tries: [number, number][] = [
      [0.7, 1.7],
      [2.2, 3.4],
      [3.9, 5.2],
      [5.5, 6],
    ];
  q.strain = max(...tries.map(([a, b]) => go(a, a + 0.25) * (1 - go(b, b + 0.3))));
  // up to a quarter of the way, back a bit, further, and then it stands
  q.a =
    q.rest *
      (1 -
        0.17 * go(0.8, 1.6) +
        0.1 * go(1.75, 2) -
        0.38 * go(2.3, 3.3) +
        0.05 * go(3.45, 3.7) -
        0.34 * go(4, 5.1) -
        0.26 * go(5.55, 6)) +
    sin(t * 40) * q.strain * 0.35;
  // how steep the side of it is that she has her back against
  const e = ((q.rest - q.a) * PI) / 180;
  q.under = 1 - clamp((h * sin(e)) / s / 52, 0, 1);
  q.lean = clamp(e + 0.35, 0.75, 1.5);
  q.step = abs(q.a - q.was) > 0.12 ? sin(t * 9) : q.step * 0.9;
  q.was = q.a;
  g.style.rotate = `${(d * q.a).toFixed(2)}deg`;
  const l = ledge(word),
    x =
      px +
      d *
        (min(h * sin(e), (mix(31, 16, q.under) + 16 * sin(q.lean)) * s) / Math.tan(max(e, 0.04)) +
          // first it is her behind that pushes, and then she gets her back under it
          mix(24, 6 + 14 * (sin(q.lean) - Math.cos(q.lean)), ease((h * sin(e)) / s / 34)) * s);
  c.along += (x - l.left - c.along) * toward(dt, 18);
}

export function stood(home: Household, c: Resident, word: HTMLElement) {
  const q = home.lift;
  home.lift = undefined;
  if (!q) return;
  const { g, d } = q;
  g.style.rotate = "";
  delete g.dataset.down;
  delete g.dataset.flat;
  reshape(home, word);
  g.animate(
    [
      { rotate: `${d * 3}deg` },
      { rotate: `${-d * 5}deg`, offset: 0.35 },
      { rotate: `${d * 2}deg`, offset: 0.7 },
      { rotate: "0deg" },
    ],
    { duration: 620, easing: "ease-out" },
  );
  home.fx.puff(q.px, q.base, c.size);
  c.do("phew", 2.1, () => {
    c.emote("heart");
    backOnTop(c, word);
  });
}

/** Back on top of it. */
export function backOnTop(c: Resident, word: HTMLElement) {
  const l = ledge(word);
  leap(c, word, "front", clamp(c.x - l.left, 40 * c.size, l.width - 40 * c.size), true, true, 1);
}

/** A hand on the page, moving slowly, near Nuki. She has seen it. */
export function stalk(home: Household, dt: number) {
  const n = home.manuka;
  if (
    (home.plans.tempted -= dt) > 0 ||
    !home.mouse ||
    home.still > 0.5 ||
    home.hunt ||
    home.hunted > 0 ||
    n.mode !== "ground" ||
    n.busy ||
    n.asleep ||
    !n.visible ||
    !n.perch
  )
    return;
  home.plans.tempted = 0.5;
  const px = home.pointer.x + view.x,
    py = home.pointer.y + view.y,
    l = ledge(n.perch);
  if (
    px < l.left ||
    px > l.left + l.width ||
    abs(px - n.x) > 420 * n.size ||
    n.y - py < 0 ||
    n.y - py > 200 * n.size ||
    abs(px - n.x) < 60 * n.size
  )
    return;
  if (random() < 0.3) chaseAfter(home, n, "hand");
}
