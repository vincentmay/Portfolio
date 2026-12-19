/**
 * Prototype A: the 3D skeleton drawn with the site's pencil, on a 2D canvas. Every part is a 3D
 * sphere or capsule projected to the screen; parts are drawn far to near, each limb outlined on its own.
 */
import { Cat } from "../../src/cats/rig/cat";
import { drawHead } from "../../src/cats/rig/head";
import { Pencil } from "../../src/cats/rig/pencil";
import { inks, theme } from "../../src/cats/rig/look";
import { type Skel, type V, add, lerp, mul, norm, sub, cross, dot } from "./skel";

const { sin, cos, atan2, PI, hypot, max } = Math;
/** Looking down on her a little, so her far feet sit higher than her near ones. */
const TILT = 0.14;
const VIEW: V = [0, sin(TILT), cos(TILT)];
const ink = inks.calico;

type P2 = [number, number];
const project = ([x, y, z]: V): P2 => [x, -(y * cos(TILT) - z * sin(TILT))];
const depth = (v: V) => dot(v, VIEW);

type Blob = { at: V; r: number };
type Group = {
  name: string;
  z: number;
  /** Capsules: consecutive blobs are joined. Each chain is one list. */
  chains: Blob[][];
  color: string;
  /** Extra coloured shapes, clipped to the group. */
  marks?: (c: CanvasRenderingContext2D, clip: Path2D) => void;
  /** No line where the limb leaves the body. */
  root?: Blob;
  head?: true;
};

function capsule(a: Blob, b: Blob): Path2D {
  const p = new Path2D(),
    [ax, ay] = project(a.at),
    [bx, by] = project(b.at),
    dx = bx - ax,
    dy = by - ay,
    d = hypot(dx, dy);
  p.arc(ax, ay, a.r, 0, PI * 2);
  p.moveTo(bx + b.r, by);
  p.arc(bx, by, b.r, 0, PI * 2);
  if (d > Math.abs(a.r - b.r) + 0.01) {
    const ux = dx / d,
      uy = dy / d,
      // outer tangents of two circles
      c = (a.r - b.r) / d,
      s = Math.sqrt(max(0, 1 - c * c)),
      n1: P2 = [ux * c - uy * s, uy * c + ux * s],
      n2: P2 = [ux * c + uy * s, uy * c - ux * s];
    p.moveTo(ax + n1[0] * a.r, ay + n1[1] * a.r);
    p.lineTo(bx + n1[0] * b.r, by + n1[1] * b.r);
    p.lineTo(bx + n2[0] * b.r, by + n2[1] * b.r);
    p.lineTo(ax + n2[0] * a.r, ay + n2[1] * a.r);
    p.closePath();
  }
  return p;
}
const shape = (g: Group) => {
  const all = new Path2D();
  for (const ch of g.chains)
    for (let i = 0; i < ch.length; i++)
      all.addPath(i ? capsule(ch[i - 1], ch[i]) : capsule(ch[i], ch[i]));
  return all;
};

export class Draw2D {
  readonly cat = new Cat("calico");
  constructor(readonly c: CanvasRenderingContext2D) {
    this.cat.set({});
  }

  render(s: Skel, time: number, scale: number, ox: number, oy: number) {
    const c = this.c,
      k = new Pencil(c, theme.paper);
    k.seed(1 + (Math.floor(time * 5) % 3));
    c.save();
    c.translate(ox, oy);
    c.scale(scale, scale);
    c.lineJoin = c.lineCap = "round";

    const groups = this.groups(s);
    groups.sort((a, b) => a.z - b.z);
    const paths = groups.map(shape);

    // a paper-coloured edge round all of her, for the dark hill
    c.strokeStyle = theme.paper;
    c.lineWidth = 6.4;
    paths.forEach((p, i) => !groups[i].head && c.stroke(p));
    const hp = this.headAt(s);
    drawHead(this.cat, k, hp[0], hp[1], 1, true);

    groups.forEach((g, i) => {
      if (g.head) {
        drawHead(this.cat, k, hp[0], hp[1], 1);
        return;
      }
      const p = paths[i];
      c.strokeStyle = theme.lead;
      c.lineWidth = 3;
      if (g.root) {
        c.save();
        const cut = new Path2D(),
          [rx, ry] = project(g.root.at);
        cut.rect(-1e4, -1e4, 2e4, 2e4);
        cut.arc(rx, ry, g.root.r * 0.75, 0, PI * 2);
        c.clip(cut, "evenodd");
      }
      c.stroke(p);
      c.save();
      c.globalAlpha = 0.6;
      c.lineWidth = 2.2;
      c.translate(k.r() * 1.2 - 0.2, -0.5 - k.r() * 0.6);
      c.stroke(p);
      c.restore();
      if (g.root) c.restore();
      c.fillStyle = g.color;
      c.fill(p);
      if (g.marks) {
        c.save();
        c.clip(p);
        g.marks(c, p);
        c.restore();
      }
    });
    c.restore();
  }

