/** How a cat walks, trots and runs. */
import { mix } from "../../lib/maths";
import type { Pt } from "../../drawing/pencil";

const { min, max, PI, cos, sin } = Math;

/** `heavy`: 0 is Manuka, long steps and a lot of air. 1 is Marla, who stays on the ground. */
export const step = (run: number, heavy: number) =>
    mix(mix(21, 17, heavy), mix(27, 24, heavy), run),
  duty = (run: number, heavy: number) => mix(mix(0.6, 0.67, heavy), mix(0.29, 0.35, heavy), run);

/** How far the body travels in one full cycle of steps. Use this, or the feet slide. `amp`: how much of a full step. */
export const strideOf = (run: number, heavy = 0.5, amp = 1) =>
  (2 * step(run, heavy) * amp) / duty(run, heavy);

/**
 * Near hind, near fore, far hind, far fore: the order in which a cat walks. A hind paw lands
 * under the belly, right behind the front paw, and leaves the ground far behind the hip with
 * the leg stretched out. Then it trails, folds up and swings through.
 * A trot moves the diagonal pairs together. A run stretches, flies, rolls up and flies again.
 */
export function gait(phase: number, run: number, heavy = 0.5, amp = 1) {
  const s = step(run, heavy) * amp,
    d = duty(run, heavy),
    trot = min(1, run / 0.3),
    fast = max(0, (run - 0.3) / 0.7),
    calm = 1 - fast,
    high = mix(mix(5.4, 3.4, heavy), 11, run) * (0.5 + amp * 0.5);
  const w = phase * PI * 2,
    at = (peak: number, n = 1) => cos(n * (w - peak * PI * 2)),
    air = mix(7, 3.5, heavy) * fast * amp * (0.5 + 0.5 * at(0.36, 2)) ** 1.4;
  const foot = (offset: number, home: number): Pt => {
    const p = (((phase + offset) % 1) + 1) % 1;
    if (p < d) return [home + s * (1 - (2 * p) / d), 0];
    const q = (p - d) / (1 - d),
      e =
        q < 0.16
          ? -0.05 * sin((q / 0.16) * PI)
          : ((q - 0.16) / 0.84) ** 2 * (3 - 2 * ((q - 0.16) / 0.84)); // off late, down early
    return [
      home + s * (2 * e - 1 + fast * 0.3 * sin(min(1, q / 0.9) ** 3 * PI)),
      -(sin(q * (1.28 - 0.28 * q) * PI) ** 1.3) * high - 0.01 - air * 0.9,
    ];
  };
  const order = (walk: number, trots: number, runs: number) =>
      mix(mix(walk, trots, trot), runs, fast),
    hn = foot(0, mix(-29, -25, run)),
    hf = foot(order(0.5, 0.5, 0.07), mix(-25, -22, run)),
    fn = foot(order(-0.25, -0.5, 0.49), mix(16, 13, run)),
    ff = foot(order(0.25, 0, 0.56), mix(19, 16, run));
  const over = d / 2,
    b = 0.65 * calm * (0.4 + amp * 0.6),
    roll = mix(0.3, 0.7, heavy) * calm * amp; // she rises over every leg she stands on and sinks between two of them
  const gather = at(0.87) * fast * amp,
    rock = at(0.6) * fast * amp,
    near = over + 0.25 - trot * 0.25;
  return {
    fnX: fn[0],
    fnY: fn[1],
    ffX: ff[0],
    ffY: ff[1],
    hnX: hn[0],
    hnY: hn[1],
    hfX: hf[0],
    hfY: hf[1],
    hipX: -20 + gather * 8 + at(0) * 0.8 * calm * amp,
    chestX: 17 - gather * 5 - at(0) * 0.5 * calm * amp,
    hipY: -32.5 - b * at(over, 2) - roll * at(over) + fast * 1.5 - rock * 3.5 - air,
    chestY: -34.5 - b * 0.85 * at(near, 2) - roll * 0.8 * at(near) + rock * 3 - air,
    arch: gather * 15 + fast * 4,
    headX: 31 + run * 5 - gather * 1.5 + at(near + 0.12, 2) * 0.5 * calm,
    headY: -57 - b * 0.3 * at(near + 0.1, 2) + fast * 5 - air * 0.4 + rock * 1.2,
    tail: mix(2.1, 2.85, run) + sin(w) * 0.07 * calm - rock * 0.16,
    curl: 0.4,
    hook: mix(3, 1, run),
    wave: mix(0.2, 0.24, run),
    yaw: 0.78,
  };
}

/** How far above her feet she is picked up: by the scruff. */
export const GRIP = 62;

/** How far in front of her the thread is while she rides the star. */
export const RIDE = 20;
