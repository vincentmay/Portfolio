/** What she looks at and what it does to her face: gaze, mood, purring, blinking, ears. */
import { between, clamp, ease, mix } from "../../lib/maths";
import { view } from "../../lib/view";
import { ringing } from "../acts/facts";
import { faceOf, type Mood, moods } from "../moods";
import { mouthful } from "../play/fly";
import type { Resident } from "../resident";
import type { Frame } from "./animate";

const { abs, hypot, max, min, random, sign, sin } = Math;

/** How she feels right now. What just happened to her goes before what she is doing. */
export function moodOf(resident: Resident): Mood | undefined {
  const t = resident.clock,
    act = resident.act,
    busy = resident.facts.ownHead && act !== "loaf";
  if (resident.aghast > 0 || resident.spook > 15 || (act === "buzzed" && ringing(t)))
    return "startled";
  const { other, size } = resident,
    up = resident.y - other.y;
  if (
    other.mode === "air" &&
    resident.mode === "ground" &&
    !resident.asleep &&
    abs(other.x - resident.x) < 120 * size &&
    up > 20 * size &&
    up < 240 * size
  )
    return "startled"; // something just went over her head
  if (resident.eye > 0 || resident.struck > 0) return "curious";
  if (resident.asleep) return "sleepy";
  if (resident.chatter > 0) return "hunting";
  if (resident.fond > 0 || resident.petting > 0.3) return "content";
  if (act === "big" && t > 3.7) return "embarrassed";
  if (act === "held" && resident.marla) return "content";
  if (act === "tail" && t < 1) return "content";
  if (act === "sneak" || busy) return resident.facts.feels;
  return resident.irked > 0
    ? "annoyed"
    : resident.smirk > 0
      ? "proud"
      : resident.perk > 0
        ? "curious"
        : resident.mull
          ? resident.mull.you
            ? "content"
            : "curious"
          : resident.facts.feels;
}

/** What has her attention, as (x, y) from her eyes in her own size. */
export function lookOut({ resident, dir, moving, watching }: Frame) {
  const { world, size, other } = resident;
  let tx = watching ? world.pointer.x + view.x : resident.x + dir * 240,
    ty = watching ? world.pointer.y + view.y : resident.y - 60 * size;
  if (resident.watch) {
    tx = resident.watch.x;
    ty = resident.watch.y;
  } else if (resident.irked > 0 && other.visible) {
    tx = other.x;
    ty = other.y - 50 * size;
  } else if (resident.stare > 0) {
    tx = resident.x + dir * 190;
    ty = resident.y - 330;
  } else if (world.star?.held) {
    const s = world.star.at();
    tx = s.x;
    ty = s.y;
  } else if (world.fly.alive && world.fly.from(resident.x, resident.y - 60 * size) < 520) {
    tx = world.fly.x;
    ty = world.fly.y;
  } // that. what is that
  else if (world.toy.mode === "held" || world.toy.mode === "fly") {
    tx = world.toy.x;
    ty = world.toy.y;
  } // both watch Fishy
  else if (resident.mull) {
    tx = resident.mull.x;
    ty = resident.mull.y;
  } else if (moving && resident.mode === "ground") {
    const { toy } = world,
      d = (toy.x - resident.x) * dir,
      him = toy.mode === "lie" && d > 0 && d < 300 * size && abs(toy.y - resident.y) < 60;
    tx = him ? toy.x : resident.x + dir * 300;
    ty = him ? toy.y + 200 * size : resident.y - 40 * size;
  } // where she is going, or who is lying there
  else if (other.mode !== "away" && !watching && other.moving) {
    tx = other.x;
    ty = other.y - 50 * size;
  } else if (resident.act === "front" && !watching) {
    tx = resident.x;
    ty = resident.y - 60 * size;
  } // you
  return [(tx - resident.x) / size, (ty - (resident.y - 64 * size)) / size] as const;
}

