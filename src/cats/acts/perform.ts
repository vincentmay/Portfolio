/**
 * The moving part of every act, laid over its pose in rig/poses.ts. An act without a function here holds
 * its pose. What else is true of an act is in facts.ts.
 */
import type { Household } from "../household";
import type { Resident } from "../resident";
import type { Pose } from "../rig/poses";
import type { Act } from "./facts";
import { climbing } from "./climbing";
import { cuddling } from "./cuddling";
import { grooming } from "./grooming";
import { hunting } from "./hunting";
import { resting } from "./resting";
import { showing } from "./showing";

/** Who, the pose to change, how long she has been at it, which way she faces (1 or -1), how large she is, and whether she is Marla. */
type Moment = {
  resident: Resident;
  q: Pose;
  t: number;
  dir: number;
  size: number;
  world: Household;
  marla: boolean;
};
export type Move = (moment: Moment) => void;
export type Moves = Partial<Record<Act, Move>>;

const moves: Moves = { ...resting, ...grooming, ...hunting, ...cuddling, ...climbing, ...showing };

export function perform(resident: Resident, q: Pose) {
  const { size, world, marla } = resident;
  moves[resident.act]?.({ resident, q, t: resident.clock, dir: resident.cat.facing, size, world, marla });
}
