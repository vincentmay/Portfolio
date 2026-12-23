/**
 * Starlings over the hill. At dusk a flock comes in from the side and turns over the sky together,
 * far away over the hills and back again, close enough to count their feathers. A few of them have
 * somewhere to go; the rest only watch the birds next to them (see `boids.ts`), and all of them
 * have to bank to turn, flap to climb and may glide on the way down, so a turn runs through them
 * from the front to the back. Now and then something frightens one and the fright runs through the
 * rest. After a while they come down into the tree one by one, as many as it has room for, and
 * pass the time there (`roost.ts`), until a cat, a click or their own restlessness sends them up
 * again.
 *
 * They are the cats' kind of drawing: the same pencil, and lines that boil five times a second.
 */
import { boid, heed, shun, startle, type Boid, type Rules } from "./boids";
import { any, between, clamp, middle, toward, wrapAngle } from "../../lib/maths";
import { flying, LIFT, perched, SINK, type Air } from "./birds";
import { roost, SIT, type Sitting } from "./roost";
import { stage } from "./canvas";
import { small } from "../../lib/device";

const { abs, atan2, cos, hypot, max, min, PI, random, sin } = Math;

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

/** In the air x, y and z are how she really flies, and `seen` is where that puts her on the paper. */
export type Bird = Boid &
  Air &
  Sitting & {
    id: number;
    mode: "fly" | "land" | "sit" | "gone";
    seen: { x: number; y: number };
    /** How big things look where she is. */
    size: number;
    /** How much nearer or farther than the others she likes to be. */
    deep: number;
    /** How fast she goes, how fast she likes to go, and whether she is flapping to get there. */
    sp: number;
    pace: number;
    power: boolean;
    /** Until the wind changes, what it does then, and what is left of a quick flap in between. */
    gust: number;
    wind: number;
    flick: number;
    /** No room in the tree: she leaves on this side. */
    leave: number;
    /** On her way down: how far along she is, how long it takes, and where from and how fast. */
    t: number;
    long: number;
    way: number[];
  };

const RULES: Rules = { watch: 7, apart: 66, room: 5, align: 1.7, cohere: 1, depth: 0 };

