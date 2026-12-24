/**
 * Snow on what is drawn on the sheet itself: on the letters of every drawn word, on the pictures, the
 * buttons and the nameplates, and icicles under the pictures. It is part of what it lies on, so it goes
 * along when a cat knocks a letter over.
 */
import { seeded } from "../../lib/random";
import { INDIGO, INK } from "../../drawing/colours";
import type { Pt } from "../../drawing/pencil";
import { lies, SNOW } from "./snow";

const { abs, ceil, floor, max, min, PI, random, sin } = Math;

/** How far apart the places are at which a letter is looked at from above. */
const STEP = 2;

const f = (v: number) => v.toFixed(1),
  /** Round everything, without a corner. */
  shape = (pts: Pt[]) =>
    `M${pts
      .map(([x, y], i) => {
        const [u, v] = pts[(i + 1) % pts.length],
          to = `${f((x + u) / 2)} ${f((y + v) / 2)}`;
        return i ? `${f(x)} ${f(y)} ${to}` : `${to}Q`;
      })
      .join(" ")}Z`,
  svg = (tag: string) => document.createElementNS("http://www.w3.org/2000/svg", tag);

/** The parts of a letter that snow can lie on: what you see of its outline from above, wherever that is level enough. */
function shelves(d: string) {
  const top: number[] = [];
  for (const part of d.split("Z")) {
    const n = part.match(/-?[\d.]+/g)?.map(Number) ?? [];
    for (let i = 0; i < n.length; i += 2) {
      const j = (i + 2) % n.length,
        [a, b] = n[i] < n[j] ? [i, j] : [j, i];
      for (let q = ceil(n[a] / STEP); q <= n[b] / STEP; q++) {
        const y = n[a + 1] + ((n[b + 1] - n[a + 1]) * (q * STEP - n[a])) / (n[b] - n[a] || 1);
        top[q] = min(top[q] ?? 1e9, y);
      }
    }
  }
  const runs: Pt[][] = [];
  let run: Pt[] = [];
  for (let q = 0; q <= top.length; q++) {
    const y = top[q];
    if (run.length && (y === undefined || abs(y - top[q - 1]) > STEP * 1.35)) {
      if (run.length > 3) runs.push(run);
      run = [];
    }
    if (y !== undefined) run.push([q * STEP, y]);
  }
  return runs;
}

/** The same way in `n` steps, and a little past both ends of it. */
function even(line: Pt[], n: number): Pt[] {
  const last = line.length - 1;
  return Array.from({ length: n + 1 }, (_, i) => {
    const at = (i / n) * last,
      a = min(last - 1, floor(at)),
      [x, y] = line[a],
      [u, v] = line[a + 1];
    return [x + (u - x) * (at - a) + (i / n - 0.5) * 3.4, y + (v - y) * (at - a)];
  });
}

/** Heaps of snow as one drawing, with a pencil so `wide`: where they lie, and how thick each of them is. */
function heaps(lines: [Pt[], number][], r: () => number, wide: number, droop: number) {
  let snow = "",
    shade = "";
  for (const [line, thick] of lines) {
    snow += shape(lies(line, thick, r, droop).all);
    for (let i = 1 + r() * 2; i < line.length - 2; i += 1.6 + r() * 2.4) {
      const [x, y] = line[floor(i)];
      shade += `M${f(x)} ${f(y + thick * 0.2 * droop)}l${f(thick * 0.42)} ${f(-thick * (0.3 + r() * 0.25))}`;
    }
  }
  const pen = (d: string, fill: string, hue: string, width: number, alpha = 1) =>
    `<path d="${d}" fill="${fill}" stroke="${hue}" stroke-width="${width}" opacity="${alpha}"/>`;
  return pen(snow, SNOW, INK, wide) + pen(shade, "none", INDIGO, wide * 0.8, 0.6);
}

/** Along a straight edge the wind leaves some of it bare. */
function edge(from: number, to: number, y: number, thick: number, r: () => number) {
  const lines: [Pt[], number][] = [];
  for (let x = from; x < to - 14; ) {
    const long = min(to - x, 34 + r() * r() * max(60, (to - from) * 0.42)),
      n = max(4, ceil(long / 5));
    lines.push([Array.from({ length: n + 1 }, (_, i): Pt => [x + (long * i) / n, y]), thick * (0.7 + r() * 0.5) * min(1, 0.45 + long / 90)]);
    x += long + 8 + r() * r() * 130;
  }
  return heaps(lines, r, 1.4, 0.45);
}

