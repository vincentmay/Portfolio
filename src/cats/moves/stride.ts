/** Walking and running, step by step. */
import type { Resident } from "../resident";
import { poses, type Shape } from "../rig/poses";
import { clamp, ease, mix, toward } from "../../lib/maths";
import { gait, strideOf } from "../rig/gait";

const { abs, min, max, sign, cos, PI, sin } = Math;

/** A stroll, a trot if it is far, or a run. Her feet decide how far she gets, so they never slide. */
export function stride(resident: Resident, dt: number): Shape {
  const { size, marla, act } = resident,
    heavy = marla ? 1 : 0,
    left = resident.goal! - resident.along,
    far = abs(left) / size,
    running = act === "run",
    mad = running && resident.zoomies > 0,
    run = running ? 1 : act === "walk" ? clamp((far - 110) / 500, 0, 0.3) : 0,
    t = resident.clock;
  const top =
      act === "strut"
        ? marla
          ? 50
          : 66
        : act === "sneak"
          ? marla
            ? 46
            : 56
          : (running ? (marla ? 290 : 380) : (marla ? 54 : 78) + run * 170) *
            (mad ? 3 : resident.gait),
    grip = marla ? 640 : 1100;
  const set = mad ? 0 : running ? (marla ? 0.27 : 0.2) : marla ? 0.3 : 0.2,
    waits = t < set || resident.cat.turn * resident.cat.facing < (running ? -0.2 : 0.5); // mind made up, right way round, go
  const halts =
    running &&
    !mad &&
    !resident.slick &&
    resident.keen < 0 &&
    far < (resident.pace * resident.pace) / (2 * grip) &&
    resident.pace > 90;
  if (halts) resident.brake = min(1, resident.brake + dt * 9);
  else if (resident.keen > 0) resident.brake = 0;
  const sneaks = act === "sneak";
  if (sneaks && (resident.hush -= dt) < -1.1 && abs((resident.phase % 1) - 0.05) < 0.04)
    resident.hush = marla ? 0.85 : 0.65;
  const frozen = sneaks && resident.hush > 0,
    pulse = act === "strut" ? (marla ? 0.45 : 0.75) : sneaks ? 0.5 : marla ? 0.2 : 0.1; // step, step, step, freeze, one paw in the air
  if (resident.brake) resident.pace = min(resident.pace, max(16, Math.sqrt(2 * grip * far)));
  else
    resident.pace +=
      ((waits || frozen ? 0 : top * min(1, (running ? 0.4 : 0.3) + far / 60)) - resident.pace) *
      toward(dt, frozen ? 16 : running ? (mad ? 13 : marla ? 5 : 8) : marla ? 6 : 8);
  const amp = running
      ? mix(0.5, 1, min(1, resident.pace / (top * 0.8)))
      : mix(0.45, 1, min(1, resident.pace / (marla ? 50 : 70))) * (sneaks ? 1.15 : 1),
    k = resident.cat.build.long * size,
    step =
      sign(left) *
      min(
        abs(left),
        resident.pace * (1 - pulse * cos((resident.phase - 0.07) * PI * 4)) * size * dt,
      ),
    on = resident.brake ? 0 : abs(step) / (strideOf(run, heavy, amp) * k);
  resident.along += step;
  resident.phase += on;
  if (abs(left) < 1) {
    resident.goal = undefined;
    resident.until = 0;
    resident.came = 0.4;
    const v = resident.pace2,
      hard = running ? 1.7 : 1;
    v.headX += 70 * hard;
    v.headY += 30 * hard;
    v.chestX += 30 * hard;
    if (running) {
      v.chestY += 50;
      v.hipY -= 90;
    }
    // on ice that is not the same as stopping
    if (running && resident.slick) resident.slither(resident.cat.facing * resident.pace * size, resident.after);
  } // the rest of her has not stopped yet
  const g = gait(resident.phase, run, heavy, amp);
  if (mad && resident.pace > 300)
    return {
      ...g,
      blur: 2,
      sx: 1.16,
      sy: 0.9,
      headX: 40,
      headY: -50,
      tail: 3.0,
      curl: -0.1,
      hook: 0,
      wave: 0.9,
      lock: 0.9,
    }; // legs: a blur. ears: gone
  if (resident.brake) {
    // heels in, behind down, and the rest of her wants to go on
    const b = min(1, resident.brake * 1.6),
      // nearly over, and down again before she is standing
      tips = ease(1 - resident.pace / (marla ? 130 : 190)) * ease((resident.pace - 16) / 45),
      shake = sin(t * 60) * 0.8 * min(1, resident.pace / 200);
    if ((resident.slid -= dt) < 0 && resident.pace > 70) {
      resident.slid = 0.06;
      resident.world.fx.puff(
        resident.x + resident.cat.facing * 36 * size,
        resident.y,
        size * 0.6,
        -resident.cat.facing,
      );
    }
    return {
      hipX: mix(-20, -19, b),
      hipY: mix(-32, -22, b) + shake - tips * (marla ? 8 : 14),
      chestX: mix(17, 9, b) + tips * 10,
      chestY: -33 + shake + tips * 4,
      headX: mix(34, 25, b) + tips * 11,
      headY: -55 + tips * 5,
      pitch: -0.1 - tips * 0.12,
      fnX: 31 + shake,
      ffX: 38,
      hnX: -6,
      hfX: 2,
      arch: 5 * b,
      tail: 2.2,
      curl: 0.5,
      hook: 2,
      yaw: 0.78,
      pupil: 1,
      earL: 0.25,
      earR: 0.25,
    };
  }
  if (act === "strut" || sneaks)
    for (const y of ["fnY", "ffY", "hnY", "hfY"] as const)
      g[y] *= y[0] === "f" ? (sneaks ? 1.7 : marla ? 2.6 : 3) : 1.5;
  resident.treads = !(resident.reachy > 0);
  if (resident.treads) tread(resident, g, step ? abs(step) / k : 0, on, dt);
  if (running && (waits || resident.pace < 40))
    return {
      ...g,
      hipX: -21,
      hipY: -25,
      chestX: 10,
      chestY: -24,
      headX: 27,
      headY: -42,
      arch: 7,
      tail: 2.5,
      curl: 0.3,
      hook: 2,
      yaw: 0.78,
      pupil: 1,
    }; // rolled up like a spring
  if (sneaks) {
    const s = frozen ? sin(t * 19) : 0;
    return {
      ...g,
      ...poses.sneak,
      fnX: g.fnX,
      ffX: g.ffX,
      hipX: g.hipX - 2 + s * 2.2,
      hipY: g.hipY + (frozen ? 3 : 5) - (marla ? 2 : 0),
      chestX: g.chestX - 1,
      chestY: (marla ? -25 : -23) + (g.chestY + 34.5) * 0.7 + (frozen ? 2 : 0),
      headX: poses.sneak.headX + 3,
      headY: frozen ? -33 : -36,
      yaw: 0.72,
      pitch: -0.06,
      lock: 0.75,
      wave: frozen ? 0.7 : 0.14,
    };
  } // eyes on whatever it is, and when she stops her behind does not
  if (act === "strut")
    return {
      ...g,
      chestY: g.chestY - 2.5,
      headX: g.headX - 3,
      headY: g.headY - 7,
      pitch: 0.2,
      tail: (marla ? 1.5 : 1.62) + sin(resident.phase * PI * 2) * 0.12,
      curl: marla ? 0.4 : -0.12,
      hook: marla ? 2 : -0.7,
      wave: 0.3,
      yaw: 0.5,
      open: 0,
      happy: 1,
    }; // look what she has
  return {
    ...g,
    ...(waits
      ? { hipX: g.hipX + 2, chestX: g.chestX + 2, headX: g.headX + 3, headY: g.headY + 3 }
      : undefined),
    ...(act === "rub"
      ? { wave: 0.3, tail: 1.7 }
      : !running
        ? { tail: marla ? 1.95 : 2, wave: 0.3 }
        : { wave: 0.7, lock: mad ? 0.9 : 0 }),
  };
}

