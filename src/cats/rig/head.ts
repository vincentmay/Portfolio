/** Her face. The head it is on is in skull.ts. */
import type { Cat } from "./cat";
import { type Pencil, poly, type Pt } from "../../drawing/pencil";
import { out, skin, turned } from "./skull";
import { clamp01, mix, rad } from "../../lib/maths";
import { LASER } from "./look";
import { festive, glasses } from "./outfit";

const { max, min, cos, sin, hypot, PI, abs } = Math;

/** A place on her face, how big what is there is, and how far it is turned. */
type Spot = {
  lon: number;
  lat: number;
  a: number;
  b: number;
  turn?: number;
};

/** Where a place on her head is on the paper. Past the edge of her face it stays on the edge, unless it stands out from her (`r`). */
const placed = (cat: Cat, above: number) => {
  const { head } = cat.build,
    [ca, sa] = [cos(above), sin(above)];
  return (lon: number, lat: number, r = 1): Pt => {
    const v = out(lon, lat),
      t = turned(cat, v);
    let q = turned(cat, skin(cat, v));
    if (t[2] < 0 && r === 1) {
      const l = hypot(t[0], t[1]) || 1;
      q = [(t[0] / l) * head[0], (t[1] / l) * head[1], 0];
    }
    return [q[0] * r, -q[1] * r * ca + q[2] * r * sa];
  };
};

/** Her tongue comes out from under her lip and goes back in. It is drawn last: whatever she licks is behind it. */
export function drawTongue(cat: Cat, k: Pencil, x: number, y: number, above = 0) {
  const { pose: p, look } = cat;
  if (p.tongue < 0.1 || p.jaw > 0.08 || cos(cat.looks.yaw) < 0.12) return;
  const place = placed(cat, above),
    l = 6 + p.tongue * 11,
    w = 4 + p.tongue * 1.6,
    o = p.lap * 11,
    top = -35 + abs(p.lap) * 5,
    // licking something it stands out from her chin, and is on what she licks
    far = max(0, p.tongue - 0.6) * 0.75;
  k.c.save();
  k.c.translate(x, y);
  k.c.rotate(p.roll);
  const e = [
    place(o - w, top),
    place(o * 1.3 - w * 1.1, top - l * 0.7, 1 + far * 0.7),
    place(o * 1.36 - w * 0.6, top - l * 0.98, 1 + far * 0.95),
    place(o * 1.4, top - 1 - l, 1 + far),
    place(o * 1.36 + w * 0.6, top - l * 0.98, 1 + far * 0.95),
    place(o * 1.3 + w * 1.1, top - l * 0.7, 1 + far * 0.7),
    place(o + w, top),
  ];
  k.c.fillStyle = look.blush;
  k.c.fill(poly(e));
  k.line(e, 1, look.lead, { passes: 1, wobble: 0.15 });
  k.c.restore();
}

/** Her face while it is drawn: the pencil, and the places on it. */
type Face = {
  cat: Cat;
  k: Pencil;
  /** Where a place on her head is on the paper. */
  place: ReturnType<typeof placed>;
  /** Something round on it, as the paper sees it. */
  ring(m: Spot, n?: number, jag?: number): Pt[];
  calico: boolean;
  yaw: number;
};

/** Her face, on a head whose middle is at (x, y): eyes, nose, mouth and whiskers. Seen from `above`, in radians. Gives back where the eyes are that show. */
export function drawFace(cat: Cat, k: Pencil, x: number, y: number, above = 0): Pt[] {
  const { pose: p, build, coat } = cat,
    calico = coat === "calico",
    ctx = k.c,
    { yaw } = cat.looks,
    place = placed(cat, above);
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
  const eyes: Pt[] = [];
  if (cos(yaw) < -0.3) return eyes;
  const face: Face = { cat, k, place, ring, calico, yaw };
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(p.roll);
  for (const side of [-1, 1]) {
    if (cos(yaw + side * build.gap * rad) < 0.16) continue;
    const [ex, ey] = place(side * build.gap, 1);
    eyes.push([x + ex * cos(p.roll) - ey * sin(p.roll), y + ex * sin(p.roll) + ey * cos(p.roll)]);
    drawEye(face, side, ex, ey);
  }
  if (cat.dressed && !calico && cos(yaw) > 0.12)
    // `gone`: round the other side of her head
    glasses(cat, k, { place, gone: (lon, lat) => turned(cat, out(lon, lat))[2] < 0.04, yaw });
  drawWhiskers(face);
  if (cos(yaw) >= 0.12) {
    drawMouth(face);
    if (calico) festive?.nose(k, place(0, -18.6 + p.nose * 1.3), cat.time);
  }
  ctx.restore();
  return eyes;
}