  private headAt(s: Skel): P2 {
    const p = this.cat.pose,
      yaw = s.look.yaw;
    // drawHead's yaw: 0 is the face towards you, positive turns it to the right of the screen
    // a drawn head cheats towards you: in profile it still shows a little of its face
    const y = atan2(cos(yaw), sin(yaw) * cos(TILT)),
      a = Math.abs(y);
    p.yaw = Math.sign(y) * (a < PI / 2 ? a * (1.05 / (PI / 2)) : 1.05 + (a - PI / 2) * ((PI - 1.05) / (PI / 2)));
    p.pitch = s.look.pitch - sin(yaw) * TILT * 0.6;
    p.roll = s.look.roll;
    p.open = s.face.open;
    p.happy = s.face.happy;
    this.cat.round = true;
    return project(s.head);
  }

  private groups(s: Skel): Group[] {
    const out: Group[] = [],
      [rp, rw, rc, rn] = s.trunk,
      trunkZ = depth(s.waist);
    // The trunk: rump, waist, chest, and the neck up into the head.
    const under = add(s.head, mul(norm(sub(s.neck, s.head)), 9));
    out.push({
      name: "trunk",
      z: trunkZ,
      chains: [
        [
          { at: s.pelvis, r: rp },
          { at: s.waist, r: rw },
          { at: s.chest, r: rc },
        ],
        [
          { at: s.chest, r: rc - 2 },
          { at: s.neck, r: rn + 1 },
          { at: under, r: rn },
        ],
      ],
      color: ink.base,
      marks: (c) => this.coat(c, s),
    });

    for (const l of s.legs) {
      const r = l.fore ? [7.5, 6.2, 4.2, 3.4, 4] : [11.5, 10, 5.2, 3.3, 3.9],
        top = { at: l.top, r: r[0] },
        root = { at: l.root, r: r[1] },
        mid = { at: l.mid, r: r[2] },
        low = { at: l.low, r: r[3] },
        toe = { at: add(l.toe, [0, r[4] - 0.6, 0]), r: r[4] };
      out.push({
        name: (l.side > 0 ? "l" : "r") + (l.fore ? "f" : "h"),
        z: (depth(l.root) + depth(l.mid) + depth(l.low)) / 3,
        chains: [[top, root, mid, low, toe]],
        color: ink.base,
        root: top,
        marks: (c) => {
          // white socks, and a ginger patch on one thigh
          c.fillStyle = ink.white;
          c.fill(capsule({ at: lerp(l.mid, l.low, 0.55), r: r[3] + 1 }, toe));
          c.fill(capsule(low, toe));
          if (!l.fore && l.side > 0) {
            c.fillStyle = ink.warm;
            c.fill(capsule({ at: lerp(l.root, l.mid, 0.3), r: 4.5 }, { at: lerp(l.root, l.mid, 0.6), r: 3.2 }));
          }
        },
      });
    }

    // The tail, in runs: the part behind her body and the part in front of it are drawn on their own.
    const runs: Blob[][] = [];
    let was = 0;
    s.tail.forEach((p, i) => {
      const side = depth(p) - (trunkZ + (i < 4 ? 0 : 0)) > 4 ? 1 : -1,
        b = { at: p, r: s.tailR[i] };
      if (!runs.length || side !== was) {
        if (runs.length) runs[runs.length - 1].push(b);
        runs.push(runs.length ? [runs[runs.length - 1][runs[runs.length - 1].length - 2], b] : [b]);
        was = side;
      } else runs[runs.length - 1].push(b);
    });
    for (const run of runs) {
      const z = run.reduce((a, b) => a + depth(b.at), 0) / run.length;
      out.push({
        name: "tail",
        z: z - 2,
        chains: [run],
        color: ink.warm,
        marks: (c) => {
          // dark rings, closer together towards the dark tip
          c.fillStyle = c.strokeStyle = ink.base;
          for (let i = 1; i < run.length; i++) {
            const a = run[i - 1],
              b = run[i],
              n = s.tail.indexOf(b.at);
            if (n >= s.tail.length - 2) c.fill(capsule({ at: a.at, r: a.r * 1.1 }, { at: b.at, r: b.r * 1.1 }));
            else if (n % 2 === 0 && n > 1) {
              const [ax, ay] = project(a.at),
                [bx, by] = project(b.at),
                d = hypot(bx - ax, by - ay) || 1,
                nx = -(by - ay) / d,
                ny = (bx - ax) / d,
                mx = (ax + bx) / 2,
                my = (ay + by) / 2,
                w = b.r * 1.2;
              c.lineWidth = 2.6;
              c.beginPath();
              c.moveTo(mx - nx * w, my - ny * w);
              c.quadraticCurveTo(mx + (bx - ax) / d * 1.2, my + (by - ay) / d * 1.2, mx + nx * w, my + ny * w);
              c.stroke();
            }
          }
        },
      });
    }

    out.push({ name: "head", z: depth(s.head) + 3, chains: [], color: "", head: true });
    return out;
  }

