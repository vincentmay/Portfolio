/** From the pose she wants to the pose she is in: weight, gaze, ears, tail and mood. */
import type { Resident } from "../resident";
import { type Pose, poses, rest, type Shape } from "../rig/poses";
import { between, clamp, ease, mix, spring, toward } from "../motion";
import {
  adrift,
  brisk,
  faceOf,
  feels,
  late,
  limbs,
  limbSet,
  type Mood,
  moods,
  occupied,
  own,
  rates,
  ringing,
  springy,
  still,
  tails,
  turns,
  weighty,
} from "../acts";
import { view } from "../../lib/view";
import { mouthful } from "../play/fly";
import { bump } from "../play/letters";
import { perform } from "./perform";

const { PI, sin, max, min, sign, abs, hypot, random, atan2, cos } = Math;

const paws = ["fnX", "ffX", "hnX", "hfX"] as const;
/** Where her paws are when she sits, from the side and facing you. */
const sideways = { fnX: 8, ffX: 17, hnX: 0, hfX: 4 };
const facing = { fnX: -6.2, ffX: 6.2, hnX: -15.5, hfX: 15.5 };

/** What her tail has to say about it. It usually knows before she does. */
export function wag(resident: Resident, q: Pose, moving: boolean, mood?: Mood) {
  const t = resident.clock,
    { world, size, act } = resident,
    w = resident.phase * PI * 2,
    sits = act === "sit" || act === "front";
  if (resident.mode !== "ground") return;
  const prey = world.fly.alive && world.fly.from(resident.x, resident.y - 50 * size) < 300 * size,
    rests =
      sits &&
      !prey &&
      resident.petting < 0.3 &&
      resident.fond <= 0 &&
      resident.dizzy <= 0 &&
      world.tease?.n !== resident;
  if (act === "walk" || act === "rub") {
    q.tail += sin(w) * 0.2;
    q.curl += sin(w - 1) * 0.35;
    q.hook += sin(w - 1.6) * 1.6;
  } // it walks along
  else if (act === "run") {
    q.tail += sin(w + 2.4) * 0.16;
    q.curl += sin(w + 1.2) * 0.45;
  }
  if (q.lock > 0.25 || (prey && !moving)) {
    q.twitch = max(q.twitch, 1);
    if (!moving) q.wave = min(q.wave, 0.16);
  } // a hunter keeps still. all but the last ten centimetres
  if (rests && t > 2 && resident.variant > 0.2 && mood !== "annoyed") {
    q.wrap = 1;
    q.twitch = 0.6;
  } else if (sits) {
    q.wave = max(q.wave, 0.2);
    q.thump = prey ? 0 : 0.55;
    q.twitch = max(q.twitch, 0.35);
  }
  if (act === "flop" || act === "peer") {
    q.thump = act === "flop" ? 1 : 0.45;
    q.twitch = max(q.twitch, 0.6);
  } else if (act === "drape") {
    q.wave = 0.26;
    q.twitch = 0.5;
  } else if (mood && !moving && !adrift.has(act)) {
    const [wave, twitch, thump, quiver, wrap] = tails[mood][+resident.marla];
    q.wave = wave;
    q.twitch = max(q.lock > 0.25 ? 1 : 0, twitch);
    q.thump = prey ? 0 : thump;
    q.quiver = quiver;
    if (sits && wrap) q.wrap = 1;
  } // the same thing her face says
  if (act === "sleep" && resident.marla) q.wrap = 0; // hers just lies wherever it fell
  if (act === "strut" || act === "hero" || act === "rub" || (resident.fond > 0 && !sits))
    q.quiver = 0.8;
  else if (q.puff > 0.6) {
    q.quiver = 1;
    q.tail += sin(t * 2.6) * 0.12;
    q.hook += sin(t * 2.6 - 1.2) * 2;
  } // so happy. or the opposite
}

