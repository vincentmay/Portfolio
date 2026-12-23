/**
 * Pencil drawings as SVG: scribbles, lines that go over themselves, boxes with corners that
 * overshoot. They come out the same every time, so the server and the browser agree.
 */
import { lettering } from "./alphabet";
import { INDIGO } from "./colours";
import { seeded } from "../lib/random";
import type { Pt } from "./pencil";
import type { Logo } from "./toolLogos";

const { cos, sin, hypot, max, min } = Math;
const f = (v: number) => v.toFixed(1);

/** Colouring in: one long stroke, back and forth over a box, without lifting the pencil. `bleed` is how far it misses the edge. */
export function scrawl(w: number, h: number, { gap = 8, angle = -0.9, seed = 1, bleed = 0 } = {}) {
  const r = seeded(seed),
    cx = w / 2,
    cy = h / 2,
    reach = hypot(w, h) / 2,
    ux = cos(angle),
    uy = sin(angle);
  let d = "",
    side = 1,
    px = 0,
    py = 0;
  for (let t = -reach; t <= reach; t += gap * (0.6 + r() * 0.8)) {
    const x = cx - uy * t,
      y = cy + ux * t;
    let a = -1e9,
      b = 1e9;
    for (const [o, u, size] of [
      [x, ux, w],
      [y, uy, h],
    ])
      if (Math.abs(u) > 1e-6) {
        const p = -o / u,
          q = (size - o) / u;
        a = max(a, min(p, q));
        b = min(b, max(p, q));
      }
    if (b - a < 2) continue;
    const k = (side > 0 ? b : a) + side * (r() * 2 - 1) * bleed,
      nx = x + ux * k,
      ny = y + uy * k,
      bow = (r() - 0.5) * gap * 1.6;
    d += d
      ? `Q${f((px + nx) / 2 - uy * bow)} ${f((py + ny) / 2 + ux * bow)} ${f(nx)} ${f(ny)}`
      : `M${f(nx)} ${f(ny)}`;
    px = nx;
    py = ny;
    side = -side;
  }
  return d;
}

/** A line drawn by hand, more than once and never quite in the same place. */
export function rough(pts: Pt[], { seed = 1, wobble = 1.4, passes = 2, step = 34 } = {}) {
  const r = seeded(seed);
  let d = "";
  for (let n = 0; n < passes; n++) {
    const line: Pt[] = [];
    pts.forEach((p, i) => {
      const q = pts[i + 1];
      if (!q) return line.push(p);
      const m = max(1, Math.round(hypot(q[0] - p[0], q[1] - p[1]) / step));
      for (let k = 0; k < m; k++)
        line.push([p[0] + ((q[0] - p[0]) * k) / m, p[1] + ((q[1] - p[1]) * k) / m]);
    });
    const at = line.map(([x, y]): Pt => [
      x + (r() - 0.5) * wobble * 2,
      y + (r() - 0.5) * wobble * 2,
    ]);
    d += `M${f(at[0][0])} ${f(at[0][1])}`;
    for (let i = 1; i < at.length - 1; i++)
      d += `Q${f(at[i][0])} ${f(at[i][1])} ${f((at[i][0] + at[i + 1][0]) / 2)} ${f((at[i][1] + at[i + 1][1]) / 2)}`;
    d += `L${f(at[at.length - 1][0])} ${f(at[at.length - 1][1])}`;
  }
  return d;
}

/** A box out of four separate strokes. It stretches with whatever it goes around. */
export function frame(seed: number) {
  const r = seeded(seed),
    o = () => 4 + r() * 12,
    w = 1000,
    h = 625,
    side = (a: Pt, b: Pt, i: number) =>
      `<path d="${rough([a, b], { seed: seed * 9 + i, wobble: 1.2, step: 130 })}"/>`;
  return `<svg class="frame" viewBox="0 0 ${w} ${h}" preserveAspectRatio="none">${side([-o(), 0], [w + o(), 1], 1)}${side([w, -o()], [w - 1, h + o()], 2)}${side([w + o(), h], [-o(), h - 1], 3)}${side([0, h + o()], [1, -o()], 4)}</svg>`;
}

/** A patch of scribble, to go behind something. */
export const patch = (w: number, h: number, seed: number, gap = 15, width = 5, bleed = 16) =>
  `<svg class="patch" viewBox="0 0 ${w} ${h}"><path d="${scrawl(w, h, { gap, seed, bleed, angle: -0.82 })}" fill="none" stroke="currentColor" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round"/></svg>`;

export const underline = (seed: number) =>
  `<svg class="under" viewBox="0 0 200 12" preserveAspectRatio="none"><path d="${rough(
    [
      [2, 5],
      [70, 4],
      [140, 6],
      [197, 4],
    ],
    { seed, wobble: 1, passes: 1 },
  )}${rough(
    [
      [194, 8],
      [120, 9],
      [30, 8],
    ],
    { seed: seed + 1, wobble: 1, passes: 1 },
  ).replace("M", "L")}"/></svg>`;