/** Her head and eyes go to what is (dx, dy) away, unless the act or a hand has them. */
export function aimHead({ resident, q, dir, moving, self, held, watching }: Frame, dx: number, dy: number) {
  const { marla, nod } = resident;
  q.roll *= dir;
  if (held) {
    q.yaw = clamp(-resident.spin * 0.6, -0.5, 0.5);
    q.roll = -resident.spin * 0.35;
    q.gazeX = marla ? 0 : clamp(-resident.spin, -0.6, 0.6);
    q.pitch = 0.05;
  } else if (
    resident.asleep ||
    (self && !(resident.act === "loaf" && resident.mull)) ||
    resident.act === "stretch"
  )
    q.yaw *= dir;
  else {
    const ahead = moving ? q.yaw * dir : q.square ? 0 : 0.3 * dir;
    q.yaw = clamp(
      ahead + clamp(dx / 230, -1, 1) * (moving ? (resident.mull ? 0.5 : 0.12) : 0.6),
      -0.95,
      0.95,
    );
    q.pitch = clamp(-dy / 420, -0.42, 0.38) * (moving ? 0.4 : 1);
    q.gazeX = clamp(dx / 180, -0.7, 0.7);
    q.gazeY = clamp(-dy / 180, -0.7, 0.7);
    if (!moving) {
      q.pupil =
        resident.perk > 0 ? 0.94 : watching ? clamp(0.9 - hypot(dx, dy) / 1800, 0.7, 0.9) : 0.8;
      q.roll = nod.tilt;
    }
  }
}

/** What she feels is all over her face, and in how she carries her head. */
export function wearMood({ resident, q, dir, self }: Frame, mood: Mood) {
  const { cat, marla } = resident;
  const [, , , , , , , , , , down, tilt] = moods[mood][+marla];
  Object.assign(q, faceOf(mood, marla));
  if (!self || resident.act === "loaf") {
    q.headY += down;
    q.roll += tilt * dir;
  }
  if (marla && resident.act === "sleep") (q.headX += 8), (q.headY -= 3); // it is a round head, and her back is round as well
  if (mood === "hunting") q.fan += sin(cat.time * 50) * 0.12;
  if (mood === "startled") {
    q.wide = 0.4;
    // pinpricks first. and then there is nothing in there but pupil
    if (resident.act === "big") q.pupil = mix(q.pupil, 1.1, ease((resident.clock - 0.9) / 0.4));
  }
  if (mood === "embarrassed") {
    // Manuka studies the floor. Marla studies the sky. nothing happened
    q.gazeY = marla ? 0.8 : -0.8;
    q.gazeX = marla ? 0.6 * dir : q.gazeX;
    q.pitch += marla ? 0.1 : -0.14;
  }
}

/** Whatever just happened to her: how long it goes on, and what it does to her face. */
export function react({ resident, q, dt, dir, moving, self }: Frame, dx: number, dy: number) {
  const { cat } = resident;
  resident.lips -= dt;
  resident.yell -= dt;
  resident.fond -= dt;
  resident.perk -= dt;
  resident.stare -= dt;
  resident.irked -= dt;
  resident.blep -= dt;
  resident.petting = max(0, resident.petting - dt * 0.5);
  if (resident.perk > 0 && !resident.asleep && !self) {
    q.headY -= 4;
  }
  if (resident.zoomies > 0 && (moving || resident.act === "run" || resident.act === "crouch")) {
    q.open = 1;
    q.lock = 0.95;
    q.gazeX = dir * 0.6;
  } // locked in
  if ((resident.reachy -= dt) > 0) {
    q.fnY = min(q.fnY, -18 - sin(resident.clock * 13) * 8);
    q.fnX = max(q.fnX, 38);
    q.wrist = 0.1;
  } // nearly
  if (resident.struck > 0 && !resident.facts.busy && !moving) {
    q.awe = 1;
    q.pupil = 1;
    q.open = 1;
    q.happy = q.sly = q.wink = 0;
    q.jaw = max(q.jaw, 0.42);
  } // woah
  if (resident.eye > 0) {
    q.one = 1;
    q.gazeX = clamp(dx / 130, -1, 1);
    q.gazeY = clamp(-dy / 130, -1, 1);
  } // one eye. what was that
  if (resident.aghast > 0) {
    q.wide = 1;
    q.open = 1;
    q.happy = q.sly = q.wink = 0;
    q.jaw = max(q.jaw, 0.3);
    q.puff = max(q.puff, 0.5);
  } // what. WHAT
  if (resident.dizzy > 0 && !moving) {
    q.roll = sin(cat.time * 5) * 0.26;
    q.headX += sin(cat.time * 5) * 3;
    q.pupil = 0.45;
    q.gazeX = sin(cat.time * 9) * 0.9;
    q.gazeY = Math.cos(cat.time * 9) * 0.9;
    q.happy = 0;
    q.open = 1;
  }
  if (resident.chatter > 0 && !resident.asleep && !self) {
    q.jaw = 0.16 + max(0, sin(cat.time * 46)) * 0.32;
    q.fan += sin(cat.time * 60) * 0.35;
    q.open = 1;
  } // ek ek ek
}

