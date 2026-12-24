/**
 * One moment of her life: what is over by now, where she is, and the pose she would like to be in there.
 * animate.ts takes her from the pose she is in to that one.
 */
import { ringing } from "../acts/facts";
import { dreamOf } from "../effects/dream";
import { calm } from "../../lib/device";
import { between, clamp, ease, toward, track } from "../../lib/maths";
import { view } from "../../lib/view";
import { decide } from "../mind";
import { crooked, dip, foothold, holds, ledge } from "../page/ledges";
import { rush } from "../play/laser";
import { bump } from "../play/letters";
import type { Resident } from "../resident";
import { gait } from "../rig/gait";
import { GRAB, heights, type PoseName, poses, type Shape } from "../rig/poses";
import { hangFromHand, land, plunge, rescue, soar, vine } from "./air";
import { animate } from "./animate";
import { arrived, keepUp } from "./arrive";
import { stride } from "./stride";
import { climbUp, comeOut, passBy } from "./travel";
import { hurtle } from "./zoom";

const { abs, atan2, cos, exp, max, min, sign, sin } = Math;

/** The pose she would like to be in, how fast she gets there, and how far all of her leans. */
type Want = { target: Shape; rate: number; lean: number };
type Flight = NonNullable<Resident["flight"]>;

/** The pose of what she is doing. */
const drawn = (resident: Resident): Shape =>
  poses[resident.facts.pose ?? (resident.act as PoseName)];

export function live(resident: Resident, dt: number) {
  passTime(resident, dt);
  slumber(resident, dt);
  buzz(resident, dt);
  hurry(resident, dt);
  const want: Want = { target: drawn(resident), rate: 11, lean: 0 };
  if (resident.mode === "ground" && resident.perch) {
    if (stand(resident, resident.perch, dt, want)) return;
    moveOn(resident, want);
  } else if (resident.mode === "air" && resident.flight) fly(resident, resident.flight, dt, want);
  else if (resident.mode === "held") want.target = hangFromHand(resident, dt);
  else if (resident.mode === "swing") want.target = vine(resident, dt);
  else if (resident.mode === "drop") tumble(resident, dt, want);
  else keepUp(resident, dt);
  lieWithTheSlope(resident, dt);
  animate(resident, want.target, want.rate, dt, want.lean);
}

/** Everything that wears off, and the clock of what she is doing. */
function passTime(resident: Resident, dt: number) {
  const { cat } = resident;
  resident.treads = false;
  resident.keen -= dt;
  resident.came -= dt;
  resident.tick = dt;
  resident.step =
    dt *
    resident.tempo *
    (resident.act === "big" ? 1 : 1 + 0.13 * sin(cat.time * 1.1 + resident.luck * 9));
  resident.clock += resident.step;
  resident.landed += dt;
  resident.energy *= exp(-dt / (resident.act === "groom" || resident.act === "loaf" ? 11 : 20));
  cat.time += dt * (resident.asleep ? 0.5 : 1);
  if (cat.emote) {
    cat.emote.age += dt;
    if (cat.emote.age > (resident.asleep ? 3 : 1.7)) cat.emote = undefined;
  }
  resident.zoomies -= dt;
  resident.chatter -= dt;
  resident.eye -= dt;
  resident.dizzy -= dt;
  resident.clap -= dt;
  resident.aghast -= dt;
  resident.struck -= dt;
  resident.bite -= dt;
  resident.spook -= dt;
  if (resident.watch) {
    resident.watch.t -= dt;
    if (resident.watch.t < 0) resident.watch = undefined;
  }
}

/** Asleep: one dream for each sleep, and a z now and then when there is none. */
function slumber(resident: Resident, dt: number) {
  const { act, cat, size } = resident;
  if ((act === "sleep" || act === "nap") && resident.mode === "ground") {
    if (
      !resident.dreamt &&
      !resident.waits &&
      resident.visible &&
      resident.clock > 2.2 &&
      cat.pose.open < 0.2
    ) {
      resident.dreamt = true;
      resident.dream = dreamOf(resident);
    }
  } else {
    resident.dreamt = false;
    resident.dream?.wake();
  }
  if (resident.dream && !resident.dream.update(dt)) resident.dream = undefined;
  if (act === "sleep" && !resident.dream && cat.pose.open < 0.2 && (resident.fizz -= dt) < 0) {
    resident.fizz = between(3.4, 5);
    resident.zed = resident.world.fx.snooze(
      resident.x + (cat.pose.headX + 20) * cat.facing * size,
      resident.y - 52 * size,
      size,
    );
  }
  if (act !== "sleep") {
    resident.zed?.remove(); // nobody says that awake
    resident.zed = undefined;
  }
}

/** There is a fly in her mouth. */
function buzz(resident: Resident, dt: number) {
  const { size } = resident;
  if (resident.act === "buzzed" && ringing(resident.clock) && (resident.fizz -= dt) < 0) {
    resident.fizz = between(0.2, 0.3);
    resident.world.fx.bzz(resident.x - resident.cat.facing * 4 * size, resident.y - 26 * size, size);
  }
}

