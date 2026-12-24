/** Off the ground: leaping, falling, swinging on the star, and hanging from your hand. */
import type { Resident } from "../resident";
import { between, clamp, ease, mix, spring, toward } from "../../lib/maths";
import { view } from "../../lib/view";
import { clear, dip, holds, inView, kindOf, ledge, level } from "../page/ledges";
import { leap, remember } from "./travel";
import { grabFishy, playPatter, putDown, retrieve } from "../play/fishy";
import { refuge } from "../page/places";
import { blendPoses, GRAB, poses, reachUp, type Shape } from "../rig/poses";
import type { Act } from "../acts/facts";
import { GRIP, RIDE } from "../rig/gait";
import { bump } from "../play/letters";
import { fight } from "../play/together";
import { decide } from "../mind";

const { min, hypot, max, random, sign, sin, abs } = Math;

/** Fishy went over the edge. So does she, head first, after him. */
export function dive(resident: Resident, x: number) {
  if (!resident.perch) return;
  resident.goal = resident.errand = undefined;
  resident.emote("wow");
  resident.face(x - resident.x);
  resident.do("crouch", 0.3, () => {
    resident.perch = resident.veil = undefined;
    resident.mode = "drop";
    resident.diving = resident.fetching = true;
    resident.high = resident.y;
    resident.vx = clamp((x - resident.x) * 1.6, -760, 760);
    resident.vy = -640;
    resident.world.fx.puff(resident.x, resident.y, resident.size);
    resident.do("fall", 1e9);
  });
}

/** Where you let go of her matters: on the star, on Fishy, or next to the other one. */
export function handed(resident: Resident, vx: number, vy: number): boolean {
  const { world, size, other: o } = resident,
    { star, toy } = world,
    at = (x: number, y: number) =>
      min(
        hypot(x - resident.x, y - resident.y + 34 * size),
        hypot(x - world.pointer.x - view.x, y - world.pointer.y - view.y),
      ),
    slow = hypot(vx, vy) < 900;
  if (star && o.mode !== "swing" && at(star.at().x, star.at().y) < 62 * size) {
    climb(resident, vx);
    return true;
  }
  if (
    slow &&
    toy.mode === "lie" &&
    toy.visible &&
    toy.perch &&
    at(toy.x, toy.y - 20 * size) < 70 * size
  ) {
    const on = toy.perch,
      l = ledge(on);
    leap(
      resident,
      on,
      "sit",
      clamp(toy.along - resident.cat.facing * 34 * size, 30, max(31, l.width - 30)),
      true,
      true,
      0.2,
    );
    resident.errand = () => {
      resident.face(toy.x - resident.x);
      if (toy.mode !== "lie") resident.do("front", 2);
      else if (resident.marla) grabFishy(world, resident, "hug");
      else playPatter(world, resident, 1);
    };
    return true;
  }
  if (slow && o.perch && o.mode === "ground" && !o.busy && at(o.x, o.y - 34 * size) < 95 * size) {
    // put down next to her. they know what to do
    const l = ledge(o.perch),
      side = sign(resident.x - o.x) || 1,
      fits = (s: number) => o.along + s * 88 * size > 30 && o.along + s * 88 * size < l.width - 30,
      s = fits(side) ? side : fits(-side) ? -side : 0;
    if (!s) return false;
    o.do("sit", 8);
    leap(resident, o.perch, "sit", o.along + s * 88 * size, true, true, 0.2);
    resident.errand = () => {
      resident.face(-s);
      o.face(s);
      resident.do("sit", 4);
      o.do("sit", 4.4);
      resident.fond = o.fond = 3;
      o.emote("heart");
    };
    return true;
  }
  return false;
}

/** On the star, feet first. */
export function climb(resident: Resident, push: number) {
  const star = resident.world.star!;
  resident.perch = resident.veil = resident.goal = resident.errand = undefined;
  resident.mode = "swing";
  resident.from = { x: resident.x, y: resident.y };
  resident.face(push || resident.cat.facing);
  resident.emote("note");
  resident.do("swing", 1e9);
  star.hit(clamp(push / 260, -3, 3) || resident.cat.facing * 1.6);
}

