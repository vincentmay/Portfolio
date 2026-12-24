/** Getting from one place to another: walking, leaping, climbing, hiding. */
import type { Resident } from "../resident";
import { between, clamp } from "../../lib/maths";
import { clear, dip, foothold, holds, kindOf, ledge } from "../page/ledges";
import type { Act } from "../acts/facts";
import { GRAB, type Pose, poses, reachUp, rest } from "../rig/poses";
import { view } from "../../lib/view";
import { small } from "../../lib/device";
import { nearestPerch } from "../page/places";

const { max, sign, min, random, abs, hypot, PI } = Math;

export function walk(
  resident: Resident,
  along: number,
  act: "walk" | "run" | "rub" | "sneak" | "strut" = "walk",
  after?: () => void,
) {
  if (!resident.perch) return;
  const { perch, size } = resident,
    edge = 30 * size,
    to = clamp(along, edge, max(edge + 1, ledge(perch).width - edge));
  resident.goal =
    resident.loose || holds(perch, to, size) ? to : (foothold(perch, to, size) ?? to); // stop on a letter, not over a gap
  resident.face(resident.goal - resident.along);
  resident.pace = resident.brake = 0;
  resident.gait = between(0.93, 1.08);
  resident.phase = act === "run" ? 0.07 : resident.marla ? 0.9 : 0.84;
  resident.do(act, 40, after);
}

/** The other one is in the way. Over her, then, or stop beside her if there is no room on the far side. */
export function passBy(resident: Resident): boolean {
  const { other: o, goal: g, size: s, perch } = resident;
  if (
    g === undefined ||
    !perch ||
    o.mode !== "ground" ||
    o.perch !== perch ||
    !(["walk", "run", "strut", "sneak"] as Act[]).includes(resident.act)
  )
    return false;
  const d = sign(g - resident.along),
    ahead = (o.along - resident.along) * d;
  if (ahead < 30 * s || ahead > 150 * s || (o.goal !== undefined && sign(o.goal - o.along) === d))
    return false; // not there yet, or she is going the same way
  if ((g - o.along) * d < 0) {
    // she wanted to stop short of her anyway. nose to nose is near enough, unless she is coming for a cuddle
    if (ahead < 110 * s && (o.along - g) * d < 60 * s) resident.goal = resident.along;
    return false;
  }
  const l = ledge(perch),
    land = clamp(max((g - o.along) * d, 85 * s) * d + o.along, 30 * s, l.width - 30 * s);
  if ((land - o.along) * d < 70 * s) {
    resident.goal = resident.along;
    return false;
  }
  resident.errand = resident.after;
  resident.after = undefined;
  leap(resident, perch, "stand", land, true, true, 1.5);
  return true;
}

/** After something that will not hold still. She keeps her speed, and turning round at that speed takes some doing. */
export function race(resident: Resident, along: number) {
  if (!resident.perch) return;
  if (resident.act !== "run" || resident.goal === undefined)
    return walk(resident, along, "run", () => resident.do("crouch", 3));
  resident.keen = 0.15;
  const edge = 30 * resident.size,
    to = clamp(along, edge, max(edge + 1, ledge(resident.perch).width - edge)),
    d = sign(to - resident.along);
  resident.clock = min(resident.clock, 1);
  resident.goal = to;
  if (d && d !== resident.cat.facing) {
    if (resident.pace > 420) {
      resident.glide = -d * resident.pace * 0.6 * resident.size;
      resident.dent(-6);
    }
    resident.pace *= 0.1;
    resident.face(d);
  }
}

