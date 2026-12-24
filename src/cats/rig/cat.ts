/**
 * Manuka (calico) and Marla (tabby), drawn in pencil.
 *
 * A pose is a handful of numbers. bones.ts makes a skeleton in space out of them, flesh.ts and
 * skull.ts put her on it, coat.ts paints her fur once, stage.ts draws all of that with a pencil line
 * round it, and head.ts draws her face on top.
 * Units: a standing cat is about 100 tall. y = 0 is the ground, up is negative.
 */
import { hackles } from "./hackles";
import { type Pose, poses, rest, type Shape } from "./poses";
import { Pencil, type Pt } from "../../drawing/pencil";
import { builds, type Coat, hand, inks, theme, type Theme } from "./look";
import { clamp01, ease, mix, wrapAngle } from "../../lib/maths";
import { GRIP, RIDE } from "./gait";
import { strand, swingTail } from "./tail";
import { type Bones, rolled, skeleton } from "./bones";
import { flesh } from "./flesh";
import { coatIn, coatOf } from "./coat";
import { outfitOf, type Strand } from "./outfit";
import type { Flop } from "./festive";
import { head } from "./skull";
import { type Cut, rgb, seen, type Shot, stage } from "./stage";
import { blend, Clay, type V3 } from "./solid";
import { FISH, soft } from "./fishy";
import { plush } from "./plush";
import { drawBubble, paw, wheels } from "./extras";
import { drawFace, drawTongue } from "./head";

const { max, min, sin, abs, cos, sqrt, PI } = Math;

/** How high the middle of Fishy is when he lies on the ground. */
const REST = 10;

/** One lump of clay for both of them: it is made into whoever is being drawn. */
const clay = new Clay();

export type Emote = "heart" | "what" | "wow" | "note";

export class Cat {
  pose: Pose = { ...rest };
  time = Math.random() * 10;
  facing = 1;
  /** Horizontal scale of the body while it turns around, -1 to 1. */
  turn = 1;
  carrying = false;
  /** She turns by way of showing you her back. */
  away = false;
  /** The same for her head, which is always a little ahead of the rest of her: its heading, 0 right, a quarter turn towards you. Not set: it goes by her body. */
  nape?: number;
  reversed = false;
  /** How square-on the pose itself is, before she is turned round: sitting facing you is, standing turned towards you is not. */
  posed = 0;
  /** Her spine, rump end, seen from the side. */
  spine: Pt = [1, 0];
  /** She has Fishy in her paws. */
  prop = false;
  /** How fast she is going, in her own units a second, so that whatever is loose on her can lag behind. */
  vx = 0;
  vy = 0;
  /** The end of her tail, seen from her feet. */
  tip: Pt = [0, 0];
  /** How far under her feet the lowest bit of her tail is. */
  below = 0;
  /** Where Fishy is while she has him in her mouth: the middle of him, seen from her feet. */
  held?: Pt;
  /** Where the eyes are that you can see, from her feet. */
  eyes: Pt[] = [];
  theta: number[] = [];
  swing: number[] = [];
  seen = -1;
  ox = 0;
  oy = 0;
  flickIn = 2;
  slack: Pt = [0, 0];
  slackV: Pt = [0, 0];
  /** How much her front paws stay level with the ground while the rest of her is tipped over, 0 to 1. */
  level = 0;

