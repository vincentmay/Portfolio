/** What a mood looks like on each of them, face and tail. */
import type { Shape } from "./rig/poses";

/**
 * What a face looks like, all of it at once, and it is not the same face on the two of them: Manuka
 * first, then Marla. Manuka plays everything to the back row. Marla has one ear somewhere else and
 * her mouth a little open. In this order: ears back and outwards, whiskers forwards, pupils, upper
 * lids, whisker pads, whiskers hanging, mouth, one ear by itself, tongue, head down, head to one side.
 */
export const moods = {
  curious: [
    [-0.2, -0.1, 0.85, 0.95, 0, 0.8, 0, 0, 0, 0, -3, 0],
    [-0.08, 0.1, 0.5, 0.95, 0, 0.5, 0, 0.24, 0.7, 0, 0, 0.13],
  ],
  hunting: [
    [-0.24, -0.2, 1, 1.05, 0.4, 1, 0, 0, 0, 0, 4, 0],
    [-0.12, 0.1, 0.8, 1.1, 0, 0.8, 0, 0, 0.25, 0.5, 3, 0],
  ],
  playful: [
    [0.1, 0.5, 0.8, 1.05, 0, 0.6, 0, 0.6, 0, 0, 0, 0],
    [0.05, 0.45, 0.6, 1, 0, 0.5, 0, 0, 0.4, 0.45, 0, 0.06],
  ],
  proud: [
    [-0.12, 0.12, 0.35, 0.72, 0.38, 0.4, 0.05, 0, 0, 0, -2, 0],
    [-0.05, 0.3, 0.3, 0.7, 0.44, 0.4, 0.1, 0, 0, 0, 0, 0],
  ],
  content: [
    [0.04, 0.3, 0, 0.68, 0.34, 0.3, 0.15, 0, 0, 0, 0, 0],
    [0.12, 0.45, 0, 0.74, 0.48, 0.3, 0.35, 0, 0.2, 0, 1, 0.04],
  ],
  sleepy: [
    [0.1, 0.5, -0.12, 0.6, 0.5, 0, 1, 0, 0, 0, 0, 0],
    [0.02, 0.4, -0.15, 0.66, 0.6, 0, 1.2, 0, 0.25, 0.35, 2, 0.05],
  ],
  unsure: [
    [0.42, 0.85, -0.6, 1, 0, 0, 0, 0, 0, 0, 4, 0],
    [0.1, 0.6, -0.3, 0.95, 0, 0, 0, 0.22, 0.8, 0, 0, 0.1],
  ],
  annoyed: [
    [0.35, 1.1, -0.5, 0.42, 0.42, 0, 0, 0, 0, 0, 0, 0],
    [0.12, 0.6, -0.28, 0.64, 0.3, 0, 0.3, 0, 0.2, 0, 1, 0],
  ],
  embarrassed: [
    [0.45, 0.7, -0.5, 0.8, 0.22, 0, 0.5, 0, 0, 0, 3, 0],
    [0.1, 0.6, 0, 0.9, 0.1, 0.2, 0.2, 0, 0.3, 0.4, 0, 0.12],
  ],
  startled: [
    [0.7, 0.3, -1, 0.36, 0, 0, 0, 0, 0, 0, 0, 0],
    [0.55, 0.5, -1, 0.36, 0, 0, 0, 0.45, 0, 0, 0, 0],
  ],
} satisfies Record<string, number[][]>;

/** That, on her. */
export function faceOf(mood: Mood, marla: boolean): Shape {
  const [back, out, fan, pupil, lid, pads, droop, jaw, askew, tongue] = moods[mood][+marla];
  return {
    earL: back,
    earR: back + askew * 0.12,
    swL: out,
    swR: out + askew,
    fan,
    pupil,
    lid,
    pads,
    droop,
    jaw,
    tongue,
  };
}

export type Mood = keyof typeof moods;

/**
 * And what her tail says about it: how far it swings, how much the tip twitches, how hard it comes
 * down on the floor, how much it quivers, and whether it goes round her feet. The boss lashes when
 * something annoys her and gives everything away before she pounces. Marla's pats along, whatever happens.
 */
export const tails: Record<Mood, [number[], number[]]> = {
  curious: [[0.1, 1, 0, 0, 0], [0.3, 0.5, 0.35, 0, 0]],
  hunting: [[0.08, 1.4, 0, 0, 0], [0.34, 0.8, 0, 0, 0]],
  playful: [[0.5, 1.1, 0.9, 0, 0], [0.42, 0.7, 0.7, 0.2, 0]],
  proud: [[0.3, 0.6, 0.3, 0.5, 0], [0.2, 0.3, 0.3, 0.3, 0]],
  content: [[0.18, 0.5, 0.3, 0.2, 0], [0.12, 0.2, 0.5, 0.35, 0]],
  sleepy: [[0.03, 0.45, 0, 0, 0], [0.02, 0.15, 0.35, 0, 0]],
  unsure: [[0.05, 1, 0, 0, 1], [0.1, 0.5, 0, 0, 1]],
  annoyed: [[0.95, 1.2, 1.7, 0, 0], [0.16, 0.4, 0.9, 0, 0]],
  embarrassed: [[0.05, 1, 0, 0, 1], [0.3, 0.5, 0.3, 0, 0]],
  startled: [[0.1, 0, 0, 0.6, 0], [0.1, 0, 0, 0.6, 0]],
};
