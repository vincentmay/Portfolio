/**
 * Snow coming down: over both hills as far as the ground, where lights twinkle in it, and thinner
 * behind the words on everything in between.
 */
import { INDIGO } from "../../drawing/colours";
import { box, type Pencil, poly, type Pt } from "../../drawing/pencil";
import { type Bulb, heap, picture, round, SNOW, twinkle } from "./snow";
import { small } from "../../lib/device";
import { clamp01 } from "../../lib/maths";
import { pace } from "../../lib/pace";
import { view } from "../../lib/view";
import type { Curve } from "../earth";
import type { Field } from "../field";
import type { Land } from "../land";
import { sleigh } from "./sleigh";
import { stage } from "../wildlife/canvas";

const { cos, exp, hypot, max, min, PI, random, sin } = Math;

/** How large a picture of a flake is, and how many hands have drawn it. */
const FLAKE = 26,
  TAKES = 3;

/** Every kind of flake there is, from far away to close up, three drawings of each. */
function kinds(d: number) {
  const dot = (k: Pencil, r: number) => {
      const pts = round(0, 0, r, r * 0.94, 9).map(([x, y]): Pt => [x * (0.86 + k.r() * 0.3), y * (0.86 + k.r() * 0.3)]);
      k.fill(poly(pts));
      if (r > 2.5) k.shade(poly(pts), box(pts), -0.9, 1.5, 0.7, INDIGO, 0.6);
      k.line(pts, 0.8, INDIGO, { closed: true, passes: 1, wobble: 0.2, alpha: 0.75 });
    },
    crystal = (k: Pencil, r: number, barbs: boolean) => {
      const turn = 0.2 + k.r() * 0.16;
      for (let i = 0; i < 6; i++) {
        const a = (i * PI) / 3 + turn,
          at = (l: number, by = 0): Pt => [cos(a + by) * l * r, sin(a + by) * l * r];
        const strokes = [[at(0.06), at(0.5), at(0.92 + k.r() * 0.16)]];
        if (barbs) strokes.push([at(0.86, 0.34), at(0.56)], [at(0.86, -0.34), at(0.56)]);
        for (const [width, hue, alpha] of [[2.6, SNOW, 0.8], [1.05, INDIGO, 0.95]] as const)
          for (const s of strokes) k.line(s, width, hue, { passes: 1, wobble: 0.2, alpha });
      }
    };
  return [
    (k: Pencil) => dot(k, 1.3),
    (k: Pencil) => dot(k, 1.9),
    (k: Pencil) => dot(k, 2.7),
    (k: Pencil) => dot(k, 3.5),
    (k: Pencil) => crystal(k, 4.6, false),
    (k: Pencil) => crystal(k, 7.6, true),
  ].map((draw, kind) =>
    Array.from({ length: TAKES }, (_, take) =>
      picture([FLAKE, FLAKE], [FLAKE / 2, FLAKE / 2], d, kind * 7 + take + 2, draw),
    ),
  );
}

type Flake = { x: number; y: number; vx: number; vy: number; near: number; kind: number; sways: number };

const fresh = (w: number): Flake => {
    // most of it is far away
    const near = random() ** 1.7;
    return { x: random() * w, y: 0, vx: 0, vy: 30, near, kind: random() < 0.17 ? (near > 0.35 ? 5 : 4) : min(3, (near * 4.6) | 0), sways: random() * 6 };
  },
  /** All of it a little further down, in a wind that comes and goes. */
  fall = (flakes: Flake[], w: number, clock: number, dt: number) => {
    const wind = 9 * sin(clock * 0.23) + 5 * sin(clock * 0.61),
      // however it was blown about, it goes back to falling
      ease = 1 - exp(-dt * 1.6);
    for (const f of flakes) {
      const size = 0.45 + f.near * 0.75;
      f.vx += ((wind + 12 * sin(clock * 0.9 + f.sways)) * size - f.vx) * ease;
      f.vy += (16 + 23 * size - f.vy) * ease;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      if (f.x < -12) f.x += w + 24;
      else if (f.x > w + 12) f.x -= w + 24;
    }
  },
  /** A hand through the air at (x, y). `at` is where a flake is, as the hand sees it. */
  waft = (flakes: Flake[], x: number, y: number, by: number, reach: number, at = (f: Flake) => f.y) => {
    for (const f of flakes) {
      const [u, v] = [f.x - x, at(f) - y],
        l = hypot(u, v);
      if (l > reach || l < 1) continue;
      const push = (1 - l / reach) * by;
      f.vx += (u / l) * push;
      f.vy += (v / l) * push * 0.7;
    }
  };