  /** How far each front paw trails behind its own arm, in radians: it is loose, the shoulder is not. */
  readonly loose: [number, number] = [0, 0];
  /** Standing on the star. */
  riding = false;
  /** How far below her feet there is something to stand on, that far to the side of her on the paper. Not set: the ground is level. */
  ground?: (x: number) => number;
  /** How far the ground under her slopes, in radians. She turns with it, round her feet. */
  tilt = 0;
  /** Takes away whatever is behind the thing she lies on. One leg always is. */
  cover?: (c: CanvasRenderingContext2D) => void;
  emote?: { kind: Emote; age: number };
  /** At work: a black turtleneck and glasses for Marla, a pinstripe jacket and a red tie for Manuka. */
  dressed = false;
  /** Her tie, as it was in the last picture. */
  tie?: Strand;
  /** The tip of her Santa hat, the same way. */
  flop?: Flop;
  constructor(
    readonly coat: Coat,
    /** Impact frames draw her in other colours. */
    public look: Theme = theme,
  ) {}
  set(shape: Shape) {
    Object.assign(this.pose, rest, shape);
    return this;
  }
  get build() {
    return builds[this.coat];
  }
  get ink() {
    return inks[this.coat];
  }
  /** Which way her face is turned, on the paper: 0 is towards you, more than 0 to the right. */
  get looks() {
    const { yaw, pitch } = this.pose;
    if (this.reversed) return { yaw: PI - yaw, pitch };
    return { yaw: this.round ? yaw : max(-1.15, min(1.15, yaw)), pitch };
  }
  /** Has her fur painted before anybody needs to see it, and then what she wears on it, at work or not. */
  async prepare(atWork: boolean, signal: AbortSignal) {
    for (const outfit of ["fur", outfitOf(atWork)] as const) await coatIn(this.coat, outfit, () => this.still(), signal);
  }

  /** One like her, standing still, to be measured. */
  private still() {
    const cat = new Cat(this.coat, this.look);
    cat.set(poses.stand);
    cat.pose = cat.fitted();
    cat.time = 0;
    swingTail(cat);
    return cat;
  }