/** Icicles along the bottom edge: a few here and a few there, the longest of them in the middle of each lot. */
function icicles(wide: number, y: number, long: number, r: () => number) {
  let ice = "",
    light = "";
  for (let x = 4 + r() * 30; x < wide - 30; x += 50 + r() * wide * 0.3) {
    const n = 2 + floor(r() * 5);
    for (let i = 0; i < n && x < wide - 10; i++) {
      const w = 5 + r() * 4.5,
        l = max(5, long * (0.3 + 0.7 * sin(((i + 0.7) / (n + 0.4)) * PI)) * (0.45 + r() * 0.55)),
        tip = x + w * (0.42 + r() * 0.16);
      // broad where it hangs on, and then a needle
      ice += `M${f(x)} ${f(y)}Q${f(tip - w * 0.16)} ${f(y + l * 0.3)} ${f(tip)} ${f(y + l)}Q${f(tip + w * 0.2)} ${f(y + l * 0.3)} ${f(x + w)} ${f(y)}Z`;
      if (l > 9) light += `M${f(tip + w * 0.12)} ${f(y + 2)}L${f(tip + 0.3)} ${f(y + l * 0.5)}`;
      x += w + 1 + r() * 9;
    }
  }
  return `<path d="${ice}" fill="${SNOW}" stroke="${INK}" stroke-width="1.2"/><path d="${light}" fill="none" stroke="${INDIGO}" stroke-width="1.1" opacity=".7"/>`;
}

export function frost(root: HTMLElement, signal: AbortSignal, still: boolean) {
  const added: Element[] = [],
    /** It settles, a moment later here than there. */
    settle = (el: Element) =>
      still ||
      el.animate([{ opacity: 0, transform: "translateY(-5px)" }, {}], {
        duration: 700,
        delay: random() * 500,
        easing: "ease-out",
        fill: "backwards",
      }),
    pen = (el: Element) => {
      el.setAttribute("stroke-linecap", "round");
      el.setAttribute("stroke-linejoin", "round");
      added.push(el);
    };
  // not on the name and the address: those are inside the hills, under the grass
  root.querySelectorAll(".glyph").forEach((glyph, i) => {
    const d = !glyph.closest(".name, .soil") && glyph.querySelector("path")?.getAttribute("d");
    if (!d) return;
    const r = seeded(300 + i),
      on = svg("g");
    on.innerHTML = heaps(
      shelves(d).map((line) => [even(line, max(7, floor(line.length / 2))), 11 * (0.8 + r() * 0.4) * min(1, 0.6 + line.length / 45)]),
      r,
      1.9,
      1,
    );
    pen(on);
    glyph.querySelector("svg")!.append(on);
    settle(on);
  });
  // everything with an edge
  const boxes = new Map<Element, (w: number, h: number) => string>();
  root.querySelectorAll<HTMLElement>(".shot, .cta, .plate, .me figure").forEach((el, i) => {
    const own = svg("svg"),
      figure = el.matches("figure"),
      shot = el.matches(".shot");
    pen(own);
    own.setAttribute("class", "frost");
    own.setAttribute("aria-hidden", "true");
    el.append(own);
    if (getComputedStyle(el).position === "static") el.style.position = "relative";
    own.setAttribute("style", `position:absolute;left:${-el.clientLeft}px;top:${-el.clientTop}px;width:1px;height:1px;overflow:visible;pointer-events:none`);
    boxes.set(el, (w, h) => {
      const r = seeded(500 + i),
        big = min(1, 0.55 + w / 900);
      // the portrait has no top edge, but a sill
      if (figure) return edge(w * 0.03, w * 0.985, h, 10 * big, r);
      return edge(-3, w + 3, 0, (shot ? 10 : 7) * big, r) + (shot ? icicles(w, h, 34 * big, r) : "");
    });
    settle(own);
  });
  const fit = new ResizeObserver((all) => {
    for (const { target } of all) {
      const { offsetWidth: w, offsetHeight: h } = target as HTMLElement;
      target.querySelector(":scope > .frost")!.innerHTML = boxes.get(target)!(w, h);
    }
  });
  for (const el of boxes.keys()) fit.observe(el);
  signal.addEventListener("abort", () => {
    fit.disconnect();
    for (const el of added) el.remove();
  });
}
