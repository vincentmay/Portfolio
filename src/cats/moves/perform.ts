/** The moving part of every act. */
import type { Resident } from "../resident";
import { type Pose, poses } from "../rig/poses";
import { clamp, clamp01, ease, mix, stroke, track } from "../../lib/maths";
import { knock, reach } from "../play/cue";
import { prey, swat } from "../play/chase";
import { dough, giveWay, shove } from "../play/letters";
import { gait } from "../rig/gait";
import { ringing } from "../acts";
import { faceOf } from "../moods";
import { clawMarks } from "../play/star";
import { dip } from "../page/ledges";

const { hypot, max, atan2, min, sin, PI, sign, abs } = Math;

/** Small steps on the spot, crosswise: near fore with far hind. */
const patterSteps = (q: Pose, k: number, wide: number, high: number) => {
  const a = sin(k) * wide,
    b = -max(0, Math.cos(k)) * high,
    c = -max(0, -Math.cos(k)) * high;
  q.fnX += a;
  q.ffX -= a;
  q.hnX -= a;
  q.hfX += a;
  q.fnY = q.hfY = b;
  q.ffY = q.hnY = c;
};

/** One paw, from where it waits to what it wants: out over the top, home underneath. Her shoulder goes first, her head last and out of the way, and whatever her arm is too short for she has to lean. */
export function strike(
  resident: Resident,
  q: Pose,
  near: boolean,
  hx: number,
  hy: number,
  tx: number,
  ty: number,
  f: (t: number) => number,
  high = 7,
) {
  const t = resident.clock,
    r = f(t),
    k = clamp(r, 0, 1),
    x = tx - q.chestX,
    y = ty - q.chestY + resident.cat.build.rise,
    l = hypot(x, y) || 1,
    dx = tx - (x / l) * 6 - hx,
    dy = ty - (y / l) * 6 - hy,
    arc = (4 * k * (1 - k) * (f(t + 0.02) > r ? high : high * -0.6)) / (hypot(dx, dy) || 1);
  q[near ? "fnX" : "ffX"] = hx + dx * r + dy * arc;
  q[near ? "fnY" : "ffY"] = hy + dy * r - dx * arc;
  const lean = (max(0, l - (y > 0 ? 47 : 40)) + 3) / l,
    a = f(t + 0.06) * lean,
    b = f(t - 0.02) * lean;
  q.headX += x * b * clamp((ty - q.headY) / 18 + 0.3, -1, 1);
  q.headY += y * b * 0.6;
  q.chestX += x * a;
  q.chestY += y * a * (y > 0 ? 0.2 : 0.8);
  q.hipX += x * a * 0.3;
  return atan2(y, x);
}

/** Boxing a star is waiting for it. When it is about to come by she makes up her mind, and after a while she hits out anyway. Returns the moment of the next punch. */
export function awaitPunch(resident: Resident, lead: number, pause: number, force: number) {
  const t = resident.clock,
    { star } = resident.world,
    s = star?.at(),
    d = resident.cat.facing,
    x = s ? ((s.x - resident.x) * d) / resident.size : 30,
    y = s ? (s.y - resident.y) / resident.size : -96,
    soon = x + ((x - resident.starX) / max(resident.tick, 0.004)) * lead;
  resident.starX = x;
  if (!resident.pulls) resident.punch = 0;
  const aim = resident.aim;
  if (
    t > resident.punch + pause &&
    ((soon > 16 && soon < 50) || t > resident.punch + pause + 0.9)
  ) {
    resident.punch = t + lead;
    resident.pulls = Math.floor(resident.pulls) + 1;
    resident.aim = { x: clamp(soon, 20, 46), y: clamp(y, -122, -72) };
  } else if (resident.pulls % 1 === 0 && resident.pulls && t >= resident.punch) {
    resident.pulls += 0.5;
    if (hypot(x - aim.x, y - aim.y) < 24) star?.hit(force * d);
  }
  return resident.punch;
}

/** One lick after another: the tongue comes out at the bottom, is drawn up through the fur, and goes in again on the way back down. */
const lick = (v: number) => {
  const u = v - Math.floor(v);
  return {
    out: ease(u / 0.14) * (1 - ease((u - 0.62) / 0.12)),
    up: ease((u - 0.12) / 0.5) * (1 - ease((u - 0.68) / 0.32)),
  };
};

/** The moving part of each act, laid over its pose. */
/** Whatever she is dreaming about gets into the rest of her: Marla swims along, Manuka eats. */
function dreaming(resident: Resident, q: Pose) {
  const deep = resident.dream?.deep ?? 0,
    t = resident.clock,
    go = deep * ease(sin(t * 1.9) * 1.6 + 0.5),
    flick = max(0, sin(t * 13)) * go;
  if (!deep) return;
  q.earL += flick * 0.35;
  q.earR += max(0, sin(t * 11 + 2)) * go * 0.3;
  q.wave += go * 0.25;
  if (resident.marla) {
    const paddle = sin(t * 17) * go;
    q.fnX += paddle * 2.4;
    q.ffX -= paddle * 2;
    q.hnX -= paddle * 2;
    q.hfX += paddle * 1.6;
    q.headY -= abs(paddle) * 0.5;
  } else {
    q.jaw = max(0, sin(t * 9)) * go * 0.34;
    q.headY += q.jaw * 2.5;
    if (deep > 0.9 && go < 0.25) q.tongue = 0.7; // and what is left round her mouth
  }
}