/** Whether she purrs, and everything about her that purrs with her. */
export function purrs({ resident, q, p, dt, dir, moving, self }: Frame) {
  const { cat, world, size, marla } = resident;
  const purr =
    !resident.low &&
    resident.mode === "ground" &&
    !resident.asleep &&
    (resident.act === "rub" ||
      resident.act === "knead" ||
      resident.act === "hug" ||
      (max(resident.petting - 0.5, resident.fond) > 0 &&
        !moving &&
        (!self || resident.act === "flop" || resident.act === "loaf")));
  if (purr) {
    if (!self || resident.act === "loaf") {
      q.happy = 1;
      q.roll = sin(cat.time * 3) * 0.07;
      if (!moving) q.headY += 2;
    }
    if (marla) {
      q.purr = 0.16;
      if (!self) {
        q.headY += 2;
        q.roll *= 0.6;
      }
      if ((resident.purred -= dt) < 0) {
        resident.purred = between(2.6, 4.4);
        world.fx.bzz(resident.x + dir * 30 * size, resident.y + (p.headY - 34) * size, size * 0.6, "prr");
      }
    } else {
      q.purr = 0.42;
      if ((resident.purred -= dt) < 0) {
        resident.purred = 1.25;
        world.rumble(resident);
      }
    }
  } // you have to be very close to hear Marla. you do not have to be in the same house to hear Manuka
  return purr;
}

/** Somebody she likes, or you. */
export function cuddle({ resident, q, dir, moving, self }: Frame) {
  const { cat, size, marla, other } = resident;
  if (resident.fond > 0 && !moving && !self) {
    q.happy = 1;
    const side = other.visible && other.perch === resident.perch && abs(other.x - resident.x) < 120 * size ? sign(other.x - resident.x) : 0,
      s = sin(cat.time * 3.4);
    if (side) {
      // cheek to cheek
      q.yaw = side * 0.85;
      q.pitch = -0.05;
      // one goes up while the other one goes down
      q.roll = side * (0.12 + s * 0.09);
      q.headX = side * dir * 24 + s * 1.5;
      q.headY += (marla ? -1 : 1) * s * 3.5 + 3;
      q.chestX += side * dir * 3;
    } else {
      // nobody to lean on. she treads on the spot instead, one paw and then the other, and looks at you every now and then
      const w = cat.time * (marla ? 3 : 4),
        [a, b] = [max(0, sin(w)), max(0, -sin(w))];
      if (q.square > 0.5) {
        q.fnY = -a * 6;
        q.ffY = -b * 6;
        q.chestX += (b - a) * 1.6;
        q.headX += (b - a) * 2.4;
        q.headY += abs(sin(w)) * 1.5;
      }
      q.yaw = 0.12 * sin(cat.time * 0.7);
      q.pitch = 0.06;
      q.roll = (b - a) * 0.07;
      if (cat.time % 5.5 > 4) [q.happy, q.open, q.lid] = [0, 0.75, 0.4];
    }
  }
}