/** Zoomies: whatever stands about is taken along, and she leaves lines in the air. */
function hurry(resident: Resident, dt: number) {
  const { world, size } = resident,
    rushing = () => resident.zoomies > 0 && resident.act === "run" && resident.goal !== undefined;
  if (rushing() && resident.perch && world.hunt?.c !== resident)
    rush(world, resident, resident.x - resident.vx * dt);
  if (rushing() && (resident.dashed -= dt) < 0) {
    const dir = resident.cat.facing;
    resident.dashed = 0.06;
    world.fx.dash(resident.x - dir * 34 * size, resident.y - 34 * size, dir, size);
  }
}

/** On her feet, on her ledge. True if she is past the end of it and somewhere else by now. */
function stand(resident: Resident, perch: HTMLElement, dt: number, want: Want) {
  const l = ledge(perch);
  turnUp(resident);
  if (!perch.isConnected || !l.width) {
    rescue(resident);
    return false;
  }
  if (resident.goal !== undefined && passBy(resident)) return true;
  comeOut(resident);
  if (resident.goal !== undefined) {
    const { lie, tuck } = resident.cat.pose;
    want.target = stride(resident, lie > 0.08 || tuck > 0.4 ? 0 : dt);
    want.rate = resident.brake
      ? 15
      : resident.act === "run"
        ? min(70, 12 + resident.clock * 110)
        : min(36, 8 + resident.clock * 40);
  }
  slide(resident, dt);
  comeUp(resident);
  if (resident.bolt) {
    hurtle(resident, dt, l.left);
    want.target = {
      ...gait(resident.phase, 1),
      blur: 2,
      sx: 1.15, // no more than this, or her head is a seal's
      sy: 0.93,
      headX: 40,
      headY: -49,
      earL: 1,
      earR: 1,
      tail: 3.1,
      curl: -0.1,
      hook: 0,
      wave: 0.7,
      lock: 1,
    };
    want.rate = 60;
  } else if (!resident.low && !resident.loose)
    resident.along += clamp(
      clamp(resident.along, 12, max(12, l.width - 12)) - resident.along,
      -1100 * dt,
      1100 * dt,
    );
  const was = resident.x;
  resident.x = l.left + resident.along;
  resident.vx = (resident.x - was) / max(dt, 0.001);
  resident.y = l.y + resident.low + dip(resident.perch!, clamp(resident.along, 0, l.width));
  if (!resident.bolt) keepUp(resident, dt);
  return false;
}

/** She waits with her entrance until the reader is there to see it, or has stopped where they can. */
function turnUp(resident: Resident) {
  const { world, waits } = resident,
    s = resident.y - view.y,
    there =
      (s > 70 && s < view.h - 130 * resident.size) || (resident.visible && world.scrolled > 0.8);
  if (!waits) return;
  if (resident.act !== waits.act) resident.waits = undefined;
  else if (there) {
    resident.waits = undefined;
    if (waits.way) arrived(world, waits.way);
    if (waits.then) {
      resident.after = waits.then;
      resident.until = 0;
    }
  } else resident.clock = min(resident.clock, waits.hold);
}

/** What is left of her speed when her legs have already stopped. */
function slide(resident: Resident, dt: number) {
  if (abs(resident.glide) > 20) {
    resident.along += resident.glide * dt;
    resident.glide *= exp(-dt * (resident.slick ? 1.7 : 6));
    if (abs(resident.glide) > 160 * resident.size && (resident.slid -= dt) < 0) {
      resident.slid = resident.slick ? 0.16 : 0.07;
      resident.world.fx.puff(
        resident.x + sign(resident.glide) * 16 * resident.size,
        resident.y,
        resident.size * 0.7,
        -sign(resident.glide),
      );
    }
  } else resident.glide = 0;
}

/** How much of her is behind the ledge: a look, a run-up, two elbows, a leg, and over. */
function comeUp(resident: Resident) {
  if (resident.act !== "emerge") {
    resident.sink = resident.act === "duck" ? ease(resident.clock / 0.42) : 0;
    return;
  }
  const t = resident.clock;
  resident.sink = track(
    t,
    0,
    1,
    0.26,
    0.46,
    0.4,
    0.51,
    1.08,
    0.51,
    1.22,
    0.66,
    1.48,
    0.29,
    1.64,
    0.36,
    1.86,
    0,
  );
  if (resident.feint && t > 0.8) {
    resident.sink = max(resident.sink, ease((t - 0.8) / 0.25));
    if (t > 1.1) {
      resident.feint = false;
      resident.clock = -between(0.7, 1.3);
    }
  } // nobody there. back down. wait. and then properly
  if (t > 1.86 && t - resident.step <= 1.86) {
    resident.squashV = -5;
    bump(resident.world, resident.perch!, resident.x, 0.5, 0, resident);
  }
}