export function leap(
  resident: Resident,
  to: HTMLElement,
  then?: Act,
  along?: number,
  exact = false,
  now = false,
  lift = 1,
) {
  const l = ledge(to),
    edge = min(40 * resident.size, l.width / 2),
    kind = kindOf(to);
  let spot =
    along ?? clamp(resident.x - l.left + (random() - 0.5) * 320, edge, max(edge, l.width - edge));
  if (kind === "cue") spot = l.width / 2;
  else if (!exact && abs(resident.other.spot.y - l.y - dip(to, l.width / 2)) < 70 * resident.size) {
    const taken = resident.other.spot.x - l.left,
      gap = 150 * resident.size;
    if (abs(spot - taken) < gap)
      spot = taken + gap < l.width - edge ? taken + gap : taken - gap > edge ? taken - gap : spot;
  }
  if (kind === "project" && !exact) spot = freeSpot(resident, to, spot); // not under the caption
  const dx = l.left + spot - resident.x,
    dy = l.y + dip(to, spot) - resident.y;
  const short =
    resident.marla &&
    !now &&
    !resident.cat.carrying &&
    dy < -60 &&
    l.width > 160 &&
    kind !== "text" &&
    to.dataset.walk === undefined && // nothing to hang from off a jetty but water
    resident.mode === "ground" &&
    random() < 0.14; // she misjudges it and has to climb
  const go = () => {
    const { marla, size } = resident,
      g = 2200 * size,
      far = hypot(dx, dy) / size,
      high =
        max(0, -dy) +
        min((22 + abs(dx / size) * 0.15) * (marla ? 0.88 : 1.15), 110) *
          size *
          lift *
          (short ? 0.35 : exact ? 1 : between(0.9, 1.14)),
      time = max(0.3, Math.sqrt((2 * high) / g) + Math.sqrt((2 * max(0, high + dy)) / g)),
      push =
        resident.perch && resident.mode === "ground"
          ? then === "big"
            ? 0.03
            : marla
              ? 0.13
              : 0.09
          : 0; // how high decides how long. the same gravity for everybody
    resident.flight = {
      x: resident.x,
      y: resident.y,
      to,
      along: spot,
      t: -push / time,
      time,
      lift: (g * time * time) / 8,
      then,
      short,
      push,
      far,
      ...(short ? { grab: 2 as const, low: GRAB * size } : {}),
    };
    resident.reachOf = far;
    resident.mode = "air";
    resident.act = "leap";
    resident.perch = resident.veil = resident.bolt = undefined;
    resident.goal = undefined;
    if (!push) resident.squashV = 3;
    resident.loose = false;
    resident.low = 0;
  };
  if (!now) resident.face(dx);
  if (resident.mode !== "ground" || now) go();
  else resident.do("wiggle", resident.marla ? 0.62 : 0.5, go);
}

/** Where the other one sits on it, or is about to. */
export const takenOn = ({ other: o }: Resident, el: HTMLElement) =>
  (o.perch ?? o.flight?.to) === el ? o.spot.x - ledge(el).left : undefined;
/** Neither under the caption nor on top of the other one, if there is such a place. */
export const freeSpot = (c: Resident, el: HTMLElement, along: number) =>
  clear(el, along, c.size, takenOn(c, el)) ?? along;

/** Put her somewhere nobody is looking. */
export function place(resident: Resident, el: HTMLElement) {
  const l = ledge(el),
    edge = min(52 * resident.size, l.width / 2),
    taken = takenOn(resident, el);
  let along = between(edge, l.width - edge);
  if (taken !== undefined && abs(taken - along) < 160 * resident.size)
    along = taken > l.width / 2 ? edge : l.width - edge;
  along = freeSpot(resident, el, along);
  resident.mode = "ground";
  resident.perch = el;
  resident.along = along;
  resident.x = l.left + along;
  resident.y = l.y + dip(el, along); // where she is now, not where she was
  resident.goal =
    resident.errand =
    resident.after =
    resident.flight =
    resident.veil =
    resident.bolt =
      undefined;
  resident.loose = resident.feint = false;
  resident.waits = undefined;
  resident.since = 0; // whatever she does next begins here, even if she was doing it there
  resident.low = resident.sink = resident.wade = resident.vx = resident.vy = resident.spin = 0;
  resident.face(along > l.width / 2 ? -1 : 1);
  remember(resident, el);
  Object.assign(resident.cat.pose, rest, poses.front);
  snap(resident);
  resident.cat.turn = resident.cat.facing; // whatever she was doing elsewhere, the tail does not get here first
}

/** No time to turn round: she is already facing that way, and nothing about her is still in motion. */
export function snap(resident: Resident) {
  resident.cat.settle();
  resident.frame = 1;
  for (const k in resident.pace2) resident.pace2[k as keyof Pose] = 0;
  resident.phi = resident.cat.facing > 0 ? 0 : PI;
  resident.phiV = 0;
  resident.cat.turn = resident.cat.facing;
  const { yaw, pitch } = resident.cat.pose;
  resident.nod = { yaw, pitch, tilt: 0, t: 0, on: false };
}