/** Every few seconds, a little quicker the second time. In a loaf it may be a slow one. */
export function blink({ resident, dt }: Frame) {
  resident.blink -= dt;
  resident.shut -= dt;
  resident.slow -= dt;
  if (resident.blink < 0) {
    if (resident.act === "loaf" && random() < 0.5) resident.slow = between(1.6, 4);
    else resident.shut = 0.12;
    resident.blink = random() < 0.15 ? 0.3 : between(2.6, 8);
  }
}

/** A thought, and then back to nothing. */
export function muse({ resident, dt, dir, self }: Frame) {
  const { world, size, marla } = resident;
  const keen =
    resident.asleep ||
    resident.act === "crouch" ||
    resident.act === "sneak" ||
    resident.act === "run" ||
    max(resident.perk, resident.smirk, resident.aghast, resident.struck, resident.fond) > 0;
  if (keen) {
    resident.mull = undefined;
    resident.musing = max(resident.musing, 0.8);
  }
  if (
    (resident.musing -= dt) < 0 &&
    resident.mode === "ground" &&
    (!self || resident.act === "loaf")
  ) {
    const other = resident.other,
      r = random(),
      you = resident.act !== "front" && r > 0.86,
      far = between(130, 330) * (random() < 0.7 ? dir : -dir);
    if (resident.mull) {
      resident.mull = undefined;
      resident.musing = marla ? between(1.5, 3.8) : between(0.7, 2.2);
    } else {
      resident.mull = {
        you,
        ...(you
          ? { x: resident.x, y: resident.y - 60 * size }
          : r < 0.28 && other.visible
            ? { x: other.x, y: other.y - 50 * size }
            : r < 0.42 && world.toy.visible
              ? { x: world.toy.x, y: world.toy.y }
              : r < 0.6
                ? { x: resident.x + dir * 60, y: resident.y + 30 }
                : { x: resident.x + far, y: resident.y - between(0, 300) }),
      };
      resident.musing = marla ? between(1.1, 2.4) : between(0.6, 1.5);
      if (you) resident.musing = 2.5;
    } // you get a slow blink
  }
}

/** An ear turns to something, or flicks at a fly. */
export function listen({ resident, dt }: Frame) {
  const { world, size, marla } = resident;
  const ear = resident.ear;
  if (
    world.fly.alive &&
    ear.v < 0.5 &&
    ear.t < 5 &&
    world.fly.from(resident.x, resident.y - 74 * size) < 60 * size
  )
    Object.assign(ear, { s: sign(world.fly.x - resident.x) || 1, v: 0.6, w: 0.3, t: 0.07 });
  if ((ear.t -= dt) < 0) {
    if (ear.v) {
      ear.v = ear.w = 0;
      ear.t = marla ? between(2, 6) : between(1.2, 4.5);
    } else {
      const flick = random() < 0.45;
      Object.assign(ear, {
        s: sign(random() - 0.5),
        ...(flick
          ? { v: 0.6, w: 0.2, t: 0.07 }
          : resident.asleep
            ? { v: -0.2, w: -0.6, t: between(1, 2) }
            : { v: 0.1, w: 0.75, t: between(0.5, 1.4) }),
      });
    }
  }
}

/** A smirk, a bite, and what a fly does to her cheeks. */
export function chew({ resident, q, dt, dir, moving, self }: Frame) {
  const { cat } = resident;
  resident.smirk -= dt;
  if (resident.smirk > 0 && !self && !moving) {
    q.wink = 0.62;
    q.roll = -0.08 * dir;
    q.yaw = clamp(q.yaw, -0.3, 0.3);
  }
  if (resident.bite > 0) {
    q.jaw = resident.bite > 0.07 ? 1.05 : 0;
    q.pitch = 0.22;
    q.open = 1;
    q.lock = 0.6;
  }
  if (mouthful(resident.world) === resident) {
    q.cheek = 1;
    q.side = sin(cat.time * 22);
    q.open = 1;
  }
}