/** Snow over one hill, as far as the ground, and lights that twinkle in it. */
function flurry(under: Element, signal: AbortSignal, still: boolean) {
  const flakes: Flake[] = [];
  let w = 0,
    h = 0,
    clock = 0,
    ground: Curve = () => 0,
    lights: Bulb[] = [],
    lying: ((k: Pencil) => void) | undefined,
    pictures: HTMLCanvasElement[][] = [],
    fine = 0;
  const on = stage(under, signal, still, {
    every: () => (small ? 33 : 24),
    step(dt) {
      clock += dt;
      fall(flakes, w, clock, dt);
      for (const f of flakes) if (f.y > ground(f.x) - 3) Object.assign(f, fresh(w));
      show.flies?.step(dt, w, h);
    },
    paint(boil) {
      const { c, d, k } = on;
      c.setTransform(d, 0, 0, d, 0, 0);
      k.seed(4); // it lies there: that is not redrawn with every take
      lying?.(k);
      show.flies?.paint(k, w, h, boil);
      twinkle(c, lights, clock, boil, still);
      flakes.forEach((f, i) => {
        // out of nothing at the top, not out of an edge
        const s = FLAKE * clamp01(f.y / 60);
        if (s > 1) c.drawImage(pictures[f.kind][(boil + i) % TAKES], f.x - s / 2, f.y - s / 2, s, s);
      });
    },
    poke: (x, y, fast, press) => waft(flakes, x, y, press ? 260 : fast ? 130 : 45, press ? 150 : 80),
  });
  const show = {
    /** Whoever crosses this sky. */
    flies: undefined as ReturnType<typeof sleigh> | undefined,
    fit(width: number, height: number, curve: Curve, more: { lights?: Bulb[]; lying?: typeof lying }) {
      on.place(0, 0, width, height);
      if (fine !== on.d) pictures = kinds((fine = on.d));
      // a new window is the same snow, spread out over it
      for (const f of flakes) ((f.x *= width / (w || width)), (f.y *= height / (h || height)));
      [w, h, ground] = [width, height, curve];
      ({ lights = [], lying } = more);
      const n = Math.round(max(38, min(150, (width * height) / 7600)));
      while (flakes.length < n) flakes.push({ ...fresh(w), y: random() * h });
      flakes.length = n;
      for (const f of flakes) if (f.y > ground(f.x) - 3) f.y = random() * (ground(f.x) - 3);
      on.paint();
      on.wake();
    },
  };
  return show;
}

/**
 * A little snow behind everything that is on the sheet, `between` two places on the page. It keeps its
 * place on the paper while you scroll. With reduced motion it only hangs there.
 */
