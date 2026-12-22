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
import { boid, heed, startle, type Boid, type Rules } from "./boids";
import { flying, LIFT, PAPER, perched, SINK, type Air, type Perch } from "./birds";
import { small } from "../cats/device";
import { Pencil } from "../cats/rig/pencil";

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
    mode: "fly" | "land" | "sit" | "gone";
    /** How fast she goes, how fast she likes to go, and whether she is flapping to get there. */
    sp: number;
    pace: number;
    power: boolean;
    seat: number;
    face: number;
    /** How she sits, and how she is about to. */
    is: Perch;
    want: Perch;
    /** Until she does something else; until she is off; how much of a hop is left. */
    until: number;
    off: number;
    hop: number;
    /** On her way down: from where, how fast, and how far along she is. */
    way: number[];
    t: number;
    long: number;
  };

const { random, min, max, hypot, sin, cos, tan, abs, atan2, floor, sign, PI } = Math;
const between = (a: number, b: number) => a + random() * (b - a),
  clamp = (v: number, a: number) => max(-a, min(a, v)),
  round = (a: number) => atan2(sin(a), cos(a)),
  /** How much of the way to go in this step, for something that eases at `rate`. */
  ease = (rate: number) => 1 - Math.exp(-rate);
const SIT: Perch = { x: 3.4, y: -15.6, look: 1, nod: 0.08, gape: 0, fluff: 0, crouch: 0, tail: 0.65, open: 0 },
  POSES: Partial<Perch>[] = [
    { look: -1, x: 2.6 },
    { look: -1, x: 2.6 },
    { nod: 0.5, x: 4.6, y: -14.6 },
    { look: -0.55, nod: 1.1, x: 0.8, y: -13.4, fluff: 0.3 },
    { fluff: 1, y: -14.4, tail: 0.4 },
    { nod: -0.55, gape: 1, y: -16.6, x: 3.8, fluff: 0.35 },
  ];
const RULES: Rules = { watch: 7, apart: 78, room: 3, align: 1.5, cohere: 1, depth: 0.15 };