  private fitted(): Pose {
    const p = { ...this.pose },
      b = this.build,
      unit = (v: number) => max(0, min(1, v)),
      up = unit((-p.hipY - 20) / 12),
      high = unit((-p.chestY - 18) / 16);
    for (const k of ["hipX", "chestX", "headX", "fnX", "ffX", "hnX", "hfX"] as const)
      p[k] *= b.long;
    p.tail +=
      b.carry *
      (1 - unit(p.over)) *
      (1 - unit(p.lie)) *
      (1 - unit(p.haunch)) *
      (1 - unit(p.square)) *
      (1 - unit(p.tuck));
    p.hipR += b.plump;
    p.chestR += b.plump * 0.7;
    if (p.purr) {
      const v = sin(this.time * 157) * p.purr,
        u = sin(this.time * 131 + 1) * p.purr;
      p.hipX += v;
      p.hipR += u * 0.7;
      p.chestX -= v * 0.7;
      p.chestY += u * 0.8;
      p.headX += u * 0.7;
      p.headY += v * 0.8;
      p.fan += u * 0.3;
    }
    const tall =
      p.square > 0.5 || p.lie
        ? 0
        : unit((-p.chestY - 42) / 8) * unit((24 - abs(p.chestX - p.hipX)) / 8); // up on her hind legs she is long and thin, and you can see them
    p.hipR = mix(p.hipR, min(p.hipR, 14.5), tall);
    p.chestR = mix(p.chestR, min(p.chestR, 13), tall);
    p.hipY -= tall * 4;
    p.chestY -= tall * 3;
    p.headY -= tall * 3;
    p.headX -= tall * max(0, b.head[0] - 25) * 1.6; // a broad face leans back, out of the way of her own arms
    const stands = unit((14 - p.hnY) / 5) * unit((10 - p.hipY) / 5) * (1 - unit(p.lie));
    p.hipY = mix(p.hipY, min(p.hipY - b.rise * up, 1 - p.hipR), stands);
    p.chestY = mix(p.chestY, min(p.chestY - b.rise * high, 1 - p.chestR), stands);
    p.headY -= b.rise * high * 1.1 * stands;
    if (p.lie > 0) {
      // rolled over, she lies on whatever of her is lowest
      const [hips, chest] = rolled(p.lie, p.twist),
        low = (r: number, a: number) => Math.hypot(r * 0.88 * sin(a), r * cos(a)) - 1,
        w = unit(p.lie * 3);
      p.hipY = mix(p.hipY, min(p.hipY, -low(p.hipR, hips)), w);
      p.chestY = mix(p.chestY, min(p.chestY, -low(p.chestR, chest)), w);
      p.headY = min(p.headY, mix(p.headY, -b.head[1] * 0.8, w));
    }
    if (p.spin && this.level > 0.01) {
      const a = -p.spin * this.level * (this.turn < 0 ? -1 : 1),
        c = cos(a),
        s = sin(a),
        set = (x: number, y: number): Pt => [x * c - (y + GRIP) * s, x * s + (y + GRIP) * c - GRIP];
      [p.fnX, p.fnY] = set(p.fnX, p.fnY);
      [p.ffX, p.ffY] = set(p.ffX, p.ffY);
    }
    // Turning round is not flipping over: halfway she faces you, or shows you her back, with everything still where it belongs.
    const f = abs(this.turn),
      sq = unit(p.square);
    this.reversed = p.back > 0.5;
    this.posed = sq;
    this.spine = [p.hipX - p.chestX, p.hipY - p.chestY];
    const h = this.nape,
      e =
        this.reversed || sq > 0.5
          ? 0
          : h === undefined
            ? this.away
              ? Math.acos(f) / (PI / 2)
              : 0
            : sin(h) < -0.03
              ? Math.acos(min(1, abs(cos(h)))) / (PI / 2)
              : 0;
    this.round = e > 0;
    if (e > 0) {
      const side = this.turn < 0 ? -1 : 1,
        from = p.yaw * side,
        y = mix(from, max(from, 0.95), min(1, e * 2.5));
      p.yaw = (h !== undefined && cos(h) * side < 0 ? -side : side) * (y + (PI - y) * e);
    } // round the side of her head to the back of it, as far as she has turned, the face first, and out on the other side
    if (p.over < 0.5) p.tuck *= 1 - unit((max(-p.hipY - p.hipR, -p.chestY - p.chestR) - 4) / 8); // nobody is a loaf before she is down
    if (p.tuck > 0 && p.over < 0.5)
      for (const k of ["fnX", "ffX", "hnX", "hfX"] as const)
        p[k] = mix(p[k], p.chestX * 0.5 + p[k] * 0.3, unit(p.tuck)); // feet go under her
    return p;
  }
  /** Where whatever she holds was in the last picture of her, from her feet. */
  grip: Pt = [0, 0];
  /** `halo` is a paper-coloured edge, for dark backgrounds. */
  draw(ctx: CanvasRenderingContext2D, halo = true) {
    const raw = this.pose,
      k = new Pencil(ctx, this.look.paper);
    const { turn, away } = this;
    const dir = turn < 0 ? -1 : 1;
    if (this.whirl) {
      this.turn = dir;
      this.away = false;
    }
    this.pose = this.fitted();
    k.seed(1 + (Math.floor(this.time * 5) % 3) + (this.coat === "tabby" ? 5 : 0));
    swingTail(this);
    this.figure(k, halo);
    this.turn = turn;
    this.away = away;
    k.tooth(0.13, ctx.getTransform().a * 0.62);
    if (this.emote && this.pose.blur < 0.5) drawBubble(this, k);
    this.pose = raw;
  }

  /** Only her head, for very serious close-ups. */
  face(ctx: CanvasRenderingContext2D) {
    const k = new Pencil(ctx, this.look.paper);
    k.seed(3);
    ctx.lineJoin = ctx.lineCap = "round";
    this.bust(k, 0, 0);
  }

  /** Her head and nothing else. */
  bust(k: Pencil, x: number, y: number) {
    const phi = PI / 2;
    head(this, clay.clear(), [0, y, -x], phi);
    stage().draw(k.c, { ...this.shot(phi), cuts: [[0, clay.corners]] });
    drawFace(this, k, x, y);
    drawTongue(this, k, x, y);
  }

  /** Everything about a drawing of her that is always the same. */
  private shot(phi: number): Omit<Shot, "cuts"> {
    return {
      clay,
      coat: coatOf(this.coat, outfitOf(this.dressed), () => this.still()),
      hand,
      phi,
      take: Math.floor(this.time * 5) % 3,
      lead: rgb(this.look.lead),
      seam: rgb(this.coat === "calico" ? this.ink.seam : this.dressed ? "#6f6862" : this.look.lead),
    };
  }