/** Let go of her. If there is nothing below, she twists in the air and makes it to the nearest ledge. Cats do. */
export function release(resident: Resident) {
  const under = resident.world.perches.some((el) => {
    const l = ledge(el),
      y = l.y + dip(el, resident.x - l.left);
    return (
      kindOf(el) !== "cue" &&
      resident.x > l.left &&
      resident.x < l.left + l.width &&
      y > resident.y - 6 &&
      y < view.y + view.h
    );
  });
  resident.high = resident.y;
  resident.mode = "drop";
  resident.do("fall", 1e9);
  if (!under) rescue(resident);
}

export function rescue(resident: Resident) {
  const to = refuge(resident.world, resident.x, resident.y);
  if (to) leap(resident, to, "front", undefined, false, true, 0.9);
}

/** A jump from its first moment to its last: pushed out of the hind legs, long, gathered at the top if there is time for it, and then two paws out for the ground. */
export function soar(resident: Resident, f: NonNullable<Resident["flight"]>): Shape {
  if (f.then === "big") {
    const k = sin(resident.clock * 50) * 5,
      down = ease((f.t - 0.72) / 0.28),
      w = 1 - down;
    return {
      ...poses.big,
      fnX: 20 + 17 * w,
      fnY: (k - 17) * w,
      ffX: 28 + 18 * w,
      ffY: -(k + 24) * w,
      hnX: -27 - 17 * w,
      hnY: (k - 12) * w,
      hfX: -19 - 18 * w,
      hfY: -(k + 17) * w,
      wide: 0.7,
      jaw: 0.4,
      tail: 1.75,
    };
  } // in every direction at once
  if (f.grab === 1) {
    const k = sin(resident.clock * 19);
    return {
      ...poses.hang,
      ...reachUp,
      hnY: poses.hang.hnY - GRAB + k * 5,
      hfY: poses.hang.hfY - GRAB - k * 5,
      fnY: -GRAB + (1 - ease(f.t * 1.4)) * 26,
      ffY: -GRAB + (1 - ease(f.t * 1.4 - 0.15)) * 26,
    };
  }
  if (f.t < 0) return poses.launch;
  if (f.grab && f.t > 0.62) return { ...poses.hang, ...reachUp };
  const since = f.t * f.time,
    left = f.time - since,
    top = ease((f.t - 0.36) / 0.2) * ease((f.time - 0.4) / 0.15),
    down = ease((0.2 - left) / 0.13),
    l = ledge(f.to),
    gap = clamp((l.y + (f.low ?? 0) + dip(f.to, f.along) - resident.y) / resident.size, 0, 13);
  const q = blendPoses(
    blendPoses(
      blendPoses(poses.tucked, poses.leap, clamp(0.45 + f.far / 420, 0, 1)),
      poses.tucked,
      top * (f.pounce ? 1 : resident.marla ? 0.5 : 0.75),
    ),
    poses.fall,
    down,
  );
  if (f.pounce) {
    q.fnX -= 6 * top;
    q.fnY -= 30 * top * (1 - down);
    q.ffY -= 30 * top * (1 - down);
  } // the mouse jump: up, and straight down on it with both paws
  q.fnY = mix(q.fnY, gap, down);
  q.ffY = mix(q.ffY, gap - 4, down);
  resident.cat.level = f.t < 0.4 ? max(0, resident.cat.level - resident.tick * 9) : down;
  if (f.grab === 2)
    return { ...blendPoses(q, { ...poses.hang, ...reachUp }, ease(f.t / 0.5)), back: 1, square: 1 }; // up from below the window she is already going away from you, arms first
  if (f.grab) return blendPoses(q, { ...poses.hang, ...reachUp }, ease((f.t - 0.3) / 0.32)); // she turns to the wall on the way up, arms first
  return q;
}