/** Nobody would mix them up in the dark. Manuka stands tall and thinks she is the boss. Marla is a soft heap and forgets what she was doing. */
export function manner(resident: Resident, q: Pose, moving: boolean) {
  const { cat, marla, act } = resident,
    t = cat.time,
    dir = cat.facing,
    w = resident.phase * PI * 2,
    idle = act === "sit" || act === "front";
  if (moving) {
    if (act !== "walk") return;
    if (marla) {
      q.roll += sin(w) * 0.035 * dir;
      q.headY += 2;
    } else {
      q.headY -= 3;
      q.chestY -= 1.5;
      q.pitch -= 0.09;
    }
    return;
  }
  if (
    !idle ||
    max(resident.perk, resident.struck, resident.aghast, resident.irked, resident.smirk) > 0 ||
    q.lock > 0.2
  )
    return;
  if (marla) {
    const lost = ease((t % 14) - 9.5) * (1 - ease(((t % 14) - 13.4) * 3));
    q.chestY += 2;
    q.hipR += 1.2;
    q.headY += 3 + lost;
    q.roll += lost * 0.13 * dir;
    q.lid = max(q.lid, 0.16 + lost * 0.14);
    if (lost > 0.5) {
      q.gazeX = 0.25 * dir;
      q.gazeY = -0.55;
      q.tongue = 0.35;
    }
  } // nobody home
  else {
    const s = t % 11,
      side = s > 6 && s < 8.6;
    q.chestY -= 2;
    q.headY -= 3.5;
    q.pitch -= 0.06;
    q.roll +=
      [0, 0.14, 0, -0.1, 0.07][Math.floor(resident.dice(resident.turn(t, 2.9)) * 4.99)] * dir;
    if (side) {
      q.sly = 0.5;
      q.gazeX = sign(resident.other.x - resident.x) * 0.9;
    }
  } // yes, you
}

export function moodOf(resident: Resident): Mood | undefined {
  const t = resident.clock,
    act = resident.act,
    busy = own.has(act) && act !== "loaf";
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
  if (act === "sneak" || busy) return feels[act];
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
          : feels[act];
}