/** A paw on the ground stays exactly where it is until it is its turn. Mistakes are put right in the air. */
function tread(
  resident: Resident,
  g: ReturnType<typeof gait>,
  moved: number,
  on: number,
  dt: number,
) {
  const p = resident.cat.pose,
    was = resident.tread0,
    fresh = resident.clock <= dt * 1.5;
  for (const [x, y, quick] of [
    ["fnX", "fnY", 17],
    ["hfX", "hfY", 14],
    ["ffX", "ffY", 12],
    ["hnX", "hnY", 10],
  ] as const) {
    const gx = g[x],
      gy = g[y],
      down = gy === 0,
      off = p[x] - (fresh ? gx : (was[x] ?? gx)),
      lost = p[x] - moved - gx,
      much = abs(lost) - 11;
    was[x] = gx;
    g[x] = down
      ? p[x] -
        moved -
        (much > 0 ? sign(lost) * much * toward(dt, quick * min(1, 0.15 + resident.clock * 5)) : 0)
      : gx + off * Math.exp(-on * 14 - dt * 3);
    const lift = down ? -min(5, max(0, much) * 0.6) : gy;
    g[y] = lift + (fresh ? p[y] : p[y] - (was[y] ?? 0)) * Math.exp(-dt * 26);
    was[y] = lift;
  }
}
