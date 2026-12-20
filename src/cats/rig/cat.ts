/**
 * Manuka (calico) and Marla (tabby), drawn in pencil.
 *
 * Legs have a shoulder, an elbow and a wrist (solved from where the paw should be).
 * The head lives on an ellipsoid, so one drawing gives every angle. A clean, slightly
 * wobbly line, flat fur, and their own markings: those are what make it them.
 * Units: a standing cat is about 100 tall. y = 0 is the ground, up is negative.
 */
import { type Pose, rest, type Shape } from "./poses";
import { Pencil, poly, type Pt, sleeve } from "./pencil";
import { builds, type Coat, inks, theme, type Theme } from "./look";
import { ease, mix } from "../motion";
import { GRIP, RIDE } from "./gait";
import { drawTail, swingTail, trail } from "./tail";
import { circling, wheels } from "./turns";
import { drawBubble } from "./extras";
import { drawHead } from "./head";
import { drawArm, drawHind, join, paw } from "./legs";
import type { Part } from "./shapes";
import { drawBody, haunch, neck, web } from "./body";
import { fish, FISH } from "../fishy";
import { cloth } from "./outfit";

const { max, min, sin, abs, cos, PI } = Math;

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
  /** Her spine, rump end, before turning foreshortens it, and how much turning has squashed her across. */
  spine: Pt = [1, 0];
  squash = 1;
  /** How she is turned while she is drawn. Seen from the side, a point on her at (x, y), with z towards her near side, is drawn at (x * f - z * s, y). `s` is positive when she turns towards you. */
  view = { f: 1, s: 0 };
  /** How much of her front, or of her back, you see: 0 side on, 1 square on. And whether it is her back. */
  front = 0;
  behind = false;
  /** Fishy, while she has her paws on him: in front of her, between her paws, or under her. */
  prop?: "front" | "mid" | "under";
  /** How fast she is going, in her own units a second, so that whatever is loose on her can lag behind. */
  vx = 0;
  vy = 0;
  /** The end of her tail, seen from her feet. */
  tip: Pt = [0, 0];
  /** How far under her feet the lowest bit of her tail is. */
  below = 0;
  /** Where her feet are on the canvas while her head is drawn, so Fishy in her mouth knows where the floor is. */
  feet?: DOMMatrix;
  /** Where Fishy is while she has him in her mouth: the middle of him, seen from her feet. */
  held?: Pt;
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
  /** How far the ground under her slopes, in radians. She turns with it, round her feet. */
  tilt = 0;
  /** Takes away whatever is behind the thing she lies on. One leg always is. */
  cover?: (c: CanvasRenderingContext2D) => void;
  emote?: { kind: Emote; age: number };
  /** At work: a black turtleneck and glasses for Marla, a pinstripe jacket and a red tie for Manuka. */
  dressed = false;
  constructor(
    readonly coat: Coat,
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
    this.squash = 1;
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
    // Turning round is a real turn: her skeleton is worked out from the side, as always, and then
    // turned. Her length gets shorter by `f`, and whatever is on her near side moves over by `s`.
    this.view = { f: 1, s: 0 };
    this.front = sq;
    this.behind = p.back > 0.5;
    if (f < 0.9999 && sq < 1 && p.lie < 0.1) {
      const q = mix(f, 1, sq),
        o = (this.away ? -1 : 1) * Math.sqrt(1 - f * f) * (1 - sq);
      this.squash = q;
      this.view = { f: q, s: o };
      this.front = max(sq, 1 - Math.asin(f) / (PI / 2));
      this.behind = this.behind || o < 0;
      p.headX *= q;
      p.pX *= q; // her head and Fishy are on her middle line
    }
    if (p.over < 0.5) p.tuck *= 1 - unit((max(-p.hipY - p.hipR, -p.chestY - p.chestR) - 4) / 8); // nobody is a loaf before she is down
    if (p.tuck > 0 && p.over < 0.5)
      for (const k of ["fnX", "ffX", "hnX", "hfX"] as const)
        p[k] = mix(p[k], p.chestX * 0.5 + p[k] * 0.3, unit(p.tuck)); // feet go under her
    return p;
  }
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
    if (this.whirl) circling(this, k, halo, dir);
    else this.figure(k, halo);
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
    drawHead(this, k, 0, 0, 1);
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
        this.coat === "calico" || s < 0 ? this.ink.white : this.ink.paw,
      );
      ctx.strokeStyle = this.look.lead;
      ctx.lineWidth = 3;
      ctx.stroke(q.path);
      q.paint?.();
      q.crease?.();
    }
  }

  // --------------------------------------------------------------- how she is put together
  /**
   * Everything that belongs together is outlined together and then filled, so a leg
   * grows out of the body instead of sitting on top of it. Creases are added last.
   */
  rolled() {
    const p = this.pose,
      a = (p.lie * PI) / 2,
      low = (x: number, y: number, r: number) => x * sin(a) + (y + 36 * p.lie) * cos(a) + r,
      paw = 2 - 10 * p.lie,
      body = max(low(p.hipX, p.hipY, p.hipR), low(p.chestX, p.chestY, p.chestR));
    return (
      (p.hipR * 0.06 -
        max(body, min(body + 4, max(low(p.hfX, p.hfY, paw), low(p.ffX, p.ffY, paw))))) *
      ease(p.lie * 5)
    );
  }
  private figure(k: Pencil, halo: boolean) {
    const p = this.pose,
      c = k.c,
      folded = p.tuck > 0.5,
      sq = p.square > 0.5,
      dir = this.turn < 0 ? -1 : 1,
      behind = p.back > 0.5,
      feet = c.getTransform();
    c.save();
    c.lineJoin = c.lineCap = "round";
    if (this.tilt) c.rotate(this.tilt);
    c.scale(p.sx, p.sy);
    if (abs(p.lie) > 0.005) {
      // she rolls over whatever of her is lowest, so nothing sinks into the floor. lying down, her paws are in front of her and may hang over it a little
      c.translate(0, this.rolled());
      c.rotate((p.lie * PI * dir) / 2);
      c.translate(0, 36 * p.lie);
    } else if (p.spin) {
      const [x, y] = this.riding ? [RIDE * dir, 0] : [0, -GRIP];
      c.translate(x, y);
      c.rotate(p.spin);
      c.translate(-x, -y);
    }

    const tail: Part =
        p.stow > 0.985 ? ({ path: new Path2D(), color: this.ink.base } as Part) : drawTail(this, k),
      wear = (q: Part, arm = false) => {
        const { marks, skin } = q;
        if (this.dressed && skin)
          q.marks = () => {
            marks?.();
            cloth(this, c, skin, arm);
          };
        return q;
      }, // at work: a sweater or a jacket over her coat, and sleeves down to her wrists
      body = wear(drawBody(this, k)),
      now = c.getTransform(),
      far: Part[] = [],
      near: Part[] = [],
      front: Part[] = [];
    this.below = max(
      ...trail(this).line.map(([x, y]) => (now.b * x * dir + now.d * y + now.f - feet.f) / feet.d),
    );
    const lies = p.lie > 0.5,
      bare = sq && !behind && (p.over > 0.5 || p.lie > 0.3),
      hang = folded && p.over > 0.5,
      sits = p.haunch * (1 - p.square) * (1 - p.tuck),
      up = (y: number) =>
        !behind && p.fore > 0.5 && p.fore < 2.5 && y < (p.wrap > 0.5 ? -3 : sq ? -12 : -20);
    // turned, a leg is in front of her or behind her by where it joins her
    const turned = this.view.s !== 0 && !lies,
      round = turned && abs(this.view.s) > 0.3,
      behind_ = round && this.view.s < 0 && !hang && p.tuck < 0.5, // from behind, her hind legs come out from under her
      thighs: Part[] = [],
      under: Part[] = [],
      by = (q: Part, list: Part[]) =>
        !turned || (list !== near && list !== far) ? list : (q.depth ?? 0) > 0 ? near : far,
      chest =
        turned &&
        this.view.s > 0 &&
        this.front > 0.72 &&
        sits < 0.3 &&
        p.tuck < 0.5 &&
        p.chestY + p.chestR < -10, // standing, from in front: her chest is in front of her upper arms, and they come out from under it
      arm = (q: Part, list: Part[], x: number, y: number) =>
        round &&
        this.view.s < 0 &&
        (list === front ||
          (this.view.s < -0.5 && y < p.chestY + p.chestR && x > p.chestX + p.chestR * 0.3))
          ? far.push(q) // with her back to you, an arm she has lifted is beyond her
          : this.view.s > 0.5 && !lies && y < -6 && x > p.headX / max(0.3, this.view.f) + 2
            ? front.push(q) // facing you, a paw she holds out past her nose is nearer you than her face
            : chest && list !== front && y > p.chestY + p.chestR * 0.4
              ? under.push({ ...q, crease: undefined })
              : by(q, list).push(q); // and one held out at all is in front of her chest, not under it
    if ((p.tuck < 0.92 || hang) && p.blur < 0.5) {
      if (!hang || this.cover) {
        const [leg, foot] = drawHind(this, k, false),
          q = join(leg, foot);
        if (behind_) {
          under.push({
            ...q,
            crease: abs(this.view.s) < 0.85 ? q.crease : undefined,
          }); // and their thighs are the two halves of her rump, with no line but the fold of the one on your side
        } else by(q, lies ? front : far).push(q);
      }
      const fa = wear(drawArm(this, k, false), true);
      arm(
        fa,
        lies || (sq && up(p.ffY) && p.fore < 1.5)
          ? front
          : p.fore > 2.5
            ? far
            : folded && !hang
              ? far
              : sq && !behind
                ? near
                : far,
        p.ffX,
        p.ffY,
      );
      const [leg, foot] = drawHind(this, k, true);
      if (round && sits > 0.2) {
        const both = [haunch(this, k, sits, false), haunch(this, k, sits)];
        thighs.push(...both.map((q) => ({ ...q, crease: undefined })), {
          ...join(leg, foot),
          crease: undefined,
        }); // well turned, her thighs are part of the round of her, on both sides, in one outline
        for (const q of both) if ((q.depth ?? 0) > 0) near.push({ ...q, inside: true }); // and one on your side of her lies over her flank, as it does from the side
      } else if (sits > 0.2)
        by(leg, near).push(leg, { ...haunch(this, k, sits), with: true }, { ...foot, with: true });
      else {
        const q = join(leg, foot);
        if (behind_) {
          under.push({
            ...q,
            crease: abs(this.view.s) < 0.85 ? q.crease : undefined,
          }); // and their thighs are the two halves of her rump, with no line but the fold of the one on your side
        } else by(q, lies ? front : sq || (folded && !hang) ? far : near).push(q);
      }
      const na = wear(drawArm(this, k, true), true);
      arm(
        na,
        lies || up(p.fnY)
          ? front
          : p.fore > 2.5
            ? far
            : (behind && sq) || (folded && !hang)
              ? far
              : near,
        p.fnX,
        p.fnY,
      );
    }
    if (turned) far.sort((a, b) => (a.depth ?? -1e3) - (b.depth ?? -1e3));
    const away = turned && this.view.s < 0 && this.front > 0.25, // her tail is on your side of her now
      curled = turned && p.wrap >= 0.5 && !!tail.near, // wrapped round her, turned: behind her, and over her only where it is in front of her
      own = (p.wrap < 0.5 && (!sq || lies) && !away) || (curled && !tail.pieces),
      webs = own && !curled && p.puff < 0.2 ? web(this, body, tail) : [];
    if (sq && p.fore > 1.2 && p.fore < 1.5) front.reverse(); // arms folded over something, the far one on top
    if (sq && p.wrap < 0.5 && !behind && !lies) far.unshift(tail);
    if (tail.pieces) far.unshift(...tail.pieces.under); // wrapped round her: what is behind her is behind all of her
    const legs = sq && !lies && p.over < 0.5 && !behind ? near.splice(0) : [];
    const group = [
        ...under,
        ...(own ? [tail] : []),
        ...webs,
        ...thighs, // from in front and from behind alike, they bulge out from under her
        body,
        ...(away ? [] : neck(this, body)), // from behind, her neck is under her head
      ],
      after = p.wrap < 0.5 && ((sq && behind) || away) ? [tail] : [],
      limbs: Part[][] = [];
    for (const q of near)
      q.with && limbs.length ? limbs[limbs.length - 1].push(q) : limbs.push([q]); // each leg in front of her is drawn on its own, so its line shows where it crosses her
    if (turned) limbs.sort((a, b) => (a[0].depth ?? 0) - (b[0].depth ?? 0));

    const flip = (f: () => void) => {
      c.save();
      c.scale(dir, 1);
      f();
      c.restore();
    };
    /** Fishy, in front of her or sticking out from underneath. */
    const hold = (where: Cat["prop"]) => {
      if (this.prop === where)
        flip(() => {
          c.save();
          c.translate(p.pX, p.pY);
          c.rotate(p.pA);
          fish(k, FISH, this.look, this.time, 0.3);
          c.restore();
        });
    };
    /** One outline round all of them, then each one from back to front, with its own fur inside its own edge. */
    const draw = (parts: Part[], loose = false, joined = false) => {
      c.strokeStyle = this.look.lead;
      c.lineWidth = 3;
      const root = joined && !bare ? parts[0].root : undefined; // no line where the leg grows out of her
      if (root) {
        c.save();
        c.clip(root, "evenodd");
      }
      for (const q of parts) {
        if (loose && q.edge) {
          c.beginPath();
          q.edge.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
          c.stroke();
        } else if (!q.inside) c.stroke(q.path);
        if (loose && q.foot) c.stroke(q.foot);
      }
      if (!loose) {
        c.save();
        c.globalAlpha = 0.6;
        c.lineWidth = 2.2;
        c.translate(k.r() * 1.2 - 0.2, -0.5 - k.r() * 0.6);
        for (const q of parts) if (!q.inside) c.stroke(q.path);
        c.restore();
      } // and once more, not quite on top of it
      if (root) c.restore();
      for (const q of parts) {
        c.fillStyle = q.color;
        c.fill(q.path);
      }
      for (const q of parts) {
        c.save();
        c.clip(q.path);
        if (q.root && !bare && !loose && !round) c.clip(q.root, "evenodd");
        c.fillStyle = q.color;
        c.fill(q.path);
        q.marks?.();
        c.restore(); // her coat runs on across the shoulder, so a leg swings underneath it
        q.paint?.();
        if (bare && q.belly) {
          c.save();
          c.clip(body.path);
          c.clip(q.belly);
          c.fillStyle = body.color;
          c.fill(q.belly);
          body.marks?.();
          c.restore();
        }
        if (bare && q.foot) {
          c.strokeStyle = this.look.lead;
          c.lineWidth = 3;
          c.stroke(q.foot);
          q.paint?.();
        }
        q.crease?.();
      }
    };
    const astride = hang && this.cover,
      glow = (parts: Part[]) => {
        if (!halo) return;
        c.strokeStyle = this.look.paper;
        c.lineWidth = 6.4;
        for (const q of parts) c.stroke(q.path);
      };
    if (astride) {
      flip(() => {
        glow(far);
        draw(far);
      });
      c.save();
      this.cover!(c);
      c.restore();
    }
    flip(() => glow([...(astride ? [] : far), ...group, ...near, ...legs, ...front, tail]));
    if (halo) drawHead(this, k, p.headX * dir, p.headY, dir, true);
    hold("under");
    flip(() => {
      if (!astride) draw(far);
      if (p.blur > 0.5) wheels(this, k);
    });
    const head = () => {
      this.feet = feet;
      drawHead(this, k, p.headX * dir, p.headY, dir);
      this.feet = undefined;
    };
    if (away) head(); // going away from you, her head is beyond her shoulders
    hold("mid");
    flip(() => {
      draw(group);
      for (const l of limbs) draw(l, false, true);
      if (legs.length) draw(legs, true);
    });
    if (!away) head();
    if (after.length) flip(() => draw(after, false, true)); // from behind, her tail is nearer than her head, and still grows out of her
    hold("front");
    if (p.hum > 0.4)
      for (const s of [-1, 1])
        for (const i of [0, 1]) {
          const r = p.hipR + 8 + i * 7 + k.r() * 2;
          k.line(
            Array.from({ length: 7 }, (_, q): Pt => {
              const a = (q / 6 - 0.5) * (0.8 + i * 0.16);
              return [p.hipX * dir + s * cos(a) * r, p.hipY + sin(a) * r];
            }),
            1.7,
            this.look.lead,
            { passes: 1, wobble: 0.5 },
          );
        } // like a phone on a table
    flip(() => {
      const mine = p.wrap >= 0.5 && p.fore > 0.5,
        wrapped = () => {
          if (tail.pieces) {
            for (const q of tail.pieces.over) draw([q], false, true);
            return;
          }
          c.save();
          if (curled && body.edge) {
            // over her where it is in front of her, and wherever she is not; one winding for all of that
            const e = body.edge,
              area = e.reduce((a, [x, y], i) => {
                const q = e[(i + 1) % e.length];
                return a + x * q[1] - q[0] * y;
              }, 0),
              there = new Path2D(),
              round = area > 0 ? [...e].reverse() : e;
            there.rect(-400, -400, 800, 800);
            round.forEach(([x, y], i) => (i ? there.lineTo(x, y) : there.moveTo(x, y)));
            there.closePath();
            there.addPath(tail.near!);
            c.clip(there);
          }
          draw([tail], true);
          c.restore();
        };
      if (mine) wrapped();
      if (front.length) draw(front, true);
      if (p.wrap >= 0.5 && !mine) wrapped();
    }); // no line where it leaves her: it is still her. a paw that is after it goes on top
    c.restore();
  }

  /** Going round in a circle: how far she is bent into it, and which way she is heading. 0 is right, a quarter turn is towards you. */
  whirl?: { bend: number; phi: number };
  round = false;

  /** Where a point on her, worked out from the side, is drawn while she is turned. `z` is how far towards her near side. */
  at(x: number, y: number, z = 0): Pt {
    return [x * this.view.f - z * this.view.s, y];
  }
  /** How near you a point on her is while she is turned: more is nearer. */
  depth(x: number, z: number) {
    return x * this.view.s + z * this.view.f;
  }

  /** A hand never draws the same line twice. */
  live(k: Pencil, pts: Pt[], by = 0.28): Pt[] {
    const a = k.r() * 7,
      b = k.r() * 7;
    return pts.map(([x, y], i) => [x + sin(i * 0.9 + a) * by, y + cos(i * 0.8 + b) * by]);
  }

  /** How far each knee and elbow is off the straight line. It swings round to the other side, it never snaps over. */
  bent: Record<string, Pt> = {};
  step = 0;
  flexed: Record<string, number> = {};

  /** Where her mouth is, in the same coordinates as her paws. */
  get mouth(): Pt {
    const p = this.pose,
      [RX, RY] = this.build.head,
      b = -0.56,
      c = 0.83,
      cp = cos(p.pitch),
      sp = sin(p.pitch),
      x = (c * cp - b * sp) * sin(max(-1.05, min(1.05, p.yaw))) * RX,
      y = -(b * cp + c * sp) * RY,
      dir = this.turn < 0 ? -1 : 1;
    return [
      p.headX + dir * (x * cos(p.roll) - y * sin(p.roll)),
      p.headY + x * sin(p.roll) + y * cos(p.roll),
    ];
  }
  lain = 0;
  fell = 0;
  base: Pt = [0, 0];
  pull: Pt = [0, 0];
  /** Somebody touched it. */
  poke(by: number) {
    for (let i = 8; i < this.swing.length; i++) this.swing[i] += by * (i / 22);
  }

  laid?: { line: Pt[]; side: number; time: number };
  /** She is somewhere else all of a sudden, and nothing about her is still on its way there. */
  settle() {
    this.theta = [];
    this.laid = undefined;
  }

  // --------------------------------------------------------------- fur on her face
  fur(k: Pencil, path: Path2D, color: string) {
    k.c.fillStyle = color;
    k.c.fill(path);
  }
  /** A tapered lick of fur. */
  lick(k: Pencil, pts: Pt[], width: number, color: string) {
    const line: Pt[] = [];
    for (let i = 0; i <= 8; i++) {
      const t = i / 8,
        v = 1 - t,
        [a, b, c] =
          pts.length > 2
            ? pts
            : [pts[0], [(pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2] as Pt, pts[1]];
      line.push([
        v * v * a[0] + 2 * v * t * b[0] + t * t * c[0],
        v * v * a[1] + 2 * v * t * b[1] + t * t * c[1],
      ]);
    }
    const { out, back } = sleeve(
      line,
      (t) => 0.2 + width * 0.5 * sin(PI * min(1, 0.12 + t * 0.88)),
    );
    k.c.fillStyle = color;
    k.c.fill(poly([...out, ...back]));
  }
}
