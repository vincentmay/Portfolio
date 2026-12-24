/** Somebody is out late: five of the starlings pull a sleigh full of presents across the sky over the first hill, now and then, past the moon. */
import { INDIGO, INK, PAPER } from "../../drawing/colours";
import { box, type Pencil, poly, type Pt } from "../../drawing/pencil";
import { AMBER, bulb, colour, picture, RED, twinkle } from "./snow";
import { small } from "../../lib/device";
import type { flying } from "../wildlife/birds";

const { atan, max, min, PI, random, sin } = Math;

/** Through all of these places without a corner. */
function bend(pts: Pt[], closed = false): Pt[] {
  const n = pts.length,
    at = (i: number) => (closed ? pts[(i + n) % n] : pts[max(0, min(n - 1, i))]),
    out: Pt[] = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    for (let q = 0; q < 6; q++) {
      const t = q / 6,
        on = (z: 0 | 1) => b[z] + 0.5 * t * (c[z] - a[z] + t * (2 * a[z] - 5 * b[z] + 4 * c[z] - d[z] + t * (3 * (b[z] - c[z]) + d[z] - a[z])));
      out.push([on(0), on(1)]);
    }
  }
  return closed ? out : [...out, pts[n - 1]];
}

/** The sleigh, drawn the way the birds are: ink, with a line or two of paper in it. */
function sledge(k: Pencil) {
  const { c } = k,
    line = (pts: Pt[], width: number, hue = INK) => k.line(pts, width, hue, { passes: 1, wobble: 0.25 }),
    parcel = (x: number, y: number, w: number, h: number, lean: number, paint: (pts: Pt[]) => void) => {
      const put = (u: number, v: number): Pt => [x + u * w - v * h * lean, y - v * h + u * w * lean],
        side = [put(-0.5, 0), put(-0.5, 0), put(0.5, 0), put(0.5, 0), put(0.5, 1), put(0.5, 1), put(-0.5, 1), put(-0.5, 1)];
      k.fill(poly(side));
      paint(side);
      k.line(side, 1.3, INK, { closed: true, passes: 1, wobble: 0.25 });
      line([put(0, 0), put(0, 1)], 1.6);
      for (const s of [-1, 1]) line([put(0, 1), put(s * 0.2, 1.3), put(s * 0.36, 1.2), put(0, 1)], 1.2);
    };
  // a little tree sticks out at the back, then what is under it
  line([[-15, -12], [-19, -40]], 1.8);
  for (const [v, w] of [[-20, 9], [-26, 7.4], [-32, 5.4], [-37, 3.2]])
    for (const s of [-1, 1]) line([[-15.2 + (v + 12) * 0.14, v], [-15.2 + (v + 12) * 0.14 + s * w * 0.6, v + 1.4], [-15.2 + (v + 12) * 0.14 + s * w, v + 5]], 2);
  parcel(-4, -9, 14, 14, -0.1, (pts) => k.shade(poly(pts), box(pts), -0.9, 2.6, 1.1, INDIGO, 0.95));
  parcel(8.5, -8.5, 11, 9.5, 0.12, (pts) => colour(k, pts, RED, 2.2));
  const body = bend([[-34, -28], [-31, -16], [-26, -6.4], [-17, -1.4], [0, 0], [14, -1.2], [22.6, -6], [27, -14], [24.6, -19.4], [20.4, -14.4], [14, -10.6], [4, -9.8], [-8, -10.8], [-16, -14.6], [-22, -23], [-27, -31]], true);
  c.fillStyle = INK;
  c.fill(poly(body));
  line(body, 1);
  line(bend([[-29, -25], [-25, -13], [-17, -5.4], [0, -4], [13, -5.4], [20, -10.4]]), 1, PAPER);
  line(bend([[-22, -14], [-14, -8.6], [0, -7.4], [11, -8.4]]), 0.8, PAPER);
  line([[-17, -2], [-19, 7]], 1.6);
  line([[11, -2], [13, 7.6]], 1.6);
  line(bend([[-32, 2.4], [-22, 7], [0, 8], [18, 7.4], [28.4, 3.6], [33, -4], [30.6, -10.6], [26.4, -10.4]]), 2.3);
  // and a lamp, so that they are seen
  line(bend([[-29, -28], [-34, -36], [-40, -37], [-43, -33]]), 1.5);
}