export function starlings(host: HTMLElement, signal: AbortSignal, calm: boolean) {
  const on = stage(host.querySelector("#land")!, signal, calm, { every, step, paint, poke }),
    { c, k } = on,
    /** Where the ones in front would like to go. `next` is how long until they think of somewhere else. */
    goal = { x: 0, y: 0, z: 1, next: 0 },
    up = () => birds.filter((b) => b.mode === "fly"),
    seen = (b: Bird) => b.seen;
  let sky: Sky,
    /** The spots with nothing right above them, where a bird can be seen. */
    seats: [number, number][] = [],
    birds: Bird[] = [],
    unit = 1,
    /** CSS pixels per drawing unit, in the air and on a branch. */
    air = 1,
    perch = 1,
    speed = 1,
    /** How far away you stand from where they fly: twice as far looks half as big. */
    eye = 800,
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
    },
    /** The middle of the picture. Everything far away is nearer to it. */
    mid = () => [sky.w / 2, sky.top + (sky.ground - sky.top) * 0.4],
    /** Where (x, y, z) is on the paper, and how big things look there. */
    see = (x: number, y: number, z: number) => {
      const [cx, cy] = mid(),
        size = eye / (eye + max(z, -eye / 2));
      return { x: cx + (x - cx) * size, y: cy + (y - cy) * size, size };
    },
    place = (b: Bird) => {
      const [cx, cy] = mid(),
        { x, y, size } = see(b.x, b.y, b.z);
      b.seen = { x, y };
      b.size = size;
      b.skew = [(x - cx) / eye, (y - cy) / eye];
    };

  function fit(next: Sky) {
    const moved = String(sky?.spots) !== String(next.spots);
    sky = next;
    on.place(0, 0, next.w, next.h);
    unit = min(1.12, max(0.74, next.w / 1300));
    air = 0.7 * unit;
    perch = max(0.5, 0.68 * next.k);
    speed = 135 * unit;
    eye = 800 * unit;
    seats = next.spots.filter(([x, y]) =>
      next.spots.every(([u, v]) => abs(u - x) > 9 * perch || y - v < 3 || y - v > 24 * perch),
    );
    if (!birds.length) {
      birds = Array.from({ length: min(40, max(14, (next.w * next.h) / 37000)) }, (_, id) => ({
        ...boid(0, 0),
        id,
        mode: "gone",
        pace: between(0.95, 1.06),
        deep: between(-1, 1),
        gust: 0,
        wind: 0,
        seat: -1,
        face: id % 2 || -1,
        is: { ...SIT },
        want: SIT,
        until: between(0.5, 5),
        off: 0,
        todo: [],
        hop: 0,
        wary: 0,
        stir: 0,
      })) as unknown as Bird[]; // the rest comes with launch()
      if (calm) {
        settle(birds);
        branch.pose();
      }
    } else if (moved) {
      // the tree was drawn again and its branches moved
      const down = birds.filter((b) => b.seat >= 0);
      for (const b of down) b.seat = -1;
      settle(down);
    }
    on.paint();
    on.wake();
  }

  /** Down at once, without flying there. */
  function settle(who: Bird[]) {
    for (const b of who) {
      b.seat = branch.free();
      b.mode = b.seat < 0 ? "gone" : "sit";
      b.todo = [];
      b.hop = 0;
      if (b.seat >= 0) [b.x, b.y] = seats[b.seat];
      b.seen = b;
    }
  }

  /** Into the air at (x, y), heading for `yaw`. */
  const launch = (b: Bird, x: number, y: number, z: number, yaw: number, pitch: number, sp: number) => {
      Object.assign(b, {
        mode: "fly",
        seat: -1,
        x,
        y,
        z,
        yaw,
        pitch,
        sp,
        roll: 0,
        flap: 1,
        beat: 0,
        brake: 0,
        tuck: 0,
        sway: 0,
        flick: 0,
        leave: 0,
        power: true,
        look: 0,
      });
      ahead(b);
      place(b);
    },
    /** In from the side where the goal is not, one long ribbon of them. */
    enter = (b: Bird) => {
      const side = goal.x < sky.crown.x ? -1 : 1;
      launch(
        b,
        sky.w / 2 + side * (sky.w / 2 + between(60, 60 + 16 * birds.length) * unit),
        sky.top + between(40, 200) * unit,
        between(-60, 120) * unit,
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
        b.todo = [];
      } else if (b.mode === "land") {
        b.mode = "fly";
        b.seat = -1;
        b.panic = 0.9;
        b.todo = [];
      }
      b.leave = 0;
      b.fx = x;
      b.fy = y;
    }
    now("fly", 16, 28);
  }

  /**
   * Somewhere else to go: the other side, and far away if they are near. Over the crown when it is
   * time to come down.
   */
  function roam() {
    const { x, y, r } = sky.crown,
      [cx, cy] = mid(),
      down = state === "land",
      far = !down && goal.z < 150 * unit;
    goal.next = between(3, 6);
    goal.z = (far ? between(260, 480) : between(-90, 60)) * unit;
    const { size } = see(0, 0, goal.z),
      gx = x + (goal.x < x ? 1 : -1) * (down ? r * 1.15 : between(0.2, 0.4) * sky.w),
      gy = down ? max(sky.top + 40 * unit, y - r) : between(sky.top + 60 * unit, sky.ground - 210 * unit);
    goal.x = cx + (gx - cx) / size;
    goal.y = cy + (gy - cy) / size;
  }

  /** She looks up: where are the others going, where do I want to be, what is in the way? */
  function aim(b: Bird, all: Bird[]) {
    const m = 100 * unit,
      // where she will be in a moment, on the paper
      soon = see(b.x + b.vx * 0.8, b.y + b.vy * 0.8, b.z + b.vz * 0.8),
      over = (v: number, least: number, most: number) => (max(0, least - v) - max(0, v - most)) / m;
    b.look = between(0.08, 0.16);
    // they draw together and spread out again as they go
    const rules = { ...RULES, apart: RULES.apart * (1 + 0.2 * sin(since * 0.6)) };
    // by where you see them, or the near ones and the far ones would end up on top of each other
    heed(b, all, rules, unit * b.size, seen);
    const { to } = b,
      [gx, gy, gz] = [goal.x - b.x, goal.y - b.y, goal.z - b.z],
      g = (all.indexOf(b) < all.length / 7 ? 0.95 : 0.3) / (hypot(gx, gy, gz) || 1);
    if (b.leave) to.x += b.leave * 3;
    else to.x += gx * g + 2.5 * over(soon.x, m, sky.w - m);
    to.y += gy * g + 2.5 * over(soon.y, sky.top + m * 0.5, sky.ground - 1.6 * m) - b.panic * 0.4;
    // some of them on the near side and some on the far side
    to.z += gz * g + ((goal.z + b.deep * 190 * unit - b.z) / m) * 0.35;
    // the nearer ones may pass in front of the tree, the others would have to be behind it
    for (const [x, y, r] of sky.keep) shun(b, x, y, r * 1.1, b.z < 0 ? 1.8 : 2.8, soon);
    if (pointer.t > 0) shun(b, pointer.x, pointer.y, 120 * unit, 4, b.seen);
    shun(b, b.fx, b.fy, 1e4, b.panic * 4.6, b.seen);
  }

  /** She banks and the bank turns her, she flaps and the flapping carries her. */
  function fly(b: Bird, dt: number, lag: number) {
    const { x, y, z } = b.to,
      scared = b.panic > 0.1,
      quick = 1 + b.panic * 1.1,
      top = speed * b.pace * (1 + b.panic * 0.5 + 0.2 * lag),
      climb = clamp(atan2((z * SINK - y) / LIFT, hypot(x, z) || 1), -0.62, 0.62) + (b.power ? 0.05 : -0.07);
    live(b, dt, b.power, 0.5);
    b.brake -= b.brake * toward(dt, 8); // she was about to sit down
    b.roll += (clamp(wrapAngle(atan2(z * 0.6, x) - b.yaw) * 1.8, -1, 1) - b.roll) * toward(dt * 6, quick);
    // while she points straight at you or away she hardly moves on the paper, so she is quick about it
    b.yaw += (b.roll * 1.6 * quick * (1 + 0.9 * sin(b.yaw) ** 2) + b.sway * 0.12) * dt;
    b.pitch += (climb + b.sway * 0.05 - b.pitch) * toward(dt * 3, quick);
    // up to speed, not climbing and not turning: wings out, until she has slowed down
    b.power = b.sp < top * (b.power ? 1.01 : 0.92) || b.pitch > 0.11 || scared || abs(b.roll) > 0.5;
    b.sp += b.power ? (top * 1.08 - b.sp) * toward(dt, 1.8 + b.panic * 5) : -b.sp * 0.15 * dt;
    b.sp -= sin(b.pitch) * 90 * unit * dt;
    wings(b, dt, b.power || b.flick > 0, 32 * quick + 20 * max(0, b.pitch));
    ahead(b);
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    b.z += b.vz * dt;
    place(b);
    b.panic = max(0, b.panic - dt * 0.7);
    if (b.leave && abs(b.seen.x - sky.w / 2) > sky.w / 2 + 40 * unit) b.mode = "gone";
  }
  const ahead = (b: Bird) => {
      const l = b.sp * cos(b.pitch);
      b.vx = l * cos(b.yaw);
      b.vz = l * sin(b.yaw);
      b.vy = b.vz * SINK - b.sp * sin(b.pitch) * LIFT;
    },
    /** Nobody glides like a paper plane: the wind tips her, she draws her wings in, and now and then she helps. */
    live = (b: Bird, dt: number, busy: boolean, often: number) => {
      b.gust -= dt;
      b.flick -= dt;
      if (b.gust < 0) {
        b.gust = between(0.15, 0.55);
        b.wind = between(-1, 1);
        if (!busy && random() < often) b.flick = between(0.1, 0.24);
      }
      b.sway += (b.wind - b.sway) * toward(dt, 6);
      const tuck = b.brake > 0.05 ? 0 : clamp(max(0, 0.25 - b.pitch * 1.6 + b.wind * 0.3), -1, 1);
      b.tuck += (tuck - b.tuck) * toward(dt, 5);
    },
    wings = (b: Bird, dt: number, flap: boolean, rate: number) => {
      b.flap += (+flap - b.flap) * toward(dt, 9);
      b.beat += rate * dt * b.pace;
    };

  /** Off to a seat, from the air or from another branch, in one long swoop that ends a little upwards. */
  function swoop(b: Bird, seat: number) {
    const [x, y] = seats[seat],
      l = hypot(x - b.x, y - b.y) / speed;
    Object.assign(b, {
      mode: "land",
      seat,
      t: 0,
      long: l / 0.72 + 0.45,
      way: [b.x, b.y, b.z, b.vx, b.vy, b.vz],
    });
  }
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
    place(b);
    // the last bit upright, wings against the air, feet out
    b.brake += (min(1, max(0, 1.5 - left * 2.6)) - b.brake) * toward(dt, 12);
    const turn = wrapAngle(atan2(b.vz, b.vx) - b.yaw),
      path = atan2((b.vz * SINK - b.vy) / LIFT, hypot(b.vx, b.vz) || 1);
    b.yaw += clamp(turn, -5 * dt, 5 * dt);
    b.roll += (clamp(turn * 1.5, -0.9, 0.9) * (1 - b.brake) - b.roll) * toward(dt, 7);
    b.pitch += (clamp(path, -0.7, 0.7) * (1 - b.brake) + b.brake * 0.95 - b.pitch) * toward(dt, 9);
    live(b, dt, false, 0.6);
    wings(b, dt, b.brake > 0.1 || b.flick > 0 || path > 0.1, 40);
    if (t < 1) return;
    // she lands in her knees, wings still out, and then folds up
    Object.assign(b, {
      mode: "sit",
      y: ty,
      face: cos(b.yaw) > 0 ? 1 : -1,
      want: SIT,
      until: b.todo.length ? 0.2 : between(1, 3),
      hop: 0,
      stir: 1,
    });
    b.seen = b;
    b.is = { ...SIT, crouch: 1, open: 1, tail: -0.3 };
  }
  /** She lets go of the branch. */
  function leap(b: Bird, yaw: number, pitch: number, sp: number) {
    launch(b, b.x, b.y - 8 * perch, 0, yaw, pitch, sp);
  }

  const branch = roost({
    birds: () => birds,
    seats: () => seats,
    size: () => perch,
    unit: () => unit,
    off(b) {
      leap(b, (b.x > b.fx ? 0 : PI) + between(-0.7, 0.7), between(0.6, 0.9), speed * 0.7);
    },
    flit(b, seat) {
      const way = seats[seat][0] > b.x ? 0 : PI;
      leap(b, way + between(-0.4, 0.4), 0.7, speed * 0.62);
      swoop(b, seat);
    },
  });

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
        startle(all, b.seen.x + between(-50, 50) * unit, b.seen.y + 30 * unit, 80 * unit, 0.95, seen);
      }
    } else if (state === "land") {
      // one after the other, whoever has a branch ahead of her, and the rest keep turning above them
      if (lead && random() < dt * 6) {
        const b = any(all),
          seat = branch.free((x, y) => {
            const l = hypot(x - b.x, y - b.y);
            return since > 10 || (l > 120 * unit && l < 360 * unit && (x - b.x) * b.vx > 0.5 * l * abs(b.vx));
          });
        if (seat >= 0) swoop(b, seat);
        // the tree is full: the others go and find another one
        else if (branch.free() < 0) for (const q of all) q.leave ||= b.seen.x > sky.crown.x ? 1 : -1;
      }
      if (!lead && !birds.some((b) => b.mode === "land")) now("sit", 45, 80);
    } else if (late)
      // they come in, or nobody frightened them and one goes and then the others
      burst(sky.crown.x + between(-1, 1) * sky.crown.r, sky.crown.y, 0.35);
    for (const b of all) {
      b.look -= dt;
      if (b.look < 0) aim(b, all);
      fly(b, dt, clamp(((x - b.x) * lead.vx + (y - b.y) * lead.vy) / speed / speed, -1, 1));
    }
    for (const b of birds) if (b.mode === "land") land(b, dt);
    branch.step(dt, state === "sit");
  }

  /**
   * Flying, they are drawn sixty to a hundred times a second, whatever the screen, or thirty on a
   * phone. In the tree half of that will do, and eight times a second while nobody stirs: then only
   * the lines boil.
   */
  function every() {
    const awake = birds.some((b) => b.mode === "fly" || b.mode === "land");
    return awake ? (small ? 32 : 10) : birds.some((b) => b.stir > 0) ? (small ? 32 : 24) : 125;
  }

  function paint(boil: number) {
    const { d } = on,
      sheet = (b: Bird, x: number, y: number, s: number, face = 1) => {
        k.seed(b.id * 11 + boil);
        c.setTransform(s * d * face, 0, 0, s * d, x * d, y * d);
      };
    // the branches first, they are farther than anybody near, and then the farthest of the rest
    k.fade = 1;
    for (const b of birds)
      if (b.mode === "sit") {
        sheet(b, b.x, b.y, perch, b.face);
        perched(k, b.is);
      }
    for (const b of birds.filter((b) => b.mode === "fly" || b.mode === "land").sort((p, q) => q.z - p.z)) {
      const s = air * b.size;
      // the air between you and them
      k.fade = min(1, max(0.5, 0.2 + 0.85 * b.size));
      sheet(b, b.seen.x, b.seen.y + 1.2 * b.flap * sin(b.beat) * s, s);
      flying(k, b, b.size < 0.68);
    }
  }

  function poke(x: number, y: number, fast: boolean, press: boolean) {
    if (!press) pointer = { x, y, t: 0.6 };
    if (!press) branch.notice(x, y, true, true);
    if (!press && !fast) return;
    startle(up(), x, y, (press ? 170 : 90) * unit, press ? 1 : 0.8, seen);
    // they leave the tree when it comes this close
    if (state === "sit" && hypot(x - sky.crown.x, y - sky.crown.y) < sky.crown.r * (press ? 1.3 : 0.8))
      burst(x, y);
  }

  return {
    fit,
    /**
     * A cat moved at (x, y), in the hill's coordinates. The birds near her change branches, and if
     * she gets among them they all leave.
     */
    cat(x: number, y: number) {
      branch.notice(x, y, true);
      if (birds.some((b) => b.mode === "sit" && !b.off && hypot(b.x - x, b.y - y) < 52 * unit)) burst(x, y);
    },
    /**
     * Something for a cat at (x, y) to look at: the middle of the flock while it flies, or the
     * nearest bird on a branch once they have settled. The birds look back.
     */
    look(x: number, y: number) {
      branch.notice(x, y, false);
      if (state !== "sit") {
        const all = up()
          .map(seen)
          .filter((p) => p.x > 0 && p.x < sky.w);
        return all.length > 5 ? middle(all) : undefined;
      }
      const near = (b: Bird) => (b.mode === "gone" ? 1e4 : hypot(b.seen.x - x, b.seen.y - y)),
        b = birds.reduce((p, q) => (near(q) < near(p) ? q : p));
      if (near(b) < 360 * unit) return { x: b.seen.x, y: b.seen.y - 8 * perch };
    },
  };
}
