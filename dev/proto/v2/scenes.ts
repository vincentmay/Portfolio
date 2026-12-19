/**
 * Little scenes with a reason for every move. Each step returns true when it is done; a scene plays
 * its steps in order. Everything runs on a fixed 60 Hz clock, so scrubbing replays exactly.
 */
import type { Skel, V } from "../skel";
import { Cat, POSES, type PoseName, type World } from "./sim";

const { PI } = Math;
export type Prop =
  | { kind: "ledge"; x0: number; x1: number; z0: number; z1: number; h: number }
  | { kind: "toy"; at: V };
type Step = (cat: Cat, t: number) => boolean;
export type Scene = { name: string; who: "manuka" | "marla"; length: number; props: Prop[]; make(): { step(dt: number): void; skel(): Skel; cat: Cat } };

const ledgeWorld = (props: Prop[]): World => ({
  ground(x, z) {
    for (const p of props) if (p.kind === "ledge" && x >= p.x0 && x <= p.x1 && z >= p.z0 && z <= p.z1) return p.h;
    return 0;
  },
});

// steps
const wait = (s: number): Step => (_c, t) => t >= s;
const walkTo =
  (x: number, z: number, speed = 46): Step =>
  (c, t) => {
    if (t === 0) c.goal = { to: [x, 0, z], speed };
    return !c.goal.to && c.speed < 1;
  };
const face =
  (h: number): Step =>
  (c, t) => {
    if (t === 0) c.goal = { face: h };
    return c.goal.face === undefined && Math.abs(c.turnRate) < 0.05;
  };
const pose =
  (name: PoseName, hold = 0): Step =>
  (c, t) => {
    if (t === 0) c.setPose(name);
    return t >= hold;
  };
const look =
  (yaw: number, pitch: number, hold = 0): Step =>
  (c, t) => {
    if (t === 0) c.look = { yaw, pitch };
    return t >= hold;
  };
const set =
  (f: (c: Cat) => void): Step =>
  (c) => {
    f(c);
    return true;
  };
const leap =
  (x: number, z: number, top: number, T = 0.55): Step =>
  (c, t) => {
    if (t === 0) c.leap([x, c.world.ground(x, z), z], top, T);
    return !c.air;
  };
/** A slow blink: the friendly one. */
const slowBlink = (): Step => (c, t) => {
  c.lids = t < 0.5 ? 0.45 : t < 1.4 ? 0.02 : 1;
  return t > 2;
};
/** Several steps at once; done when all are. */
const all =
  (...steps: Step[]): Step =>
  (c, t) =>
    steps.map((s) => s(c, t)).every(Boolean);

function scene(name: string, length: number, props: Prop[], setup: (c: Cat) => void, steps: Step[], who: Scene["who"] = "manuka"): Scene {
  return {
    name,
    who,
    length,
    props,
    make() {
      const cat = new Cat(ledgeWorld(props), 7);
      setup(cat);
      let i = 0,
        t0 = 0,
        last: Skel = cat.skel();
      return {
        cat,
        step(dt) {
          while (i < steps.length) {
            const t = cat.time - t0;
            if (!steps[i](cat, t <= 1e-9 ? 0 : t)) break;
            i++;
            t0 = cat.time;
          }
          cat.step(dt);
          last = cat.skel(dt);
        },
        skel: () => last,
      };
    },
  };
}

const LEDGE: Prop = { kind: "ledge", x0: 40, x1: 175, z0: -45, z1: 32, h: 36 };

export const SCENES: Scene[] = [
  scene(
    "Up on the ledge",
    15,
    [LEDGE],
    (c) => c.place([-150, 0, 0], 0),
    [
      walkTo(-48, 0),
      // she sizes it up: looks up, ears forward
      all(look(0, 0.55, 0.9), set((c) => (c.ears = 0.4))),
      pose("crouch", 0.7),
      set((c) => (c.wiggle = 0.5)),
      wait(0.35),
      set((c) => (c.wiggle = 0)),
      leap(68, 0, 70, 0.52),
      all(pose("stand", 0.5), look(0, 0, 0.5), set((c) => (c.ears = 0))),
      face(PI / 2),
      look(0.1, 0.05, 0.3),
      pose("sit", 1.6),
      slowBlink(),
      wait(3),
    ],
  ),
  scene(
    "Walk round",
    17,
    [],
    (c) => c.place([-120, 0, -20], 0),
    [
      walkTo(60, -30),
      walkTo(110, 20),
      walkTo(20, 55),
      walkTo(-90, 35),
      walkTo(-40, 0, 26),
      face(PI / 2 - 0.3),
      look(0.25, 0.05, 0.2),
      pose("sit", 2),
      wait(3),
    ],
  ),
  scene(
    "Loaf",
    14,
    [],
    (c) => c.place([-130, 0, 0], 0),
    [
      walkTo(0, 0, 28),
      face(0.55),
      all(look(0.6, 0, 0.6), set((c) => (c.ears = -0.1))),
      pose("sit", 1.2),
      all(pose("loaf", 1.6), set((c) => ((c.lids = 0.55), (c.breathe = 1.4)))),
      wait(1.5),
      slowBlink(),
      set((c) => (c.lids = 0.15)),
      wait(4),
    ],
  ),
  scene(
    "Marla and Fischy",
    13,
    [{ kind: "toy", at: [52, 0, 6] }],
    (c) => c.place([-150, 0, 0], 0),
    [
      walkTo(-25, 0, 30),
      // there it is: head down, ears forward, eyes wide
      all(look(0, -0.35, 0.8), set((c) => ((c.ears = 0.6), (c.lids = 1.1)))),
      pose("crouch", 0.6),
      // the wiggle
      set((c) => (c.wiggle = 1)),
      wait(1.1),
      set((c) => (c.wiggle = 0)),
      wait(0.15),
      leap(27, 0, 14, 0.36),
      // got it: she stays low over it, tail down and twitching
      all(pose("crouch", 1.4), look(0, -0.55, 0.5)),
      set((c) => (c.ears = 0.1)),
      face(Math.PI / 2 - 0.35),
      look(0.3, 0.05, 0.3),
      pose("sit", 1.5),
      slowBlink(),
      wait(2),
    ],
    "marla",
  ),
  scene(
    "Turntable",
    8,
    [],
    (c) => c.place([0, 0, 0], 0),
    [
      (c, t) => {
        c.heading = (t / 8) * PI * 2;
        for (const k of ["lf", "rf", "lh", "rh"] as const) c.feet[k].pos = c.home(k);
        c.look = { yaw: 0.25, pitch: 0.05 };
        return t >= 8;
      },
    ],
  ),
];
export { POSES };
export type { V };