export function perform(resident: Resident, q: Pose) {
  let t = resident.clock;
  const dir = resident.cat.facing,
    { size, world, marla } = resident;
  switch (resident.act) {
    case "loaf":
      if (resident.other.act !== "wash")
        q.neat = resident.variant > (marla ? 0.92 : 0.4) ? 1 : resident.variant > (marla ? 0.6 : 0.15) ? 0.5 : 0;
      if (resident.variant > 0.78 && t > 0.7) q.stow = 1;
      if (resident.other.act === "wash" && resident.other.clock > 0.6) {
        // washed: her head gives way to every lick, and she could not be happier
        const k = lick(resident.other.clock * 0.95 - 0.04).up;
        q.headY += 4 - k * 6;
        q.headX -= 1 + k * 1.5;
        q.roll = (0.06 + k * 0.14) * -dir;
        q.pitch = k * 0.12;
        q.open = 0;
        q.happy = 1;
      }
      break; // they are not all ten out of ten
    case "insist": {
      // you. the button. you. the button. tap tap. well?
      const P = 6.4,
        taps = [2.4, 2.75, 3.5, 3.82],
        s = t % P,
        on = (a: number, b: number, q = 0.13) => ease((s - a) / q) * (1 - ease((s - b) / q)),
        look = min(1, on(0.7, 1.3) + on(2.15, 2.65) + on(4.15, 4.5)),
        lift = on(1.6, 5.2, 0.3),
        jab = (v: number) => taps.reduce((sum, a) => sum + stroke(v % P, a, 0.04, 0.16), 0),
        hit = jab(t),
        stare = on(2.95, 4.1),
        done = ease((s - 5.3) / 0.35),
        n = Math.floor(t / P) * 4 + taps.filter((a) => s > a + 0.04).length;
      // she looks where it is while her paw is down and it hangs still, not while it swings
      if (s < 1.6) resident.aim = reach(world, resident);
      const { x: tx, y: ty } = resident.aim,
        { headX, headY } = q;
      // the paw waits a little short of it, then touches it. Only her shoulder leans, her head stays put
      const a = strike(
        resident,
        q,
        true,
        mix(8, clamp(tx - 14, 18, 40), lift),
        mix(0, clamp(ty + 10, -70, -20), lift),
        clamp(tx, 20, 58),
        clamp(ty, -88, -16),
        (v) => jab(v) * lift,
        4,
      );
      q.wrist = mix(1.1, mix(0.5, a + 0.3, clamp(hit, 0, 1)), lift);
      q.hipX -= lift;
      q.headX = headX + on(1.95, 5.05, 0.16) * 1.5 - hit * 0.8 + stare * 2.5;
      q.headY = headY + stare * 1.5;
      q.yaw = (look * 0.95 - 0.05) * dir;
      q.gazeX = look * 0.9 * dir;
      q.gazeY = 0;
      if (n !== resident.pulls) {
        // it only moves if her paw got there
        const touched = tx > 16 && tx < 62 && ty > -92 && ty < -12;
        if (n > resident.pulls && touched) knock(world, resident);
        resident.pulls = n;
      }
      q.sly = 0.5 + min(1, t / 7) * 0.14 + stare * 0.12 - look * 0.28;
      q.roll = (stare * -0.1 + done * 0.16) * dir;
      q.pitch = -0.04 + stare * 0.1 + done * 0.06;
      q.tail += (s < 1.6 || done ? max(0, sin(s * 9)) : 0) * 0.3;
      q.wave = 0.05;
      break;
    }
    case "bat": {
      // she watches it. the paw comes up, her weight goes back. there! and again. and where is it now
      const P = 1.95,
        s = t % P,
        round = Math.floor(t / P),
        // Manuka is on it at once, twice or three times. Marla has to think about it, and then she means it
        hits = marla ? [1.16] : [0.72, 0.95, 1.16],
        // only at what she can reach. the rest she just looks at
        j = (v: number) =>
          resident.aim.far ? 0 : hits.reduce((sum, a) => sum + stroke(v - t + s, a, 0.05, 0.17), 0),
        up = ease((s - (round ? 0.1 : 0.22)) / 0.26) * (1 - ease((s - 1.66) / 0.26) * 0.75),
        wind = up * ease((s - hits[0] + 0.3) / 0.2) * (1 - ease((s - hits[0]) / 0.06)) * (marla ? 1.7 : 1),
        m = prey(world, resident),
        n = hits.filter((a) => s > a).length + round * 4;
      // the paw goes where it was a moment ago
      if (j(t + 0.06) < 0.05)
        resident.aim = {
          x: clamp(m.x, 24, 50),
          y: clamp(m.y, -86, -6),
          far: s < hits[0] ? !!m.none || hypot(m.x - 36, m.y + 46) > 62 : resident.aim.far, // once she is at it, she is at it
        };
      const { x: dx, y: dy } = resident.aim,
        a = strike(
          resident,
          q,
          true,
          mix(9, 22 - wind * 4, up),
          mix(0, clamp(dy + 8, -46, -22) - wind * 5, up),
          dx,
          dy,
          j,
          5 + (n % 2) * 6,
        );
      q.wrist = mix(mix(0.3, 1, up), a + 0.25, clamp(j(t), 0, 1));
      q.chestX -= up * 1.5 + wind * 3;
      q.headX -= wind * 4;
      q.hipX -= up * 1.5;
      q.lock = 0.5 * (1 - ease((s - 1.45) / 0.2));
      // her eyes stay on it wherever it goes, and her head comes after them
      q.yaw = (0.3 + clamp(m.x / 60, 0, 0.6)) * dir;
      q.gazeX = clamp((m.x - 14) / 30, -0.4, 1) * dir;
      q.gazeY = clamp((-64 - m.y) * 0.025, -1, 1);
      q.pitch = clamp((-60 - m.y) * 0.012, -0.5, 0.35);
      q.pupil = 1;
      q.twitch = 1;
      q.wave = 0.14;
      if (marla) q.roll = up * 0.16 * dir;
      if (resident.aim.far) q.awe = up * 0.5; // it was here just now
      if (n !== resident.pulls) {
        resident.pulls = n;
        if (j(t))
          swat(world, resident, resident.x + dx * dir * size, resident.y + dy * size, n % 4 >= hits.length);
      }
      break;
    }
    case "fish": {
      // down at the edge of the boards, one paw into the water among them, a stir, and again.
      // A short one never comes back: she leant out too far, and is going in
      const k = ease(t / 0.35) * (resident.until < 1.5 ? 1 : 1 - ease((t - resident.until + 0.45) / 0.4)),
        dip = (v: number) =>
          clamp(stroke(v, 0.75, 0.35, 0.3) + stroke(v, 1.55, 0.3, 0.3), 0, 1) * k;
      q.hipY += 4 * k;
      q.chestY += 8 * k;
      q.headX += 4 * k;
      q.headY += 10 * k;
      q.pitch = 0.5 * k;
      q.gazeY = 0.9 * k;
      q.wave = 0.4;
      strike(resident, q, true, q.fnX, q.fnY, 30, 34, dip, 5);
      break;
    }
    case "nudge": {
      // the letter. you. the letter. you. it goes a little. you. it goes a little more.
      const q0 = world.teeter;
      if (q0?.c !== resident) break;
      const { hold, you } = shove(t),
        at = giveWay(q0);
      strike(
        resident,
        q,
        true,
        9,
        0,
        clamp(at.x + 4, 18, 55),
        min(1, at.y + 8),
        (v) => shove(v).hold - 0.16 * sin(clamp((v - 0.95) / 0.35, 0, 1) * PI),
        15,
      );
      q.fnY = min(q.fnY, -0.1);
      q.wrist = mix(1, 0.15, hold);
      if (you > 0.1 && you < 0.5 && resident.shut < -0.5) resident.shut = 0.13;
      q.headX += hold * 2 - you * 3;
      q.hipX -= hold;
      q.yaw = mix(0.72, 0.05, you) * dir;
      q.gazeX = mix(0.8, 0, you) * dir;
      q.gazeY = mix(-0.5, 0.1, you);
      q.pitch = mix(-0.22, 0.02, you);
      q.sly = you * 0.4;
      q.pupil = mix(0.95, 0.82, you);
      q.wave = 0.34;
      break;
    }
    case "patter": {
      // one, two, one, two. he never gets away from between them, and he feels every single one
      const P = 0.6,
        jab = (late: number) => (v: number) => stroke((v + late) % P, 0.3, 0.05, 0.2),
        near = jab(0),
        far = jab(P / 2),
        a = clamp(near(t), 0, 1),
        b = clamp(far(t), 0, 1),
        n = Math.floor(t / (P / 2)),
        u = t / (P / 2) - n,
        go = 1 - (1 - u) ** 3,
        out = n === 0 ? 0 : n % 2 ? go : 1 - go,
        hop = n ? sin(min(1, u * 1.6) * PI) : 0;
      q.pX = mix(37, 44 + resident.dice(n - (n % 2)) * 5, out);
      q.pY = -9 - hop * (3 + resident.dice(n) * 4);
      q.pA = out * 0.9 - 0.3 + hop * 0.35;
      q.headX += 7;
      q.headY += 8;
      q.chestX += 3;
      q.chestY += 2;
      strike(resident, q, true, 20, -29, q.pX - 2, -13, near, 5);
      strike(resident, q, false, 31, -32, q.pX + 8, -14, far, 5);
      q.wrist = mix(1, 0.55, max(a, b));
      q.hipX += (b - a) * 2;
      q.hipY += max(a, b) * 1.6;
      q.roll = (b - a) * 0.08 * dir;
      q.pitch = -0.34;
      q.yaw = 0.66 * dir;
      q.gazeX = mix(0.2, 0.9, out) * dir;
      q.gazeY = -0.8;
      q.lock = 0.35;
      q.wave = 0.5;
      break;
    }
    case "brood": {
      // warm, warm, warm. she hums. is anything moving? nothing is moving
      const c = t % 2.9,
        steps = 1 - ease((t - 0.62) / 0.5),
        b = t < 2.9 ? 0 : ease((c - 1.7) / 0.28) * (1 - ease((c - 2.35) / 0.35)),
        look = b > 0.25 ? 0 : Math.floor(resident.dice(resident.turn(t, 2.9)) * 2.99);
      q.pX = 25 + b * 3;
      q.pY = -6;
      q.pA = 0.12 + sin((c - 1.7) * 9) * 0.16 * b;
      /* he tries to get out, once, and she sits down a little harder */ q.hipY -= 2.5 + b * 1.5;
      q.chestY -= 2.5 + b * 2;
      q.headY -= 3 + b * 2.5;
      q.neat = 1;
      q.yaw = [0.15, 0.55, -0.3][look] * dir;
      q.gazeX = 0.2 * dir;
      q.gazeY = b > 0.5 ? -0.9 : 0.15;
      q.open = b > 0.25 ? 1 : 0;
      q.happy = 1 - q.open;
      q.pupil = 1;
      q.roll += sin(t * 4.3) * 0.07 * (1 - b) * dir;
      q.headX += sin(t * 4.3) * 1.5 * (1 - b);
      if (steps > 0) {
        const k = t * 11;
        q.hipY -= steps * 14;
        q.chestY -= steps * 13;
        q.headY -= steps * 15;
        q.headX += steps * 6;
        q.neat = 1 - steps;
        q.wrap = 0;
        q.fnY = -max(0, sin(k)) * 9 * steps;
        q.ffY = -max(0, -sin(k)) * 9 * steps;
        q.hnY = -max(0, sin(k - 1.5)) * 8 * steps;
        q.hfY = -max(0, -sin(k - 1.5)) * 8 * steps;
        q.gazeY = 0.2;
        q.happy = 0;
        q.open = 1;
      }
      break;
    }
    case "kick": {
      // got him. the front two hold him up over her belly, the back two do the rest. that is love
      const n = Math.floor(max(0, t - 0.8) / 2.2),
        c = max(0, t - 0.8) % 2.2,
        last = 1.15 + resident.dice(n) * 0.45,
        beat = 3.3 + resident.dice(n + 20) * 1,
        go = ease((c - 0.45) / 0.08) * (1 - ease((c - last) / 0.15)),
        cock = ease((c - 0.2) / 0.2) * (1 - go) * (c < 1 ? 1 : 0),
        bite = ease((c - 1.65) / 0.15) * (1 - ease((c - 2.05) / 0.15)),
        leg = (late: number) => {
          const w = (c * beat + late) % 1;
          return go * (w < 0.35 ? ease(w / 0.35) : 1 - ease((w - 0.35) / 0.65));
        },
        // and at the end the big one: both feet drawn right up, held there, and out
        left = resident.until - t,
        gone = world.toy.mode !== "lap",
        load = gone ? 0 : ease((1.05 - left) / 0.35),
        shot = gone ? 1 - ease(t / 0.5) * 0.45 : ease((0.1 - left) / 0.09),
        a = max(leg(0) * (1 - load), shot),
        b = max(leg(0.5) * (1 - load), shot),
        sway = sin(t * 2.3) * (1 - load);
      if (load && !gone) q.hipX += sin(t * 50) * 0.7 * (1 - shot);
      // along her, and out of her belly: whichever way round she lies, that is where he and her feet are
      q.pX += max(a, b) * 2 + bite * 5;
      q.pY += max(a, b) * 2.5 - bite * 3 + sway * 0.8;
      q.pA += (a + b) * 0.16 - bite * 0.2 + sway * 0.06;
      q.fnX += bite * 4 + max(a, b) * 1.5;
      q.ffX += bite * 4 + max(a, b) * 1.5;
      q.fnY += max(a, b) * 2 + sway * 0.8;
      q.ffY += max(a, b) * 2 + sway * 0.8;
      // drawn right up to her belly, and then the whole leg goes out through the middle of him
      const drawn = load * (1 - shot) * 1.7;
      q.hnX += a * 5 - cock * 3;
      q.hnY += a * 19 - max(cock + go * (1 - a), drawn) * 5;
      q.hfX += b * 5 - cock * 3;
      q.hfY += b * 19 - max(cock + go * (1 - b), drawn) * 5;
      q.hipX += cock * 2 - (a + b) * 1.5;
      q.lie += sway * 0.04 + (a - b) * 0.03;
      q.headX -= bite * 7;
      q.headY += bite * 1 - go * 1.5;
      q.roll -= bite * 0.25 * dir;
      q.gazeX = -0.7 * dir;
      q.gazeY = -0.5;
      q.open = bite > 0.5 ? 0 : 1;
      q.happy = 1 - q.open;
      q.earL = q.earR = max(cock + go, load) * 0.55;
      q.lock = max(go * 0.45, load * 0.6);
      q.wave = 0.4;
      if (gone) {
        // there he goes. and she watches him go, and come back
        q.fnX += 3;
        q.fnY += 5;
        q.ffX += 4;
        q.ffY += 5;
        q.open = q.pupil = 1;
        q.happy = q.lock = 0;
        q.awe = 0.8;
        q.gazeX = -0.2 * dir;
        q.gazeY = 1;
        q.earL = q.earR = -0.05;
      }
      break;
    }
    case "rev": {
      // lean back. the legs start, slowly, then faster than legs can go. the rest of her has not left yet
      // Marla's back legs have decided. it takes her front legs a moment to hear about it
      const w = min(1, t / 0.5),
        news = marla ? clamp01((t - 0.6) / 0.35) : w,
        fast = w > 0.8,
        // down first, and then her legs take over and she hangs in the air above them
        up = ease((t - 0.36) / 0.14),
        front = up * ease(news * 1.4 - 0.4),
        rattle = up * (0.8 + min(1.2, t));
      resident.phase += resident.tick * mix(1.2, 5.5, w * w);
      const g = gait(resident.phase, mix(0.5, 1, w));
      for (const k of ["hnX", "hnY", "hfX", "hfY"] as const) q[k] = g[k]!;
      if (news > 0) for (const k of ["fnX", "fnY", "ffX", "ffY"] as const) q[k] = g[k]!;
      q.blur = fast ? (news > 0.8 ? 2 : 1) : 0;
      q.hipX = mix(-20, -27, w);
      q.chestX = mix(17, 12, w);
      q.hipY = mix(-33, -26, ease(t / 0.3)) - up * (marla ? 14 : 17) + sin(t * 70) * rattle;
      q.chestY = mix(-35, -29, ease(t / 0.3)) - up * 5 - front * (marla ? 8 : 11) + sin(t * 63) * rattle;
      q.headX = mix(30, 27, w) + up * 5;
      q.headY = mix(-58, -48, ease(t / 0.3)) - up * 5 - front * 8 + sin(t * 63 - 0.8) * rattle * 0.7;
      q.pupil = 1;
      q.lock = marla ? news : w;
      if (marla && news < 1) {
        q.yaw = -0.5 * dir * w; // what is going on back there
        q.wide = 0.3 * w * (1 - news);
      } else q.yaw = 0.78 * dir;
      q.earL = q.earR = w * 0.6;
      q.tail = 2.6;
      q.curl = -0.2;
      q.wave = 0.7;
      q.sx = 1 + w * 0.05;
      q.sy = 1 - w * 0.05;
      // a little dust, and then a lot of it, and when she is gone most of all
      const off = resident.until - t < 0.05,
        n = off ? 99 : Math.floor(t / 0.075);
      if (fast && n !== resident.pulls) {
        resident.pulls = n;
        const k = clamp01((t - 0.4) / 0.6);
        world.fx.puff(resident.x - dir * (36 + k * 14) * size, resident.y, size * (0.65 + k * 0.75), dir);
        if (off)
          for (const d of [8, 34]) world.fx.puff(resident.x - dir * d * size, resident.y - 4 * size, size * 1.3, dir);
      }
      break;
    }
    case "cupped": {
      // got it, under both paws, flat on the ground. let us have a little look
      const look = ease((t - 0.45) / 0.25) * (1 - ease((t - 1.35) / 0.15)),
        open = ease((t - 1.75) / 0.14),
        press = 1 - ease(t / 0.16);
      q.hipY -= 3 + press * 3;
      q.fnX = 35 - open * 12;
      q.fnY = -look * 13 - open * 15;
      q.ffX = 40 + open * 3;
      q.ffY = -look * 2;
      q.wrist = 0.5;
      q.chestX += 3;
      q.headX += 5 + look * 2 - open * 9;
      q.headY += 4 + look * 7 - open * 14;
      q.pitch = mix(-0.42 - look * 0.12, 0.3, open);
      q.roll = look * 0.22 * dir;
      q.yaw = mix(0.6, 0.35, open) * dir;
      q.gazeX = 0.5 * dir;
      q.gazeY = open > 0.5 ? 1 : -1;
      q.open = 1;
      q.awe = look * 0.6 + open * 0.8;
      q.hipX += sin(t * 20) * 1.5 * (1 - open);
      q.wave = 0.5;
      break;
    }
    case "chomp": {
      // it is in there. it is not happy. left, right, left. GULP
      const beat = min(6, Math.floor(t / 0.27)),
        side = [1, -1, 0.8, -1, 0.2, 1, 0][beat],
        rattle = t < 1.75,
        g = ease((t - 1.95) / 0.42);
      if (beat !== resident.pulls && rattle) {
        resident.pulls = beat;
        world.fx.bzz(resident.x + (side < 0 ? -1 : 1) * 64 * size, resident.y - 70 * size, size * 0.8, "bz"); // beside her face, not on it
      }
      if (t > 1.95 && resident.pulls < 50) {
        resident.pulls = 50;
        resident.squashV = -5;
        world.fx.bzz(resident.x + dir * 34 * size, resident.y - 82 * size, size, "gulp");
      }
      q.cheek = rattle ? 1 : 0;
      q.side = side;
      q.lump = t > 1.95 && t < 2.45 ? 1 : 0;
      q.down = g;
      q.open = 1;
      q.pupil = 0.5;
      q.wide = rattle ? 0.3 : 0;
      if (rattle) {
        q.fan = -0.8;
        q.headX += side * dir * 5 + sin(t * 90) * 0.8;
        q.roll = side * 0.16;
        q.gazeX = side;
        q.gazeY = -0.5;
        q[side > 0 ? "swR" : "swL"] = 0.8;
      } else if (t < 2.45) {
        q.pitch = 0.4 - g * 0.7;
        q.headY += -6 + g * 10;
        q.open = 0;
        q.happy = 0;
        q.earL = q.earR = 0.4;
      } else {
        q.happy = 1;
        q.open = 0;
        if (t < 3 && resident.lips < -0.5) resident.lips = 0.7;
        q.roll = -0.07 * dir;
      }
      break; // delicious
    }
    case "buzzed": {
      // ...hello? somebody is ringing
      const on = ringing(t);
      q.hum = on ? 1 : 0;
      q.lump = 0;
      q.open = 1;
      if (on) {
        q.hipX += sin(t * 131) * 1.6;
        q.chestX += sin(t * 117) * 1.4;
        q.headX += sin(t * 103) * 1.5;
        q.chestY += sin(t * 97);
        q.headY += 3 + sin(t * 121) * 1.2;
        q.pitch = 0.45;
        q.gazeY = -1;
        q.pupil = 0.4;
        q.wide = 0.45;
        q.tail += sin(t * 60) * 0.1;
        q.fnX += sin(t * 88) * 1.2;
        q.ffX -= sin(t * 79) * 1.2;
      } else {
        q.pitch = 0;
        q.gazeX = t < 1.5 ? 0 : sign(sin(t * 4)) * 0.9;
        q.gazeY = 0;
        q.pupil = 0.85;
        q.swR = 0.5;
      }
      break; // that was not me
    }
    case "spin": {
      // something moved back there. she looks. she snaps at it. it is always just ahead of her. and then the world goes round without her
      const go = 0.52,
        end = resident.until - 0.46,
        laps = max(2, Math.round((end - go) * 1.6)) * PI * 2,
        u = clamp((t - go) / (end - go), 0, 1),
        w = t - end,
        sees = ease((t - 0.06) / 0.1),
        jump = ease((t - go + 0.16) / 0.14),
        v0 = (laps * 1.7) / (end - go),
        over = w > 0 ? (v0 / 8.5) * sin(w * 8.5) * Math.exp(-w * 6) : 0;
      const turned = laps * u ** 1.7 + over,
        n = Math.floor(turned / PI),
        k = turned * 2.5,
        bend = jump * (1 - ease(w / 0.32)),
        runs = jump * (1 - ease(w / 0.2)),
        loose = ease(w / 0.2); // faster and faster, too far, and back again
      resident.phi = dir > 0 ? 0 : PI;
      resident.cat.whirl = bend > 0.01 ? { bend, phi: turned } : undefined;
      const sway = (o: number) => loose * sin(t * 11 + o);
      q.hipY = mix(-31, -29, jump) + loose * 4;
      q.hipX += sway(0) * 3;
      q.chestX = 14 - jump + sway(1) * 3.5;
      q.chestY = -29 + jump * 2 + loose * 2;
      q.headX = mix(24, 30, jump) + sway(1.8) * 5;
      q.headY = mix(-54, -40, jump) + sin(k) * 2 * runs - loose * 6;
      patterSteps(q, k, 9 * runs, 8 * runs);
      q.fnX += 4 + loose * 8;
      q.ffX += loose * 5;
      q.hnX -= loose * 5;
      q.tail = mix(2.3, 2.9, loose);
      q.curl = 0.5;
      q.hook = 3.6;
      q.wave = 0.2;
      q.twitch = 1.3 * (1 - jump);
      q.yaw = mix(mix(0.3, -0.95, sees), 0.5, loose) * dir;
      q.pitch = mix(-0.3 * sees, -0.1, jump);
      q.gazeX = -0.8 * dir * (1 - jump);
      q.gazeY = -0.5;
      q.pupil = mix(1, 0.4, loose);
      q.open = 1;
      q.lock = 0.35 * (1 - loose);
      q.roll = sway(2) * 0.22;
      q.jaw = max(0, 1 - abs(t - go + 0.02) / 0.1) + max(0, sin(k * 0.8 + 1) - 0.6) * 1.6 * runs; // snap
      if (n !== resident.pulls && u > 0) {
        resident.pulls = n;
        if (n % 2 || w > 0) world.fx.puff(resident.x, resident.y, size * 0.7);
      }
      if (w > 0 && resident.dizzy < 1) {
        resident.glide = dir * 190 * size;
        resident.squashV -= 4;
        resident.dizzy = 2.6;
        world.fx.daze(resident.x, resident.y - 92 * size, size);
      }
      break;
    }
    case "circle": {
      // round once, round twice, and then it is the right place. nobody knows why it was not before
      const k = goRound(resident, t, 0.72, 0.8) * 3;
      q.hipY = -29;
      q.chestY = -30;
      q.headX = 28;
      q.headY = -42;
      q.pitch = -0.36;
      q.yaw = 0.72 * dir;
      q.gazeY = -0.8;
      q.open = 0.8;
      patterSteps(q, k, 5, 5);
      q.tail = 2.7;
      break;
    }
    case "laser": {
      // very still. then she sinks back on her haunches and something in there winds up, and it goes off
      // and pushes her backwards with all four feet dug in
      const z = world.zap,
        k = z?.c === resident ? z.glare : 0,
        firing = !!z?.firing && z.c === resident,
        on = firing ? z.power : 0,
        wind = firing ? 0 : ease((t - 0.2) / 0.5);
      q.glare = k;
      q.open = 1;
      q.lock = 0.3 + 0.3 * wind;
      q.earL = q.earR = 0.35 + 0.6 * max(wind, on);
      q.puff = 0.5 * wind + on;
      q.yaw = 0.62 * dir;
      q.pitch = clamp((resident.y - 64 * size - (resident.watch?.y ?? resident.y)) / size / 420, -0.42, 0.4) - 0.12 * wind;
      q.hipX -= 7 * wind + 4 * on;
      q.hipY += 7 * wind + 3 * on;
      q.chestX -= 8 * wind - 2 * on;
      q.chestY += 5 * wind + 6 * on;
      q.headX -= 9 * wind - 4 * on;
      q.headY += 7 * wind + 5 * on;
      q.fnX += 6 + 5 * on;
      q.ffX += 3 + 7 * on;
      q.hnX -= 6 + 3 * on;
      q.hfX -= 3 * on;
      q.tail = mix(1.6, 2.2, wind) + 0.3 * on;
      q.curl = 0.15;
      q.hook = 1;
      q.wave = 0.05 + 0.5 * on;
      q.jaw = 0.12 * wind + 0.3 * on;
      const shiver = sin(t * 71) * (wind * wind * 0.9 + on * 1.3);
      q.hipX += shiver;
      q.headX += sin(t * 63) * on;
      break;
    }
    case "rear": {
      // left, right, left. from the shoulder, with the hips behind it. the star always comes back
      const at = awaitPunch(resident, 0.2, 0.3, 1.7),
        up = ease(t / 0.35),
        jab = (mine: boolean) => (v: number) =>
          (Math.floor(resident.pulls) % 2 === 1) === mine ? stroke(v, at, 0.07, 0.26) : 0,
        a = jab(true)(t),
        b = jab(false)(t),
        lean = a - b;
      const tx = resident.aim.x - 5,
        ty = resident.aim.y + 9,
        hy = mix(-40, -60, up) + sin(t * 9) * 1.5,
        c = strike(resident, q, true, 21, hy, tx, ty, jab(true), 6);
      strike(resident, q, false, 27, hy + 5 - sin(t * 9) * 3, tx + 3, ty + 2, jab(false), 6);
      q.wrist = mix(0.5, c + 0.2, clamp(max(a, b), 0, 1));
      q.hipX -= lean * 1.8;
      q.headX += lean * 2.2;
      q.roll = lean * 0.07;
      q.hnX -= lean;
      q.lock = 0.4;
      q.wave = 0.5;
      q.yaw = 0.6 * dir;
      q.gazeX = 0.4 * dir;
      q.gazeY = 0.9;
      break;
    }
    case "dab": {
      // the same star, on a slow day. one paw. tap. ... tap
      const at = awaitPunch(resident, 0.3, 0.45, 1.3),
        up = ease(t / 0.6) * (1 - ease((t - resident.until + 0.5) / 0.5)),
        tap = (v: number) => stroke(v, at, 0.12, 0.42) * up;
      q.chestY -= 5 * up;
      q.headY -= 3 * up;
      q.headX -= 4 * up;
      const a = strike(
        resident,
        q,
        true,
        mix(8, 25, up),
        -36 * up,
        resident.aim.x - 2,
        resident.aim.y + 11,
        tap,
        5,
      );
      q.wrist = mix(0.4, mix(1, a + 0.2, clamp(tap(t), 0, 1)), up);
      q.pitch = 0.3 * up;
      q.yaw = 0.5 * dir;
      q.gazeX = 0.4 * dir;
      q.gazeY = up;
      q.open = 0.72;
      q.pupil = 0.8;
      q.wave = 0.2;
      break;
    }
    case "hero": {
      // Manuka knew it. Marla is as surprised as everybody else
      const up = ease((t - (marla ? 0.95 : 0.42)) / 0.36),
        luck = marla ? ease((t - 0.2) / 0.1) * (1 - up) : 0;
      q.headY += (1 - up) * 13;
      q.headX -= (1 - up) * 2;
      q.pitch = -0.4 + up * 0.55;
      q.yaw = (0.6 - up * 0.45) * dir;
      if (!marla) q.wink = ease((t - 0.78) / 0.12) * 0.64;
      else if (luck) {
        q.pitch += luck * 0.42;
        q.yaw = mix(q.yaw, 0.35 * sin(t * 9) * dir, luck);
        Object.assign(q, faceOf("startled", true), { wide: 0.3, lid: 0 });
      } else if (t > 1) q.tongue = 0.45;
      // and then all of her stands up out of it, chest first, as tall as she goes
      q.hipX = mix(q.hipX, -19, up);
      q.hipY = mix(q.hipY + 3, -34, up);
      q.chestX = mix(q.chestX, 15, up);
      q.chestY = mix(q.chestY, -39, up);
      q.headX = mix(q.headX, 24, up);
      q.headY = mix(q.headY, -68, up);
      q.fnX = mix(q.fnX, 14, up);
      q.ffX = mix(q.ffX, 22, up);
      q.hnX = mix(q.hnX, -24, up);
      q.hfX = mix(q.hfX, -13, up);
      q.hnY -= sin(up * PI) * 6;
      q.ffY -= sin(up * PI) * 4;
      q.tail = mix(2.75, 1.75, up);
      q.curl = 0.75;
      q.hook = 3.4;
      q.wave = 0.2;
      break;
    } // head down. wait for it. head up.
    case "swing":
      q.yaw = 0.5 * dir;
      q.gazeX = 0.3 * dir;
      break;
    case "peer": {
      const n = resident.turn(t, marla ? 1.25 : 0.95),
        to =
          [0.6, 1, 0, 0.45, 0.8, 0.2][
            (n * (resident.luck < 0.5 ? 1 : 5) + Math.floor(resident.luck * 12)) % 6
          ] +
          (resident.dice(n + 40) - 0.5) * 0.2;
      q.headX += to * 10 - 5;
      q.headY += abs(to - 0.5) * 3;
      q.yaw = (0.12 + to * 0.62) * dir;
      q.pitch = -0.52;
      q.gazeX = (to - 0.5) * dir;
      q.gazeY = -0.8;
      q.roll = (t > 1.5 ? 0.17 * ease((t - 1.5) / 0.4) : 0) * dir;
      q.wave = 0.26;
      // there. no, there. a paw down after it. one dab. two. and what does that smell of
      const s = t < 1.3 ? -1 : (t - 1.3) % 3.4,
        out = ease(s / 0.22) * (1 - ease((s - 1.3) / 0.3)),
        dabs = (v: number) => {
          const u = v - t + s;
          return (stroke(u, 0.5, 0.09, 0.2) + stroke(u, 0.95, 0.07, 0.24)) * (s < 0 ? 0 : 1);
        },
        sniffs = s > 1.5 && s < 2.6 ? sin(t * 23) * 0.5 + 0.5 : 0;
      if (out) {
        q.chestX += out * 2;
        q.headX -= out * 5;
        q.headY -= out * 9;
        strike(resident, q, true, mix(q.fnX, 34, out), -15 * out, 45, 4, dabs, 5);
        q.wrist = mix(0, 0.9 - clamp01(dabs(t)) * 0.7, out);
        q.yaw = mix(q.yaw, 0.66 * dir, out);
        q.gazeX = mix(q.gazeX, 0.7 * dir, out);
        q.lock = 0.5 * out;
      }
      q.nose = sniffs;
      q.headY += sniffs * 1.5;
      break;
    }
    case "flop":
    case "nap": {
      // down on one elbow, over the shoulder, and then there is a lot of cat on the floor
      const nap = resident.act === "nap",
        from = 1.5 + resident.dice(1) * 0.9,
        w = nap
          ? 0
          : ease((t - from) / 0.5) *
            (1 - ease((t - from - (marla ? 2.4 : 1.4) - resident.dice(2) * 1.1) / 0.7)), // Marla forgets to roll back
        k = sin((t - from) * (3.1 + resident.dice(3))) * w,
        slow = sin(t * 1.3) * (nap ? 0.5 : 1);
      // round onto her back, paws in the air and curled up, a wriggle, and over onto her side again
      q.lie += w * 0.46 + k * 0.07;
      q.twist += k * 0.12;
      q.hipX += k * 1.5;
      q.chestX -= k * 1.5;
      q.headX += k * 2;
      q.roll += (w * 0.3 - k * 0.16) * dir;
      q.fnX = mix(q.fnX + slow * 0.8, 3 + k * 2.5, w);
      q.fnY = mix(q.fnY, 4 + k * 2, w);
      q.ffX = mix(q.ffX - slow, 10 + k * 2.5, w);
      q.ffY = mix(q.ffY, 1 - k * 3, w);
      q.wrist = mix(q.wrist, 1.5, w);
      q.hnX = mix(q.hnX + slow * 0.8, -28 - k * 2, w);
      q.hnY = mix(q.hnY, 4 - k * 2.5, w);
      q.hfX = mix(q.hfX, -15 + k * 2, w);
      q.hfY = mix(q.hfY, 1 + k * 2.5, w);
      q.wave = 0.3;
      if (nap) {
        q.happy = q.open = 0;
        dreaming(resident, q);
      } else if (t > 4.7 && t < 6.6) {
        q.open = 1;
        q.happy = 0;
        q.pupil = 1;
        q.tongue = 0.45;
      }
      break;
    }
    case "sleep":
      dreaming(resident, q);
      break;
    case "emerge": {
      // who is there. nobody. nnngh. one leg over the edge, then the other one
      const deep = resident.sink * 108,
        pull = track(t, 1.1, 0, 1.3, 1, 1.62, 1, 1.86, 0),
        over = track(t, 1.3, 0, 1.5, 1, 1.9, 1, 2.1, 0),
        leg = ease((t - 1.44) / 0.12),
        leg2 = ease((t - 1.72) / 0.12),
        home = ease((t - 1.84) / 0.12),
        shake = sin(t * 44) * pull * (t > 1.46 ? 0.9 : 0);
      q.open = pull > 0.5 ? 0 : 1;
      q.happy = 1 - q.open;
      q.pupil = 1;
      q.yaw = t < 1.1 ? sin(clamp((t - 0.4) / 0.7, 0, 1) * PI * 2) * 0.5 : 0;
      q.gazeX = q.yaw * 1.6;
      q.earL = q.earR = -0.08 + pull * 0.5;
      q.roll = (track(t, 0.4, 0, 0.6, 0.1, 0.9, -0.1, 1.1, 0) + (leg - leg2) * 0.14) * dir;
      q.fnX = mix(-19, -7, home);
      q.ffX = mix(19, 7, home);
      q.fnY = q.ffY = -max(0, deep - 9); // over the edge, where the two paws holding on to it are drawn
      if (deep > 9) resident.cat.pose.fnY = resident.cat.pose.ffY = q.fnY; // and they do not come after her
      q.bow = over;
      q.hipY += over * 4;
      q.hipX = shake - (leg - leg2) * 4;
      q.chestY += over * 9;
      q.chestX = shake * 0.7;
      q.headY += over * 15 + shake * 0.5;
      q.headX = shake;
      q.over = deep > 2 && t > 1.3 ? 0.6 : 0;
      q.hnX = mix(-14, mix(-27, -15.5, home), leg);
      q.hnY = mix(8, -deep, leg) - sin(leg * PI) * 9;
      q.hfX = mix(14, mix(27, 15.5, home), leg2);
      q.hfY = mix(8, -deep, leg2) - sin(leg2 * PI) * 9;
      if (t > 1.9) q.hnY = q.hfY = 0;
      q.tail = 2.4;
      break;
    }
    case "peek": {
      // one eye. gone. both eyes. oh, it is you
      const how = Math.floor(resident.variant * 4),
        one = ease((t - 0.4) / 0.35) * (1 - ease((t - 1.45) / 0.22)),
        all = ease((t - 2) / (how === 3 ? 0.09 : 0.24)),
        o = one * 27 + all * 43;
      if (how === 1) {
        q.hipY += 4;
        q.chestY += 14;
        q.headY += 24 + sin(t * 2) * 1.2;
      } else if (how === 2) {
        q.chestY -= 13 * one + 5 * all;
        q.headY -= 22 * one - all * 2;
      } // from the side, from right down by the roots, from far too high up, or BOO
      q.headX = o - 12 * (1 - min(1, o / 20));
      q.headY += o * 0.16;
      q.roll = (o / 43) * (how === 1 ? 0.16 : how === 2 ? 0.5 : 0.36) * dir;
      q.yaw = (one * 0.35 - all * 0.12) * dir;
      q.gazeX = (one * (t > 1 ? -0.5 : 0.8) - all * 0.2) * dir;
      q.gazeY = 0;
      q.open = 1;
      q.pupil = t > 2.6 ? 0.8 : 1;
      q.awe = how === 3 ? all * 0.7 : 0;
      q.jaw = how === 3 && t > 2 && t < 2.5 ? 0.6 : 0;
      break;
    }
    case "duck":
      q.open = 1;
      break;
    case "groom": {
      // a paw, then the face with it. or the chest. or that one spot on her side
      const long = marla ? 6.1 : 4.6,
        turn = Math.floor(t / long),
        u = t % long,
        kind = turn ? resident.dice(turn) : resident.variant,
        // Marla forgets what she was doing, every time, with her tongue out. Manuka looks who is watching
        at = marla ? 2.55 : 3.5,
        gone = marla ? 1.5 : 0.85,
        stop =
          marla || resident.dice(turn + 9) < 0.5
            ? ease((u - at) / 0.15) * (1 - ease((u - at - gone) / 0.2))
            : 0,
        busy = marla ? min(u, at) + max(0, u - at - gone) : u, // her paw stays where it was
        k = sin(busy * (marla ? 6.2 : 8.4)) * (1 - stop),
        l = max(0, k),
        { out, up: lifts } = lick(busy * (marla ? 0.95 : 1.25));
      q.tongue = kind < 0.5 ? (l > 0.1 ? 0.5 + l * 0.6 : 0) : out * 1.15 * (1 - stop);
      q.happy = q.open = 0;
      if (kind < 0.5) {
        // a few licks, and then round behind her ear and down over her eye to her nose, further back every time
        const s = busy % 3.9,
          c = (s - 1.75) / 0.62,
          n = min(2, max(0, Math.floor(c))),
          go = c - n,
          wipe = ease(c / 0.3) * (1 - ease((s - 3.61) / 0.25)),
          up = c <= 0 ? 0 : ease(go / 0.36) * (1 - ease((go - 0.36) / 0.64) ** 1.2),
          far = 0.62 + n * 0.19;
        q.rub = ease((t - 0.15) / 0.35) * (1 - ease((t - resident.until + 0.3) / 0.3));
        q.rubX = mix(7, 20 + up * 42 * far, wipe);
        q.rubY = mix(-66 + l * 9, -24 + up * 84 * far, wipe);
        q.pitch = -0.12 + k * 0.1 * (1 - wipe) - wipe * (0.24 - up * 0.2);
        q.headX += wipe * (1.5 - up * 2);
        q.headY += l * 2 * (1 - wipe) + wipe * (4 - up * 3);
        q.roll = (0.06 - wipe * (0.3 - up * 0.12)) * dir;
        q.yaw = (0.42 - wipe * 0.12) * dir;
        if (wipe > 0.3) q.tongue = 0;
        const ear = clamp01((q.rubY - 8) / 30) * wipe;
        if (dir > 0) q.earL = ear * 0.75;
        else q.earR = ear * 0.75;
      } else if (kind < 0.75) {
        // facing you, chin on her chest, and long licks up her bib
        Object.assign(q, poses.front, { fnY: 0, wrist: 0 });
        q.hipX = q.chestX = 0;
        q.chestY += 3;
        q.headX = 1.5 * dir;
        q.headY = -51 - lifts * 7;
        q.pitch = -0.5 + lifts * 0.3;
        q.yaw = 0.1 * dir;
        q.roll = (0.05 - lifts * 0.08) * dir;
      } else {
        q.fnX = 8;
        q.fnY = 0;
        q.wrist = 0;
        q.chestX -= 2.5;
        // out over her shoulder and down her side, and every lick goes back up it
        q.aside = 14 - stop * 8;
        q.headX = -1 + lifts * 4;
        q.headY = -45 - lifts * 6;
        q.pitch = -0.34 + lifts * 0.2;
        q.yaw = (-0.86 + lifts * 0.08) * dir;
        q.roll = (-0.1 + lifts * 0.08) * dir;
        q.hfX += 6;
      }
      if (stop) {
        q.open = stop > 0.5 ? 1 : 0;
        q.tongue = marla ? 0.45 : 0;
        q.headY -= stop * (marla ? 4 : 7);
        q.pitch = mix(q.pitch, marla ? 0.16 : 0.04, stop);
        q.yaw = mix(q.yaw, marla ? 0.2 * dir : (resident.dice(turn + 5) - 0.3) * dir, stop);
        q.roll = mix(q.roll, marla ? 0.2 * dir : 0, stop);
        if (marla) {
          q.gazeX = 0.5 * dir;
          q.gazeY = 0.7;
        } else q.sly = 0.4 * stop;
      }
      break;
    }
    case "wash": {
      // long strokes up the back of her sister's head, the whole head going with them
      const o = resident.other,
        { out, up } = lick(t * 0.95),
        near = ease((t - 0.2) / 0.5) * (1 - ease((t - resident.until + 0.6) / 0.5)),
        hx = ((o.x + o.cat.facing * o.cat.pose.headX * o.size - resident.x) * dir) / size,
        hy = (o.y - resident.y) / size + (o.cat.pose.headY * o.size) / size;
      if (hx > 20 && hx < 90) {
        // her whole front comes along, not only her neck
        q.headX = mix(q.headX, hx - 27 + up * 3, near);
        q.headY = mix(q.headY, hy - 26 - up * 8, near);
        q.chestX += near * clamp(hx - 40, 0, 24);
        q.chestY -= near * 5;
        q.hipX += near * clamp(hx - 44, 0, 14);
        q.fnX += near * clamp(hx - 40, 0, 12);
        q.ffX += near * clamp(hx - 40, 0, 12);
      }
      q.yaw = 0.72 * dir;
      q.pitch = near * (-0.4 + up * 0.3);
      q.roll = near * 0.12 * dir;
      q.open = 1 - near;
      q.tongue = near > 0.9 ? out * 1.1 : 0;
      break;
    }
    case "knead": {
      // one, and two, and press. the letter feels it
      const w = t * (marla ? 0.95 : 1.3), // both of them mean it. one of them is in a hurry
        n = Math.floor(w * 2 - 0.8) + 1,
        near = n % 2 === 1,
        paw = (v: number) => {
          const c = v % 1;
          return {
            lift: c < 0.42 ? sin((c / 0.42) ** 0.8 * PI) : 0,
            out: ease(c / 0.4) * (1 - ease((c - 0.45) / 0.55)),
            press: ease((c - 0.36) / 0.16) * (1 - ease((c - 0.6) / 0.4)),
          };
        },
        a = paw(w),
        b = paw(w + 0.5),
        late = paw(w - 0.07 + 1),
        lag = paw(w + 0.43);
      q.fnX = 14 + a.out * 8;
      q.fnY = -a.lift * 14;
      q.ffX = 22 + b.out * 8;
      q.ffY = -b.lift * 14;
      q.wrist = 1.2;
      q.chestX += (a.press + b.press) * 2.5 - 1;
      q.chestY += (a.press + b.press) * 3 - 1.5;
      // her shoulders rock from one side to the other, and her back end treads along with them
      q.hipX -= (a.lift + b.lift) * 1.2;
      q.hipY += (a.lift + b.lift) * 0.8 + (a.press - b.press) * 1.4;
      q.hnY = -max(0, b.press - a.press) * 2.5;
      q.hfY = -max(0, a.press - b.press) * 2.5;
      q.headX += (late.press - lag.press) * 3 + 1;
      q.headY += (late.press + lag.press) * 4 - 1;
      q.roll = (late.press - lag.press) * 0.17 * dir;
      q.wave = 0.35;
      if (n !== resident.pulls) {
        resident.pulls = n;
        dough(world, resident, resident.x + (near ? 21 : 29) * dir * size, near ? 1 : -1);
      }
      break;
    }
    case "stretch": {
      // biiiiiiig. she gets longer, not larger
      const k = ease(t / 0.9) * (1 - ease((t - resident.until + 0.5) / 0.5)),
        shake = k > 0.95 ? sin(t * 44) * 0.5 : 0;
      const more = ease((t - 1.1) / 0.6) * k;
      q.hipX = mix(-20, -31, k) - more * 3;
      q.hipY = mix(-33, -45, k) - more * 2;
      q.chestX = mix(16, 25, k) + more * 3;
      q.chestY = mix(-34, -12, k);
      q.fnX = mix(14, 60 + shake, k) + more * 5;
      q.ffX = mix(22, 69 - shake, k) + more * 5;
      q.chestR += more;
      q.wave = 0.5;
      q.hnX = mix(-22, -34, k);
      q.hfX = mix(-14, -25, k);
      q.headX = mix(28, 40, k) + more * 3;
      q.headY = mix(-56, -25, k);
      q.pitch = 0.1 + k * 0.3;
      q.jaw = t > 1.3 && t < 2.6 ? sin(((t - 1.3) / 1.3) * PI) * 1.3 : 0;
      q.tail = mix(2.4, 1.75, k);
      q.curl = 0.5;
      q.hook = 3.5;
      break;
    }
    case "reach": {
      const k = sin(clamp(t / resident.until, 0, 1) * PI) ** 0.5,
        shake = k > 0.9 ? sin(t * 42) * 1.1 : 0;
      q.hnX = -22 - k * 42;
      q.hnY = -k * 17 + shake;
      q.hipX += k * 5;
      q.hipY -= k * 2;
      q.chestX += k * 7;
      q.chestY -= k * 3;
      q.headX += k * 8;
      q.headY -= k * 6;
      q.fnX += k * 7;
      q.ffX += k * 7;
      q.pitch = 0.1 + k * 0.35;
      q.tail = mix(2.5, 3.0, k);
      break;
    }
    case "scratch":
    case "claw": {
      // all the way up, and then the whole cat hangs off it and pulls. Every pull leaves a mark.
      const k = sin(t * 6.4),
        up = resident.act === "scratch",
        w = t * (marla ? 0.84 : 1.12),
        n = Math.floor((w - 0.32) * 2),
        paw = (v: number) => {
          const c = v % 1;
          return {
            off: c < 0.3 ? sin((c / 0.3) * PI) : 0,
            down: c < 0.3 ? 1 - ease(c / 0.3) : ((c - 0.3) / 0.7) ** 1.5,
          };
        },
        a = paw(w),
        b = paw(w + 0.5),
        hang = a.down + b.down - 1;
      // to one of them it is work. the other one is in heaven
      q.happy = marla ? 1 : 0;
      q.open = marla ? 0 : 0.85;
      q.tongue = marla ? 0.35 : 0;
      q.earL = q.earR = marla ? 0.1 : 0.55;
      q.wave = 0.5;
      const long = ease(t / 0.5);
      if (up) {
        q.hipX = -13 - long * 2;
        // up on her toes, and then all of her weight goes into it
        q.hipY = -26 + hang * 10;
        q.hipX -= hang * 5;
        q.chestX = 15 + (a.down - b.down) * 1.5;
        q.chestY = mix(-51, -63, long) + hang * 13;
        q.headX = 9 + (a.off - b.off) * 1.5;
        q.headY = mix(-79, -91, long) + hang * 13;
        q.arch = max(0, hang) * 10;
        q.fnX -= a.off * 9;
        q.ffX -= b.off * 9;
        q.fnY = -107 + a.down * 36;
        q.ffY = -107 + b.down * 36;
        q.roll = (b.off - a.off) * 0.07 * dir;
        q.wrist = -1.1;
        q.hnX = -22;
        q.hfX = -11;
        q.pitch = 0.22;
      } else {
        q.hipY -= 3;
        q.fnX = 52 - a.down * 20;
        q.ffX = 57 - b.down * 20;
        q.fnY = -a.off * 6;
        q.ffY = -b.off * 6;
        q.hipX -= hang * 2;
        q.headX += k * 1.5;
        q.yaw = 0.6 * dir;
      }
      if (n === resident.pulls || t < 0.5 || resident.mode !== "ground") break;
      resident.pulls = n;
      if (!up) {
        const out = dir * (44 + (n % 3) * 4) * size,
          { perch, along } = resident,
          drop = perch ? dip(perch, along + out) - dip(perch, along) : 0;
        clawMarks(world, resident.x + out, resident.y + drop + 7 * size, dir * 0.1 + PI / 2, size * 0.62);
      }
      else if (resident.post)
        clawMarks(
          world,
          clamp(
            resident.x + dir * 56 * size,
            resident.post.left + 13 * size,
            resident.post.right - 13 * size,
          ),
          resident.y - (74 + (n % 3) * 7) * size,
          PI / 2,
          size * 0.9,
        );
      break;
    }
    case "shunt": {
      // knock. look at Marla. knock. look at Marla. and the last one is not even a knock, Marla
      const z = world.shunt;
      if (z?.c !== resident) break;
      const { look, last } = z.beat(t),
        hit = (v: number) => {
          const b = z.beat(max(0, v));
          return b.last ? ease(b.u / 0.35) : stroke(b.u, 0.3, 0.2, 0.4);
        },
        m = resident.other,
        at = m.visible ? sign(m.x - resident.x) : 0,
        paw = ((world.toy.x - resident.x) * dir) / size - 11;
      strike(resident, q, true, 17, -19, paw, -9, hit, last ? 3 : 8);
      q.wrist = mix(0.9, last ? 0.45 : 0.1, clamp(hit(t), 0, 1));
      q.yaw = mix(0.7 * dir, at * 0.75, look);
      q.gazeX = mix(0.6 * dir, at, look);
      q.gazeY = mix(-0.6, 0, look);
      q.pitch = mix(-0.28, 0.04, look);
      q.wink = look * 0.62;
      q.wave = 0.45;
      break;
    }
    case "wiggle": {
      const back = ease((t - resident.until + 0.17) / 0.13),
        k = sin(t * (marla ? 12 : 18)) * (1 - back) * (marla ? 1.35 : 1),
        slow = ease(t / 0.3);
      q.hipX += k * 2.8 - slow * 2 - back * 5;
      q.hipY += -5 * slow - abs(k) * 1.6 + back * 8;
      q.chestX -= slow * 2 + back * 4;
      q.headX -= slow * 2 + back * 4;
      q.headY += back * 2;
      q.hnX += k * 1.6;
      q.hfX -= k * 1.6;
      q.hnY = -max(0, k) * 2.4;
      q.hfY = -max(0, -k) * 2.4;
      q.chestY += 2 * slow;
      q.headY += 6 * slow;
      q.headX += 2;
      q.yaw = 0.8 * dir;
      q.pupil = mix(0.8, 1.06, ease((t - 0.1) / 0.3));
      q.lock = slow * 0.8;
      q.pitch = -0.1;
      q.gazeX = 0.6 * dir;
      q.wave = 0.75;
      q.tail = 2.8;
      break;
    } // locked in. left, right, left, and then all of her weight goes back for a moment
    case "tail": {
      // a twitch. a look. a slap. it gets away twice, and then it does not
      const hits = [
          2.1 + resident.dice(1) * 0.35,
          3 + resident.dice(2) * 0.25,
          3.82 + resident.dice(3) * 0.12,
        ],
        last = t > 4.1,
        next = hits.find((h) => t < h + 0.25) ?? 9,
        hit = (v: number) => (last ? 0 : hits.reduce((sum, h) => sum + stroke(v, h, 0.1, 0.34), 0)),
        slap = clamp(hit(t), 0, 1),
        tip = last
          ? 0.1 + (t > 4.8 ? max(0, sin(t * 9)) * 0.4 : 0)
          : t < 0.7
            ? 0
            : ease((t - next + 0.75) / 0.3) * (1 - slap) * (t < next ? 1 : 1.3),
        sees = ease((t - 1) / 0.35);
      q.wrap = 1 - tip * 0.7; // out from round her feet, where it can be seen getting away
      q.flick = tip * (1.5 + sin(t * 9) * 0.3);
      q.yaw = mix(0.85, 0.6, sees) * dir;
      q[dir > 0 ? "swL" : "swR"] += ease((t - 0.72) / 0.1) * (1 - sees) * 0.7;
      q.pitch = -0.5 * sees;
      q.gazeX = sees * 0.6 * dir;
      q.gazeY = -0.9 * sees;
      q.lock = sees * (last ? 0 : 0.5);
      q.headX += sees * 5;
      q.headY += sees * 4 + (last ? 9 : slap * 2);
      const up = ease((t - 1.45) / 0.35),
        itch = sin(t * 11) * up;
      strike(
        resident,
        q,
        true,
        mix(8, 22, up) + itch * 1.2,
        -30 * up - sin(t * 5.5) * 2.5 * up,
        29,
        -11,
        hit,
        8,
      );
      q.wrist = last ? 0.1 : mix(1, 0.45, slap);
      q.chestY += slap * 3;
      if (last) {
        // both paws flat on it, all her weight on the two of them, and the end of it still going
        q.fnX = 27;
        q.ffX = 32;
        q.fnY = q.ffY = -11;
      }
      if (last) {
        q.happy = t > 4.5 ? 1 : 0;
        q.open = 1 - q.happy;
        q.chestX += 6;
        q.chestY += 5;
        q.headX += 3;
        q.hipX += 2;
      }
      break;
    }
    case "hug": {
      // he sits upright in her lap with a paw on either side of him and her cheek on his head. She
      // rocks him, rubs her cheek on him, squeezes, and washes him behind the fin, wherever that is
      const over = ease((t - resident.until + 0.5) / 0.42), // and she sets him down where he can see her
        up = ease((t - 0.25) / 0.4) * (1 - over),
        s = sin(t * 2.3 - 1.2) * up,
        squeeze = up * max(0, sin(t * 1.55 - 1.9)) ** 5,
        wash = track(t, 2.9, 0, 3.1, 1, 4.1, 1, 4.3, 0),
        rub = up * (1 - wash) * sin(t * 4.6) * 1.6,
        lick = wash * max(0, sin(t * 11)),
        x = 9 + s * 3.2;
      q.pX = mix(24, x, up);
      q.pY = mix(-10, -30 - squeeze * 1.5, up);
      q.pA = mix(-0.2, -1.3 + s * 0.12, up);
      q.fnX = mix(18, x - 5 + squeeze * 3, up);
      q.fnY = mix(-7, -22 - squeeze * 2, up);
      q.ffX = mix(26, x + 6 - squeeze * 3, up);
      q.ffY = mix(-7, -26 - squeeze * 2, up);
      q.pS = up * 0.25 + squeeze * 0.75;
      q.wrist = 0.2;
      q.hipX += s * 1.2;
      q.chestX += s * 3.2;
      q.chestY += squeeze * 2;
      q.headX = mix(6, -4 + s * 4.6 + squeeze * 3 + rub * 0.8, up);
      q.headY += mix(9, 3 + squeeze * 5 + rub - lick * 2, up);
      q.roll = (0.2 + s * 0.1 + squeeze * 0.08 + rub * 0.03) * dir;
      q.yaw = mix(0.3, 0.2, up) * dir;
      q.pitch = mix(-0.34, -0.06 - lick * 0.12, up);
      q.sy = 1 - squeeze * 0.035;
      q.wave = 0.5;
      q.fan = 0.3 + squeeze * 0.5;
      if (t < 0.6 || over > 0.3) {
        q.open = 1;
        q.happy = 0;
        q.gazeY = -1;
        q.awe = 0.35;
        q.pupil = 1.05;
        q.lid = 0;
      } // him
      q.tongue = lick * 0.7;
      if (t > 1 && resident.pulls !== 1) {
        resident.pulls = 1;
        resident.emote("heart");
      }
      break;
    }
    case "bow": {
      // come on. come ON. her front half is down and the other half cannot keep still
      const k = sin(t * 13);
      q.hipX += k * 2.2;
      q.hipY -= abs(k) * 2;
      q.headY -= 4 + abs(sin(t * 6.5)) * 3;
      q.yaw = 0.7 * dir;
      q.open = q.pupil = 1;
      q.wave = 0.9;
      break;
    }
    case "yawn": {
      // it comes slowly, it gets bigger than she thought, and at the top all of her trembles
      const k = ease(t / 0.9) * (0.82 + 0.18 * ease((t - 0.9) / 0.5)) * (1 - ease((t - resident.until + 0.55) / 0.4)),
        quake = sin(t * 52) * clamp01((k - 0.85) * 8);
      q.jaw = k * (marla ? 1.95 : 2.4) + quake * 0.05;
      q.headX += quake * 0.5;
      q.open = 1 - min(1, k * 1.6);
      q.happy = k > 0.5 ? 1 : 0;
      q.pitch = k * (marla ? 0.5 : 0.7);
      q.roll = marla ? k * 0.24 * dir : 0;
      q.headY -= k * 3;
      q.headX -= k * 3;
      q.chestY -= k * 3;
      q.earL = q.earR = k * 0.85;
      q.fnX += k * 4;
      if (t > resident.until - 0.35) q.tongue = 0.6;
      if (k > 0.9 && !marla && resident.pulls !== -3) {
        resident.pulls = -3;
        const o = resident.other,
          near = o.visible && (o.x - resident.x) * dir > 0 && abs(o.x - resident.x) < 170 * size;
        world.fx.bzz(resident.x + dir * (near ? 8 : 62) * size, resident.y - (near ? 112 : 74) * size, size, "mraaa");
      }
      break;
    } // all the way. everybody has to know how tired Manuka is
    case "hang": {
      // from behind: two paws on the edge, the rest of her kicking at nothing. one paw slips. a pull that is not enough. and then everything she has
      const c = t,
        t0 = 1.66;
      t = c < t0 ? c : t0 + (c - t0) * 0.62; // the last pull is the longest
      const slip = track(t, 0.62, 0, 0.72, 1, 0.98, 1, 1.1, 0),
        dy = track(
          t,
          0,
          6,
          0.25,
          -5,
          0.6,
          -2,
          0.76,
          13,
          1.1,
          8,
          1.36,
          -26,
          1.56,
          -13,
          1.66,
          -10,
          1.95,
          -55,
          2.1,
          -50,
          2.34,
          -78,
        ),
        busy = track(t, 0, 1, 1.5, 1, 1.9, 0.5, 2.1, 0),
        k = sin(t * 23) * busy,
        leg = ease((t - 1.76) / 0.16),
        leg2 = ease((t - 2.1) / 0.16),
        home = ease((t - 2.24) / 0.14),
        swing = slip * 9 + sin(t * 5) * 2 * busy;
      q.hipY += dy - abs(k) * 2;
      q.chestY += dy;
      q.headY += dy * 0.94 + slip * 3;
      q.hipX += k * 3.4 - swing + (leg - leg2) * 5;
      q.chestX -= swing * 0.6;
      q.headX -= swing * 0.4;
      q.roll = (k * 0.04 - slip * 0.16 - (leg - leg2) * 0.12) * dir;
      q.hnX += -swing * 1.5 + k * 3;
      q.hfX += -swing * 1.5 + k * 3;
      q.hnY += dy + k * 13;
      q.hfY += dy - k * 13;
      q.hnX = mix(q.hnX, -14, leg2);
      q.hnY = mix(q.hnY, 0, leg2) - sin(leg2 * PI) * 8;
      q.hfX = mix(q.hfX, mix(36, 14, home), leg);
      q.hfY = mix(q.hfY, 0, leg) - sin(leg * PI) * 8;
      q.ffX += -slip * 5;
      const tight = ease((t - 1.68) / 0.22),
        hard = sin(t * 46) * ease((t - 1.9) / 0.08) * (1 - home);
      q.hipX += hard * 1.6;
      q.headX += hard;
      q.headY += abs(hard) * 1.5;
      q.fnY = -9 * tight * (1 - home);
      q.ffY = mix(slip * (24 + sin(t * 30) * 4), -9, tight) * (1 - home);
      q.fnX = mix(mix(q.fnX, -20, tight), -8, home);
      q.ffX = mix(mix(q.ffX, 15, tight), 8, home);
      q.earL = q.earR = slip * 0.7 + (dy < -8 ? 0.25 : 0);
      q.bow = clamp(-dy / 50, 0, 1.4) * (1 - home);
      q.wave = 0.9;
      q.tail = track(t, 1.95, 4.95, 2.08, 2.9);
      q.over = dy < -66 ? 0 : 1;
      if (slip > 0.5 && resident.pulls !== 9) {
        resident.pulls = 9;
        world.fx.puff(resident.x + 30 * dir * size, resident.y + 14 * size, size * 0.5);
      }
      break;
    }
    case "phew": {
      // that was nothing. she does this all the time
      const wipe = ease((t - 0.5) / 0.25) * (1 - ease((t - 1.5) / 0.3)),
        k = ease((t - 0.7) / 0.6),
        b = sin(t * 9) * (1 - ease((t - 0.8) / 0.8));
      q.chestY += b * 1.6;
      q.headY += 3 + b * 1.6 + wipe * 5;
      q.pitch -= wipe * 0.12;
      q.fnX = -6 - wipe * 8;
      q.fnY = -30 * wipe;
      q.rub = wipe;
      q.rubX = 46 - sin(k * PI * 1.5) ** 2 * 44; // over her brow as far as that arm goes, back, and over it again
      q.rubY = 27 + sin(k * PI) * 9;
      q.bow = wipe;
      q.roll = wipe * 0.1 * dir;
      q.open = wipe > 0.4 ? 0 : 1;
      q.happy = 1 - q.open;
      q.jaw = t < 0.6 ? 0.4 : t > 1.5 && t < 2 ? 0.3 : 0;
      if (t > 1.55 && resident.pulls !== 1) {
        resident.pulls = 1;
        resident.lips = 0.7;
        world.fx.puff(resident.x + 8 * size, resident.y - 52 * size, size * 0.5, -dir, true);
      }
      break;
    }
    case "await": {
      // he has to come down at some point
      if (resident.cat.carrying) {
        // down with him, and up, and gone
        const dip = ease(t / 0.3) * (1 - ease((t - 0.36) / 0.09)),
          up = ease((t - 0.36) / 0.09);
        q.hipY -= dip * 2;
        q.chestY += dip * 11 - up * 6;
        q.headX += dip * 10 + up * 4;
        q.headY += dip * 24 - up * 11;
        q.pitch = up * 0.75 - dip * 0.45;
        q.yaw = 0.62 * dir;
        q.pupil = 1;
        q.lock = 0.6;
        break;
      }
      const dx = clamp((world.toy.x - resident.x) / size, -60, 60);
      q.chestY -= 3;
      q.headY -= 2;
      q.pitch = 0.42;
      q.yaw = clamp(dx / 60, -0.6, 0.6);
      q.gazeX = dx / 60;
      q.gazeY = 1;
      q.awe = 0.8;
      q.open = 1;
      q.wave = 0.5;
      q.hipX += sin(t * 16);
      break;
    }
    case "sniff": {
      // sniff. sniff sniff. yes. that is him
      const n = sin(t * 11) * (t % 1.3 < 0.8 ? 1 : 0);
      q.headX += 3 + n * 1.2;
      q.headY += 3 + abs(n);
      q.nose = abs(n);
      q.pitch = -0.4 + n * 0.04;
      q.yaw = 0.62 * dir;
      q.gazeX = 0.6 * dir;
      q.gazeY = -0.8;
      break;
    }
    case "shake": {
      // brrrrr. where was she
      // Marla's is slower, there is more of it, and her ears go on for a bit
      const f = marla ? 25 : 34,
        k = ease(t / 0.1) * (1 - ease((t - 0.55) / 0.3)),
        ears = ease(t / 0.1) * (1 - ease((t - 0.7) / 0.35)),
        w = sin(t * f) * k;
      q.yaw = w * (marla ? 0.42 : 0.3); // not so far round that her tail has to change sides
      q.roll = w * (marla ? 0.36 : 0.24);
      q.earL = ears * (0.5 + sin(t * f - 0.7) * 0.5);
      q.earR = ears * (0.5 - sin(t * f - 0.7) * 0.5);
      q.headX += w * (marla ? 3 : 2);
      q.chestX += sin(t * f - 0.9) * k * 2.6;
      q.hipX += sin(t * f - 1.8) * k * 1.8; // all of her, from the head back
      q.open = k > 0.3 ? 0 : 1;
      q.puff = k * 0.1; // more and the curled tail turns to scribble
      q.wave = 0.4;
      break;
    }
    case "stargaze": {
      // there are a lot of them. somebody should count
      const slow = [0, 0.8, -0.7, 0.3, -0.35, 0.95][
        (resident.turn(t, 1.9) * (resident.luck < 0.5 ? 1 : 5) + Math.floor(resident.luck * 12)) % 6
      ];
      q.chestY -= 3;
      q.headX -= 5;
      q.headY -= 3;
      q.pitch = 0.66; // head right back
      q.yaw = (0.36 + slow * 0.42) * dir;
      q.gazeX = slow * 0.7 * dir;
      q.gazeY = 1;
      q.awe = 0.45;
      q.open = 1;
      q.wave = 0.35;
      q.twitch = 0.7;
      const s = t % 5.2;
      if (marla) {
        // further back. further. and that was too far
        const back = ease((s - 2.2) / 1.5) * (1 - ease((s - 3.9) / 0.16)),
          caught = ease((s - 3.9) / 0.12) * (1 - ease((s - 4.6) / 0.4));
        q.chestX -= back * 9;
        q.chestY += back * 2 + caught * 5;
        q.headX -= back * 16 - caught * 6;
        q.headY += back * 6 + caught * 9;
        q.pitch += back * 0.2 - caught * 0.75;
        q.fnY = -back * 9;
        q.ffY = -back * 6;
        q.wide = caught * 0.4;
      } else {
        // that one. she could reach that one. no. nearly
        const up = ease((s - 2.1) / 0.3) * (1 - ease((s - 4.1) / 0.35)),
          swipe = (v: number) => stroke(v - t + s, 2.75, 0.1, 0.25) + stroke(v - t + s, 3.45, 0.1, 0.3);
        if (up > 0) {
          q.chestY -= up * 5;
          strike(resident, q, true, mix(q.fnX, 26, up), -34 * up, 40, -96, swipe, 5);
          q.wrist = mix(0.6, -0.3, clamp01(swipe(t))) * up;
          q.yaw = mix(q.yaw, 0.5 * dir, up);
        }
      }
      break;
    }
    case "heave": {
      // her back against it, both feet dug in. like somebody moving a wardrobe
      const l = world.lift;
      if (l?.c !== resident) break;
      const { strain, under, step, lean } = l,
        shake = sin(t * 46) * strain * 0.7,
        [c, s] = [Math.cos(lean), sin(lean)];
      // her back is where the side of it is
      q.hipX = -6 + strain * 2;
      q.hipY = mix(-31, -16, under) + shake;
      q.chestX = q.hipX + 27 * c;
      q.chestY = q.hipY - 27 * s;
      q.headX = q.chestX + 9 * c + 4;
      q.headY = q.chestY - 24 * s - 3 - strain * 2;
      q.pitch = strain * 0.34 - 0.05;
      q.yaw = 0.42 * dir;
      q.hnX = 15 + strain * 3 + step * 4;
      q.hfX = 24 + strain * 3 - step * 4;
      q.hnY = -max(0, step) * 5;
      q.hfY = -max(0, -step) * 5;
      q.fnX = 11 - strain * 3;
      q.fnY = mix(-56, -32, under) - strain * 4;
      q.ffX = 17 - strain * 3;
      q.ffY = q.fnY - 2;
      q.wrist = mix(0.9, -0.7, strain);
      q.over = 0.4;
      q.tail = 3.2;
      q.open = strain > 0.4 ? 0 : 1;
      q.happy = strain > 0.4 ? 1 : 0;
      q.jaw = strain * 0.45;
      q.earL = q.earR = strain * 0.7;
      break;
    }
    case "big": {
      // she came down like this, or she makes herself big where she is. Once, all the way up: then she
      // stands there, very large, and hopes it was convincing
      const flew = resident.landed < t + 0.1;
      const up = max(flew ? 0.7 : 0, ease(t / 0.16)),
        down = 1 - ease((t - 2.5) / 1),
        k = up * down * (1 + Math.exp(-t * 6) * sin(t * 20) * 0.25);
      q.puff = 1.5 * k;
      q.arch *= 0.1 + 0.9 * k;
      q.hipY += (1 - min(1, k)) * 12;
      q.chestY += (1 - min(1, k)) * 7;
      if (t < 2.7) {
        // every hair on end, and all of them tremble
        q.hipX += sin(t * 44) * 0.9;
        q.headX += sin(t * 51) * 0.7;
        q.tail += sin(t * 47) * 0.03;
      }
      const scared = ease(t / 0.08) * (1 - ease((t - 3.7) / 0.6)),
        hiss = ease((t - 0.2) / 0.1) * (1 - ease((t - (marla ? 0.5 : 2.1)) / 0.4)) * (marla ? 0.5 : 1);
      q.wide = 0.5 * scared;
      q.pupil = mix(0.85, 0.34, scared);
      q.open = 1;
      q.jaw = max(0.12 * scared, hiss * (0.88 + sin(t * 50) * 0.06));
      q.pitch = mix(0, 0.04, scared);
      q.yaw = 0.42 * dir;
      q.gazeX = 0.2 * dir; // not a cute face. this is the last face a vacuum cleaner ever saw. it outlasts the fur
      if (hiss > 0.45 && resident.pulls !== -3) {
        resident.pulls = -3;
        const [k, say] = marla ? [0.7, "mip"] : [1, "hsss"]; // she did try
        const o = resident.other,
          near = o.visible && (o.x - resident.x) * dir > 0 && abs(o.x - resident.x) < 170 * size; // not all over her sister's face
        world.fx.bzz(
          resident.x + dir * (near ? 20 : 86) * size,
          resident.y - (near ? 104 : 44) * size,
          size * k,
          say,
        ); // in front of her mouth, under the "!"
      }
      break;
    }
  }
}

/** Round on the spot, a whole number of times. Returns how far she has come. */
export function goRound(resident: Resident, t: number, pace: number, bend: number) {
  const from = 0.26,
    T = resident.until - from - 0.12,
    u = clamp((t - from) / T, 0, 1),
    total = max(1, Math.round(T * pace)) * PI * 2,
    a = 0.3,
    v = 1 / (1 - a); // gets going, goes round, slows down, and ends up facing the way she started
  const s =
    u < a ? (v * u * u) / (2 * a) : u > 1 - a ? 1 - (v * (1 - u) ** 2) / (2 * a) : v * (u - a / 2);
  resident.phi = resident.cat.facing > 0 ? 0 : PI;
  resident.cat.whirl =
    u > 0 && u < 1
      ? { bend: bend * ease(u / 0.2) * (1 - ease((u - 0.8) / 0.2)), phi: s * total }
      : undefined;
  return s * total;
}
