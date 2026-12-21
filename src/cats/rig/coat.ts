/**
 * Her fur, painted once onto a flat sheet: hair by hair, the way it lies, from her nose backwards
 * and down her legs. Where a hair is on the sheet says where it is on her, and her markings say
 * what colour she is there, so nothing stops at a seam between two parts of her.
 */
import type { Cat } from "./cat";
import { skeleton } from "./bones";
import { flesh } from "./flesh";
import { type Coat, hand, type Ink } from "./look";
import { paintHead } from "./faces";
import { manuka, marla, type Spot, spotOf } from "./markings";
import { patches, SHEET, type Where } from "./patches";
import type { Pt } from "./pencil";
import { Clay, type Part, STRIDE } from "./solid";
import { strand } from "./tail";
import { seeded } from "../../lib/random";

const { PI, sin, cos, floor, min, max, sqrt, hypot, abs } = Math;

/** How many pixels one of her units gets. */
const FINE = 6;

const made = new Map<Coat, HTMLCanvasElement>();

/** `still` is her, standing: what she is measured on. */
export function coatOf(coat: Coat, still: () => Cat) {
  let sheet = made.get(coat);
  if (!sheet) made.set(coat, (sheet = paint(still())));
  return sheet;
}

/** #rrggbb, a little lighter or darker. */
const tone = (hex: string, by: number) => {
  const to = by < 0 ? 0 : 255;
  return `#${[1, 3, 5]
    .map((i) => {
      const v = parseInt(hex.slice(i, i + 2), 16);
      return Math.round(v + (to - v) * abs(by))
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
};

const KIND: Record<Where, Spot["part"] | "head"> = {
  trunk: "trunk",
  neck: "neck",
  thighR: "thigh",
  thighL: "thigh",
  foreR: "fore",
  foreL: "fore",
  hindR: "hind",
  hindL: "hind",
  tail: "tail",
  pawFR: "paw",
  pawFL: "paw",
  pawHR: "paw",
  pawHL: "paw",
  face: "head",
  nape: "head",
  earOut: "ear",
  earIn: "ear",
};

function paint(cat: Cat) {
  const sheet = document.createElement("canvas");
  sheet.width = SHEET[0] * FINE;
  sheet.height = SHEET[1] * FINE;
  const c = sheet.getContext("2d")!,
    { ink, coat } = cat,
    { over, vary } = hand.fur,
    // stripes run across the hair, and long strokes would wash them out
    short = coat === "tabby" ? 0.58 : 1,
    long = hand.fur.long * short,
    wide = hand.fur.wide * short ** 0.5,
    marks = coat === "calico" ? manuka : marla;
  c.scale(FINE, FINE);
  c.lineCap = c.lineJoin = "round";
  c.fillStyle = ink.base;
  c.fillRect(0, 0, ...SHEET);

  // she stands still for this, and is measured
  const bones = skeleton(cat),
    clay = new Clay().clear();
  flesh(cat, bones, strand(cat, bones), clay, Infinity);
  const { data } = clay,
    read = (part: Part, i: number, j: number, o: number) =>
      data[(part.first + i * part.wide + j) * STRIDE + o];
  let high = 0,
    broad = 0;
  const trunk = clay.parts.find((q) => q.patch === patches.trunk)!;
  for (let i = 0; i < trunk.rows * trunk.wide; i++) {
    high = max(high, -data[(trunk.first + i) * STRIDE + 1]);
    broad = max(broad, data[(trunk.first + i) * STRIDE + 2]);
  }

  const shades = new Map<string, string[]>(),
    colour = (name: string, r: () => number) => {
      const hex = name[0] === "#" ? name : ink[name as keyof Ink];
      let all = shades.get(hex);
      if (!all)
        shades.set(
          hex,
          (all = [-1.2, 0, 0, 0, 0, 0, 0, 1].map((v) => tone(hex, v * vary))),
        );
      return all[floor(r() * all.length)];
    };
  /** One hair, from its root: thin, then as wide as it gets, then to a point. */
  const hair = ([x, y]: Pt, [u, v]: Pt, l: number, w: number, bow: number) => {
    const X = x + u * l - v * bow,
      Y = y + v * l + u * bow,
      mx = x + u * l * 0.45,
      my = y + v * l * 0.45;
    c.beginPath();
    c.moveTo(x - u * w * 0.4, y - v * w * 0.4);
    c.quadraticCurveTo(mx - v * w, my + u * w, X, Y);
    c.quadraticCurveTo(mx + v * w, my - u * w, x - u * w * 0.4, y - v * w * 0.4);
    c.fill();
  };

  for (const [index, where] of (Object.keys(patches) as Where[]).entries()) {
    const patch = patches[where],
      [x, y, w, h] = [patch[0] * SHEET[0], patch[1] * SHEET[1], patch[2] * SHEET[0], patch[3] * SHEET[1]],
      kind = KIND[where],
      r = seeded(index * 17 + 5),
      part = clay.parts.find((q) => q.patch === patch)!;
    if (kind === "head") {
      paintHead(c, coat, ink, where === "nape", [x, y, w], tone);
      continue;
    }
    if (kind === "ear") {
      ear(c, cat, where === "earIn", [x, y, w, h]);
      continue;
    }
    const spot = spotOf(kind);
    /** What is at a place on the patch, and which way hair lies there on the sheet. False: nothing is. */
    const look = (u: number, v: number): Pt | false => {
      let i = 0,
        t = 0,
        J = v * (part.wide - 1);
      if (part.disc) {
        const [p, q] = [(u - 0.5) / 0.49, (0.5 - v) / 0.49],
          I = hypot(p, q) * (part.rows - 1),
          a = Math.atan2(q, p) / (2 * PI);
        if (I > part.rows - 0.9) return false;
        i = min(part.rows - 2, floor(I));
        t = min(1, I - i);
        J = (a - floor(a)) * (part.wide - 1);
      } else {
        const goal = patch[0] + patch[2] * u;
        while (i < part.rows - 2 && read(part, i + 1, 0, 6) < goal) i++;
        const from = read(part, i, 0, 6);
        t = min(1, max(0, (goal - from) / (read(part, i + 1, 0, 6) - from || 1)));
      }
      J = min(part.wide - 1.001, max(0, J));
      const j = floor(J),
        k = J - j,
        get = (o: number) =>
          (read(part, i, j, o) * (1 - k) + read(part, i, j + 1, o) * k) * (1 - t) +
          (read(part, i + 1, j, o) * (1 - k) + read(part, i + 1, j + 1, o) * k) * t,
        z = get(2);
      spot.a = (get(0) - bones.hip[0]) / (bones.chest[0] - bones.hip[0]);
      spot.h = -get(1) / high;
      spot.z = abs(z) / broad;
      spot.up = kind === "neck" ? cos((v - 0.5) * 2 * PI) : -get(4);
      spot.front = get(3);
      spot.s = u;
      spot.round = v - 0.5;
      spot.right = kind === "trunk" || kind === "neck" || kind === "tail" ? v > 0.5 : where.endsWith("R");
      if (kind === "thigh") return [0.93, 0.37];
      if (kind !== "trunk" && kind !== "neck") return [1, 0];
      // back along her, and down. on her breast and her rump, down is towards the middle from above and away from it below
      const q = sin((v - 0.5) * 2 * PI),
        e = kind === "trunk" ? Math.sign(spot.front) * max(0, abs(spot.front) * 1.6 - 0.6) : 0,
        s = -1 + abs(e) + cos((v - 0.5) * 2 * PI) * e,
        d = q * (0.45 + abs(e) * 0.8),
        l = hypot(s, d) || 1;
      return [s / l, d / l];
    };
    c.save();
    c.beginPath();
    if (part.disc) c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 2 * PI);
    else c.rect(x - 1, y - 1, w + 2, h + 2);
    c.clip();
    for (let v = 0; v < h; v += 2)
      for (let u = 0; u < w; u += 2) {
        if (!look((u + 1) / w, min(0.999, (v + 1) / h))) continue;
        c.fillStyle = colour(marks(spot, () => 0.5), () => 0.5);
        c.fillRect(x + u, y + v, 2.1, 2.1);
      }
    // hair nearer her nose lies over the hair behind it, so that is painted first
    const small = kind === "paw" ? 0.6 : kind === "fore" || kind === "hind" ? 0.75 : 1,
      n = Math.round((w * h * over) / (long * wide * small * small * 0.5)),
      all = Array.from({ length: n }, (_, i): [number, number, number] => {
        const u = (i + r()) / n,
          v = r();
        return [u, v, u];
      });
    if (kind !== "trunk" && kind !== "neck") all.reverse();
    for (const [u, v] of all) {
      const d = look(u, v);
      if (!d) continue;
      c.fillStyle = colour(marks(spot, r), r);
      const tilt = (r() - 0.5) * 0.5,
        [a, b] = [cos(tilt), sin(tilt)],
        l = long * small * (0.65 + r() * 0.7);
      // the middle of it is what has that colour, or everything on her would be half a hair further back
      hair(
        [x + u * w - d[0] * l * 0.45, y + v * h - d[1] * l * 0.45],
        [d[0] * a - d[1] * b, d[0] * b + d[1] * a],
        l,
        wide * small * (0.7 + r() * 0.6),
        (r() - 0.5) * long * 0.2,
      );
    }
    c.restore();
    if (kind === "paw") toes(c, cat, where, [x, y, w, h]);
  }
  return sheet;
}

/** Three gaps between four toes, and what is under them. Manuka's back right foot was crushed once: it has two toes left. */
function toes(c: CanvasRenderingContext2D, cat: Cat, where: Where, [x, y, w, h]: number[]) {
  const { ink, look } = cat,
    calico = cat.coat === "calico",
    crushed = calico && where === "pawHR";
  c.save();
  c.beginPath();
  c.rect(x - 1, y - 1, w + 2, h + 2);
  c.clip();
  /** Along the paw, and how far round it: 0 is the back of it, a half is underneath, and more than 0 is towards her right. */
  const at = (s: number, a: number): Pt => [x + w * s, y + h * (0.5 + a)],
    blot = (s: number, a: number, rs: number, ra: number, color: string) => {
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(...at(s, a), w * rs, h * ra, 0, 0, PI * 2);
      c.fill();
    };
  /** Straight over the front of the paw, between two toes: from above it to underneath. */
  const gap = (z: number, top = 0.7) =>
    Array.from({ length: 9 }, (_, i): Pt => {
      const q = sqrt(1 - z * z),
        b = top - (i / 8) * (top + 0.25);
      return at((1 + q * cos(b)) / 2, Math.atan2(z, q * max(0.02, sin(b) + 0.25)) / (2 * PI));
    });
  // Marla stepped into the milk once: two toes of her right front paw, and a bit of the left one
  if (!calico && (where === "pawFR" || where === "pawFL")) {
    const right = where === "pawFR";
    c.fillStyle = ink.white;
    c.beginPath();
    for (const p of [...gap(right ? -0.54 : 0.04, 1.4), ...gap(0.54, 1.4).reverse()]) c.lineTo(...p);
    c.globalAlpha = right ? 1 : 0.55;
    c.fill();
    c.globalAlpha = 1;
  }
  if (calico && where === "pawFL") blot(0.84, -0.2, 0.2, 0.1, ink.base); // the outer toe
  c.strokeStyle = look.lead;
  c.lineWidth = 0.85;
  for (const z of crushed ? [0.05] : [-0.52, 0, 0.52]) {
    c.beginPath();
    for (const p of gap(z)) c.lineTo(...p);
    c.stroke();
  }
  const pink = "#d58f86",
    black = "#2a2220";
  for (const side of [-1, 1]) {
    // under it: on both edges of the patch, which meet there
    if (crushed) {
      blot(0.42, side * 0.5, 0.1, 0.06, pink);
      blot(0.76, side * 0.5, 0.13, 0.1, pink);
      blot(0.79, side * 0.43, 0.1, 0.055, black);
      continue;
    }
    const pad = calico ? pink : "#4b3d37";
    blot(0.44, side * 0.5, 0.15, 0.11, pad);
    for (const a of [0.46, 0.36]) blot(0.79, side * a, 0.07, 0.032, pad);
  }
  c.restore();
}

/** An ear, spread out: its tip at the top, the side nearer the middle of her head on the left. */
function ear(c: CanvasRenderingContext2D, cat: Cat, inside: boolean, [x, y, w, h]: number[]) {
  const { ink } = cat,
    r = seeded(92),
    calico = cat.coat === "calico",
    fur = calico ? ink.base : ink.back;
  c.save();
  c.beginPath();
  c.rect(x - 1, y - 1, w + 2, h + 2);
  c.clip();
  c.fillStyle = inside ? ink.ear : fur;
  c.fillRect(x - 1, y - 1, w + 2, h + 2);
  const lick = (u: number, v: number, U: number, V: number, wide: number, color: string) => {
    c.fillStyle = color;
    const [a, b, A, B] = [x + u * w, y + v * h, x + U * w, y + V * h],
      l = hypot(A - a, B - b) || 1,
      [p, q] = [(-(B - b) / l) * wide, ((A - a) / l) * wide];
    c.beginPath();
    c.moveTo(a - p * 0.4, b - q * 0.4);
    c.quadraticCurveTo((a + A) / 2 + p, (b + B) / 2 + q, A, B);
    c.quadraticCurveTo((a + A) / 2 - p, (b + B) / 2 - q, a + p * 0.4, b + q * 0.4);
    c.fill();
  };
  if (inside) {
    // darker deep down. fur grows in over the edge, most of it from the side nearer the middle, and a few pale tufts at the bottom
    const g = c.createLinearGradient(x, y + h, x + w * 0.5, y + h * 0.3);
    g.addColorStop(0, ink.deep);
    g.addColorStop(1, `${ink.deep}00`);
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.fillStyle = fur;
    c.beginPath();
    c.moveTo(x - 1, y - 1);
    c.lineTo(x + w + 1, y - 1);
    c.lineTo(x + w + 1, y + h + 1);
    for (const [u, v] of [[0.9, 1.02], [0.88, 0.7], [0.8, 0.4], [0.6, 0.24], [0.44, 0.28], [0.3, 0.46], [0.24, 0.7], [0.2, 1.02]])
      c.lineTo(x + u * w, y + v * h);
    c.lineTo(x - 1, y + h + 1);
    c.fill();
    for (const v of [0.62, 0.78, 0.94]) lick(0.1, v, 0.5, v - 0.2, 2, fur);
    const pale = calico ? ink.glow : ink.white;
    lick(0.12, 1.06, 0.52, 0.66, 2.6, pale);
    lick(0.3, 1.08, 0.66, 0.76, 2.2, pale);
    lick(0.92, 1.05, 0.76, 0.72, 2, fur);
    lick(0.76, 1.06, 0.64, 0.86, 1.6, fur);
  } else
    for (let i = 0; i < 60; i++) {
      const u = r(),
        v = 1 - i / 60,
        q = r();
      lick(
        u,
        v,
        u + (r() - 0.5) * 0.1,
        v - 0.2 - r() * 0.15,
        hand.fur.wide * 0.5,
        calico ? (q < 0.12 ? ink.hint : ink.base) : v < 0.35 || q < 0.4 ? ink.dark : q < 0.6 ? ink.base : ink.back,
      );
    }
  c.restore();
}