  /** Two paws holding on to an edge at y = 0, for looking over it. */
  clutch(ctx: CanvasRenderingContext2D) {
    const k = new Pencil(ctx, this.look.paper);
    k.seed(3);
    for (const s of [-1, 1]) {
      const q = paw(
        this,
        k,
        s * 19,
        1.5,
        PI / 2,
        5.5,
        6.4,
        this.coat === "calico" ? this.ink.white : this.ink.paw,
      );
      ctx.strokeStyle = this.look.lead;
      ctx.lineWidth = 3;
      ctx.stroke(q.path);
      q.paint?.();
      q.crease?.();
    }
  }

  // --------------------------------------------------------------- how she is put together
  private figure(k: Pencil, halo: boolean) {
    const p = this.pose,
      c = k.c,
      dir = this.turn < 0 ? -1 : 1,
      feet = c.getTransform();
    c.save();
    c.lineJoin = c.lineCap = "round";
    if (this.tilt) c.rotate(this.tilt);
    c.scale(p.sx, p.sy);
    if (p.spin) {
      const [x, y] = this.riding ? [RIDE * dir, 0] : [0, -GRIP];
      c.translate(x, y);
      c.rotate(p.spin);
      c.translate(-x, -y);
    }
    const bones = skeleton(this),
      whirl = this.whirl,
      round = whirl && this.circling(bones, dir),
      { phi } = bones,
      above = round?.above ?? 0,
      floor = p.over < 0.5 ? -0.3 : Infinity,
      tail = round?.tail ?? strand(this, bones);
    const [gx, gy] = seen(bones.prop, phi);
    this.grip = [gx, gy];
    clay.clear().warp = round?.warp ?? this.curve(bones);
    const cuts = flesh(this, bones, tail, clay, floor),
      [hx, hy] = seen(bones.head, phi, above),
      shot = this.shot(phi),
      shoot = (cuts: Cut[], more: Partial<Shot> = {}) =>
        stage().draw(c, { ...shot, cuts, above, ...more });
    if (round) c.translate(0, round.down);
    // the end of her tail, and how far it hangs down below her feet
    const now = c.getTransform(),
      end = seen(tail[tail.length - 2], phi);
    this.tip = [end[0], end[1]];
    this.below = max(
      ...tail.map((q) => {
        const [x, y] = seen(q, phi);
        return (now.b * x + now.d * y + now.f - feet.f) / feet.d;
      }),
    );
    // Fishy is as solid as she is: in her mouth or between her paws, whatever is in front of him is in front of him
    clay.warp = undefined;
    if (this.prop || this.carrying) this.fishy(bones, phi, [hx, hy], dir, floor);
    const all: Cut = [cuts.all[0], clay.corners],
      fromFeet = ([x, y]: readonly number[]): Pt => [
        (now.a * x + now.c * y + now.e - feet.e) / feet.a,
        (now.b * x + now.d * y + now.f - feet.f) / feet.d,
      ];
    if (this.carrying) this.held = fromFeet(seen(this.at, phi));
    if (halo) shoot([all], { halo: rgb(this.look.paper) });
    if (p.puff > 0.12) hackles(this, c, bones, tail, shot.coat);
    if (this.cover) {
      shoot([cuts.far]);
      c.save();
      this.cover(c);
      c.restore();
      shoot([[cuts.far[1], all[1]]]);
    } else shoot([all]);
    if (p.blur > 0.5) wheels(this, k, phi);
    this.eyes = drawFace(this, k, hx, hy, above).map(fromFeet);
    shoot([[all[0], cuts.skull[0]], [cuts.ears[0], all[1]]], { behind: cuts.skull });
    drawTongue(this, k, hx, hy, above);
    if (p.hum > 0.4) {
      const [x] = seen(bones.hip, phi);
      for (const s of [-1, 1])
        for (const i of [0, 1]) {
          const r = p.hipR + 8 + i * 7 + k.r() * 2;
          k.line(
            Array.from({ length: 7 }, (_, q): Pt => {
              const a = (q / 6 - 0.5) * (0.8 + i * 0.16);
              return [x + s * cos(a) * r, p.hipY + sin(a) * r];
            }),
            1.7,
            this.look.lead,
            { passes: 1, wobble: 0.5 },
          );
        } // like a phone on a table
    }
    c.restore();
  }

