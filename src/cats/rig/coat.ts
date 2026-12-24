/**
 * Her fur, painted once onto a flat sheet: hair by hair, the way it lies, from her nose backwards
 * and down her legs. Where a hair is on the sheet says where it is on her, and her markings say
 * what colour she is there, so nothing stops at a seam between two parts of her.
 */
import type { Cat } from "./cat";
import { skeleton } from "./bones";
import { flesh } from "./flesh";
import { type Coat, hand, type Ink } from "./look";
import { lonLat, manuka, marla, type Spot, spotOf } from "./markings";
import { felt, patches, ribbon, SHEET, type Where } from "./patches";
import { channels } from "../../drawing/colours";
import type { Pt } from "../../drawing/pencil";
import { paintFelt } from "./plush";
import { offDisc } from "./skull";
import { Clay, type Part, type Patch, STRIDE, type V3 } from "./solid";
import { festive, type Outfit, paintTie, wears } from "./outfit";
import { strand } from "./tail";
import { seeded } from "../../lib/random";

const { PI, sin, cos, floor, min, max, sqrt, hypot, abs } = Math;

/** How many pixels one of her units gets. */
const FINE = 6;

const made = new Map<string, HTMLCanvasElement>();
/** Coats that are being painted, a bit at a time. */
const wet = new Map<string, Generator<void, HTMLCanvasElement>>();

/** One bit of a coat, or all of the rest of it. */
function brush(coat: Coat, outfit: Outfit, still: () => Cat, all: boolean) {
  const key = coat + outfit;
  if (made.has(key)) return true;
  let work = wet.get(key);
  if (!work) wet.set(key, (work = paint(still(), outfit, outfit === "fur" ? undefined : coatOf(coat, "fur", still))));
  let step = work.next();
  while (all && !step.done) step = work.next();
  if (step.done) {
    made.set(key, step.value);
    wet.delete(key);
  }
  return !!step.done;
}

/** Her fur, or her fur with her clothes on. `still` is her, standing: what she is measured on. */
export function coatOf(coat: Coat, outfit: Outfit, still: () => Cat): HTMLCanvasElement {
  brush(coat, outfit, still, true);
  return made.get(coat + outfit)!;
}

/** Paints it while nobody is waiting for anything, a few milliseconds at a time, so that nothing on the page stops for it. */
export async function coatIn(coat: Coat, outfit: Outfit, still: () => Cat, signal: AbortSignal) {
  for (let done = false; !done && !signal.aborted; ) {
    await new Promise((go) => setTimeout(go));
    for (const until = performance.now() + 6; !done && performance.now() < until; )
      done = brush(coat, outfit, still, false);
  }
}

/** #rrggbb, a little lighter or darker. */
const tone = (hex: string, by: number) => {
  const to = by < 0 ? 0 : 255;
  return `#${channels(hex)
    .map((v) =>
      Math.round(v + (to - v) * abs(by))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("")}`;
};