export function plunge(resident: Resident, dt: number) {
  const { world } = resident,
    before = resident.y,
    wide = document.documentElement.clientWidth;
  resident.vy = min(resident.vy + 2700 * dt, 2200);
  resident.x += resident.vx * dt;
  resident.y += resident.vy * dt;
  resident.vx *= 0.985;
  resident.high = min(resident.high, resident.y);
  if (resident.x < 40 || resident.x > wide - 40) {
    resident.vx *= -0.5;
    resident.x = clamp(resident.x, 40, wide - 40);
  }
  if (resident.diving) {
    resident.spin += dt * 9 * resident.cat.facing;
    if (resident.y > view.y + view.h + 140) {
      resident.diving = false;
      resident.mode = "away";
      resident.spin = 0;
      retrieve(world, resident);
    }
    return;
  } // through everything, out of sight
  if (resident.vy > 0)
    for (const el of world.perches) {
      if (kindOf(el) === "cue") continue;
      const l = ledge(el),
        y = l.y + dip(el, resident.x - l.left);
      if (
        before > y + 4 ||
        resident.y < y ||
        resident.x < l.left ||
        resident.x > l.left + l.width ||
        !holds(el, resident.x - l.left, resident.size)
      )
        continue; // through the gap where a letter was
      const hard = y - resident.high > 330 && resident.vy > 1150;
      resident.y = y;
      land(resident, el, resident.x - l.left, "front");
      if (hard) {
        world.fx.pop(resident.x, resident.y - 20 * resident.size, resident.size * 1.3);
        resident.emote("what");
      }
      return;
    }
  if (resident.y > view.y + view.h - 8) rescue(resident);
}

/** Held by the scruff: she hangs from your hand like a wet towel with opinions. */
export function hangFromHand(resident: Resident, dt: number): Shape {
  const { world, size, marla } = resident,
    k = toward(dt, min(34, 10 + resident.clock * 60)),
    x = world.pointer.x + view.x,
    y = world.pointer.y + view.y + (GRIP - 6) * size,
    was = resident.x;
  resident.x += (x - resident.x) * k;
  resident.y += (y - resident.y) * k;
  const v = (resident.x - was) / max(dt, 0.004),
    pull = clamp((v - resident.gripV) / max(dt, 0.004), -9000, 9000);
  resident.gripV = v;
  // The body is a pendulum, the legs are the next one, the tail is the last.
  const [spin, swing] = spring(resident.spin, resident.swing, pull / (6900 * size), 46, 4.2, dt);
  resident.spin = clamp(spin, -1.05, 1.05);
  resident.swing = swing;
  [resident.lag, resident.lagV] = spring(resident.lag, resident.lagV, spin, 95, 7, dt);
  resident.late += (resident.lag - resident.late) * toward(dt, 5);
  const hind = clamp(resident.lag - resident.spin, -0.8, 0.8),
    tail = clamp(resident.late - resident.spin, -1, 1),
    t = resident.clock,
    fuss = marla ? 0 : max(0, sin(t * 0.9)) ** 3,
    kick = t * 11,
    b = sin(t * 2.1); // Marla has accepted her fate
  return {
    ...poses.held,
    hipX: -hind * 12,
    hnX: -10 - hind * 34 + sin(kick) * 5 * fuss,
    hfX: 10 - hind * 34 - sin(kick) * 5 * fuss,
    hnY: 25 - abs(hind) * 5 - max(0, sin(kick)) * 7 * fuss,
    hfY: 25 - abs(hind) * 5 - max(0, -sin(kick)) * 7 * fuss,
    fnX: -21 - hind * 9 + b,
    ffX: 21 - hind * 9 - b,
    fnY: -27 + b * 1.2 + sin(kick + 1) * 2.5 * fuss,
    ffY: -27 - b * 0.8 - sin(kick + 1) * 2.5 * fuss,
    tail: 4.68 - tail * 1.1 + (marla ? 0 : sin(t * 3.4) * 0.16),
    curl: marla ? 0 : -0.4,
    open: marla ? 0.8 : 1,
  };
}