export function starlings(host: HTMLElement, signal: AbortSignal, calm: boolean) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1";
  host.querySelector("#land")!.after(canvas);
  const c = canvas.getContext("2d")!,
    k = new Pencil(c, PAPER);
  let sky: Sky | undefined,
    /** The spots with nothing right above them, where a bird can be seen. */
    seats: [number, number][] = [],
    birds: Bird[] = [],
    rules = RULES,
    unit = 1,
    /** CSS pixels per drawing unit, in the air and on a branch. */
    air = 0.5,
    perch = 0.6,
    speed = 100,
    d = 1,
    state: "away" | "fly" | "roost" | "sat" = "away",
    /** Seconds in the air while anyone could see it, and how long that lasts this time. */
    aloft = 0,
    stay = between(16, 26),
    clock = 0,
    hawk = between(10, 18),
    running = false,
    seen = true,
    last = 0,
    drawn = 0,
    timer = 0,
    from = 1,
    pointer = { x: -1e4, y: -1e4, t: 0 };
  /** Where the three in front would like to go. `next` is how long until they think of somewhere else. */
  const goal = { x: 0, y: 0, z: 1, next: 0 };

  function fit(next: Sky) {
    const first = !sky,
      moved = !sky || sky.spots.length !== next.spots.length || sky.spots[0]?.join() !== next.spots[0]?.join();
    sky = next;
    d = min(2, devicePixelRatio || 1);
    canvas.width = next.w * d;
    canvas.height = next.h * d;
    unit = min(1.12, max(0.74, next.w / 1300));
    air = 0.72 * unit;
    perch = max(0.5, 0.68 * next.k);
    speed = 135 * unit;
    rules = { ...RULES, apart: RULES.apart * unit };
    seats = next.spots.filter(([x, y]) =>
      next.spots.every(([u, v]) => abs(u - x) > 9 * perch || y - v < 3 || y - v > 24 * perch),
    );
    if (first) {
      birds = Array.from({ length: Math.round(min(16, max(9, (next.w * next.h) / 90000))) }, () => ({
        ...boid(-1e4, -1e4),
        mode: "gone",
        yaw: 0,
        pitch: 0,
        roll: 0,
        beat: random() * 7,
        flap: 1,
        brake: 0,
        sp: speed,
        pace: between(0.95, 1.06),
        power: true,
        seat: -1,
        face: random() < 0.5 ? -1 : 1,
        is: { ...SIT },
        want: SIT,
        until: between(1, 6),
        off: 0,
        hop: 0,
        way: [],
        t: 0,
        long: 1,
      }));
      if (calm) {
        settle(birds);
        for (const b of birds) if (random() < 0.4) Object.assign(b.is, POSES[floor(random() * 5)]);
        state = "sat";
      } else timer = window.setTimeout(arrive, 1400);
    } else if (moved) {
      // the tree was drawn again and its branches moved
      const down = birds.filter((b) => b.mode === "sit" || b.mode === "land");
      for (const b of down) b.seat = -1;
      settle(down);
    }
    paint();
    wake();
  }

  /** A free place on a branch: high up, not too close to anybody, and one that `ok` agrees with. */
  function free(ok: (x: number, y: number) => boolean) {
    const taken = birds.filter((b) => b.seat >= 0).map((b) => seats[b.seat]);
    let best = -1,
      high = 1e9;
    seats.forEach(([x, y], i) => {
      const at = y + random() * 90;
      if (at > high || !ok(x, y) || taken.some(([u, v]) => hypot(u - x, v - y) < (aloft > 9 ? 17 : 27) * perch)) return;
      high = at;
      best = i;
    });
    return best;
  }
  /** Down at once, without flying there. */
  function settle(who: Bird[]) {
    for (const b of who) {
      b.seat = free(() => true);
      b.mode = b.seat < 0 ? "gone" : "sit";
      if (b.seat >= 0) [b.x, b.y] = seats[b.seat];
      b.z = b.off = 0;
    }
  }

  /** Into the air at (x, y), heading for `yaw`. */
  const launch = (b: Bird, x: number, y: number, yaw: number, pitch: number, sp: number) =>
    Object.assign(b, { mode: "fly", seat: -1, x, y, yaw, pitch, sp, roll: 0, flap: 1, brake: 0, power: true, look: 0 });
  const enter = (b: Bird) =>
    launch(
      b,
      from > 0 ? sky!.w + between(40, 260) * unit : -between(40, 260) * unit,
      goal.y + between(-70, 70) * unit,
      (from > 0 ? PI : 0) + between(-0.2, 0.2),
      0,
      speed,
    );

  function arrive() {
    if (!sky || calm) return;
    if (!seen || document.hidden) {
      timer = window.setTimeout(arrive, 4000);
      return;
    }
    from = random() < 0.65 ? 1 : -1;
    Object.assign(goal, { x: sky.w * (from > 0 ? 0.62 : 0.38), y: sky.top + between(60, 150) * unit, z: 0, next: 5 });
    for (const b of birds) {
      enter(b);
      b.z = between(-40, 40) * unit;
      b.panic = 0;
    }
    state = "fly";
    aloft = 0;
    stay = between(16, 26);
    wake();
  }

  /** Up, away from whatever it was, the nearest first. */
  function burst(x: number, y: number, hurry = 1) {
    if (!sky || calm) return;
    let any = false;
    for (const b of birds) {
      if (b.mode === "gone")
        enter(b); // the ones who found no seat come back from where they went
      else if (b.mode === "sit" && !b.off) {
        any = true;
        b.off = 0.16 + (hypot(b.x - x, b.y - y) * 0.0012 + random() * 0.14) / hurry;
        b.panic = min(1, hurry);
      } else if (b.mode === "land") {
        any = true;
        b.mode = "fly";
        b.seat = -1;
        b.panic = 0.9;
      }
      b.fx = x;
      b.fy = y;
    }
    if (!any && state !== "sat") return;
    const side = x > sky.crown.x ? -1 : 1;
    Object.assign(goal, { x: sky.crown.x + side * sky.crown.r * 1.5, y: sky.top + 70 * unit, z: 60 * unit, next: 3 });
    state = "fly";
    aloft = 0;
    stay = between(14, 24);
    clearTimeout(timer);
    wake();
  }

  /** Somewhere else to go: mostly the other side, and round through the depth of the sky. Over the crown when it is time to come down. */
  function roam() {
    const s = sky!,
      side = goal.x < s.w / 2 ? 1 : -1,
      { x, y, r } = s.crown;
    goal.next = between(3, 6);
    goal.z = -sign(goal.z || 1) * between(30, 90) * unit;
    if (state === "roost") {
      goal.x = x + side * r * 1.15;
      goal.y = max(s.top + 40 * unit, y - r * between(0.7, 1));
      return;
    }
    for (let i = 0; i < 12; i++) {
      goal.x = s.w * (0.5 + (random() < 0.8 ? side : -side) * between(0.1, 0.4));
      goal.y = between(s.top + 60 * unit, s.ground - 210 * unit);
      if (s.keep.every(([kx, ky, kr]) => hypot(kx - goal.x, ky - goal.y) > kr + 50 * unit)) return;
    }
  }

  /** She looks up: where are the others going, where do I want to be, what is in the way? */
  function aim(b: Bird, all: Bird[], leads: boolean, left: boolean) {
    const s = sky!,
      m = 100 * unit,
      to = b.to,
      // where she will be in a moment
      x = b.x + b.vx * 0.8,
      y = b.y + b.vy * 0.8;
    b.look = between(0.08, 0.16);
    heed(b, all, rules);
    const [gx, gy, gz] = left ? [from * 400, -60, 0] : [goal.x - b.x, goal.y - b.y, goal.z - b.z],
      g = (left ? 3 : leads ? 0.95 : 0.3) / (hypot(gx, gy, gz) || 1);
    to.x += gx * g;
    to.y += gy * g;
    to.z += gz * g - (b.z / m) * 0.35; // a loose sheet, not a ball
    if (!left) to.x += max(0, m - x) / m - max(0, x - s.w + m) / m;
    to.y += (max(0, s.top + m * 0.5 - y) * 3 - max(0, y - s.ground + 1.6 * m) * 2) / m;
    for (const [ox, oy, r] of s.keep) {
      const l = hypot(x - ox, y - oy) || 1;
      if (l > r + 20 * unit) continue;
      const push = 2.6 * (1.15 - l / r);
      to.x += ((x - ox) / l) * push;
      to.y += ((y - oy) / l) * push;
    }
    const ex = b.x - pointer.x,
      ey = b.y - pointer.y,
      e = hypot(ex, ey) || 1;
    if (pointer.t > 0 && e < 120 * unit) {
      to.x += (ex / e) * 2;
      to.y += (ey / e) * 2;
    }
    if (b.panic > 0.05) {
      const ax = b.x - b.fx,
        ay = b.y - b.fy,
        a = (b.panic * 5) / (hypot(ax, ay) || 1);
      to.x += ax * a;
      to.y += ay * a - b.panic * 0.4;
    }
  }

  /** She banks and the bank turns her, she flaps and the flapping carries her. */
  function fly(b: Bird, dt: number, lag: number) {
    const { x, y, z } = b.to,
      quick = 1 + b.panic * 1.1,
      // while she points straight at you or away she hardly moves on the paper, so she is quick about it
      deep = 1 + 0.9 * sin(b.yaw) ** 2,
      top = speed * b.pace * (1 + b.panic * 0.5 + 0.2 * lag),
      climb = clamp(atan2((z * SINK - y) / LIFT, hypot(x, z) || 1), 0.62) + (b.power ? 0.05 : -0.07);
    b.roll += (clamp(round(atan2(z * 0.6, x) - b.yaw) * 1.8, 1) - b.roll) * ease(dt * 6 * quick);
    b.yaw += tan(b.roll) * 1.25 * quick * deep * dt;
    b.pitch += (climb - b.pitch) * ease(dt * 3 * quick);
    if (b.power) {
      b.sp += (top * 1.08 - b.sp) * ease(dt * (1.8 + b.panic * 5));
      // fast enough, and not climbing: wings out
      if (b.sp > top * 1.01 && b.pitch < 0.08 && b.panic < 0.1 && abs(b.roll) < 0.45 && random() < dt * 4) b.power = false;
    } else {
      b.sp *= 1 - 0.15 * dt;
      if (b.sp < top * 0.92 || b.pitch > 0.14 || b.panic > 0.1 || abs(b.roll) > 0.6) b.power = true;
    }
    b.sp -= sin(b.pitch) * 90 * unit * dt;
    wings(b, dt, b.power ? 1 : 0, 5 * quick + 3 * max(0, b.pitch));
    b.brake = 0;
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
    wings = (b: Bird, dt: number, flap: number, hz: number) => {
      b.flap += (flap - b.flap) * ease(dt * 9);
      b.beat += min(0.3, hz * dt) * 2 * PI * b.pace;
    };

  /** Down to a branch in one long swoop that ends a little upwards. */
  function approach(b: Bird, seat: number) {
    const [tx, ty] = seats[seat],
      y = ty - 8 * perch,
      way = hypot(tx - b.x, y - b.y);
    b.mode = "land";
    b.seat = seat;
    b.t = 0;
    b.long = way / (speed * 0.72) + 0.45;
    const l = b.long,
      dir = clamp((tx - b.x) / (60 * unit), 1);
    b.way = [b.x, b.vx * l, tx, dir * speed * 0.16 * l, b.y, b.vy * l, y, -speed * 0.2 * l, b.z, b.vz * l, 0, 0];
  }
  function land(b: Bird, dt: number) {
    b.t = min(1, b.t + dt / b.long);
    const t = b.t,
      t2 = t * t,
      t3 = t2 * t,
      left = (1 - t) * b.long,
      go = (i: number) => {
        const [p, v, q, w] = b.way.slice(i, i + 4);
        return [
          (2 * t3 - 3 * t2 + 1) * p + (t3 - 2 * t2 + t) * v + (3 * t2 - 2 * t3) * q + (t3 - t2) * w,
          ((6 * t2 - 6 * t) * (p - q) + (3 * t2 - 4 * t + 1) * v + (3 * t2 - 2 * t) * w) / b.long,
        ];
      };
    [[b.x, b.vx], [b.y, b.vy], [b.z, b.vz]] = [go(0), go(4), go(8)];
    b.sp = hypot(b.vx, b.vy, b.vz);
    // the last bit upright, wings against the air, feet out
    b.brake += (min(1, max(0, 1.5 - left * 2.6)) - b.brake) * ease(dt * 12);
    const turn = round((abs(b.vx) > 4 ? atan2(b.vz, b.vx) : b.vx > 0 ? 0 : PI) - b.yaw);
    b.yaw += clamp(turn, 5 * dt);
    b.roll += (clamp(turn * 1.5, 0.9) * (1 - b.brake) - b.roll) * ease(dt * 7);
    const path = atan2((b.vz * SINK - b.vy) / LIFT, hypot(b.vx, b.vz) || 1);
    b.pitch += (clamp(path, 0.7) * (1 - b.brake) + b.brake * 0.95 - b.pitch) * ease(dt * 9);
    wings(b, dt, b.brake > 0.1 || b.vy < -20 ? 1 : 0, 6.5);
    if (t < 1) return;
    b.mode = "sit";
    [b.x, b.y] = seats[b.seat];
    b.z = b.panic = b.off = 0;
    b.face = cos(b.yaw) > 0 ? 1 : -1;
    // she lands in her knees, wings still out, and then folds up
    b.is = { ...SIT, crouch: 1, open: 1, tail: -0.3, y: -14 };
    b.want = SIT;
    b.until = between(1, 3);
  }

  /** On a branch: looking about, preening, fluffing up, a song now and then; sometimes a hop along, or round. */
  function sit(b: Bird, dt: number) {
    const { is, want } = b;
    if (b.off) {
      // down into her knees, then off
      b.off -= dt;
      if (b.off < 0.13) b.want = { ...SIT, crouch: 1, x: 6, y: -13, tail: 0.1, open: 0.2 };
      if (b.off <= 0) {
        const away = b.x > b.fx ? 0 : PI;
        launch(b, b.x, b.y - 8 * perch, away + between(-0.7, 0.7), between(0.6, 0.9), speed * 0.7);
        b.beat = b.off = 0;
        ahead(b);
        return;
      }
    }
    for (const q in want) {
      const key = q as keyof Perch;
      is[key] += (want[key] - is[key]) * ease(dt * (key === "open" ? 9 : key === "fluff" ? 5 : 16));
    }
    b.hop = max(0, b.hop - dt);
    b.until -= dt;
    if (b.until > 0 || b.off) return;
    if (want !== SIT) {
      b.want = SIT;
      b.until = between(1.5, 6);
      return;
    }
    const r = random();
    if (r < 0.2) {
      b.face = -b.face;
      b.hop = 0.22;
      b.until = between(1, 4);
      return;
    }
    const i = floor(random() * POSES.length);
    b.want = { ...SIT, ...POSES[i] };
    b.until = i < 3 ? between(0.4, 1.4) : between(1.2, 3);
  }

  function update(dt: number) {
    const s = sky!;
    clock += dt;
    const up = birds.filter((b) => b.mode === "fly"),
      n = up.length || 1,
      mx = up.reduce((a, b) => a + b.x / n, 0),
      my = up.reduce((a, b) => a + b.y / n, 0);
    aloft += dt;
    goal.next -= dt;
    if (goal.next < 0 || hypot(goal.x - mx, goal.y - my) < 80 * unit) roam();
    if (state === "fly") {
      if (aloft > stay) {
        state = "roost";
        aloft = 0;
        goal.next = 0;
      }
      hawk -= dt;
      if (hawk < 0 && up.length) {
        // something only they can see, on one side of them
        hawk = between(10, 18);
        const b = up[floor(random() * n)],
          a = random() * PI * 2;
        startle(up, b.x + cos(a) * 50 * unit, b.y + sin(a) * 50 * unit, 80 * unit, 0.95);
      }
    } else if (state === "roost") {
      // one after the other, whoever has a branch ahead of her, and the rest keep turning above them
      if (up.length && random() < dt * 3) {
        const b = up[floor(random() * n)],
          seat = free((x, y) => {
            const l = hypot(x - b.x, y - b.y);
            return aloft > 9 || (l > 120 * unit && l < 340 * unit && (x - b.x) * b.vx > 0.5 * l * abs(b.vx));
          });
        if (seat >= 0) approach(b, seat);
      }
      if (birds.every((b) => b.mode === "sit" || b.mode === "gone")) {
        state = "sat";
        timer = window.setTimeout(restless, between(30, 60) * 1000);
      }
    }
    const v = hypot(up[0]?.vx, up[0]?.vy) || 1;
    up.forEach((b, i) => {
      const left = state === "roost" && aloft > 14; // no seat left: off over the side
      b.look -= dt;
      if (b.look < 0) aim(b, up, i < 3, left);
      fly(b, dt, clamp((((mx - b.x) * b.vx + (my - b.y) * b.vy) / v / unit) * 0.008, 1));
      if (left && (b.x < -80 || b.x > s.w + 80)) b.mode = "gone";
    });
    for (const b of birds)
      if (b.mode === "land") land(b, dt);
      else if (b.mode === "sit") sit(b, dt);
    pointer.t -= dt;
  }

  function paint() {
    if (!sky) return;
    const boil = floor(clock * 5) % 3;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    // On the branches first: they are behind whoever is flying.
    birds.forEach((b, i) => {
      if (b.mode !== "sit") return;
      const s = perch * d,
        h = sin((b.hop / 0.22) * PI);
      k.seed(i * 11 + boil);
      k.fade = 1;
      c.setTransform(s * b.face * (1 - h * 0.6), 0, 0, s, b.x * d, (b.y - h * 4 * perch) * d);
      perched(k, b.is);
    });
    birds
      .map((b, i) => ({ b, i }))
      .filter(({ b }) => b.mode === "fly" || b.mode === "land")
      .sort((p, q) => q.b.z - p.b.z)
      .forEach(({ b, i }) => {
        const near = 1 - clamp(b.z / (130 * unit), 1),
          s = air * (0.8 + 0.2 * near) * d;
        k.seed(i * 11 + boil);
        k.fade = min(1, 0.78 + 0.22 * near);
        c.setTransform(s, 0, 0, s, b.x * d, (b.y + 1.2 * b.flap * sin(b.beat) * air) * d);
        flying(k, b);
      });
    c.globalAlpha = 1;
  }

  function restless() {
    if (state !== "sat") return;
    if (!seen || document.hidden) timer = window.setTimeout(restless, 5000);
    else {
      const s = sky!;
      // nobody frightened them: one goes, and then the others
      burst(s.crown.x + (random() - 0.5) * s.crown.r * 2, s.crown.y, 0.35);
    }
  }

  function wake() {
    if (running || calm || !seen || !sky || state === "away") return;
    running = true;
    last = drawn = performance.now();
    requestAnimationFrame(frame);
  }
  /**
   * Flying, they are drawn as often as the screen allows, or thirty times a second on a phone.
   * Sitting still, eight times a second is plenty: only a head turns, and the lines boil.
   */
  function frame(now: number) {
    if (signal.aborted) return;
    const gone = birds.every((b) => b.mode === "gone");
    if (!seen || gone) {
      running = false;
      if (gone && state !== "away") {
        state = "away";
        paint();
        timer = window.setTimeout(arrive, between(20, 40) * 1000);
      }
      return;
    }
    requestAnimationFrame(frame);
    const still = state === "sat" && birds.every((b) => !b.hop && b.is.open < 0.05);
    if (now - drawn < (still ? 125 : small ? 32 : 0)) return;
    drawn = now;
    // time passes at its own pace however far apart the frames are, in steps short enough to steer by
    const dt = min(still ? 0.2 : 0.1, (now - last) / 1000),
      n = still ? 1 : Math.ceil(dt / 0.034);
    last = now;
    for (let i = 0; i < n; i++) update(dt / n);
    paint();
  }

  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  });
  watch.observe(host);
  if (!calm) {
    const up = () => birds.filter((b) => b.mode === "fly"),
      /** Where the pointer is on the hill, if it is there and anybody can see it. */
      where = (e: PointerEvent) => {
        const r = host.getBoundingClientRect(),
          y = e.clientY - r.top;
        return sky && seen && y >= 0 && y <= sky.h ? [e.clientX - r.left, y] : undefined;
      },
      /** They leave the tree when it is this close to the crown, in crowns. */
      flush = (x: number, y: number, reach: number) => {
        const { x: cx, y: cy, r } = sky!.crown;
        if (state === "sat" && hypot(x - cx, y - cy) < r * reach) burst(x, y);
      };
    addEventListener(
      "pointermove",
      (e) => {
        const at = where(e);
        if (!at) return;
        const [x, y] = at,
          fast = hypot(x - pointer.x, y - pointer.y) > 40;
        pointer = { x, y, t: 0.6 };
        if (!fast) return;
        startle(up(), x, y, 90 * unit, 0.8);
        flush(x, y, 0.8);
      },
      { passive: true, signal },
    );
    addEventListener(
      "pointerdown",
      (e) => {
        const at = where(e);
        if (!at) return;
        startle(up(), at[0], at[1], 170 * unit);
        flush(at[0], at[1], 1.3);
      },
      { passive: true, signal },
    );
  }
  signal.addEventListener("abort", () => {
    clearTimeout(timer);
    watch.disconnect();
    canvas.remove();
  });

  return {
    fit,
    /** A cat moved at (x, y), in the hill's coordinates. Sitting birds nearby leave. */
    cat(x: number, y: number) {
      if (state !== "sat" && state !== "roost") return;
      const near = birds.some(
        (b) => (b.mode === "sit" || b.mode === "land") && hypot(b.x - x, b.y - y) < 100 * unit,
      );
      if (near) burst(x, y);
    },
    /**
     * Something for a cat at (x, y) to look at: the middle of the flock while it flies, or the
     * nearest bird on a branch once they have settled.
     */
    look(x: number, y: number) {
      if (!sky) return;
      if (state === "sat") {
        let best: Bird | undefined,
          far = 360 * unit;
        for (const b of birds) {
          const l = b.mode === "sit" ? hypot(b.x - x, b.y - y) : Infinity;
          if (l < far) [best, far] = [b, l];
        }
        return best && { x: best.x, y: best.y - 8 * perch };
      }
      const up = birds.filter((b) => b.mode === "fly" && b.x > 0 && b.x < sky!.w),
        n = up.length;
      if (n > 5)
        return { x: up.reduce((a, b) => a + b.x / n, 0), y: up.reduce((a, b) => a + b.y / n, 0) };
    },
  };
}
