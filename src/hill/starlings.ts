/**
 * Starlings over the hill. At dusk a small flock comes in from the side and turns over the sky
 * together. Three of them have somewhere to go; the rest only watch the birds next to them (see
 * `boids.ts`), and all of them have to bank to turn, flap to climb and may glide on the way down,
 * so a turn runs through them from the front to the back. Now and then something frightens one
 * and the fright runs through the rest. After a while they come down into the tree one by one and
 * sit there, looking about, preening, fluffing up, until a cat, a click or their own restlessness
 * sends them up again.
 *
 * They are the cats' kind of drawing: the same pencil, and lines that boil five times a second.
 */
import { boid, heed, shun, startle, type Boid, type Rules } from "./boids";
import { abs, any, atan2, between, clamp, cos, ease, hypot, max, middle, min, PI, random, round, sin } from "./maths";
import { flying, LIFT, perched, SINK, type Air, type Perch } from "./birds";
import { stage } from "./stage";
import { small } from "../cats/device";

export type Sky = {
  w: number;
  h: number;
  /** Nothing flies above this: the header is there. */
  top: number;
  /** The top of the hill. */
  ground: number;
  /** The bare crown, where they roost. */
  crown: { x: number; y: number; r: number };
  /** Circles to keep out of while flying: the crown, the trunk and the bough, the moon. */
  keep: [x: number, y: number, r: number][];
  /** Where a starling can sit: the top edge of a branch. */
  spots: [number, number][];
  /** Size of the tree, 1 at 290 px. */
  k: number;
};

type Bird = Boid &
  Air & {
    id: number;
    mode: "fly" | "land" | "sit" | "gone";
    /** How fast she goes, how fast she likes to go, and whether she is flapping to get there. */
    sp: number;
    pace: number;
    power: boolean;
    /** Which of the seats is hers, or -1. */
    seat: number;
    face: number;
    /** How she sits, and how she is about to. */
    is: Perch;
    want: Perch;
    /** Until she does something else; until she is off; how much of a hop is left. */
    until: number;
    off: number;
    hop: number;
    /** On her way down: how far along she is, how long it takes, and where from and how fast. */
    t: number;
    long: number;
    way: number[];
  };

const SIT: Perch = { x: 3.4, y: -15.6, look: 1, nod: 0.08, gape: 0, fluff: 0, crouch: 0, tail: 0.65, open: 0 },
  // looking round, twice as often; looking down; preening; fluffed up; singing
  POSES: Partial<Perch>[] = [
    { look: -1 },
    { look: -1 },
    { nod: 0.5, x: 4.6, y: -14.6 },
    { look: -0.55, nod: 1.1, x: 0.8, y: -13.4 },
    { fluff: 1, y: -14.4 },
    { nod: -0.55, gape: 1, y: -16.6, fluff: 0.35 },
  ],
  FAR = 1e4,
  RULES: Rules = { watch: 7, apart: 78, room: 3, align: 1.5, cohere: 1, depth: 0.15 };