/**
 * A logo drawn the way the lettering is: its outline traced, its inside coloured in with two layers
 * of pencil. Logos are one-colour paths, so their holes stay paper.
 */
export function brand({ d, box = "0 0 24 24" }: Logo, seed: number) {
  const [x, y, w, h] = box.trim().split(/[\s,]+/).map(Number),
    k = max(w, h) / 24,
    id = `b${seed}`,
    fill = (gap: number, angle: number, width: number, o: number) =>
      `<path d="${scrawl(w / k, h / k, { gap, angle, seed: seed * 13 + o, bleed: 1 })}" transform="translate(${x} ${y}) scale(${f(k)})" stroke-width="${width}"/>`;
  return `<svg class="brand" viewBox="${box}"><clipPath id="${id}"><path d="${d}"/></clipPath><g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><g clip-path="url(#${id})">${fill(1.7, -0.95, 1, 1)}${fill(2.2, -0.55, 0.6, 2)}</g><path d="${d}"/></g></svg>`;
}

/** The arrow on a link that leaves the site: a stroke and a head, drawn in one go. */
export const exitArrow = (seed: number) =>
  `<svg class="out" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="${rough(
    [
      [4, 20],
      [19, 5],
    ],
    { seed, wobble: 0.6, step: 8 },
  )}${rough(
    [
      [8, 4.5],
      [19.5, 4.5],
      [19.5, 16],
    ],
    { seed: seed + 1, wobble: 0.6, step: 6 },
  )}" stroke-width="2.4"/></svg>`;

/**
 * A loop round something, drawn a little more than once round and never quite closed. It keeps close
 * to the corners of the box, so that it goes round the words and not through their neighbours.
 */
export function ring(x: number, y: number, w: number, h: number, seed: number) {
  const r = seeded(seed),
    from = -2.5 + r() * 0.7,
    turn = Math.PI * 2 * (1.05 + r() * 0.06),
    corner = (v: number) => Math.sign(v) * Math.abs(v) ** 0.5,
    pts: Pt[] = [];
  for (let i = 0; i <= 36; i++) {
    const a = from + (turn * i) / 36,
      out = 5 + (i / 36) * 6 + (r() - 0.5) * 2.4;
    pts.push([
      x + w / 2 + corner(cos(a)) * (w / 2 + out),
      y + h / 2 + corner(sin(a)) * (h / 2 + out),
    ]);
  }
  return rough(pts, { seed, wobble: 0.8, passes: 1, step: 1e4 });
}

/** A quick line under something. */
export const strike = (x: number, y: number, w: number, seed: number) =>
  rough(
    [
      [x - 6, y + 3],
      [x + w * 0.4, y + 1],
      [x + w + 8, y + 2],
    ],
    { seed, wobble: 1.1, passes: 1, step: 70 },
  );

/** An arrow with a bend in it, from a note to what it is about. */
export function arrow(a: Pt, b: Pt, seed: number) {
  const r = seeded(seed),
    bend = (r() > 0.5 ? 1 : -1) * (0.12 + r() * 0.1),
    mx = (a[0] + b[0]) / 2 - (b[1] - a[1]) * bend,
    my = (a[1] + b[1]) / 2 + (b[0] - a[0]) * bend,
    pts: Pt[] = [];
  for (let i = 0; i <= 10; i++) {
    const t = i / 10,
      u = 1 - t;
    pts.push([u * u * a[0] + 2 * u * t * mx + t * t * b[0], u * u * a[1] + 2 * u * t * my + t * t * b[1]]);
  }
  const into = Math.atan2(b[1] - my, b[0] - mx),
    size = min(22, hypot(b[0] - a[0], b[1] - a[1]) * 0.35),
    head = (s: number): Pt => [b[0] - cos(into + s) * size, b[1] - sin(into + s) * size];
  return (
    rough(pts, { seed, wobble: 1.2, passes: 1, step: 1e4 }) +
    rough([head(0.5), b, head(-0.45)], { seed: seed + 1, wobble: 0.8, passes: 1, step: 1e4 }).replace("M", "L")
  );
}