  /** Calico: patches that sit on her body in 3D, so they come round with her. */
  private coat(c: CanvasRenderingContext2D, s: Skel) {
    const spots: [t: number, around: number, size: number, color: string][] = [
      [0.12, 0.7, 11, ink.warm],
      [0.22, 1.3, 7, ink.soft],
      [0.3, -0.9, 10, ink.warm],
      [0.5, 0.3, 8, ink.deep],
      [0.58, 1.05, 9, ink.warm],
      [0.7, 1.6, 6, ink.soft],
      [0.86, 0.6, 9, ink.warm],
      [0.05, -0.4, 9, ink.soft],
      [0.45, -1.5, 7, ink.warm],
      [0.8, -1.1, 8, ink.warm],
      [0.95, -0.2, 6, ink.deep],
    ];
    const at = (t: number, a: number, out = 1) => {
      const mid = t < 0.5 ? lerp(s.pelvis, s.waist, t * 2) : lerp(s.waist, s.chest, t * 2 - 1),
        r = (t < 0.5 ? 14.5 - t * 5 : 12 + (t - 0.5) * 3) * out,
        n = norm(add(mul(s.up, cos(a)), mul(s.left, sin(a))));
      return { p: add(mid, mul(n, r)), n };
    };
    for (const [t, a, size, color] of spots) {
      const { p, n } = at(t, a),
        face = dot(n, VIEW);
      if (face < -0.15) continue;
      const [x, y] = project(p),
        // flattened the more it turns away from you
        q = project(add(p, n)),
        ang = atan2(q[1] - y, q[0] - x);
      c.fillStyle = color;
      c.beginPath();
      c.ellipse(x, y, size * max(0.25, face), size, ang, 0, PI * 2);
      c.fill();
    }
    // white chest and belly
    c.fillStyle = ink.white;
    const bib = add(s.chest, add(mul(s.fwd, 9), mul(s.up, -6))),
      bn = norm(add(s.fwd, mul(s.up, -0.6))),
      f = dot(bn, VIEW);
    if (f > -0.4) {
      const [x, y] = project(bib),
        q = project(add(bib, bn));
      c.beginPath();
      c.ellipse(x, y, 10 * max(0.3, f + 0.3), 11, atan2(q[1] - y, q[0] - x), 0, PI * 2);
      c.fill();
    }
    const belly = add(lerp(s.waist, s.chest, 0.4), mul(s.up, -11)),
      [bx, by] = project(belly),
      [wx, wy] = project(s.waist),
      [cx, cy] = project(s.chest);
    c.beginPath();
    c.ellipse(bx, by, 12, 4, atan2(cy - wy, cx - wx), 0, PI * 2);
    c.fill();
    void cross;
  }
}