/** Where the birds are, ahead of it and up, and where each of them is in its wingbeat. */
const TEAM = [[62, -10, 0], [80, 12, 2.1], [97, -20, 4], [115, 3, 1.2], [134, -14, 3.1]];

/** `fly` draws a starling. `seen` hears where the sleigh is on the canvas while it is there. */
export function sleigh(fly: typeof flying, seen: (x: number, y: number) => void) {
  let x = 0,
    way = 1,
    wait = 9 + random() * 7,
    t = 0,
    flies = false,
    takes: HTMLCanvasElement[] = [];
  const size = small ? 0.8 : 1.2,
    speed = small ? 62 : 104,
    long = 170 * size,
    [wide, tall, left, up] = [92, 62, 50, 48];
  /** How high it flies there: past the moon, over the top of the tree, and down again behind the next hill. */
  const over = (x: number, w: number, h: number) => max(112, h * 0.128) + ((x - w / 2) / (w / 2)) ** 2 * min(h * 0.12, w * 0.1);
  return {
    step(dt: number, w: number, h: number) {
      t += dt;
      if (!flies) {
        if ((wait -= dt) > 0) return;
        flies = true;
        way = random() < 0.65 ? 1 : -1;
        x = way > 0 ? -long : w + long;
      }
      x += way * speed * dt;
      if (way > 0 ? x > w + long : x < -long) {
        flies = false;
        wait = 45 + random() * 50;
      }
      if (x > 0 && x < w) seen(x, over(x, w, h));
    },
    paint(k: Pencil, w: number, h: number, boil: number) {
      if (!flies) return;
      const { c } = k,
        d = c.getTransform().a,
        /** It follows them on a long rope: every one of them is a little further along the same way. */
        y = (ahead: number) => over(x + way * ahead * size, w, h) + sin(t * 1.3 - ahead * 0.02) * 3 * size,
        hold = (u: number, v: number, sway: number): Pt => [x + way * u * size, y(u) + (v + 1.6 * sin(t * 1.9 + sway)) * size];
      if (!takes.length)
        takes = [0, 1, 2].map((take) =>
          picture([wide * size, tall * size], [left * size, up * size], d, 40 + take, (own) => {
            own.c.scale(size, size);
            sledge(own);
            bulb(own, -43, -33, 2.7, 0.1, 0);
            own.tooth(0.3, d * 0.62);
          }),
        );
      const tilt = atan((y(20) - y(-20)) / (40 * size * way)) + 0.035 * sin(t * 1.7);
      k.seed(60 + boil);
      for (const [u, v, sway] of TEAM) {
        const [px, py] = [x + way * 25 * size, y(25) - 15 * size],
          [qx, qy] = hold(u, v, sway);
        k.line([[px, py], [(px + qx) / 2, (py + qy) / 2 + 3.5 * size], [qx, qy + 2 * size]], 0.9, INK, { passes: 1, wobble: 0.3, alpha: 0.75 });
      }
      c.save();
      c.translate(x, y(0));
      c.rotate(tilt);
      c.scale(way, 1);
      c.drawImage(takes[boil], -left * size, -up * size, wide * size, tall * size);
      c.scale(size, size);
      twinkle(c, [{ x: -43.6, y: -27.8, hue: AMBER, r: 2.7 }], t * 2, boil, false);
      c.restore();
      TEAM.forEach(([u, v, sway], i) => {
        const beat = t * 21 + sway * 2,
          [bx, by] = hold(u, v, sway),
          s = size * (1.02 - i * 0.03);
        c.save();
        c.translate(bx, by + 1.2 * sin(beat) * s);
        c.scale(s, s);
        k.seed(70 + i * 11 + boil);
        fly(k, { yaw: way > 0 ? 0.15 : PI - 0.15, pitch: 0.12, roll: way * 0.1, beat, flap: 0.95, brake: 0, tuck: 0, sway: 0, skew: [0, 0] }, false);
        c.restore();
      });
      c.globalAlpha = 1;
    },
  };
}