export function animate(resident: Resident, target: Shape, rate: number, dt: number, lean: number) {
  const { cat, world, size, marla, other } = resident,
    p = cat.pose,
    q = Object.assign(resident.heading, rest, target),
    dir = cat.facing,
    self = own.has(resident.act),
    held = resident.mode === "held",
    nod = resident.nod;
  const watching = world.still < 3.5 || held,
    moving = resident.moving;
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
  const dx = (tx - resident.x) / size,
    dy = (ty - (resident.y - 64 * size)) / size;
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
  const level = self || resident.asleep ? undefined : q.pitch;
  const mood = moodOf(resident),
    quick = brisk.has(resident.act) && !moving;
  if (mood) {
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
  if (resident.mode !== "held") {
    const on = cat.vx * dir,
      drag = clamp(max(0, on - 120) / 900 - cat.vy / 1500, -0.25, 0.9);
    q.earL += drag;
    q.earR += drag;
    q.fan -= clamp(on - 160, 0, 500) / 400;
  }
  q.sway = clamp(resident.pace2.yaw * -0.05, -0.6, 0.6); // the wind, and everything that is only attached at one end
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
  if (resident.struck > 0 && !occupied.has(resident.act) && !moving) {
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
  if (resident.yell > 0) {
    q.jaw = 0.7 + sin(resident.yell * 24) * 0.2;
    q.pitch = 0.2;
  }
  resident.blink -= dt;
  resident.shut -= dt;
  resident.slow -= dt;
  if (resident.blink < 0) {
    if (resident.act === "loaf" && random() < 0.5) resident.slow = between(1.6, 4);
    else resident.shut = 0.12;
    resident.blink = random() < 0.15 ? 0.3 : between(2.6, 8);
  }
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
    // a thought, and then back to nothing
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
  if (!moving && !held) {
    const breath = sin(cat.time * (resident.asleep ? 3 : 2.2));
    q.chestY -= breath * 0.6;
    q.headY -= breath * 0.8;
    q.hipR += breath * (resident.asleep || resident.act === "loaf" ? 0.7 : 0.25);
    if (q.lie) q.chestR += breath * 0.6;
    const sway = sin(cat.time * 0.43) * sin(cat.time * 0.29 + 1);
    q.hipX -= sway * 0.5;
    q.chestX += sway;
    q.headX += sway * 1.7; // nobody is ever quite still
    if (resident.mode === "ground" && (resident.fidget -= dt) < 0) {
      resident.fidget = between(4, 9);
      if (
        resident.since > 2 &&
        (still.has(resident.act) ||
          resident.act === "sit" ||
          resident.act === "front" ||
          resident.act === "flop")
      ) {
        resident.thud = 0;
        resident.heft = 0.55;
        resident.squashV -= 1.3;
      }
    }
  }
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
  perform(resident, q);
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
  if (resident.mode === "ground" && !moving && !resident.sink && q.over < 0.5)
    for (const k in resident.quirk) q[k as keyof Pose] += resident.quirk[k as keyof Pose]!;
  wag(resident, q, moving, mood);
  if (cat.whack) {
    // a tail like that weighs something: the letter underneath hears about it
    const x = resident.x + (p.wrap > 0.5 ? 26 : -58) * dir * size;
    if (resident.perch) bump(world, resident.perch, x, cat.whack * 0.3);
    cat.whack = 0;
  }
  if (!self && !held && !purr && resident.mode === "ground") manner(resident, q, moving);
  if (!self && !moving && !purr && resident.blep > 0) q.tongue = 0.35;
  if (cat.carrying) q.tongue = q.jaw = 0; // her mouth is full
  q[ear.s < 0 ? "earL" : "earR"] += ear.v;
  q[ear.s < 0 ? "swL" : "swR"] += ear.w;
  q.earL = min(q.earL, 1);
  q.earR = min(q.earR, 1);
  if (resident.lips > 0) {
    q.tongue = 0.55;
    q.lap = sin((0.7 - resident.lips) * 9);
  }
  if (adrift.has(resident.act) || resident.mode !== "ground")
    Object.assign(nod, { yaw: q.yaw, pitch: level ?? q.pitch, on: false, t: 0 });
  else {
    // eyes, ear, head, and the body after that. Anything small the eyes can do alone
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
  if (max(q.lock, q.wide, q.awe) > 0.3) resident.blink = max(resident.blink, 0.4);
  if (resident.shut > 0 && !resident.asleep) q.open = 0;
  else if (resident.slow > 0 && resident.act === "loaf" && !watching) {
    q.open = 0;
    q.happy = 1;
  } else if (resident.mull?.you && abs(resident.musing - 1.15) < 0.55) q.open = 0; // nobody blinks at prey, or at what just happened
  const lies = q.lie > 0.5,
    hasty = resident.act === "big" || resident.zoomies > 0;
  if (resident.mode === "ground" && (lies || p.lie > 0.02)) {
    // down on her elbows, over one shoulder, and up again the same way: everything on her is where it has to be for how far over she is
    const full = lies ? q.lie : poses.flop.lie,
      over = clamp(p.lie / full, 0, 1),
      low: Shape = lies ? q : poses.flop,
      /** Her head is the last to go down, and her legs come off the ground once her weight is off them. */
      head = ease((over - 0.25) / 0.75),
      legs = ease((over - 0.12) / 0.7);
    for (const k of limbs)
      q[k] = mix(poses.couch[k], low[k]!, k.startsWith("head") ? head : k[0] === "f" || k[0] === "h" && k[1] !== "i" ? legs : ease(over));
    if (resident.act === "kick") {
      // he lies between her paws, and comes along when she goes over
      q.pX = mix(29, q.pX, legs);
      q.pY = mix(-7, q.pY, legs);
    }
    q.hipR = mix(poses.couch.hipR, low.hipR ?? rest.hipR, over);
    q.chestR = mix(poses.couch.chestR, low.chestR ?? rest.chestR, over);
    q.roll = (lies ? q.roll : poses.flop.roll * dir) * head;
    q.haunch = 1 - over;
    q.square = q.over = q.tuck = q.wrap = 0;
    // her shoulder goes first, and her hips follow. up again it is the same
    q.twist = (lies && !resident.flat ? 0.5 : lies ? 0 : -0.45) * sin(PI * over);
    if (lies && !resident.flat) {
      q.happy = 0;
      q.open = resident.act === "nap" ? 0.5 : 1;
    }
    if (!lies) {
      q.fore = 0;
      q.lie = -0.05;
    }
    if (lies && p.lie < 0.02 && !(resident.since > 0.42 && p.square < 0.12 && p.chestY > -19 && p.hipY > -20)) q.lie = 0; // not before she is down
  } else if (resident.asleep && resident.since < 1.1)
    q.open = 0.6 * (1 - ease((resident.since - 0.6) / 0.5)); // not before she is down
  if (resident.since === 0) {
    const sink = q.hipY - p.hipY + q.chestY - p.chestY;
    resident.sinks = sink > 0;
    resident.going = sink > 0 ? 0 : 1;
    resident.weight =
      resident.mode === "ground" && !moving && !hasty && weighty.has(resident.act)
        ? min(
            1,
            max(
              abs(q.hipY - p.hipY),
              abs(q.chestY - p.chestY),
              abs(q.square - p.square) * 13,
              abs(q.tuck - p.tuck) * 10,
            ) / 11,
          ) * clamp((resident.until - 0.25) / 0.6, 0, 1)
        : 0;
  }
  resident.since += dt;
  resident.thud += dt;
  const heavy = marla ? 1.12 : 0.88,
    load = moving ? 0 : resident.weight;
  if (
    resident.sinks &&
    load &&
    resident.since > 0.2 &&
    q.hipY - p.hipY + q.chestY - p.chestY < 2.5
  ) {
    resident.sinks = false;
    resident.thud = 0;
    resident.heft = load;
    resident.squashV -= (marla ? 3 : 2) * load;
  } // there. and then the rest of her arrives
  if (resident.thud < 1) {
    const k = resident.heft * (resident.thud / 0.12) * Math.exp(1 - resident.thud / 0.12);
    q.hipX -= 0.9 * k;
    q.headY += 1.4 * k;
  } // it settles once. she is a cat, not a pudding
  const u = resident.landed;
  if (resident.mode !== "ground") {
    if (resident.mode !== "air") cat.level = 0;
    else q.roll -= resident.spin * 0.6;
  } else {
    cat.level += (1 - cat.level) * toward(dt, 30);
    if (u < 0.5 && resident.act !== "big" && q.square < 0.5) {
      // down: front paws, then everything folds over them, then the hind legs, and only then she comes up again
      const fold = ease(u / 0.07) * (1 - ease((u - (marla ? 0.16 : 0.1)) / 0.2)) * resident.hit,
        behind = 1 - ease((u - 0.02) / 0.11);
      q.chestY += fold * 5;
      q.chestX += fold * 4;
      q.headY = min(-25, q.headY + fold * 12);
      q.headX += fold * 6;
      q.hipX += fold * 4;
      q.hipY += fold * 3 - behind * 17;
      q.hnX -= behind * 18 - fold * 5;
      q.hfX -= behind * 14 - fold * 5;
      q.hnY -= behind * 15;
      q.hfY -= behind * 11;
      q.haunch *= 1 - behind;
      q.earL += fold * 0.4;
      q.earR += fold * 0.4;
    }
  }
  if (!held)
    resident.spin += (lean - resident.spin) * toward(dt, resident.mode === "air" ? 13 : 16);
  const fresh =
    resident.mode === "ground" && !moving && u > 0.2
      ? 1 - ease((resident.clock - 0.2 - load * 0.35) / 0.5)
      : 0;
  if (fresh > 0)
    for (const [x, y] of [
      ["fnX", "fnY"],
      ["ffX", "ffY"],
      ["hnX", "hnY"],
      ["hfX", "hfY"],
    ] as const) {
      const d = abs(q[x] - p[x]) * (1 - load * 0.35);
      if (q[y] > -3 && q[y] < 3 && q.over < 0.5 && q.tuck < 0.5)
        q[y] -= min(7, max(0, d - 3) * 0.6 * fresh);
    } // a paw that has to be somewhere else is picked up and put down there, it does not slide

  if (resident.came > 0.2 && !quick && !moving)
    Object.assign(q, {
      hipX: -20,
      hipY: -33,
      hipR: 15,
      chestX: 16,
      chestY: -35,
      chestR: 14,
      headX: 30,
      headY: -58,
      yaw: 0.6 * dir,
      square: 0,
      haunch: 0,
      tuck: 0,
      fnX: 13,
      ffX: 22,
      hnX: -23,
      hfX: -14,
      tail: 2.2,
    }); // first she stands
  const over = resident.mode === "ground" && p.lie > 0.02,
    faces = q.square > 0.5,
    was = (cat.other ??= { ...(faces ? sideways : facing) });
  if (faces !== cat.faces) {
    // a paw's number means something else from now on, and she turns away from the old one
    cat.faces = faces;
    for (const k of paws) {
      [p[k], was[k]] = [was[k], p[k]];
      resident.pace2[k] = 0;
    }
  }
  if (faces ? p.square > 0.98 : p.square < 0.02) Object.assign(was, faces ? sideways : facing);
  for (const k in q) {
    const key = k as keyof Pose,
      aim = key === "yaw" || key === "pitch" || key === "roll";
    let r = rates[key] ?? (held ? 24 : quick ? 26 : rate);
    if (resident.treads && key in resident.tread0) {
      resident.pace2[key] = clamp((q[key] - p[key]) / max(dt, 0.004), -300, 300);
      p[key] = q[key];
      continue;
    }
    // with her back to you she turns round from there, not to the front and back again
    if (key === "back" && q.square < 0.5 && q.back < p.back && p.square > 0.04) continue;
    if (aim) r = quick ? 13 : marla ? 8 : 11;
    else if (key === "gazeX" || key === "gazeY") r = marla ? 24 : 34;
    else if (springy.has(key))
      r =
        (key === "fan" ? 15 : marla ? (key[2] === "L" || key[3] === "L" ? 8 : 12) : 18) *
        (key !== "fan" && abs(q[key]) < abs(p[key]) ? 0.6 : 1);
    else if (key === "open" && resident.mull?.you && resident.shut < 0) r = 6;
    else if (held && (key === "tail" || key === "curl")) r = 16;
    if (
      !quick &&
      nod.on &&
      nod.t > -0.06 &&
      !moving &&
      (key === "square" || (late[key] && !key.startsWith("head")))
    )
      r *= 0.3; // the body hears about it last
    if (over && (limbSet.has(key) || key === "twist")) r = 24;
    const turn = load > 0 && !over ? turns[key] : undefined;
    if (turn) {
      const t = resident.since / heavy - turn[resident.going];
      r = mix(
        r,
        ((key[2] === "Y" ? 13 : 8) * ease(t / 0.16) + 0.4) / heavy,
        load * (1 - ease((t - 0.5) / 0.3)),
      );
      if (r < 4) resident.pace2[key] *= Math.exp(-30 * dt);
    } // whatever waits for its turn stands still
    else if (!over && fresh > 0 && r > 12 && late[key]) r = mix(r, 12 * late[key]!, fresh); // one after the other: hips, chest, head, and the paws take turns
    if (key === "lie" && resident.mode === "ground") {
      if (q.lie < 0.5) {
        resident.flat = false;
        r = hasty ? 14 : 2.4 / heavy; // up off her side takes a moment
        if (p.lie > 0.02 && p.lie + resident.pace2.lie * dt < 0.04) resident.since = 0;
      } else if (resident.flat) r = 4;
      else {
        resident.pace2.lie += (marla ? 4 + 28 * max(0, p.lie) : 5.5 + 36 * max(0, p.lie)) * dt;
        p.lie += resident.pace2.lie * dt;
        if (p.lie > 1) {
          // there she is, and a little further
          resident.pace2.lie = 1.2;
          resident.flat = true;
          resident.thud = 0;
          resident.heft = 1;
          resident.squashV = marla ? -7 : -5;
        }
        continue;
      } // and over she goes, slowly and then all at once
    }
    if (springy.has(key)) {
      const z = aim ? 0.7 : 0.5,
        w = r * 2,
        d = w * Math.sqrt(1 - z * z),
        x = p[key] - q[key],
        v = resident.pace2[key],
        e = Math.exp(-z * w * dt),
        c = Math.cos(d * dt),
        s = sin(d * dt) / d;
      p[key] = q[key] + e * (x * c + (v + z * w * x) * s);
      resident.pace2[key] = e * (v * c - (w * w * x + z * w * v) * s);
      continue;
    } // a little too far, and back
    const w = r * 2,
      v = resident.pace2[key],
      x = p[key] - q[key],
      e = Math.exp(-w * dt),
      m = (v + w * x) * dt;
    p[key] = q[key] + (x + m) * e;
    resident.pace2[key] = (v - w * m) * e;
  }
  for (const [i, x, y] of [
    [0, "fnX", "fnY"],
    [1, "ffX", "ffY"],
  ] as const) {
    const a = atan2(p[y] - p.chestY, p[x] - p.chestX),
      to =
        resident.goal === undefined
          ? clamp(
              (sin(a) * resident.pace2[x] - Math.cos(a) * resident.pace2[y]) * 0.0045,
              -0.8,
              0.8,
            )
          : 0;
    [cat.loose[i], resident.looseV[i]] = spring(cat.loose[i], resident.looseV[i], to, 1100, 24, dt);
  }
  const fold = p.tuck > 0.5 ? 1 : 0;
  if (fold !== resident.folded) {
    resident.folded = fold;
    resident.squashV -= 1.6;
  }
  [resident.squash, resident.squashV] = spring(resident.squash, resident.squashV, 0, 420, 31, dt);
  p.sy = q.sy * (1 + resident.squash);
  p.sx = q.sx * (1 - resident.squash * 0.7);
  p.spin = resident.spin;
  if (resident.act !== "spin" && resident.act !== "circle") {
    resident.cat.whirl = undefined;
    resident.phi = Math.atan2(sin(resident.phi), Math.cos(resident.phi));
    const looks =
        resident.mode === "ground" &&
        resident.act !== "run" &&
        cos(resident.phi) * dir < -0.98 &&
        q.yaw * dir > 0.35 &&
        p.yaw * dir < 0.25,
      to =
        looks || (nod.on && nod.t > -0.06 && !moving)
          ? resident.phi
          : dir > 0
            ? 0
            : resident.phi < -0.1
              ? -PI
              : PI,
      w = resident.mode !== "ground" ? 22 : resident.act === "run" ? 20 : marla ? 6 : 7.4,
      x = resident.phi - to,
      m = (resident.phiV + w * x) * dt,
      e = Math.exp(-w * dt);
    resident.phi = to + (x + m) * e;
    resident.phiV = (resident.phiV - w * m) * e;
    // facing you, neither side is further than the other: she goes straight to the one she wants
    if (p.square > 0.6 && p.back < 0.5) {
      resident.phi = to;
      resident.phiV = 0;
    }
  } else resident.phiV = 0; // her head goes first
  if (import.meta.env.DEV && resident.view !== undefined) {
    resident.phi = resident.view;
    resident.phiV = 0;
  }
  cat.wheel = { heading: resident.phi, speed: resident.mode === "ground" ? resident.phiV : 0 };
  cat.turn = Math.cos(resident.phi);
  if (abs(cat.turn) > 0.999) cat.turn = sign(cat.turn);
  cat.away = sin(resident.phi) < -0.03;
  const head =
    resident.phi +
    clamp((dir > 0 ? 0 : resident.phi < 0 ? -PI : PI) - resident.phi, -0.65, 0.65) *
      min(1, abs(resident.phiV) / 2);
  cat.nape = head;
  const vx = (resident.x - resident.was.x) / max(dt, 0.004) / size,
    vy = (resident.y - resident.was.y) / max(dt, 0.004) / size,
    jump = abs(resident.x - resident.was.x) + abs(resident.y - resident.was.y) > 260;
  resident.was = { x: resident.x, y: resident.y };
  cat.vx += ((jump ? 0 : vx) - cat.vx) * toward(dt, 26);
  cat.vy += ((jump ? 0 : vy) - cat.vy) * toward(dt, 26);
}