/** An eye, at (ex, ey). Lids only ever come down evenly, so nobody looks cross. */
function drawEye({ cat, k, place, ring, calico, yaw }: Face, side: number, ex: number, ey: number) {
  const { pose: p, look, build, ink } = cat,
    ctx = k.c;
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
    lid = onDark ? ink.glow : look.lead,
    fur = calico && side < 0 ? ink.warm : ink.base;
  if (open > 0.16) {
    const a = build.eye[0] * big,
      b = build.eye[1] * big,
      tall = b * mix(0.4, 1, open),
      e = ring({ lon, lat, a, b: tall }, 26),
      q = poly(e);
    if (onDark) {
      ctx.strokeStyle = ink.glow;
      ctx.lineWidth = 2.4;
      ctx.stroke(q);
    }
    if (hot > 0.05) {
      const glow = ctx.createRadialGradient(ex, ey, 2, ex, ey, 19);
      glow.addColorStop(0, "#ffb347");
      glow.addColorStop(0.45, "#e2563c70");
      glow.addColorStop(1, "#e2563c00");
      ctx.globalAlpha = hot;
      ctx.fillStyle = glow;
      ctx.fillRect(ex - 19, ey - 19, 38, 38);
      ctx.globalAlpha = 1;
    } // it glows through the fur
    ctx.fillStyle = p.wide > 0.5 ? look.paper : ink.eye;
    ctx.fill(q);
    if (hot > 0.05) {
      ctx.globalAlpha = hot;
      ctx.fillStyle = LASER;
      ctx.fill(q);
      ctx.fillStyle = "#fff4d8";
      ctx.fill(poly(ring({ lon, lat, a: a * 0.72, b: tall * 0.72 }, 14)));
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
      ctx.fillStyle = fur;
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
      ctx.fillStyle = fur;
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
      ctx.fillStyle = fur;
      ctx.fill(poly(cut));
      k.line(cut.slice(2), 2.2, look.lead, { passes: 1, wobble: 0.15 });
    }
    ctx.restore();
    k.line(e, 1.4, look.lead, { closed: true, wobble: 0.2 });
  } else {
    // her face is round and looks down: level on the paper is not level on her, and nobody looks cross asleep
    const up = p.happy > 0.5 ? 1 : -1,
      [a, b] = [place(lon - side * 12, lat), place(lon + side * 12, lat)],
      slope = clamp01((a[1] - b[1]) / 9 + 0.12) * 0.42;
    k.line(
      [
        [-12, -4],
        [-6, 3.6],
        [0, 5.6],
        [6, 3.6],
        [12, -4],
      ].map(([u, v]) => place(lon + u, lat + v * up - u * side * slope)),
      1.9,
      lid,
      { wobble: 0.25 },
    );
  }
}

/** Hers are famously long and white, so they get an edge to show on paper. */
function drawWhiskers({ cat, k, place, calico, yaw }: Face) {
  const { pose: p, look } = cat;
  const many = 3;
  for (const s of [-1, 1])
    if (cos(yaw + s * 0.6) > 0.04)
      for (let n = 0; n < many; n++) {
        const i = (n / (many - 1)) * 2,
          l = -20 - i * 7,
          f = p.fan,
          shut = max(0, -f),
          root = place(s * (30 + (n % 2) * 6 + p.pads * 3), l),
          tip = place(
            s * (70 - f * (f > 0 ? 12 : 34)) + p.sway * 46,
            l + 6 - i * 7 * (1 + f * 0.55) + max(0, f) * 14 - p.droop * 15,
            (calico ? 1.95 : 1.5) * (1 - shut * 0.24),
          ),
          w: Pt[] = [
            root,
            [
              (root[0] + tip[0]) / 2 - s * shut * 2,
              (root[1] + tip[1]) / 2 - 3 - max(0, f) * 2 - p.droop * 2,
            ],
            tip,
          ],
          pale = calico;
        k.line(w, pale ? 1.5 : 0.9, look.lead, {
          passes: 1,
          alpha: pale ? 0.45 : 0.6,
          wobble: 0.2,
        });
        if (pale) k.line(w, 0.8, "#fffdf6", { passes: 1, alpha: 1, wobble: 0.2 });
      }
}

/** Her nose, and a mouth that turns up at the ends. */
function drawMouth({ cat, k, place, ring, calico }: Face) {
  const { pose: p, look, ink } = cat,
    ctx = k.c;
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
  if (calico) {
    // half of it is black
    ctx.fillStyle = ink.base;
    ctx.fill(poly([nose[0], place(0.6, -17.6 + up), place(-0.4, -25.6 + up * 0.5), nose[4]]));
  }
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
    if (p.wink > 0.4) {
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line(
        [place(-10, -33), place(-3, -36), place(5, -35), place(13, -29), place(16, -24)],
        1.6,
        look.lead,
        { wobble: 0.2 },
      );
      k.line([place(14, -22), place(18, -25)], 1.2, look.lead, { passes: 1, wobble: 0.1 });
      return;
    } // she has a plan
    if (p.lock > 0.5) {
      k.line([place(0, -25), place(0, -32)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line([place(-8, -35), place(0, -33), place(8, -35)], 1.5, look.lead, { wobble: 0.15 });
      return;
    }
    if (p.sly > 0.4 || p.fan < -0.22) {
      k.line([place(0, -25), place(0, -33)], 1.2, look.lead, { passes: 1, wobble: 0.15 });
      k.line([place(-9, -36), place(0, -33.5), place(9, -35.5)], 1.4, look.lead, { wobble: 0.2 });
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
}