export function drift(root: HTMLElement, signal: AbortSignal, still: boolean, between: () => [number, number]) {
  const canvas = document.createElement("canvas"),
    c = canvas.getContext("2d")!,
    flakes: Flake[] = [],
    d = min(small ? 1.5 : 2, devicePixelRatio || 1),
    pictures = kinds(d),
    /** So much room above and below the window that no flake is ever cut off. */
    ROOM = 20;
  let w = 0,
    h = 0,
    clock = 0,
    last = 0,
    lastY = -1,
    blank = true;
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText = "position:fixed;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none";
  root.style.isolation = "isolate"; // on the paper, and under everything else on it
  root.prepend(canvas);
  const at = (f: Flake) => {
      const span = h + ROOM * 2;
      return ((((f.y - view.y) % span) + span) % span) - ROOM;
    },
    paint = () => {
      const [from, to] = between(),
        boil = ((clock * 5) | 0) % TAKES;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.clearRect(0, 0, canvas.width, canvas.height);
      c.setTransform(d, 0, 0, d, 0, 0);
      flakes.forEach((f, i) => {
        const y = at(f),
          s = FLAKE * clamp01(min(from > 0 ? (y + view.y - from) / 60 : 1, (to - y - view.y) / 60));
        if (s > 1) c.drawImage(pictures[f.kind][(boil + i) % TAKES], f.x - s / 2, y - s / 2, s, s);
      });
    },
    fit = () => {
      const { clientWidth, clientHeight } = canvas;
      for (const f of flakes) f.x *= clientWidth / (w || clientWidth);
      [w, h] = [clientWidth, clientHeight];
      [canvas.width, canvas.height] = [w * d, h * d];
      const n = Math.round(max(14, min(80, (w * h) / 20000)));
      while (flakes.length < n) flakes.push({ ...fresh(w), y: random() * (h + ROOM * 2) });
      flakes.length = n;
      lastY = -1;
      wake();
    },
    every = small ? 40 : 28,
    wake = pace((now) => {
      if (signal.aborted) return;
      const [from, to] = between();
      if (view.y + h < from || view.y > to) {
        // not here: the hills have their own
        if (!blank) c.clearRect(0, 0, w, h);
        blank = true;
        return;
      }
      const due = now - last >= every && !still;
      if (!due && view.y === lastY) return still ? undefined : last + every;
      if (due) {
        const dt = min(0.1, (now - last) / 1000);
        clock += dt;
        last = now;
        fall(flakes, w, clock, dt);
      }
      lastY = view.y;
      blank = false;
      paint();
      return still ? undefined : last + every;
    });
  fit();
  addEventListener("scroll", wake, { passive: true, signal });
  addEventListener("resize", fit, { signal });
  if (!still)
    addEventListener("pointermove", (e) => waft(flakes, e.clientX, e.clientY, 45, 80, at), { passive: true, signal });
  signal.addEventListener("abort", () => canvas.remove());
}

/** Snow over the whole homepage. With reduced motion it hangs in the air. */
export function snowfall(root: HTMLElement, signal: AbortSignal, still: boolean) {
  const [first, second] = ["#land", "#field"].map((id) => flurry(root.querySelector(id)!, signal, still));
  let hills: [number, number] = [0, 0];
  drift(root, signal, still, () => hills);
  return {
    fit(hill: Land, end: Field) {
      hills = [hill.below, end.at.y + 60];
      first.fit(hill.w, hill.ground + hill.h * 0.12, hill.dome, { lights: hill.lights });
      const { x, y, rx, ry, jetty: j } = end.water,
        size = max(0.7, rx / 300),
        level = (x0: number, x1: number, at: number) => Array.from({ length: 24 }, (_, i): Pt => [x0 + ((x1 - x0) * i) / 23, at]);
      second.fit(end.w, y + ry, end.knoll, {
        lying: (k) => {
          // on the far half of its boards, so that there is a way out to the end for a cat
          heap(k, level(j.x0 + j.deep * 0.2, x - rx * 0.36, j.y - j.deep * 0.8), 9 * size);
          // and on the post at the end of it
          const post = j.x1 - 4;
          heap(k, level(post - 6 * size, post + 6 * size, j.y - j.deep - 18 * size).filter((_, i) => i % 4 === 0), 6 * size);
        },
      });
    },
    /** The starlings are here, and with them their sleigh. `seen` hears where it is on the first hill while it passes. */
    harness(...team: Parameters<typeof sleigh>) {
      if (!still) first.flies = sleigh(...team);
    },
  };
}