const KIND: Record<Where, Spot["part"]> = {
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

/** On top of `fur` it paints what she wears. */
function* paint(cat: Cat, outfit: Outfit, fur?: HTMLCanvasElement): Generator<void, HTMLCanvasElement> {
  const sheet = document.createElement("canvas");
  sheet.width = SHEET[0] * FINE;
  sheet.height = SHEET[1] * FINE;
  const c = sheet.getContext("2d")!,
    { ink, coat } = cat,
    { over, vary, fine } = hand.fur,
    // stripes run across the hair, and long strokes would wash them out
    short = coat === "tabby" ? 0.58 : 1,
    long = hand.fur.long * short,
    wide = hand.fur.wide * short ** 0.5,
    marks = coat === "calico" ? manuka : marla;
  c.scale(FINE, FINE);
  c.lineCap = c.lineJoin = "round";
  c.fillStyle = ink.base;
  if (fur) c.drawImage(fur, 0, 0, ...SHEET);
  else c.fillRect(0, 0, ...SHEET);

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
      if (!vary) return hex;
      let all = shades.get(hex);
      if (!all)
        shades.set(
          hex,
          (all = [-1, -0.6, -0.2, 0, 0.3, 0.7].map((v) => tone(hex, v * vary))),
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

  /** The two long edges of a patch meet under her belly: past either one, the other side goes on. */
  const joined = (x: number, y: number, w: number, h: number) => {
    for (const [from, to] of [
      [y + h - 1, y - 1],
      [y, y + h],
    ])
      c.drawImage(sheet, x * FINE, from * FINE, w * FINE, FINE, x, to, w, 1);
  };
  for (const [index, where] of (Object.keys(patches) as Where[]).entries()) {
    const patch = patches[where],
      [x, y, w, h] = [patch[0] * SHEET[0], patch[1] * SHEET[1], patch[2] * SHEET[0], patch[3] * SHEET[1]],
      kind = KIND[where],
      spot = spotOf(kind),
      r = seeded(index * 17 + 5),
      round = kind === "head",
      part = clay.parts.find((q) => q.patch === patch)!;
    if (fur && !["trunk", "neck", "fore"].includes(kind)) continue;
    if (kind === "ear") {
      ear(c, cat, where === "earIn", [x, y, w, h]);
      continue;
    }
    /** What is at a place on the patch, and which way hair lies there on the sheet. False: nothing is. */
    const look = (u: number, v: number): Pt | false => {
      if (round) {
        if (hypot(u - 0.5, v - 0.5) > 0.51) return false;
        const back = where === "nape",
          d = offDisc(u, v, back);
        Object.assign(spot, lonLat(d));
        // away from her nose
        const k = d[1] * NOSE[1] + d[2] * NOSE[2],
          f = [d[0] * k, d[1] * k - NOSE[1], d[2] * k - NOSE[2]],
          l = hypot(u - 0.5, v - 0.5) || 1,
          [ru, rv] = [(u - 0.5) / l, (v - 0.5) / l],
          // the part of that which points out along the patch, and the part that goes round it
          s = sqrt(max(0, 1 - d[2] ** 2)) || 1e-3,
          [ex, ey] = [d[0] / s, d[1] / s],
          outwards = f[0] * ex * abs(d[2]) + f[1] * ey * abs(d[2]) - f[2] * s * (back ? -1 : 1),
          across = (-f[0] * ey + f[1] * ex) * (back ? -1 : 1),
          q: Pt = [ru * outwards + rv * across, rv * outwards - ru * across],
          m = hypot(...q) || 1;
        return [q[0] / m, q[1] / m];
      }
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
    if (round || part.disc) c.ellipse(x + w / 2, y + h / 2, w / 2, h / 2, 0, 0, 2 * PI);
    else c.rect(x - 1, y - 1, w + 2, h + 2);
    c.clip();
    if (fur) {
      // cloth has edges, and is woven: the shape of it first, and then a pencil over it
      const at = (u: number, v: number) => (look(u, v) ? (outfit === "work" ? wears : festive?.wears)?.(coat, spot, w) : undefined);
      for (let v = 0; v < h; v += 0.4) {
        yield;
        for (let u = 0; u < w; u += 0.4) {
          const what = at((u + 0.2) / w, min(0.999, (v + 0.2) / h));
          if (!what) continue;
          c.fillStyle = what;
          c.fillRect(x + u, y + v, 0.45, 0.45);
        }
      }
      for (let i = Math.round((w * h) / 5); i > 0; i--) {
        if (i % 100 === 0) yield;
        const [u, v] = [r(), r()],
          what = at(u, v),
          l = 2.5 + r() * 3;
        if (!what || at(min(0.999, u + (l * 0.8) / w), min(0.999, v + (l * 0.6) / h)) !== what) continue;
        c.fillStyle = tone(what, (r() - 0.45) * 0.16);
        hair([x + u * w, y + v * h], [0.8, 0.6], l, 0.55, 0);
      }
      c.restore();
      joined(x, y, w, h);
      continue;
    }
    for (let v = 0; v < h; v += 2) {
      if (v % 8 === 0) yield;
      for (let u = 0; u < w; u += 2) {
        if (!look((u + 1) / w, min(0.999, (v + 1) / h))) continue;
        c.fillStyle = colour(marks(spot, () => 0.5, 0), () => 0.5);
        c.fillRect(x + u, y + v, 2.1, 2.1);
      }
    }
    // hair nearer her nose lies over the hair behind it, so that is painted first
    const small = kind === "paw" ? 0.6 : round ? 0.62 : kind === "fore" || kind === "hind" ? 0.75 : 1,
      n = Math.round((w * h * over) / (long * wide * small * small * 0.5)),
      all = Array.from({ length: n }, (_, i): [number, number, number] => {
        const u = (i + r()) / n,
          v = r();
        return round
          ? [u, v, 0]
          : [u, v, u];
      });
    if (round) {
      const back = where === "nape";
      for (const q of all) {
        q[0] = r();
        const d = offDisc(q[0], q[1], back);
        q[2] = d[1] * NOSE[1] + d[2] * NOSE[2];
      }
      all.sort((a, b) => a[2] - b[2]);
    } else if (kind !== "trunk" && kind !== "neck") all.reverse();
    for (const [i, [u, v]] of all.entries()) {
      if (i % 100 === 0) yield;
      const d = look(u, v);
      if (!d) continue;
      c.fillStyle = colour(marks(spot, r, fine), r);
      const tilt = (r() - 0.5) * 0.5,
        [a, b] = [cos(tilt), sin(tilt)];
      hair(
        [x + u * w, y + v * h],
        [d[0] * a - d[1] * b, d[0] * b + d[1] * a],
        long * small * (0.65 + r() * 0.7),
        wide * small * (0.7 + r() * 0.6),
        (r() - 0.5) * long * 0.2,
      );
    }
    c.restore();
    if (!round && !part.disc) joined(x, y, w, h);
    if (kind === "paw") toes(c, cat, where, [x, y, w, h]);
  }
  const whole = ([x, y, w, h]: Patch) => [x * SHEET[0], y * SHEET[1], w * SHEET[0], h * SHEET[1]];
  if (!fur) {
    paintFelt(c, whole(felt), seeded(3), cat.look.lead, cat.look.paper);
    festive?.paintTrimmings(c);
  }
  if (fur && coat === "calico") (outfit === "work" ? paintTie : festive?.paintScarf)?.(c, whole(ribbon));
  return sheet;
}

const NOSE: V3 = [0, -0.3, 0.954];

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
  const { ink, coat } = cat,
    r = seeded(inside ? 91 : 92),
    calico = coat === "calico",
    fur = calico ? ink.base : ink.back,
    n = 60;
  c.save();
  c.beginPath();
  c.rect(x - 1, y - 1, w + 2, h + 2);
  c.clip();
  c.fillStyle = inside ? ink.ear : fur;
  c.fillRect(x - 1, y - 1, w + 2, h + 2);
  const lick = (u: number, v: number, U: number, V: number, wide: number, color: string, alpha = 1) => {
    c.globalAlpha = alpha;
    c.fillStyle = color;
    const [a, b, A, B] = [x + u * w, y + v * h, x + U * w, y + V * h],
      l = hypot(A - a, B - b) || 1,
      [p, q] = [(-(B - b) / l) * wide, ((A - a) / l) * wide];
    c.beginPath();
    c.moveTo(a - p * 0.4, b - q * 0.4);
    c.quadraticCurveTo((a + A) / 2 + p, (b + B) / 2 + q, A, B);
    c.quadraticCurveTo((a + A) / 2 - p, (b + B) / 2 - q, a + p * 0.4, b + q * 0.4);
    c.fill();
    c.globalAlpha = 1;
  };
  if (inside) {
    // darker deep down, a rim of fur, and long pale hairs from the side nearer the middle
    const g = c.createLinearGradient(0, y + h, 0, y + h * 0.2);
    g.addColorStop(0, ink.deep);
    g.addColorStop(1, `${ink.deep}00`);
    c.globalAlpha = 0.55;
    c.fillStyle = g;
    c.fillRect(x, y, w, h);
    c.globalAlpha = 1;
    const rim = 0.1;
    c.fillStyle = calico ? ink.base : ink.back;
    c.fillRect(x - 1, y - 1, w * rim + 1, h + 2);
    c.fillRect(x + w * (1 - rim), y - 1, w * rim + 1, h + 2);
    c.fillRect(x - 1, y - 1, w + 2, h * rim + 1);
    const pale = calico ? ink.glow : ink.white,
      many = 7;
    for (let i = 0; i < many; i++) {
      const t = i / many,
        v = 1 - t * 0.45;
      lick(0.06 + r() * 0.05, v, 0.36 + r() * 0.26, v - 0.26 - r() * 0.3, 1.3, pale, 0.9);
      if (i % 2) lick(0.95, v, 0.7 - r() * 0.14, v - 0.3 - r() * 0.2, 1, fur);
    }
  } else
    for (let i = 0; i < n; i++) {
      const u = r(),
        v = 1 - i / n,
        q = r();
      const color = calico
        ? q < 0.12
          ? ink.hint
          : ink.base
        : v < 0.35 || q < 0.4
          ? ink.dark
          : q < 0.6
            ? ink.base
            : ink.back;
      lick(u, v, u + (r() - 0.5) * 0.1, v - 0.2 - r() * 0.15, hand.fur.wide * 0.5, color, 0.85);
    }
  c.restore();
}
