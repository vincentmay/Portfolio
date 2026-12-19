/** Her head and her face. */
import type { Cat } from "./cat";
import { type Pencil, poly, type Pt } from "./pencil";
import { clamp01, rad, type Spot } from "./shapes";
import { mix } from "../motion";
import { seeded } from "../../lib/random";
import { LASER } from "./look";
import { fish, FISH } from "../fishy";
import { collar, glasses } from "./outfit";

const { max, min, cos, sin, hypot, PI, atan2, abs } = Math;

// --------------------------------------------------------------- head
export function drawHead(cat: Cat, k: Pencil, x: number, y: number, dir: number, halo = false, bare = false) {
  const { pose: p, look, build, coat, ink } = cat,
    [RX, RY] = build.head,
    calico = coat === "calico",
    ctx = k.c;
  const round = cat.round,
    yaw = round ? p.yaw : max(-1.05, min(1.05, p.yaw)),
    rear = round && cos(yaw) < 0,
    [cy, sy] = [cos(yaw), sin(yaw)],
    [cp, sp] = [cos(p.pitch), sin(p.pitch)];
  const turn = (a: number, b: number, c: number) => {
    const y1 = b * cp + c * sp,
      z1 = c * cp - b * sp;
    return [a * cy + z1 * sy, y1, z1 * cy - a * sy];
  };
  const place = (lon: number, lat: number, r = 1): Pt => {
    // turn() written out, without the arrays: this runs thousands of times per drawing
    const la = lat * rad,
      lo = lon * rad,
      x = sin(lo) * cos(la) * r,
      y = sin(la) * r,
      z = cos(lo) * cos(la) * r,
      z1 = z * cp - y * sp;
    let a = x * cy + z1 * sy,
      b = y * cp + z * sp;
    if (z1 * cy - x * sy < 0 && r === 1) {
      const l = hypot(a, b) || 1;
      a /= l;
      b /= l;
    }
    return [a * RX, -b * RY];
  };
  const ring = (m: Spot, n = 22, jag = 0): Pt[] => {
    const c = cos(m.turn ?? 0),
      s = sin(m.turn ?? 0),
      out: Pt[] = [];
    for (let i = 0; i < n; i++) {
      const t = (i / n) * PI * 2,
        j = 1 + (i % 2 ? jag : -jag * 0.5),
        u = cos(t) * m.a * j,
        v = sin(t) * m.b * j;
      out.push(place(m.lon + u * c - v * s, m.lat + u * s + v * c));
    }
    return out;
  };
  const gone = (lon: number, lat: number) =>
    round &&
    turn(sin(lon * rad) * cos(lat * rad), sin(lat * rad), cos(lon * rad) * cos(lat * rad))[2] <
      0.04; // round the other side of her head
  const spot = (
      lon: number,
      lat: number,
      a: number,
      b: number,
      color: string,
      turn = 0,
      jag = 0.09,
    ) => {
      if (gone(lon, lat)) return;
      ctx.fillStyle = color;
      ctx.fill(poly(ring({ lon, lat, a, b, turn }, 28, jag)));
    },
    brush = (pts: Pt[], w: number, color: string) =>
      pts.some(([a, b]) => gone(a, b))
        ? undefined
        : cat.lick(
            k,
            pts.map(([a, b]) => place(a, b)),
            w,
            color,
          );
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.roll);
  if (cat.dressed && !halo && !bare) collar(cat, k, RX, RY, yaw); // a head on its own, in a brawl, has no collar to wear

  // Ears are cups on the side of the head that open forwards and outwards. Turn her head and
  // the near one shows its inside in front of the skull, the far one slips behind it.
  const ear = (side: number, front: boolean) => {
    const back = side < 0 ? p.earL : p.earR,
      w = side < 0 ? p.swL : p.swR,
      cw = cos(w * 0.75),
      sw = sin(w * 0.75),
      [out, tall] = build.ear,
      at = (a: Pt, b: Pt, v: number): Pt => [mix(a[0], b[0], v), mix(a[1], b[1], v)],
      put = (a: number, b: number, c: number): Pt => {
        const [u, v] = turn(a * side, b, c);
        return [u * RX, -v * RY];
      },
      cup = (a: number, b: number, c: number) => {
        const x = a - 0.53,
          z = c + 0.06;
        return put(0.53 + x * cw + z * sw, b - max(0, w) * 0.05, z * cw - x * sw - 0.06);
      }; // the cup turns on its foot
    const inner = cup(0.1, 0.9, 0.42),
      outer = cup(0.93, 0.3, -0.1),
      heel = cup(0.56, 0.66, -0.5),
      tip = put(
        out + back * 0.36 + w * 0.42 + p.sway * side * 0.4,
        tall - back * 0.8 - max(0, w) * 0.46,
        -0.06 - back * 0.5 - w * 0.1,
      );
    /** From a to b with a belly: cats' ears are leaves, not triangles. */
    const curve = (a: Pt, b: Pt, belly: number, lean = 0.4): Pt[] => {
      const m = at(a, b, lean),
        l = hypot(b[0] - a[0], b[1] - a[1]) || 1,
        q: Pt = [m[0] + ((b[1] - a[1]) / l) * belly, m[1] - ((b[0] - a[0]) / l) * belly];
      return Array.from({ length: 8 }, (_, i): Pt => {
        const t = i / 7,
          v = 1 - t;
        return [
          v * v * a[0] + 2 * v * t * q[0] + t * t * b[0],
          v * v * a[1] + 2 * v * t * q[1] + t * t * b[1],
        ];
      });
    };
    // Her ear stands on whichever two of its three corners are outermost as seen from the tip.
    // When her head bobs, two corners can trade places; hand over between them gradually, or
    // the foot of the ear jumps between frames and the ear seems to flick behind her head.
    const slope = (q: Pt) => atan2(q[0] - tip[0], q[1] - tip[1]),
      outermost = (s: number): Pt => {
        const [a, b] = [inner, outer, heel].sort((u, v) => (slope(v) - slope(u)) * s);
        return at(b, a, clamp01(0.5 + ((slope(a) - slope(b)) * s) / 0.4));
      },
      [l, r] = [outermost(-1), outermost(1)],
      wide = hypot(r[0] - l[0], r[1] - l[1]),
      fat = wide * -0.17,
      foot = at(l, r, 0.5),
      top = at(tip, foot, 0.05),
      edge = [
        ...curve(l, at(tip, l, 0.07), -fat).slice(0, 7),
        at(tip, l, 0.07),
        [top[0], top[1] - 1] as Pt,
        at(tip, r, 0.07),
        ...curve(at(tip, r, 0.07), r, -fat, 0.6).slice(1),
      ];
    const path = poly(
      front
        ? [...edge, ...curve(r, l, wide * -0.14, 0.5).slice(1, 7)]
        : [at(l, [0, 0], 0.4), ...edge, at(r, [0, 0], 0.4)],
    );
    if (halo) return k.fill(path, 6.4);
    const open =
        side *
        ((tip[0] - inner[0]) * (outer[1] - inner[1]) - (tip[1] - inner[1]) * (outer[0] - inner[0])),
      fur = calico ? ink.base : ink.back;
    cat.fur(k, path, fur);
    if (open > 90 && !cat.reversed && !rear) {
      // the inside stays inside: it starts above the fur at the foot of the ear and follows its edges
      const [a, b] = side > 0 ? [inner, outer] : [outer, inner],
        low = front ? 0.2 : 0.1,
        p = at(at(a, b, 0.2), tip, low),
        q = at(at(a, b, 0.82), tip, low),
        head = at(tip, at(a, b, 0.5), 0.2),
        w = hypot(q[0] - p[0], q[1] - p[1]);
      const inside = poly([
        ...(side > 0
          ? [...curve(p, head, w * 0.15), ...curve(head, q, w * 0.15, 0.6)]
          : [...curve(p, head, -w * 0.15), ...curve(head, q, -w * 0.15, 0.6)]),
      ]);
      ctx.save();
      ctx.clip(path);
      ctx.fillStyle = ink.ear;
      ctx.fill(inside);
      ctx.clip(inside);
      k.shade(
        inside,
        [min(p[0], q[0], head[0]), head[1], w * 1.4, abs(p[1] - head[1]) + w * 0.4],
        -1.2,
        2.6,
        0.8,
        ink.deep,
        0.4,
      );
      ctx.restore();
      if (open > 240)
        for (const [u, v, h, color] of [
          [0.16, 0.3, 0.44, calico ? ink.glow : ink.white],
          [0.34, 0.42, 0.34, calico ? ink.glow : ink.white],
          [0.58, 0.55, 0.3, fur],
          [0.8, 0.68, 0.34, fur],
        ] as const) {
          const s = side > 0 ? u : 1 - u,
            e = side > 0 ? v : 1 - v;
          cat.lick(
            k,
            [
              at(at(a, b, s), tip, 0.05),
              at(at(a, b, (s + e) / 2), tip, h * 0.6),
              at(at(a, b, e), tip, h),
            ],
            2.3,
            color,
          );
        } // tufts
    }
    k.line(edge, 1.5, look.lead, { wobble: 0.3 });
  };
  const behind = cat.reversed,
    near = behind || rear ? 0 : yaw < -0.22 ? 1 : yaw > 0.22 ? -1 : 0;
  if ((!behind && !rear) || halo)
    for (const side of [-1, 1]) if (side !== near || halo) ear(side, false);
  const skull: Pt[] = Array.from({ length: 48 }, (_, i) => {
      const t = (i / 48) * PI * 2,
        s = sin(t),
        c = cos(t),
        fluff = s > 0.1 && s < 0.66 && i % 2 ? 1.05 : 1,
        // a round swelling low in one cheek, under the eye and clear of the ear
        full =
          p.cheek > 0.02
            ? 1 +
              p.cheek *
                (7 / RX) *
                Math.exp(-((((t > PI * 1.5 ? t - PI * 2 : t) - PI / 2 + p.side * 0.8) / 0.42) ** 4))
            : 1;
      return [c * RX * (1 + build.cheek * s) * fluff * full, s * RY * (s > 0 ? 0.95 : 1) * full];
    }),
    path = poly(skull);
  if (halo) {
    k.fill(path, 6.4);
    ctx.restore();
    return;
  }
  cat.fur(k, path, ink.base);
  ctx.save();
  ctx.clip(path);
  if (behind) {
    // the back of a head. nothing to see here
    if (calico) {
      // the same patches as when she turns: one big one behind one ear, a little one low on the other side
      const r = seeded(4);
      for (const [from, to, low, high, n] of [
        [0.15, 0.95, -0.3, 0.75, 40],
        [-0.85, -0.45, 0.45, 0.95, 10],
      ])
        for (let i = 0; i < n; i++) {
          const t = r(),
            x = mix(from, to, t) * RX,
            half = ((high - low) / 2) * Math.sqrt(max(0.12, 1 - (2 * t - 1) ** 2)),
            y = RY * ((low + high) / 2 + (r() * 2 - 1) * half);
          cat.lick(
            k,
            [
              [x * 0.97, y - 6 - r() * 3],
              [x, y - 1],
              [x * 1.02 + r() * 2 - 1, y + 5],
            ],
            2.8 + r() * 1.6,
            i % 6 === 5 ? ink.base : [ink.warm, ink.deep, ink.warm, ink.soft][i % 4],
          );
        }
    } // black on top. from between her ears down to her neck it is ginger with black running through it
    else
      for (const x of [-9, -3, 3, 9])
        cat.lick(
          k,
          [
            [x * 0.8, -RY * 0.9],
            [x, -RY * 0.2],
            [x * 1.3, RY * 0.5],
          ],
          3.4,
          ink.dark,
        );
    ctx.beginPath();
    const r = seeded(9);
    for (let i = 0; i < 26; i++) {
      const a = (r() - 0.5) * RX * 1.6,
        q = (r() - 0.6) * RY * 1.4;
      ctx.moveTo(a, q);
      ctx.lineTo(a * 1.06, q + 5 + r() * 4);
    }
    ctx.strokeStyle = calico ? ink.hint : ink.dark;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 0.5;
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.restore();
    k.line(skull, calico ? 1 : 1.6, look.lead, { closed: true, wobble: 0.45, passes: 2 });
    for (const side of [-1, 1]) ear(side, true);
    ctx.restore();
    return;
  }
  if (calico) {
    // black cap, apricot round one eye, a pale stripe down the nose, white chin
    spot(0, -56, 58, 30 + p.pads * 3, ink.white);
    spot(26, -22 + p.pads, 20 + p.pads * 2, 13 + p.pads * 2, ink.white, 0.5);
    spot(-20, -26, 20, 10, ink.white, -0.4);
    spot(-35, 4, 25, 30, ink.warm, 0.12);
    spot(-58, -22, 13, 15, ink.base);
    spot(-44, 36, 14, 8, ink.base, 0.5);
    spot(-1, 10, 4.5, 33, ink.glow, 0.05);
    spot(1, -14, 7, 11, ink.glow);
    brush(
      [
        [16, 52],
        [15, 36],
        [20, 24],
      ],
      3.2,
      ink.warm,
    );
    brush(
      [
        [-12, 62],
        [-15, 46],
        [-12, 34],
      ],
      3,
      ink.warm,
    );
    brush(
      [
        [58, 0],
        [54, -12],
        [44, -24],
      ],
      3,
      ink.warm,
    );
    spot(28, -58, 10, 7, ink.warm);
    spot(0, -24, 10, 9, ink.white, 0, 0.04);
    spot(-19, -22, 7, 7.5, ink.base, 0.35, 0.05); // the smudge, beside her nose and not on it
  } else {
    spot(0, 62, 70, 26, ink.back);
    spot(-42, -18, 17, 11, ink.soft, 0.3);
    spot(42, -18, 17, 11, ink.soft, -0.3);
    spot(0, -2, 8, 22, ink.warm);
    spot(0, -55, 46, 24, ink.white);
    for (const s of [-12, 12])
      spot(
        s * (1 + p.pads * 0.12),
        -33,
        13 * (1 + p.pads * 0.22),
        9 * (1 + p.pads * 0.3),
        ink.white,
      );
    for (const s of [-1, 1]) {
      brush(
        [
          [s * 6, 78],
          [s * 5, 52],
          [s * 9, 26],
        ],
        4,
        ink.dark,
      );
      brush(
        [
          [s * 17, 72],
          [s * 19, 50],
          [s * 27, 34],
        ],
        4,
        ink.dark,
      );
      brush(
        [
          [s * 40, 2],
          [s * 58, -2],
          [s * 80, 8],
        ],
        3.6,
        ink.dark,
      );
      brush(
        [
          [s * 44, -18],
          [s * 60, -20],
          [s * 78, -10],
        ],
        3.2,
        ink.dark,
      );
      spot(s * 25, 18, 15, 5, ink.soft, s * -0.12);
    }
  }
  if (round) {
    /* the back of her: black, with one big ginger patch that runs on from round her apricot eye,
       back past that ear to her nape, and a small one low on the other side. brindled: ginger with
       black running through it, and lopsided, the way a calico is */ if (calico) {
      // one solid patch, made of a few overlapping ones so that it turns away bit by bit, with black
      // and deep ginger running through it the way the hair lies
      for (const [lon, lat, a, b, turn] of [
        [-70, 4, 22, 30, 0.1],
        [-98, 10, 26, 32, 0.2],
        [-126, 4, 26, 30, 0.3],
        [-150, -14, 22, 24, 0.4],
        [-170, -34, 14, 14, 0.2],
        [156, -40, 14, 12, -0.3],
      ])
        spot(lon, lat, a, b, ink.warm, turn, 0.07);
      // a few licks of deeper ginger, lying back the way the hair does, and one of black
      const r = seeded(4);
      for (let i = 0; i < 7; i++) {
        const t = (i + r() * 0.6) / 7,
          lon = mix(-72, -150, t),
          lat = mix(22, -18, t) + (r() * 2 - 1) * 10,
          lean = (r() * 2 - 1) * 5;
        brush(
          [
            [lon - lean, lat + 10],
            [lon, lat],
            [lon + lean * 0.6, lat - 9 - r() * 4],
          ],
          1.4 + r() * 1.2,
          i === 4 ? ink.base : ink.deep,
        );
      }
    } else
      for (const lon of [120, 145, 168, -168, -145, -120])
        brush(
          [
            [lon, 62],
            [lon, 30],
            [lon, -18],
          ],
          3.6,
          ink.dark,
        );
  }
  const comb = (n: number, seed: number, color: string, lon: Pt, lat: Pt, alpha: number) => {
    const r = seeded(seed);
    ctx.beginPath();
    for (let i = 0; i < n; i++) {
      const a = mix(lon[0], lon[1], r()) * (round ? 1 + clamp01((abs(yaw) - 0.9) / 1.3) : 1),
        b = mix(lat[0], lat[1], r());
      if (gone(a, b)) continue;
      const l = hypot(a, b + 24) || 1,
        q = 7 + r() * 8;
      ctx.moveTo(...place(a, b));
      ctx.lineTo(...place(a + (a / l) * q, b + ((b + 24) / l) * q));
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 0.8;
    ctx.globalAlpha = alpha;
    ctx.stroke();
    ctx.globalAlpha = 1;
  }; // away from the nose, the way it grows
  comb(26, 3, calico ? ink.hint : ink.dark, [-88, 88], [14, 76], calico ? 0.65 : 0.4);
  if (calico) {
    comb(13, 5, ink.deep, [-54, -18], [-14, 32], 0.8);
    comb(8, 6, ink.soft, [-30, 30], [-62, -40], 0.8);
  } else comb(10, 5, ink.dark, [-70, 70], [-30, 6], 0.3);
  ctx.restore();
  if (calico) k.line(skull.slice(2, 23), 1.5, ink.seam, { wobble: 0.2, passes: 1 });
  k.line(skull, calico ? 1 : 1.6, look.lead, { closed: true, wobble: 0.45, passes: 2 });
  if (near) ear(near, true);
  if (rear) for (const side of [-1, 1]) ear(side, true);

  // Eyes. Lids only ever come down evenly, so nobody looks cross.
  for (const side of [-1, 1]) {
    if (round && cos(yaw + side * build.gap * rad) < 0.16) continue;
    const peeking = p.one > 0.3 && side === (yaw >= 0 ? 1 : -1),
      lon = side * build.gap,
      lat = 1,
      hot = p.glare,
      big = 1 + p.wide * 0.34 + p.awe * 0.2,
      open = max(
        hot > 0.3 ? hot * build.lid : 0,
        peeking
          ? max(p.open * (1 - p.happy), p.one * 0.75) * build.lid
          : p.open * (1 - p.happy) * build.lid,
      ),
      onDark = calico && side > 0,
      lid = onDark ? ink.glow : look.lead;
    if (open > 0.16) {
      const a = build.eye[0] * big,
        b = build.eye[1] * big,
        tall = b * mix(0.4, 1, open),
        e = ring({ lon, lat, a, b: tall }, 22),
        q = poly(e);
      if (onDark) {
        ctx.strokeStyle = ink.glow;
        ctx.lineWidth = 2.8;
        ctx.stroke(q);
      }
      if (hot > 0.05) {
        ctx.globalAlpha = hot * 0.5;
        ctx.fillStyle = LASER;
        ctx.fill(poly(ring({ lon, lat, a: a * 1.9, b: tall * 1.7 }, 18)));
        ctx.globalAlpha = 1;
      } // it glows through the fur
      ctx.fillStyle = p.wide > 0.5 ? look.paper : ink.eye;
      ctx.fill(q);
      if (hot > 0.05) {
        ctx.globalAlpha = hot;
        ctx.fillStyle = LASER;
        ctx.fill(q);
        ctx.fillStyle = "#fff4d8";
        ctx.fill(poly(ring({ lon, lat, a: a * 0.5, b: tall * 0.5 }, 14)));
        ctx.globalAlpha = 1;
      }
      const slit = clamp01((0.62 - p.pupil) * 5) * clamp01(1 - p.wide * 3),
        u = p.pupil * (1 - hot) * (1 - p.wide * 0.66),
        gx = lon + p.gazeX * 4.2,
        gy = lat + p.gazeY * 4.2;
      ctx.save();
      ctx.clip(q);
      ctx.fillStyle = look.lead;
      ctx.fill(
        poly(
          ring(
            {
              lon: gx,
              lat: gy,
              a: a * 0.8 * u * (1 - slit * 0.55),
              b: b * 0.92 * mix(u, 0.8, slit),
            },
            18,
          ),
        ),
      );
      const shine = min(1, u / 0.55);
      if (shine > 0.1) {
        ctx.fillStyle = look.paper;
        ctx.fill(
          poly(
            ring(
              {
                lon: gx - 3.8,
                lat: gy + tall * 0.36 * u,
                a: 3.2 * shine * (1 + p.awe * 0.5),
                b: 4.2 * shine * (1 + p.awe * 0.5),
              },
              10,
            ),
          ),
        );
        if (p.awe > 0.3)
          ctx.fill(poly(ring({ lon: gx + 4.6, lat: gy - tall * 0.34 * u, a: 2.4, b: 3 }, 8)));
      }
      const shade = max(p.sly, p.lid);
      if (p.lock > 0.05) {
        const low = p.lock * b * 0.78,
          inner = side > 0 ? lon - a - 4 : lon + a + 4,
          outer = side > 0 ? lon + a + 4 : lon - a - 4,
          w = [
            place(outer, lat + b + 8),
            place(outer, lat + b - low * 0.5),
            place(inner, lat + b - low * 1.15),
            place(inner, lat + b + 8),
          ];
        ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
        ctx.fill(poly(w));
        k.line(w.slice(1, 3), 2.4, look.lead, { passes: 1, wobble: 0.12 });
      }
      /* locked in */ if (p.wink > 0.05) {
        const up = p.wink * b * 0.62,
          w = [
            place(lon - a - 3, lat - b - 5),
            place(lon - a - 3, lat - b + up * 0.7),
            place(lon, lat - b + up * 1.25),
            place(lon + a + 3, lat - b + up * 0.7),
            place(lon + a + 3, lat - b - 5),
          ];
        ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
        ctx.fill(poly(w));
        k.line(w.slice(1, 4), 2, look.lead, { passes: 1, wobble: 0.15 });
      }
      if (shade > 0.05) {
        const cut = [
          place(lon - a - 3, lat + b + 5),
          place(lon + a + 3, lat + b + 5),
          place(lon + a + 3, lat + b - shade * b * 1.02),
          place(lon - a - 3, lat + b - shade * b * 1.02),
        ];
        ctx.fillStyle = calico ? (side > 0 ? ink.base : ink.warm) : ink.base;
        ctx.fill(poly(cut));
        k.line(cut.slice(2), 2.2, look.lead, { passes: 1, wobble: 0.15 });
      }
      ctx.restore();
      k.line(e, 1.4, look.lead, { closed: true, wobble: 0.2 });
    } else {
      const up = p.happy > 0.5 ? 1 : -1;
      k.line(
        [
          place(lon - 12, lat - 4 * up),
          place(lon - 6, lat + 3.6 * up),
          place(lon, lat + 5.6 * up),
          place(lon + 6, lat + 3.6 * up),
          place(lon + 12, lat - 4 * up),
        ],
        1.9,
        lid,
        { wobble: 0.25 },
      );
    }
  }
  if (cat.dressed && !calico && !(round && cos(yaw) < 0.12)) glasses(cat, k, { place, gone, yaw });
  // Whiskers: hers are famously long and white, so they get an edge to show on paper
  for (const s of [-1, 1])
    if (cos(yaw + s * 0.6) > 0.04)
      for (const [i, l] of [-20, -27, -34].entries()) {
        const f = p.fan,
          shut = max(0, -f),
          a = place(s * (34 + p.pads * 3), l),
          b = place(
            s * (70 - f * (f > 0 ? 12 : 34)) + p.sway * 46,
            l + 6 - i * 7 * (1 + f * 0.55) + max(0, f) * 14 - p.droop * 15,
            (calico ? 1.85 : 1.5) * (1 - shut * 0.24),
          ),
          w: Pt[] = [
            a,
            [(a[0] + b[0]) / 2 - s * shut * 2, (a[1] + b[1]) / 2 - 3 - max(0, f) * 2 - p.droop * 2],
            b,
          ];
        k.line(w, calico ? 1.9 : 0.9, look.lead, {
          passes: 1,
          alpha: calico ? 0.42 : 0.6,
          wobble: 0.2,
        });
        if (calico) k.line(w, 1, "#fffdf6", { passes: 1, alpha: 1, wobble: 0.2 });
      }

  if (round && cos(yaw) < 0.12) {
    ctx.restore();
    return;
  }
  if (cat.carrying) drawMouthful(cat, k, place, dir);
  // Nose, and a mouth that turns up at the ends
  const up = p.nose * 2.2,
    nose = [
      place(-6 - up * 0.4, -18.6 + up),
      place(0, -17.4 + up * 0.6),
      place(6 + up * 0.4, -18.6 + up),
      place(1.8, -25.6 + up * 0.5),
      place(-1.8, -25.6 + up * 0.5),
    ],
    m = 1 + p.pads * 0.22;
  ctx.fillStyle = ink.nose;
  ctx.fill(poly(nose));
  k.line(nose, 1.1, look.lead, { closed: true, passes: 1, wobble: 0.15 });
  if (p.jaw > 0.08) {
    const m = ring({ lon: 0, lat: -40 - p.jaw * 7, a: 7 + p.jaw * 5, b: 11 * p.jaw }, 18),
      q = poly(m);
    ctx.fillStyle = "#5b2a28";
    ctx.fill(q);
    ctx.save();
    ctx.clip(q);
    ctx.fillStyle = look.blush;
    ctx.fill(poly(ring({ lon: 0, lat: -49 - p.jaw * 9, a: 8, b: 7 * p.jaw })));
    if (p.puff > 0.5 && p.jaw > 0.4) {
      ctx.fillStyle = ink.white;
      for (const s of [-1, 1])
        ctx.fill(
          poly([
            place(s * 8.5, -32 - p.jaw * 3),
            place(s * 3, -32 - p.jaw * 3),
            place(s * 5.8, -44 - p.jaw * 5),
          ]),
        );
    }
    ctx.restore();
    k.line(m, 1.2, look.lead, { closed: true, passes: 1, wobble: 0.2 });
  } else {
    if (p.tongue > 0.1) {
      const l = 6 + p.tongue * 9,
        o = p.lap * 11,
        y = -35 + abs(p.lap) * 5,
        e = [
          place(o - 4, y),
          place(o * 1.3 - 4.4, y - l * 0.7),
          place(o * 1.4, y - 1 - l),
          place(o * 1.3 + 4.4, y - l * 0.7),
          place(o + 4, y),
        ];
      ctx.fillStyle = look.blush;
      ctx.fill(poly(e));
      k.line(e, 1, look.lead, { passes: 1, wobble: 0.15 });
    } // comes out from under the lip and goes back in
    if (p.wink > 0.4) {
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line(
        [place(-10, -33), place(-3, -36), place(5, -35), place(13, -29), place(16, -24)],
        1.6,
        look.lead,
        { wobble: 0.2 },
      );
      k.line([place(14, -22), place(18, -25)], 1.2, look.lead, { passes: 1, wobble: 0.1 });
      ctx.restore();
      return;
    } // she has a plan
    if (p.lock > 0.5) {
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line([place(-8, -35), place(0, -33), place(8, -35)], 1.5, look.lead, { wobble: 0.15 });
      ctx.restore();
      return;
    }
    if (p.sly > 0.4 || p.fan < -0.22) {
      k.line([place(0, -25), place(0, -33)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line([place(-9, -36), place(0, -33.5), place(9, -35.5)], 1.4, look.lead, { wobble: 0.2 });
      ctx.restore();
      return;
    } // not amused
    k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
    k.line(
      [
        place(0, -32),
        place(4.5 * m, -37 * m + 37 * (m - 1) * 0.8),
        place(9.5 * m, -36),
        place(14 * m, -30.5),
      ],
      1.3,
      look.lead,
      { wobble: 0.2 },
    );
    k.line(
      [
        place(0, -32),
        place(-4.5 * m, -37 * m + 37 * (m - 1) * 0.8),
        place(-9.5 * m, -36),
        place(-14 * m, -30.5),
      ],
      1.3,
      look.lead,
      { wobble: 0.2 },
    );
  }
  ctx.restore();
}

/** How high the middle of Fishy is when he lies on the ground. */
const REST = 10;

/** Fishy hangs across her mouth, gripped in the middle. Her lip closes over him. */
export function drawMouthful(
  cat: Cat,
  k: Pencil,
  place: (lon: number, lat: number, r?: number) => Pt,
  dir: number,
) {
  const at = place(0, -46, 1.06),
    ctx = k.c;
  ctx.save();
  ctx.translate(at[0], at[1] + 9);
  let droop = 1;
  const m = ctx.getTransform(),
    f = cat.feet;
  if (f) {
    // putting him down: he straightens out as he touches the floor, and never goes through it
    const high = (f.f - m.f) / f.d;
    droop = clamp01((high - REST) / 10);
    if (high < REST) ctx.translate(0, ((high - REST) * f.d) / m.d);
    cat.held = [(m.e - f.e) / f.a, -max(high, REST)];
  }
  ctx.rotate(sin(cat.time * 3) * 0.05 * droop);
  ctx.scale(dir < 0 ? -1 : 1, 1);
  fish(k, FISH, cat.look, cat.time, droop);
  ctx.restore();
  const lip = [
    place(-20, -24),
    place(-20, -38),
    place(-9, -44),
    place(0, -38),
    place(9, -44),
    place(20, -38),
    place(20, -24),
  ];
  k.fill(poly(lip));
  k.line(
    [
      place(-21, -34),
      place(-15, -42),
      place(-7, -43),
      place(0, -37),
      place(7, -43),
      place(15, -42),
      place(21, -34),
    ],
    1.4,
    cat.look.lead,
  );
}