/** She has done it for long enough. What comes next starts now, not with one more picture of what is over. */
function moveOn(resident: Resident, want: Want) {
  if (resident.clock <= resident.until || resident.mode !== "ground") return;
  const next = resident.after;
  resident.after = undefined;
  if (next) next();
  else if (calm.matches) resident.do("loaf", 1e9);
  else decide(resident.world, resident);
  want.target = drawn(resident);
  want.rate = 11;
  resident.treads = false;
}

/** On her way from one ledge to another. */
function fly(resident: Resident, f: Flight, dt: number, want: Want) {
  const { world, cat, size } = resident,
    l = ledge(f.to);
  if (!f.low && !holds(f.to, f.along, size)) f.along = foothold(f.to, f.along, size) ?? f.along; // no letter there: the next one along
  f.t += dt / f.time;
  const aim = l.left + f.along,
    before = f.t - dt / f.time;
  // the letter she was aiming for fell over: from here on she flies somewhere else, with a small hop if need be
  if (before > 0 && f.aim !== undefined && abs(aim - f.aim) > 3) {
    if (before < 0.75) f.x = (resident.x - aim * before) / (1 - before);
    else Object.assign(f, { x: resident.x, y: resident.y, lift: 26 * size, time: 0.3, t: dt / 0.3 });
  }
  f.aim = aim;
  if (before < 0 && f.t >= 0) resident.squashV = f.then === "big" ? 7 : 2 + min(4, f.far / 90);
  const s = clamp(f.t, 0, 1),
    y =
      f.y +
      (l.y + (f.low ?? 0) + dip(f.to, clamp(f.along, 0, l.width)) - f.y) * s -
      4 * f.lift * s * (1 - s),
    x = f.x + (l.left + f.along - f.x) * s;
  resident.vx = (x - resident.x) / max(dt, 0.001);
  resident.vy = (y - resident.y) / max(dt, 0.001);
  resident.x = x;
  resident.y = y;
  want.target = soar(resident, f);
  if (f.grab === 1) resident.spin = 0;
  want.rate = f.t < 0 ? (resident.marla ? 22 : 30) : 20;
  if (resident.clap > 0)
    want.target = {
      ...want.target,
      fnX: 26,
      fnY: -66,
      ffX: 29,
      ffY: -63,
      wrist: -0.5,
      pupil: 1,
      open: 1,
    };
  // nose along the curve
  if (f.then !== "big" && f.grab !== 1)
    want.lean =
      (f.grab ? 1 - ease((f.t - 0.3) / 0.32) : 1) *
      (f.t < 0
        ? -0.12
        : clamp(
            atan2(resident.vy, max(abs(resident.vx), 230 * size)) * 0.6,
            -0.72,
            f.pounce ? 0.62 : 0.46,
          )) *
      cat.facing;
  if (resident.prize && !cat.carrying && s > 0.5) {
    world.toy.mode = "mouth";
    cat.carrying = true;
    world.slam(resident, 160);
  }
  if (s < 1) return;
  if (f.short) hangOn(resident, f);
  else {
    land(resident, f.to, f.along, f.then);
    resident.low = f.low ?? 0;
  }
}

/** Not quite: only her paws got there, and the rest of her climbs up after them. */
function hangOn(resident: Resident, f: Flight) {
  resident.mode = "ground";
  resident.perch = f.to;
  resident.along = f.along;
  resident.flight = undefined;
  // the very same picture, measured from the edge
  if (f.grab) {
    for (const k of heights) resident.cat.pose[k] += GRAB;
    resident.y -= f.low ?? 0;
    resident.was.y = resident.y;
    resident.frame = 1;
  }
  bump(resident.world, f.to, resident.x, 0.5, 0, resident);
  const next = resident.errand ?? (() => resident.do("front", 1.6));
  resident.errand = undefined;
  climbUp(resident, next);
}

/** Falling, and running on nothing. */
function tumble(resident: Resident, dt: number, want: Want) {
  plunge(resident, dt);
  const k = resident.clock * 21,
    w = resident.marla ? 4 : 7;
  want.target = {
    ...poses.fall,
    fnX: 27 + sin(k) * w,
    ffX: 34 - sin(k) * w,
    fnY: -5 + cos(k) * w,
    ffY: -9 - cos(k) * w,
    hnY: -20 + sin(k + 1) * w,
    hfY: -15 - sin(k + 1) * w,
    wide: 0.5,
  };
  want.rate = 18;
  if (!resident.diving) want.lean = 0.16 * resident.cat.facing;
}

/** On a slope she leans with it, from the feet, so both paws and the tail stay on the branch. */
function lieWithTheSlope(resident: Resident, dt: number) {
  const { cat } = resident,
    on = resident.mode === "ground" && resident.perch && !resident.sink ? resident.perch : undefined,
    slope = on ? atan2(dip(on, resident.along + 8) - dip(on, resident.along - 8), 16) : 0,
    share = resident.facts.level ? 0.45 : 0.9;
  cat.tilt +=
    (clamp(slope * share, -0.42, 0.42) - cat.tilt) *
    toward(dt, on && !crooked.has(on) && !resident.moving ? 5 : 14);
}
