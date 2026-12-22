import { gait } from "../src/cats/rig/gait";
import type { Cat } from "../src/cats/rig/cat";
import { poses, type Shape } from "../src/cats/rig/poses";

/** Every pose there is, and a few moments out of a walk and a run. */
export const all = (marla: boolean): Record<string, Shape> => {
  const walk = (t: number): Shape => ({ ...gait(t, 0, marla ? 1 : 0) });
  return {
    ...(poses as Record<string, Shape>),
    walk1: walk(0.1),
    walk2: walk(0.35),
    walk3: walk(0.6),
    trot: { ...gait(0.3, 0.3, 0.5) },
    run: { ...gait(0.2, 1, 0.5) },
    wrapped: { ...poses.sit, wrap: 1 },
  };
};

/** Turns her round where she is. 0 is to the right, a quarter turn is towards you. */
export function heading(cat: Cat, phi: number) {
  cat.turn = Math.cos(phi);
  if (Math.abs(cat.turn) > 0.999) cat.turn = Math.sign(cat.turn);
  cat.away = Math.sin(phi) < -0.03;
  cat.facing = Math.cos(phi) < 0 ? -1 : 1;
  cat.nape = phi;
}