const STAR = "M0-50Q4-6 34 0Q4 6 0 50Q-4 6-34 0Q-4-6 0-50Z";
/** The star from his necklace, coloured in three times. The three take turns, so it never sits still. */
export function star(id: string, gap = 5, width = 3.4) {
  const take = (n: number) =>
    `<g><path clip-path="url(#${id})" d="${scrawl(68, 100, { gap, seed: 40 + n, angle: -0.95 + n * 0.12 })}" transform="translate(-34-50)" stroke-width="${width}"/><path d="${rough(
      [
        [0, -50],
        [4, -14],
        [13, -4],
        [34, 0],
        [13, 4],
        [4, 14],
        [0, 50],
        [-4, 14],
        [-13, 4],
        [-34, 0],
        [-13, -4],
        [-4, -14],
        [0, -50],
      ],
      { seed: 60 + n, wobble: 0.8, step: 14 },
    )}" stroke-width="2.2"/></g>`;
  return `<clipPath id="${id}"><path transform="translate(34 50)" d="${STAR}"/></clipPath><path d="${STAR}" fill="currentColor" opacity=".3"/><g class="boil" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">${[0, 1, 2].map(take).join("")}</g>`;
}

export type Look = "ink" | "pencil" | "outline";
/**
 * Letters somebody coloured in with a soft pencil, or only sketched so far. Every letter is its own
 * drawing, so a cat can knock one over. Outlines go round the whole letter, never round its parts.
 */
export function word(text: string, seed: number, look: Look = "pencil") {
  const l = lettering(text, 100, 0.145, seed, 0.2),
    h = l.height,
    pad = 22;
  const letters = l.boxes.map((g, i) => {
    const x0 = g.x - pad,
      w = g.w + pad * 2,
      id = `w${seed}-${i}`,
      fill = (gap: number, angle: number, width: number, o: number) =>
        `<g clip-path="url(#${id})"><path d="${scrawl(w, h, { gap, angle, seed: seed * 13 + i * 3 + o })}" transform="translate(${x0.toFixed(1)} 0)" stroke-width="${width}"/></g>`;
    const body =
      look === "ink"
        ? `<path d="${g.d}" fill="currentColor"/>`
        : `<clipPath id="${id}"><path d="${g.d}"/></clipPath><g fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round">${
            look === "pencil"
              ? `<path d="${g.d}" stroke-width="3.4"/><path d="${g.d}" fill="var(--bone)" stroke="none"/><path d="${g.d}" fill="currentColor" fill-opacity=".5" stroke="none"/>${fill(4.6, -0.95, 3, 1)}${fill(6, -0.6, 2, 2)}`
              : `<path d="${g.d}" stroke-width="1.4" transform="translate(1.4 -1.2)" opacity=".6"/><path d="${g.d}" stroke-width="3.6"/><path d="${g.d}" fill="var(--bone)" stroke="none"/>${fill(8, -0.9, 1.5, 1)}`
          }</g>`;
    return {
      char: g.char,
      left: x0,
      width: w,
      svg: `<svg class="lettering" viewBox="${x0.toFixed(1)} 0 ${w.toFixed(1)} ${h.toFixed(1)}" aria-hidden="true">${body}</svg>`,
    };
  });
  return { width: l.width, height: h, letters };
}

/**
 * The other signpost, at the end of the page: the same wood as the one on the first hill, pointing
 * back the other way, with a letter hanging off it on two bits of string. On hover the letter swings.
 */
export function letterSign(paper: string) {
  const line = (pts: Pt[], seed: number, width = 4) =>
    `<path d="${rough(pts, { seed, wobble: 0.8, step: 22 })}" stroke-width="${width}"/>`;
  return `<svg viewBox="0 0 250 236" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
<path d="M126 74L123 234L141 235L138 72Z" fill="currentColor" stroke="none"/>
<path d="M243 20L128 13L16 17L12 48L17 80L134 82L242 77L246 49Z" fill="${paper}" stroke-width="5"/>
<path d="M232 66Q192 70 156 67M98 26Q66 22 34 25" stroke-width="1.6" opacity=".5"/>
<circle cx="132" cy="24" r="2.6" fill="currentColor" stroke="none"/><circle cx="132" cy="71" r="2.6" fill="currentColor" stroke="none"/>
<g class="letter">${line(
    [
      [104, 80],
      [100, 112],
    ],
    3,
    2,
  )}${line(
    [
      [160, 80],
      [164, 112],
    ],
    4,
    2,
  )}
<path d="M84 112H180V172H84Z" fill="${paper}" stroke="none"/>${line(
    [
      [84, 112],
      [180, 112],
      [180, 172],
      [84, 172],
      [84, 112],
    ],
    5,
    3.6,
  )}${line(
    [
      [84, 112],
      [132, 146],
      [180, 112],
    ],
    6,
    3,
  )}${line(
    [
      [84, 172],
      [118, 138],
    ],
    7,
    2.4,
  )}${line(
    [
      [180, 172],
      [146, 138],
    ],
    8,
    2.4,
  )}
<path d="M132 134L134.6 141.4L142 144L134.6 146.6L132 154L129.4 146.6L122 144L129.4 141.4Z" fill="${INDIGO}" stroke-width="1.6"/></g></svg>`;
}