export function remember(resident: Resident, el: HTMLElement) {
  if (resident.places[0] !== el) {
    resident.places.unshift(el);
    resident.places.length = min(resident.places.length, 4);
  }
}

/** She has been behind it all along: two ears, two eyes, then the rest of her. */
export function emerge(
  resident: Resident,
  el: HTMLElement,
  then: () => void = () => resident.do("front", between(1.5, 3)),
) {
  place(resident, el);
  resident.sink = 1;
  resident.do("emerge", 2.1, then);
}

/** A third way to turn up: two paws on the edge, a lot of kicking, and up. */
export function scramble(
  resident: Resident,
  el: HTMLElement,
  then: () => void = () => resident.do("front", between(1.5, 3)),
  from?: number,
) {
  // in one long leap straight up from below the window, her back to you and both arms up already,
  // and she only just gets hold of it. Or out of the water at `from`, just under the edge she
  // fell off, back to where she was
  const at = resident.along,
    water = from !== undefined,
    { size } = resident;
  place(resident, el);
  if (water) resident.along = at;
  Object.assign(resident.cat.pose, poses.hang, reachUp);
  const l = ledge(el),
    { along } = resident;
  resident.x = l.left + along - resident.cat.facing * between(6, 24) * size;
  resident.y = from ?? max(view.y + view.h, l.y + 200 * size) + 90 * size;
  resident.was = { x: resident.x, y: resident.y };
  resident.errand = then;
  leap(resident, el, "front", along, true, true, 0.5);
  if (resident.flight)
    Object.assign(resident.flight, { short: true, grab: 1, low: GRAB * size });
}

/** Further down the page, where nobody has looked yet: she is already hanging there when you arrive, and has been for a while. */
export function cling(resident: Resident, el: HTMLElement) {
  place(resident, el);
  Object.assign(resident.cat.pose, poses.hang);
  climbUp(resident, () => resident.do("front", between(1.5, 3)));
  resident.waits = { act: "hang", hold: 0.4 };
}

/** Asleep there since long before you came. She wakes up when you do. */
export function doze(resident: Resident, el: HTMLElement) {
  place(resident, el);
  resident.do("nap", 1e9);
  resident.waits = { act: "nap", hold: 1e9, then: () => resident.do("nap", between(0.6, 1.4)) };
}

/** On her way across it when you get there, as if she had somewhere to be. */
export function stroll(resident: Resident, el: HTMLElement) {
  place(resident, el);
  const w = ledge(el).width,
    d = random() < 0.5 ? 1 : -1;
  resident.along = d > 0 ? 40 * resident.size : w - 40 * resident.size;
  resident.face(d);
  snap(resident);
  resident.do("stand", 1e9);
  resident.waits = {
    act: "stand",
    hold: 0,
    then: () => walk(resident, resident.along + d * between(0.35, 0.6) * w),
  };
}

/** Scrolling back up, she comes from up there too: out of the top of the window and down onto it. Or, `aside`, in from the nearer edge of the window. */
export function drop(resident: Resident, el: HTMLElement, aside = false) {
  place(resident, el);
  resident.do("duck", 1e9);
  resident.clock = resident.sink = 1; // out of sight from the start until then
  resident.waits = {
    act: "duck",
    hold: 1,
    then: () => {
      const { along, size } = resident,
        l = ledge(el),
        x = l.left + along;
      aside ||= l.y - view.y > view.h * (small ? 0.3 : 0.5); // from the side when it is far down: nobody falls that far out of an empty sky
      resident.sink = 0;
      resident.x = !aside
        ? x - resident.cat.facing * between(40, 90) * size
        : x - view.x > view.w / 2
          ? view.x + view.w + 180 * size
          : view.x - 180 * size;
      resident.y = aside ? l.y - 70 * size : view.y - 160 * size;
      resident.face(x - resident.x);
      snap(resident); // facing where she is going before she takes off
      resident.was = { x: resident.x, y: resident.y };
      leap(resident, el, "front", along, true, true, aside ? 1 : 0.4);
    },
  };
}

/** She comes up with her back to you, turns round, and needs a moment. */
export function climbUp(resident: Resident, then: () => void) {
  resident.do("hang", 3, () => {
    resident.phi = -PI / 2 + resident.cat.facing * 0.06;
    resident.dent(-4);
    resident.do("sit", 1.1, () => resident.do("phew", 2.1, then));
  });
}

