/** What makes her the one she is: how her tail goes, and how she holds herself. */
import { ease } from "../../lib/maths";
import type { Resident } from "../resident";
import { type Mood, tails } from "../moods";
import type { Pose } from "../rig/poses";

const { PI, max, min, sign, sin } = Math;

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
  } else if (mood && !moving && !resident.facts.adrift) {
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