/** The star is a vine and she is in a jungle. */
export function vine(resident: Resident, dt: number): Shape {
  const star = resident.world.star!,
    s = star.at(),
    u = min(1, resident.clock / 0.4),
    k = ease(u);
  star.pump(dt);
  const dir = resident.cat.facing,
    seat = RIDE * resident.size * dir;
  resident.x = mix(resident.from.x, s.x - seat, u);
  resident.y = mix(resident.from.y, s.y, u) - 4 * 34 * resident.size * u * (1 - u);
  resident.spin = star.angle * k;
  const a = star.angle;
  if (u < 1)
    return {
      ...blendPoses(poses.launch, poses.swing, ease((u - 0.35) / 0.5)),
      fnX: 34 - 12 * k,
      fnY: -72 + 22 * k,
      ffX: 37 - 15 * k,
      ffY: -66 + 28 * k,
    }; // paws first, then the rest of her
  if (
    resident.clock > 3.2 &&
    abs(a) > 0.3 &&
    abs(a) < 0.62 &&
    star.speed > 1 &&
    star.heading === -sign(a)
  ) {
    // at the end of the upswing, with everything she has
    const d = -sign(a),
      on = resident.world.perches
        .filter((el) => kindOf(el) !== "cue" && ledge(el).width > 120 && inView(el))
        .sort((p, q) => abs(level(p) - resident.y - 80) - abs(level(q) - resident.y - 80))[0];
    star.hit(d * 1.4);
    resident.mode = "air";
    resident.face(d);
    if (on) {
      const l = ledge(on),
        o = resident.other,
        gap = 170 * resident.size;
      let x = resident.x + d * 210 * resident.size;
      if (abs(o.y - level(on)) < 90 * resident.size && abs(o.x - x) < gap) x = o.x - d * gap;
      x = clamp(x - l.left, 50, l.width - 50);
      leap(resident, on, "hero", clear(on, x, resident.size) ?? x, true, true, 1.35);
      resident.squashV = 2;
    } else rescue(resident);
    return poses.leap;
  }
  const lean = clamp(-a * dir, -0.7, 0.7) * 5,
    low = 1 - min(1, abs(a) / 0.45),
    sag = 5 * low;
  return {
    ...poses.swing,
    hipX: -13 - lean - sag,
    hipY: -25 + sag,
    chestX: -3 - lean * 0.5 - sag * 0.8,
    chestY: -47 + sag * 1.2,
    headX: -7 - lean * 0.6 - sag * 0.5,
    headY: -74 + sag * 1.3,
    tail: 3.5 - a * dir * 0.8,
    jaw: abs(a) > 0.4 ? 0.8 : 0,
  }; // weeeee
}

export function land(resident: Resident, el: HTMLElement, along: number, then?: Act) {
  const speed = resident.vx,
    force = clamp(abs(resident.vy) / 600, 0.4, 3.2) + (resident.zoomies > 0 ? 0.8 : 0),
    d = sign(resident.vx),
    pounced = resident.flight?.pounce;
  resident.mode = "ground";
  resident.perch = el;
  resident.along = along;
  resident.flight = undefined;
  resident.landed = 0;
  resident.hit =
    clamp(abs(resident.vy) / (700 * resident.size), 0.45, 1.5) * (resident.marla ? 1.15 : 0.9);
  resident.squashV = -clamp(abs(resident.vy) / 90, 3, 10) * (resident.marla ? 1.1 : 0.9);
  resident.vx = resident.vy = 0;
  remember(resident, el);
  bump(resident.world, el, resident.x, force, d, resident);
  if (resident.mode !== "ground") {
    resident.prize = false;
    return resident.letGo();
  } // that was the letter she landed on. she is already jumping off it, and whatever she carried falls
  const next = resident.errand,
    far = resident.reachOf;
  resident.errand = undefined;
  if (resident.prize) {
    resident.prize = false;
    return resident.do("hero", 1.9, () => putDown(resident.world, () => resident.do("front", 3)));
  }
  if (then === "hero" || (!resident.marla && !next && far > 300 && random() < 0.35))
    return resident.pose();
  if (then === "brawl") return fight(resident.world, resident);
  if (pounced && next) return next(); // both paws on it, and it is under them
  if (then === "big")
    return resident.do("big", 3.6, () =>
      resident.do("shake", 0.9, () => resident.do("sit", 1.8, () => resident.do("groom", 4))),
    ); // nothing happened. nobody saw that.
  const after =
    next ??
    (resident.marla && resident.hit > 1 && random() < 0.5
      ? () => resident.do("shake", 0.75, () => resident.do(then ?? "front", between(1.4, 3)))
      : undefined) ??
    (() => (then ? resident.do(then, between(1.4, 3)) : decide(resident.world, resident)));
  // on ice she is down, but not there yet
  if (resident.slick && abs(speed) > 90 * resident.size)
    return resident.slither(clamp(speed * 0.6, -300 * resident.size, 300 * resident.size), after);
  resident.do("crouch", resident.marla ? 0.32 : 0.22, after);
}