/** The other way to turn up: behind the tree. One eye first, then nothing, then all of her. */
export function peek(
  resident: Resident,
  on: HTMLElement,
  side: number,
  then: () => void = () => resident.do("front", between(2, 3.5)),
) {
  const tree = resident.world.tree();
  if (!tree) return emerge(resident, on, then);
  const l = ledge(on),
    was = resident.recent.length;
  place(resident, on);
  if (!was) resident.note("peek");
  resident.veil = { ...tree, side };
  resident.along = tree.x - l.left - side * 11 * resident.size;
  resident.cat.facing = side;
  Object.assign(resident.cat.pose, poses.peek, { headX: -12 }); // nothing of her shows yet
  snap(resident);
  resident.do("peek", 3.5, () => {
    if (resident.veil) resident.veil.out = true;
    const x = resident.veil?.x ?? tree.x; // the window may have changed size since
    walk(resident, x - ledge(on).left + side * (tree.half + between(130, 185) * resident.size), "walk", then); // tail and all
  });
  resident.veil.next = resident.after;
}

/**
 * Something came up while she was behind the tree: a chase, a fright, a fly. She comes out from behind it
 * on whichever side she is needed, or she would be gone for as long as it takes.
 */
export function comeOut(resident: Resident) {
  const { veil: v, size, goal, bolt } = resident;
  if (!v?.side || (!v.out && resident.after === v.next)) return;
  const at = resident.x - resident.along,
    stays = goal === undefined && !bolt,
    way = bolt?.d ?? (stays ? v.side : sign(at + goal! - v.x) || v.side),
    off = ((resident.x - v.x) * v.side) / size;
  v.out = true;
  if (way !== v.side && off > -40) v.side = 0;
  else if (off < (stays ? 0 : -12)) {
    // from right behind the trunk, however far past it she had got, or half out from behind it if she stays there
    const by = v.x + way * (stays ? v.half : -11 * size) - resident.x;
    resident.along += by;
    resident.x += by;
    resident.was.x += by;
    v.side = resident.cat.facing = way;
    snap(resident);
  }
}

/** Behind the tree and out again, on whichever side nobody expects. */
export function hide(resident: Resident) {
  const tree = resident.world.tree(),
    on = resident.perch;
  if (!tree || !on) return false;
  const l = ledge(on),
    at = tree.x - l.left,
    s = sign(resident.along - at) || 1,
    o = resident.other,
    gap = 82 * resident.size;
  if (
    at < 260 * resident.size ||
    at > l.width - 260 * resident.size ||
    (abs(o.y - resident.y) < 60 && abs(o.x - tree.x) < 250 * resident.size)
  )
    return false;
  walk(resident, at + s * gap, "walk", () => {
    const now = resident.world.tree() ?? tree; // the window may have changed size since
    resident.veil = { ...now, side: s };
    // as far as it takes for the last of her tail to be behind it too
    walk(resident, now.x - ledge(on).left - s * 140 * resident.size, "sneak", () => {
      if (!resident.veil) return resident.do("front", 2); // she had to leap over the other one: everybody has seen her
      const side = random() < 0.65 ? -s : s;
      resident.do("front", between(0.8, 1.6), () =>
        peek(resident, on, side, () => {
          resident.smirk = 2.4;
          resident.do("front", 3);
        }),
      );
      resident.veil.next = resident.after;
    });
    resident.veil.next = resident.after;
  });
  return true;
}

export function duck(resident: Resident, then: () => void) {
  resident.goal = undefined;
  resident.do("duck", 0.5, () => {
    resident.sink = 1;
    resident.mode = "away";
    then();
  });
}

export function goTo(
  resident: Resident,
  x: number,
  y: number,
  hurry: boolean,
  then: () => void,
  on?: HTMLElement,
) {
  const best = on ?? nearestPerch(resident.world, x, y);
  if (!best || resident.mode !== "ground") return false;
  const l = ledge(best),
    along = clamp(
      x - l.left,
      34 * resident.size,
      max(35 * resident.size, l.width - 34 * resident.size),
    );
  if (best !== resident.perch) {
    resident.errand = then;
    leap(resident, best, "front", along, true);
  } else if (abs(along - resident.along) < 3) resident.do("stand", 0.1, then);
  else walk(resident, along, hurry ? "run" : "walk", then);
  return true;
}