  /** Where Fishy is while she has him. */
  private at: V3 = [0, 0, 0];
  /** Fishy, in her mouth or in her paws. */
  private fishy(bones: Bones, phi: number, [hx, hy]: Pt, dir: number, floor: number) {
    const { pose: p, time } = this,
      // he lies across the paper, and when she turns round he goes round with her
      side = this.carrying ? this.turn : dir,
      deep = sqrt(max(0, 1 - side * side)),
      across: V3 = [cos(phi) * side + sin(phi) * deep, 0, cos(phi) * deep - sin(phi) * side];
    if (this.carrying) {
      const m = this.lips(bones.head, phi),
        // putting him down: he straightens out as he touches the floor, and never goes through it
        y = min(-REST, m[1] + 8);
      this.at = [m[0] + sin(phi) * 1.5, y, m[2] + cos(phi) * 1.5];
      const droop = clamp01((-y - REST) / 10);
      plush(clay, { at: this.at, along: across, up: [0, -1, 0], droop, press: 0.5, time, floor });
      return;
    }
    this.at = bones.prop;
    const [x, y] = seen(this.at, phi),
      [ca, sa] = [cos(p.pA), sin(p.pA)],
      along: V3 = [across[0] * ca, sa, across[2] * ca],
      up: V3 = [across[0] * sa, -ca, across[2] * sa],
      // her cheek pushes his head aside, by as much as there is no room for both
      s = FISH / 100,
      [dx, dy] = [((hx - x) * dir) / s, (hy - y) / s],
      at: Pt = [dx * ca + dy * sa, dy * ca - dx * sa],
      r = ((this.build.head[0] + this.build.head[1]) * 0.47) / s,
      way = at[1] > 0 ? 1 : -1;
    let [from, to] = [0, 1.7];
    for (let i = 0; i < 9; i++) {
      const m = (from + to) / 2,
        free = [22, 36, 48].every((u) => {
          const q = soft([u, way * (u > 40 ? 11 : 21)], -way * m, p.pS);
          return (q[0] - at[0]) ** 2 + (q[1] - at[1]) ** 2 > r * r;
        });
      if (free) to = m;
      else from = m;
    }
    plush(clay, { at: this.at, along, up, droop: 0.3, bend: from < 0.01 ? 0 : -way * to, press: p.pS, time, floor });
  }
  /** Fishy by himself, wherever he is without her. */
  lone(c: CanvasRenderingContext2D, facing: number, droop: number, take: number, floor?: number) {
    clay.clear();
    plush(clay, { at: [0, 0, 0], along: [facing, 0, 0], up: [0, -1, 0], droop, floor });
    const shot = { ...this.shot(0), take, cuts: [[0, clay.corners]] as Cut[] };
    stage().draw(c, { ...shot, halo: rgb(this.look.paper) });
    stage().draw(c, shot);
  }

  /** While she turns round she is not a plank: her shoulders go first, and her hips come after them. */
  private curve(bones: Bones) {
    const p = this.pose,
      most = (1 - max(...[p.square, p.lie, p.tuck, p.over].map((v) => max(0, min(1, v))))) * 0.02,
      K = max(-1, min(1, this.wheel.speed / 7)) * most;
    if (abs(K) < 1e-3) return;
    const warp = ([x, y, z]: V3): V3 => {
      // past either end of her it goes straight on
      const q = max(-26, min(34, x)),
        [s, c] = [sin(K * q), cos(K * q)],
        on = x - q;
      return [s / K - s * z + c * on, y, (1 - c) / K + c * z + s * on];
    };
    bones.head = warp(bones.head);
    return warp;
  }