/** Only just awake. */
export function wakeUp({ resident, q, dt, dir }: Frame) {
  const { cat, marla } = resident;
  if ((resident.groggy -= dt) > 0 && !resident.asleep) {
    // one eye, and it is not convinced. then both, halfway, and they close again
    const g = resident.groggy / (marla ? 4 : 2.7),
      k = min(1, g * 2.5);
    q.happy = 0;
    q.one = g > 0.62 && g < 0.9 ? 1 : 0;
    q.open = min(q.open, g > 0.62 ? 0 : g > 0.4 && g < 0.46 ? 0 : 1 - k * 0.45);
    q.lid = max(q.lid, k * 0.5);
    q.headY += k * (g > 0.62 ? 7 : 3 + sin(cat.time * 2.4) * 1.5); // it is a heavy head
    q.roll += k * 0.1 * dir;
    q.earL = max(q.earL, k * 0.3);
    q.earR = max(q.earR, k * 0.45);
  }
}

/** Eyes, ear, head, and the body after that. `level` is how high she looks, when that is up to her. */
export function turnHead({ resident, q, p, dt, quick }: Frame, level: number | undefined) {
  const { marla, nod, ear } = resident;
  if (resident.facts.adrift || resident.mode !== "ground")
    Object.assign(nod, { yaw: q.yaw, pitch: level ?? q.pitch, on: false, t: 0 });
  else {
    // anything small the eyes can do alone
    const off = abs(q.yaw - nod.yaw) + abs((level ?? nod.pitch) - nod.pitch) * 0.8,
      up = level === undefined ? 0 : level - p.pitch;
    if (!nod.on && off > 0.2) {
      nod.on = true;
      nod.t = (marla ? 0.15 : 0.09) * (quick ? 0.6 : 1);
      nod.tilt = random() < 0.35 ? (random() - 0.5) * 0.3 : 0;
      if (!resident.asleep)
        Object.assign(ear, { s: sign(q.yaw - nod.yaw) || 1, v: -0.2, w: -0.1, t: nod.t + 0.12 });
      if (off > 0.5 && q.lock < 0.3 && resident.shut < -0.3) resident.blink = nod.t;
    }
    nod.t -= dt;
    q.gazeX = clamp(q.gazeX + (q.yaw - p.yaw) * 2.2, -1.6, 1.6);
    q.gazeY = clamp(q.gazeY + up * 2.2, -1.4, 1.4);
    if (nod.on && nod.t <= 0) {
      nod.yaw = q.yaw;
      nod.pitch = level ?? q.pitch;
      if (abs(p.yaw - q.yaw) + abs(up) < 0.06) nod.on = false;
    }
    q.yaw = nod.yaw;
    if (level !== undefined) q.pitch += nod.pitch - level;
    const v = resident.pace2.yaw,
      dip = abs(v) * (1 - p.lie);
    q.headY += min(marla ? 5 : 4, dip * 0.7);
    q.pitch -= min(0.15, dip * 0.022);
    q.roll += clamp(v * 0.018, -0.12, 0.12); // down and round, not straight across
  }
}

/** Her eyes close for a blink, except when there is something to see. */
export function closeEyes({ resident, q, watching }: Frame) {
  if (max(q.lock, q.wide, q.awe) > 0.3) resident.blink = max(resident.blink, 0.4);
  if (resident.shut > 0 && !resident.asleep) q.open = 0;
  else if (resident.slow > 0 && resident.act === "loaf" && !watching) {
    q.open = 0;
    q.happy = 1;
  } else if (resident.mull?.you && abs(resident.musing - 1.15) < 0.55) q.open = 0; // nobody blinks at prey, or at what just happened
}
