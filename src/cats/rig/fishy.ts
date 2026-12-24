/**
 * Fishy: a small felt fish with a foil bow, years of love later. Faded blue pencil,
 * two threads hanging off the torn tail, a button eye. Held in the middle he droops.
 */
import { box, poly, type Pencil, type Pt } from "../../drawing/pencil";
import type { Theme } from "./look";
import { festive } from "./outfit";

export const BLUE = "#4a86b8",
  GREEN = "#3f9b62",
  GOLD = "#e2b23c";
/** How long he is, next to her. The same wherever he turns up. */
export const FISH = 37;
/** He is felt, and soft: a point of him when his head is pushed over by `bend`, and his middle squeezed by `press`. */
export const soft = ([x, y]: Pt, bend: number, press: number): Pt => {
  const v = y * (1 - press * (0.34 * Math.exp(-((x / 17) ** 2)) - 0.1 * Math.exp(-(((x - 36) / 16) ** 2)))),
    // the paws hold him in the middle: his head goes over a lot, his tail a little
    from = x > 0 ? 2 : -14,
    u = x > 0 ? Math.max(0, x - from) : Math.min(0, x - from),
    bow = (x > 0 ? bend : -bend * 0.4) / 50,
    a = bow * u;
  if (Math.abs(a) < 1e-3) return [x, v];
  return [
    x - u + Math.sin(a) / bow - Math.sin(a) * v,
    (1 - Math.cos(a)) / bow + Math.cos(a) * v,
  ];
};
export function fish(
  k: Pencil,
  size: number,
  look: Theme,
  time = 0,
  droop = 0,
) {
  const s = size / 100,
    c = k.c,
    w = 1.5 / s,
    flap = Math.sin(time * 4) * 2 * droop;
  c.save();
  c.scale(s, s);
  const sag = ([x, y]: Pt): Pt => [
    x * (1 - 0.1 * droop),
    y + (x * x * 0.0085 + (x < -25 ? flap * 3 : 0)) * droop,
  ];
  const body = (
      [
        [54, 2],
        [47, -13],
        [32, -23],
        [12, -27],
        [-8, -23],
        [-24, -12],
        [-34, -17],
        [-47, -29],
        [-53, -24],
        [-47, -10],
        [-44, 1],
        [-48, 14],
        [-54, 27],
        [-47, 32],
        [-34, 20],
        [-24, 13],
        [-8, 24],
        [12, 28],
        [32, 24],
        [47, 14],
      ] as Pt[]
    ).map(sag),
    path = poly(body),
    area = box(body);
  for (const [a, b] of [
    [
      [-52, -27],
      [-64, -40],
    ],
    [
      [-50, 30],
      [-60, 42],
    ],
  ] as [Pt, Pt][])
    k.line(
      [a, [(a[0] + b[0]) / 2 - 5, (a[1] + b[1]) / 2 + 4], b].map((p) => sag(p as Pt)),
      w * 0.6,
      look.lead,
      { passes: 1, wobble: 1.4 },
    );
  const foil = (pts: Pt[], color: string) => {
    const q = pts.map(sag),
      e = poly(q);
    k.fill(e, w * 2);
    c.fillStyle = color;
    c.fill(e);
    k.line(q, w * 0.85, look.lead, { closed: true, wobble: 1 });
  };
  foil(
    [
      [-9, -16],
      [-17, -42],
      [-5, -35],
      [3, -46],
      [8, -34],
      [19, -39],
      [13, -16],
    ],
    GREEN,
  );
  foil(
    [
      [-9, 17],
      [-15, 42],
      [-3, 35],
      [5, 46],
      [10, 34],
      [20, 39],
      [14, 17],
    ],
    GOLD,
  );
  k.fill(path, w * 2);
  c.fillStyle = BLUE;
  c.fill(path);
  k.shade(path, area, 0.8, 9, 3, "#2f6a9a", 0.35);
  k.line(body, w, look.lead, { closed: true, wobble: 1 });
  foil(
    [
      [1, 1],
      [-18, -14],
      [-9, -16],
      [-6, -26],
      [3, -18],
      [12, -24],
      [13, -11],
    ],
    GREEN,
  );
  foil(
    [
      [1, 1],
      [14, 12],
      [8, 15],
      [5, 26],
      [-3, 18],
      [-13, 23],
      [-13, 10],
    ],
    GOLD,
  );
  const [ex, ey] = sag([35, -6]),
    eye = new Path2D();
  eye.ellipse(ex, ey, 7.5, 8, 0, 0, 7);
  k.fill(eye, w);
  c.fillStyle = look.lead;
  c.beginPath();
  c.arc(ex + 1, ey, 4.8, 0, 7);
  c.fill();
  c.fillStyle = look.paper;
  c.beginPath();
  c.arc(ex - 0.5, ey - 2, 1.6, 0, 7);
  c.fill();
  k.line(
    Array.from({ length: 12 }, (_, i): Pt => [
      ex + Math.cos((i / 11) * 6.4) * 7.5,
      ey + Math.sin((i / 11) * 6.4) * 8,
    ]),
    w * 0.8,
    look.lead,
    { passes: 1 },
  );
  k.line([sag([49, 9]), sag([44, 8]), sag([41, 4])], w * 0.8, look.lead, { passes: 1 });
  festive?.drawCap(k, sag, w, look.lead);
  c.restore();
}