  /**
   * Going round after her own tail: her spine, bent along a circle on the ground and looked at
   * slightly from above, so the ring she turns on shows. The rest of her comes along with it.
   */
  private circling(bones: Bones, dir: number) {
    const { bend, phi } = this.whirl!,
      { pose: p, build } = this,
      held = ease(bend * 1.7),
      root = p.hipX - p.hipR * 0.6,
      long = 68 * build.tail,
      R = (p.headX + 20 - root + long) / (2 * PI) + 1.5,
      K = max(1e-4, bend / R),
      above = 0.36 * min(1, bend * 1.6),
      warp = ([x, y, z]: V3): V3 => {
        const side = z * dir;
        return [
          sin(K * x) / K - sin(K * x) * side,
          y,
          dir * ((1 - cos(K * x)) / K - bend * R + cos(K * x) * side),
        ];
      };
    bones.phi = dir < 0 ? PI - phi : phi;
    const tail = strand(this, bones).map((q, i): V3 => {
      const t = i / 22,
        high = mix(p.hipY - p.hipR * 0.35, -15, ease(t / 0.45));
      return blend(
        q,
        [
          root - t * long,
          high - ease((t - 0.7) / 0.3) * 9 + sin(this.time * 9 - t * 5) * 2.4 * t,
          dir * (sin(this.time * 6.5 - t * 4) * 3 * t - 2 * t),
        ],
        held,
      );
    });
    // her head goes after it: ahead of the rest of her, and she looks where she is going
    const turned = phi + K * p.headX,
      ahead = turned + 0.42 * bend,
      want = Math.atan2(cos(ahead), sin(ahead)),
      from = p.yaw * dir,
      looks = from + wrapAngle(want - from) * ease(bend * 2.2);
    p.yaw = wrapAngle(looks) * dir;
    this.round = true;
    bones.head = warp([p.headX, p.headY, dir * bend * 5]);
    return { warp, tail, above, down: -bend * 12 * sin(above) };
  }

  /** Turning round where she stands: her heading, and how fast that changes. */
  wheel = { heading: 0, speed: 0 };
  /** Going round in a circle: how far she is bent into it, and which way she is heading. 0 is right, a quarter turn is towards you. */
  whirl?: { bend: number; phi: number };
  round = false;

  /** A hand never draws the same line twice. */
  live(k: Pencil, pts: Pt[], by = 0.28): Pt[] {
    const a = k.r() * 7,
      b = k.r() * 7;
    return pts.map(([x, y], i) => [x + sin(i * 0.9 + a) * by, y + cos(i * 0.8 + b) * by]);
  }

  step = 0;

  /** Where her mouth is, in space, with her head at `head`. */
  lips(head: V3, phi = Math.acos(max(-1, min(1, this.turn))) * (this.away ? -1 : 1)): V3 {
    const { yaw, pitch } = this.looks,
      [RX, RY] = this.build.head,
      b = -0.56,
      d = 0.83,
      z = d * cos(pitch) - b * sin(pitch),
      x = z * sin(yaw) * RX,
      n = z * cos(yaw) * RX * 0.9;
    return [
      head[0] + x * cos(phi) + n * sin(phi),
      head[1] - (b * cos(pitch) + d * sin(pitch)) * RY,
      head[2] - x * sin(phi) + n * cos(phi),
    ];
  }

  fell = 0;
  base: Pt = [0, 0];
  pull: Pt = [0, 0];
  /** Somebody touched it. */
  poke(by: number) {
    for (let i = 8; i < this.swing.length; i++) this.swing[i] += by * (i / 22);
  }

  laid?: { line: V3[]; time: number };
  /** How far each bone of her tail hangs out to her right, how fast that changes, and the heading she had when she last looked. */
  lash: number[] = [];
  lashV: number[] = [];
  /**
   * Facing you, a paw's number says how far across her it is; from the side it says how far forwards.
   * While she turns from one to the other this keeps the number she is turning away from, so her
   * paws come round with her and do not cut through her on the way. `faces` is what the pose means now.
   */
  other?: Record<"fnX" | "ffX" | "hnX" | "hfX", number>;
  faces = false;
  /** Where her tail is between one thump on the floor and the next, and how hard it has just come down. */
  beat = Math.random() * 9;
  whack = 0;
  wheeled = 0;
  /** She is somewhere else all of a sudden, and nothing about her is still on its way there. */
  settle() {
    this.theta = [];
    this.laid = undefined;
  }
}