export function starlings(host: HTMLElement, signal: AbortSignal, calm: boolean) {
  const on = stage(host.querySelector("#land")!, signal, calm, { every, step, paint, poke }),
    { c, k } = on,
    /** Where the three in front would like to go. `next` is how long until they think of somewhere else. */
    goal = { x: 0, y: 0, z: 1, next: 0 },
    up = () => birds.filter((b) => b.mode === "fly");
  let sky: Sky,
    /** The spots with nothing right above them, where a bird can be seen. */
    seats: [number, number][] = [],
    birds: Bird[] = [],
    unit = 1,
    /** CSS pixels per drawing unit, in the air and on a branch. */
    air = 1,
    perch = 1,
    speed = 1,
    /** What the flock is up to: not here yet, flying, coming down or sitting. */
    state: Bird["mode"] = "gone",
    /** Seconds since that began, and how long it lasts this time. */
    since = 0,
    stay = 1.4,
    pointer = { x: 0, y: 0, t: 0 };
  const now = (what: typeof state, least: number, most: number) => {
    state = what;
    since = goal.next = 0;
    stay = between(least, most);
  };

  function fit(next: Sky) {
    const moved = String(sky?.spots) !== String(next.spots);
    sky = next;
    on.place(0, 0, next.w, next.h);
    unit = min(1.12, max(0.74, next.w / 1300));
    air = 0.72 * unit;
    perch = max(0.5, 0.68 * next.k);
    speed = 135 * unit;
    seats = next.spots.filter(([x, y]) =>
      next.spots.every(([u, v]) => abs(u - x) > 9 * perch || y - v < 3 || y - v > 24 * perch),
    );
    if (!birds.length) {
      birds = Array.from({ length: min(16, max(9, (next.w * next.h) / 90000)) }, (_, id) => ({
        ...boid(0, 0),
        id,
        mode: "gone",
        pace: between(0.95, 1.06),
        seat: -1,
        face: id % 2 || -1,
        is: { ...SIT, ...(calm && id % 3 === 0 && any(POSES)) },
        want: SIT,
        until: between(1.5, 5),
        off: 0,
        hop: 0,
      })) as Bird[]; // the rest comes with launch()
      if (calm) settle(birds);
    } else if (moved) {
      // the tree was drawn again and its branches moved
      const down = birds.filter((b) => b.seat >= 0);
      for (const b of down) b.seat = -1;
      settle(down);
    }
    on.paint();
    on.wake();
  }

  /** A free place on a branch: high up, not too close to anybody, and one that `ok` agrees with. */
  function free(ok = (_x: number, _y: number) => true) {
    let best = -1,
      high = 1e9;
    seats.forEach(([x, y], i) => {
      const at = y + between(0, 90);
      if (at > high || !ok(x, y)) return;
      for (const { seat } of birds)
        if (seat >= 0 && hypot(seats[seat][0] - x, seats[seat][1] - y) < (since > 9 ? 17 : 27) * perch) return;
      high = at;
      best = i;
    });
    return best;
  }
  /** Down at once, without flying there. */
  function settle(who: Bird[]) {
    for (const b of who) {
      b.seat = free();
      b.mode = b.seat < 0 ? "gone" : "sit";
      b.z = FAR;
      if (b.seat >= 0) [b.x, b.y] = seats[b.seat];
    }
  }

  /** Into the air at (x, y), heading for `yaw`. */
  const launch = (b: Bird, x: number, y: number, yaw: number, pitch: number, sp: number) =>
      Object.assign(b, {
        mode: "fly",
        seat: -1,
        x,
        y,
        z: 0,
        yaw,
        pitch,
        sp,
        roll: 0,
        flap: 1,
        beat: 0,
        brake: 0,
        power: true,
        look: 0,
      }),
    /** In from the side where the goal is not. */
    enter = (b: Bird) => {
      const side = goal.x < sky.crown.x ? -1 : 1;
      launch(
        b,
        sky.w / 2 + side * (sky.w / 2 + between(40, 260) * unit),
        sky.top + between(40, 180) * unit,
        side > 0 ? PI : 0,
        0,
        speed,
      );
    };

  /** Up, away from whatever it was, the nearest first. Whoever is not here yet comes. */
  function burst(x: number, y: number, hurry = 1) {
    goal.x = x; // roam() goes for the other side
    for (const b of birds) {
      if (b.mode === "gone") enter(b);
      else if (b.mode === "sit") {
        b.off ||= 0.16 + (hypot(b.x - x, b.y - y) * 0.0012 + between(0, 0.14)) / hurry;
        b.panic = hurry;
      } else if (b.mode === "land") {
        b.mode = "fly";
        b.seat = -1;
        b.panic = 0.9;
      }
      b.fx = x;
      b.fy = y;
    }
    now("fly", 14, 24);
  }

  /**
   * Somewhere else to go: the other side, round through the depth of the sky. Over the crown when
   * it is time to come down.
   */
  function roam() {
    const { x, y, r } = sky.crown,
      down = state === "land";
    goal.next = between(3, 6);
    goal.x = x + (goal.x < x ? 1 : -1) * (down ? r * 1.15 : between(0.2, 0.4) * sky.w);
    goal.y = down ? max(sky.top + 40 * unit, y - r) : between(sky.top + 60 * unit, sky.ground - 210 * unit);
    goal.z = (goal.z > 0 ? -1 : 1) * between(30, 90) * unit;
  }

  /** She looks up: where are the others going, where do I want to be, what is in the way? */
  function aim(b: Bird, all: Bird[]) {
    const m = 100 * unit,
      // where she will be in a moment
      ahead = { ...b, x: b.x + b.vx * 0.8, y: b.y + b.vy * 0.8 },
      over = (v: number, least: number, most: number) => (max(0, least - v) - max(0, v - most)) / m;
    b.look = between(0.08, 0.16);
    heed(b, all, RULES, unit);
    const { to } = b,
      [gx, gy, gz] = [goal.x - b.x, goal.y - b.y, goal.z - b.z],
      g = (all.indexOf(b) < 3 ? 0.95 : 0.3) / (hypot(gx, gy, gz) || 1);
    to.x += gx * g + 2.5 * over(ahead.x, m, sky.w - m);
    to.y += gy * g + 2.5 * over(ahead.y, sky.top + m * 0.5, sky.ground - 1.6 * m) - b.panic * 0.4;
    to.z += gz * g - (b.z / m) * 0.35; // a loose sheet, not a ball
    for (const [x, y, r] of sky.keep) shun(b, x, y, r * 1.1, 2.8, ahead);
    if (pointer.t > 0) shun(b, pointer.x, pointer.y, 120 * unit, 4);
    shun(b, b.fx, b.fy, 1e4, b.panic * 4.6);
  }

  /** She banks and the bank turns her, she flaps and the flapping carries her. */
  function fly(b: Bird, dt: number, lag: number) {
    const { x, y, z } = b.to,
      scared = b.panic > 0.1,
      quick = 1 + b.panic * 1.1,
      top = speed * b.pace * (1 + b.panic * 0.5 + 0.2 * lag),
      climb = clamp(atan2((z * SINK - y) / LIFT, hypot(x, z) || 1), 0.62) + (b.power ? 0.05 : -0.07);
    b.roll += (clamp(round(atan2(z * 0.6, x) - b.yaw) * 1.8, 1) - b.roll) * ease(dt * 6 * quick);
    // while she points straight at you or away she hardly moves on the paper, so she is quick about it
    b.yaw += b.roll * 1.6 * quick * (1 + 0.9 * sin(b.yaw) ** 2) * dt;
    b.pitch += (climb - b.pitch) * ease(dt * 3 * quick);
    // up to speed, not climbing and not turning: wings out, until she has slowed down
    b.power = b.sp < top * (b.power ? 1.01 : 0.92) || b.pitch > 0.11 || scared || abs(b.roll) > 0.5;
    b.sp += b.power ? (top * 1.08 - b.sp) * ease(dt * (1.8 + b.panic * 5)) : -b.sp * 0.15 * dt;
    b.sp -= sin(b.pitch) * 90 * unit * dt;
    wings(b, dt, b.power, 32 * quick + 20 * max(0, b.pitch));
    ahead(b);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    b.panic = max(0, b.panic - dt * 0.7);
  }
  const ahead = (b: Bird) => {
      const l = b.sp * cos(b.pitch);
      b.vx = l * cos(b.yaw);
      b.vz = l * sin(b.yaw);
      b.vy = b.vz * SINK - b.sp * sin(b.pitch) * LIFT;
    },
    wings = (b: Bird, dt: number, flap: boolean, rate: number) => {
      b.flap += (+flap - b.flap) * ease(dt * 9);
      b.beat += rate * dt * b.pace;
    };

  /** Down to a branch in one long swoop that ends a little upwards. */
  function land(b: Bird, dt: number) {
    b.t = min(1, b.t + dt / b.long);
    const [tx, ty] = seats[b.seat],
      { t, x, y, z, long, way } = b,
      left = (1 - t) * long,
      // from where she was, at the speed she had, to `to`, with a little of that speed left
      go = (i: number, to: number, up = 0) =>
        (1 + 2 * t) * (1 - t) ** 2 * way[i] +
        t * t * (3 - 2 * t) * to +
        t * (1 - t) * long * ((1 - t - 0.15 * t) * way[i + 3] + up * t);
    b.x = go(0, tx);
    b.y = go(1, ty - 8 * perch, 0.2 * speed);
    b.z = go(2, 0);
    b.vx = (b.x - x) / dt;
    b.vy = (b.y - y) / dt;
    b.vz = (b.z - z) / dt;
    b.sp = hypot(b.vx, b.vy, b.vz);
    // the last bit upright, wings against the air, feet out
    b.brake += (min(1, max(0, 1.5 - left * 2.6)) - b.brake) * ease(dt * 12);
    const turn = round(atan2(b.vz, b.vx) - b.yaw),
      path = atan2((b.vz * SINK - b.vy) / LIFT, hypot(b.vx, b.vz) || 1);
    b.yaw += clamp(turn, 5 * dt);
    b.roll += (clamp(turn * 1.5, 0.9) * (1 - b.brake) - b.roll) * ease(dt * 7);
    b.pitch += (clamp(path, 0.7) * (1 - b.brake) + b.brake * 0.95 - b.pitch) * ease(dt * 9);
    wings(b, dt, b.brake > 0.1, 40);
    if (t < 1) return;
    // she lands in her knees, wings still out, and then folds up
    Object.assign(b, {
      mode: "sit",
      y: ty,
      z: FAR,
      face: cos(b.yaw) > 0 ? 1 : -1,
      want: SIT,
      until: between(1, 3),
    });
    b.is = { ...SIT, crouch: 1, open: 1, tail: -0.3 };
  }

  /** On a branch: looking about, preening, fluffing up, a song now and then; sometimes she turns round. */
  function sit(b: Bird, dt: number) {
    if (b.off) {
      // down into her knees, then off
      b.off -= dt;
      if (b.off < 0.13) b.want = { ...SIT, crouch: 1, x: 6, y: -13, tail: 0.1, open: 0.2 };
      if (b.off <= 0) {
        b.off = 0;
        launch(
          b,
          b.x,
          b.y - 8 * perch,
          (b.x > b.fx ? 0 : PI) + between(-0.7, 0.7),
          between(0.6, 0.9),
          speed * 0.7,
        );
        return ahead(b);
      }
    }
    for (const q in b.want) {
      const key = q as keyof Perch;
      b.is[key] += (b.want[key] - b.is[key]) * ease(dt * (key === "open" ? 9 : key === "fluff" ? 5 : 16));
    }
    b.hop = max(0, b.hop - dt);
    b.until -= dt;
    if (b.until > 0 || b.off) return;
    b.until = between(1.5, 5);
    if (b.want !== SIT) b.want = SIT;
    else if (random() < 0.2) {
      b.face = -b.face;
      b.hop = 0.22;
    } else {
      b.want = { ...SIT, ...any(POSES) };
      b.until = between(0.6, 2.4);
    }
  }

  function step(dt: number) {
    since += dt;
    pointer.t -= dt;
    goal.next -= dt;
    const all = up(),
      { x, y } = middle(all),
      lead = all[0],
      late = since > stay;
    if (goal.next < 0 || hypot(goal.x - x, goal.y - y) < 80 * unit) roam();
    if (state === "fly") {
      if (late) now("land", 0, 0);
      if (lead && random() < dt / 14) {
        // something only they can see, beside one of them
        const b = any(all);
        startle(all, b.x + between(-50, 50) * unit, b.y + 30 * unit, 80 * unit, 0.95);
      }
    } else if (state === "land") {
      // one after the other, whoever has a branch ahead of her, and the rest keep turning above them
      if (lead && random() < dt * 3) {
        const b = any(all),
          seat = free((x, y) => {
            const l = hypot(x - b.x, y - b.y);
            return since > 9 || (l > 120 * unit && l < 340 * unit && (x - b.x) * b.vx > 0.5 * l * abs(b.vx));
          });
        if (seat >= 0) {
          const l = hypot(seats[seat][0] - b.x, seats[seat][1] - b.y) / speed;
          Object.assign(b, {
            mode: "land",
            seat,
            t: 0,
            long: l / 0.72 + 0.45,
            way: [b.x, b.y, b.z, b.vx, b.vy, b.vz],
          });
        }
      }
      if (!lead && !birds.some((b) => b.mode === "land")) now("sit", 30, 60);
    } else if (late)
      // they come in, or nobody frightened them and one goes and then the others
      burst(sky.crown.x + between(-1, 1) * sky.crown.r, sky.crown.y, 0.35);
    for (const b of all) {
      b.look -= dt;
      if (b.look < 0) aim(b, all);
      fly(b, dt, clamp(((x - b.x) * lead.vx + (y - b.y) * lead.vy) / speed / speed, 1));
    }
    for (const b of birds)
      if (b.mode === "land") land(b, dt);
      else if (b.mode === "sit") sit(b, dt);
  }

  /**
   * Flying, they are drawn sixty to a hundred times a second, whatever the screen, or thirty on a phone.
   * Sitting still, eight times a second is plenty: only a head turns, and the lines boil.
   */
  function every() {
    const still = state === "gone" || (state === "sit" && since > 1 && birds.every((b) => !b.hop));
    return still ? 125 : small ? 32 : 10;
  }

  function paint(boil: number) {
    const { d } = on;
    // the farthest first, and the branches are farther than anybody who is flying
    for (const b of [...birds].sort((p, q) => q.z - p.z)) {
      if (b.mode === "gone") continue;
      k.seed(b.id * 11 + boil);
      if (b.mode === "sit") {
        const h = sin(b.hop * 14);
        k.fade = 1;
        c.setTransform(perch * d * b.face * (1 - h * 0.6), 0, 0, perch * d, b.x * d, (b.y - h * 4 * perch) * d);
        perched(k, b.is);
        continue;
      }
      const near = 1 - clamp(b.z / (130 * unit), 1),
        s = air * (0.8 + 0.2 * near) * d;
      k.fade = min(1, 0.78 + 0.22 * near);
      c.setTransform(s, 0, 0, s, b.x * d, (b.y + 1.2 * b.flap * sin(b.beat) * air) * d);
      flying(k, b);
    }
  }

  function poke(x: number, y: number, fast: boolean, press: boolean) {
    if (!press) pointer = { x, y, t: 0.6 };
    if (!press && !fast) return;
    startle(up(), x, y, (press ? 170 : 90) * unit, press ? 1 : 0.8);
    // they leave the tree when it comes this close
    if (state === "sit" && hypot(x - sky.crown.x, y - sky.crown.y) < sky.crown.r * (press ? 1.3 : 0.8))
      burst(x, y);
  }

  return {
    fit,
    /** A cat moved at (x, y), in the hill's coordinates. Sitting birds nearby leave. */
    cat(x: number, y: number) {
      if (birds.some((b) => b.seat >= 0 && !b.off && hypot(b.x - x, b.y - y) < 100 * unit)) burst(x, y);
    },
    /**
     * Something for a cat at (x, y) to look at: the middle of the flock while it flies, or the
     * nearest bird on a branch once they have settled.
     */
    look(x: number, y: number) {
      if (state !== "sit") {
        const all = up().filter((b) => b.x > 0 && b.x < sky.w);
        return all.length > 5 ? middle(all) : undefined;
      }
      const near = (b: Bird) => hypot(b.x - x, b.y - y),
        b = birds.reduce((p, q) => (near(q) < near(p) ? q : p));
      if (near(b) < 360 * unit) return { x: b.x, y: b.y - 8 * perch };
    },
  };
}
