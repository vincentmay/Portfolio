/**
 * Starlings over the hill. At dusk a small flock comes in from the side and turns over the sky
 * together, flapping and gliding the way starlings do. Now and then something frightens one of
 * them and the fright runs through the rest. After a while they come down into the tree and sit
 * there, looking about, preening, fluffing up, until a cat, a click or their own restlessness
 * sends them up again.
 *
 * They are the cats' kind of drawing: every pose is drawn once with the same pencil (see
 * `birds.ts`) and the lines boil five times a second. A wingbeat is six drawings, shown about
 * twelve times a second, so they move like something drawn and not like something computed.
 */
import { boid, startle, step, type Boid, type Rules } from "./boids";
import { BEAT, drawBirds, FLUFF, FOOT, GLIDE, LAND, LOOK, PREEN, SING, SIT } from "./birds";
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

type Mode = "fly" | "land" | "sit" | "gone";
type Bird = Boid & {
  mode: Mode;
  seat: number;
  face: number;
  /** Drawings into the wingbeat, and seconds of gliding left. */
  flap: number;
  glide: number;
  /** On a branch: what she is doing, and for how much longer. */
  pose: number;
  until: number;
  /** Nose up or down, eased, so she banks instead of twitching. */
  tilt: number;
  /** Her place behind the one in front: how far back, and how far to the side. */
  back: number;
  side: number;
};

const DEPTH = 120;
const { random, min, max, hypot, sin, cos, abs, atan2, floor, PI } = Math;
const between = (a: number, b: number) => a + random() * (b - a);

export function starlings(host: HTMLElement, signal: AbortSignal, calm: boolean) {
  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;z-index:1";
  host.querySelector("#land")!.after(canvas);
  const c = canvas.getContext("2d")!;
  let sky: Sky | undefined,
    art: ReturnType<typeof drawBirds> | undefined,
    birds: Bird[] = [],
    rules: Rules,
    unit = 1,
    /** CSS pixels per drawing unit, in the air and on a branch. */
    air = 0.5,
    perch = 0.6,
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
  /** The one in front. She flies long curves round the sky and the others follow her a little late, so every turn runs back through them. */
  const lead = { x: 0, y: 0, a: 0, w: 0, want: 0, next: 0 };

  function fit(next: Sky) {
    const first = !sky,
      moved = !sky || sky.spots.length !== next.spots.length || sky.spots[0]?.join() !== next.spots[0]?.join();
    sky = next;
    const was = [air, perch, d].join();
    d = min(2, devicePixelRatio || 1);
    canvas.width = next.w * d;
    canvas.height = next.h * d;
    unit = min(1.12, max(0.74, next.w / 1300));
    air = 0.7 * unit;
    perch = max(0.46, 0.6 * next.k);
    if (!art || was !== [air, perch, d].join()) art = drawBirds(air * d, perch * d);
    rules = {
      see: 150 * unit,
      apart: 46 * unit,
      align: 1.2,
      cohere: 0.2,
      separate: 30,
      min: 84 * unit,
      max: 116 * unit,
      steer: 240 * unit,
    };
    if (first) {
      const n = Math.round(min(16, max(9, (next.w * next.h) / 90000)));
      birds = Array.from({ length: n }, () =>
        Object.assign(boid(-1e4, -1e4, 0, 0, 0), {
          mode: "gone" as Mode,
          seat: -1,
          face: random() < 0.5 ? -1 : 1,
          flap: random() * 6,
          glide: 0,
          pose: SIT,
          until: between(1, 6),
          tilt: 0,
          back: between(0, 80) * unit,
          side: between(-70, 70) * unit,
        }),
      );
      if (calm) {
        seat(birds, true);
        state = "sat";
      } else timer = window.setTimeout(arrive, 1400);
    } else if (moved) {
      // the tree was drawn again and its branches moved
      const down = birds.filter((b) => b.mode === "sit" || b.mode === "land");
      for (const b of down) b.seat = -1;
      seat(down, true);
    }
    paint();
    wake();
  }

  /** Give everyone a place on a branch, highest first, not too close together. Whoever finds none flies on. */
  function seat(who: Bird[], now: boolean) {
    const s = sky!,
      gap = 17 * perch,
      taken = birds.filter((b) => b.seat >= 0 && b.mode !== "fly").map((b) => s.spots[b.seat]),
      free = s.spots
        .map((_, i) => i)
        .sort((a, b) => s.spots[a][1] - s.spots[b][1] + (random() - 0.5) * 90);
    for (const b of who) {
      const i = free.find((i) => taken.every(([x, y]) => hypot(x - s.spots[i][0], y - s.spots[i][1]) > gap));
      if (i === undefined) {
        b.mode = now ? "gone" : "fly";
        b.seat = -1;
        continue;
      }
      taken.push(s.spots[i]);
      b.seat = i;
      if (now) {
        b.mode = "sit";
        [b.x, b.y] = s.spots[i];
        b.z = 0;
        b.pose = calm ? [SIT, SIT, LOOK, FLUFF][floor(random() * 4)] : SIT;
      } else b.mode = "land";
    }
  }

  function arrive() {
    if (!sky || calm) return;
    if (!seen || document.hidden) {
      timer = window.setTimeout(arrive, 4000);
      return;
    }
    const s = sky,
      y = s.top + 40 + random() * 120 * unit;
    from = random() < 0.65 ? 1 : -1;
    for (const b of birds) {
      const a = random() * PI * 2,
        r = random() ** 0.5 * 110 * unit;
      Object.assign(b, {
        x: (from > 0 ? s.w + 60 : -60) + from * (cos(a) * r + 120 * random()),
        y: y + sin(a) * r * 0.5,
        z: (random() - 0.5) * DEPTH,
        vx: -from * rules.max,
        vy: (random() - 0.5) * 20,
        vz: 0,
        mode: "fly",
        seat: -1,
        panic: 0,
      });
    }
    Object.assign(lead, { x: from > 0 ? s.w : 0, y, a: from > 0 ? PI : 0, w: 0 });
    state = "fly";
    aloft = 0;
    stay = between(16, 26);
    wake();
  }

  /** Up, all at once, away from whatever it was. */
  function burst(x: number, y: number) {
    if (!sky || calm) return;
    const s = sky;
    let any = false;
    for (const b of birds) {
      if (b.mode === "gone") {
        // the ones who found no seat come back from where they went
        Object.assign(b, {
          x: from > 0 ? s.w + 40 + random() * 80 : -40 - random() * 80,
          y: s.top + random() * 140 * unit,
          z: (random() - 0.5) * DEPTH,
          vx: -from * rules.max,
          vy: 0,
          vz: 0,
          mode: "fly",
        });
        continue;
      }
      if (b.mode === "fly") continue;
      any = true;
      const dx = b.x - x,
        dy = b.y - y - 40,
        d = hypot(dx, dy) || 1,
        v = rules.max * between(0.9, 1.3);
      Object.assign(b, {
        vx: (dx / d) * v * 0.8 + (random() - 0.5) * 60,
        vy: -abs(dy / d) * v - 50,
        vz: (random() - 0.5) * 60,
        z: (random() - 0.5) * 30,
        mode: "fly",
        seat: -1,
        panic: 1,
        fx: dx / d,
        fy: -0.7,
        glide: 0,
      });
    }
    if (!any && state !== "sat") return;
    Object.assign(lead, { x: s.crown.x, y: s.crown.y - s.crown.r, a: -PI / 2 + (x > s.crown.x ? -0.8 : 0.8), w: 0 });
    state = "fly";
    aloft = 0;
    stay = between(14, 24);
    clearTimeout(timer);
    wake();
  }

  /** Turn by a little at a time, now this way, now that; back into the sky near its edges, round the tree, and over the crown when it is time to come down. */
  function fly(dt: number) {
    const s = sky!,
      m = 100 * unit,
      l = lead,
      roost = state === "roost",
      // where she will be in a second: she turns before the edge, not after it
      x = l.x + cos(l.a) * rules.max,
      y = l.y + sin(l.a) * rules.max,
      turn = (to: number) => atan2(sin(to - l.a), cos(to - l.a)),
      [hx, hy] = roost ? [s.crown.x, s.crown.y - s.crown.r] : [s.w / 2, (s.top + s.ground) / 2 - m],
      out = max(
        roost ? (hypot(x - hx, y - hy) - s.crown.r * 1.4) / s.crown.r : 0,
        max(m - x, x - s.w + m, s.top + m * 0.6 - y, y - s.ground + (roost ? 3 : 3.4) * m) / m,
      );
    l.next -= dt;
    if (l.next < 0) {
      l.next = between(1.5, 4);
      l.want = (random() < 0.5 ? -1 : 1) * between(0.15, 0.9);
    }
    let w = l.want;
    if (out > 0) {
      const t = turn(atan2(hy - l.y, hx - l.x)) > 0 ? 1 : -1;
      w += (t * 1.4 - w) * min(1, out * 2);
      l.want = t * abs(l.want); // and once back inside she goes on round the same way
    }
    if (!roost)
      for (const [ox, oy, r] of s.keep) {
        const t = turn(atan2(oy - l.y, ox - l.x));
        if (hypot(ox - x, oy - y) < r * 1.5 && abs(t) < PI / 2) w = t > 0 ? -1.3 : 1.3;
      }
    l.w += (w - l.w) * min(1, dt * 3);
    l.a += l.w * dt;
    l.x += cos(l.a) * rules.max * 0.9 * dt;
    l.y += sin(l.a) * rules.max * 0.9 * dt;
  }

  function update(dt: number) {
    const s = sky!;
    clock += dt;
    let flying = birds.filter((b) => b.mode === "fly");
    if (state === "fly") {
      aloft += dt;
      if (aloft > stay) {
        state = "roost";
        aloft = 0;
      }
      hawk -= dt;
      if (hawk < 0 && flying.length) {
        // something only they can see
        hawk = between(10, 18);
        const b = flying[floor(random() * flying.length)],
          a = random() * PI * 2;
        startle(flying, b.x + cos(a) * 40, b.y + sin(a) * 40, 90 * unit, 0.95);
      }
    }
    if (state === "roost") {
      // a few at a time, the nearest first, and the rest keep turning above them
      aloft += dt;
      const queue = flying
        .filter((b) => hypot(b.x - s.crown.x, b.y - s.crown.y) < s.crown.r * 2.8)
        .sort(() => random() - 0.5)
        .slice(0, Math.ceil(flying.length * dt * (aloft > 6 ? 0.7 : 0.3)));
      if (queue.length) {
        seat(queue, false);
        flying = flying.filter((b) => b.mode === "fly");
      }
      if (!flying.length && birds.every((b) => b.mode !== "land")) {
        state = "sat";
        timer = window.setTimeout(restless, between(30, 60) * 1000);
      }
    }
    fly(dt);
    const lowest = s.ground - 150 * unit,
      ca = cos(lead.a),
      sa = sin(lead.a);
    step(flying, rules, dt, (q, f) => {
      // to her place behind the one in front, wherever that is now
      const b = q as Bird,
        dx = lead.x - ca * b.back - sa * b.side - b.x,
        dy = lead.y - sa * b.back + ca * b.side - b.y,
        e = hypot(dx, dy) || 1,
        v = min(rules.max * 1.2, max(rules.min, e * 1.5));
      f.x += ((dx / e) * v - b.vx) * 1.4;
      f.y += ((dy / e) * v - b.vy) * 1.4;
      f.z -= b.z * 0.8; // a loose sheet, not a ball
      const ex = b.x - pointer.x,
        ey = b.y - pointer.y,
        r = hypot(ex, ey) || 1,
        k = pointer.t > 0 ? max(0, 110 * unit - r) * 20 : 0;
      f.x += (ex / r) * k;
      f.y += (ey / r) * k;
      if (b.y > lowest) f.y -= (b.y - lowest) * 18;
      if (state === "roost" && aloft > 12 && b.seat < 0) f.x += from * 400; // no seat left: off over the side
    });
    for (const b of birds) {
      if (b.mode === "fly") {
        if (state === "roost" && (b.x < -80 || b.x > s.w + 80)) b.mode = "gone";
        // Starlings flap, then glide a little, then flap again. Climbing or frightened, they only flap.
        if (b.glide > 0 && b.vy > -25 && b.panic < 0.2) b.glide -= dt;
        else {
          b.glide = 0;
          const before = floor(b.flap);
          b.flap = (b.flap + dt * (b.panic > 0.2 ? 18 : 12)) % BEAT.length;
          if (floor(b.flap) === 2 && before === 1 && random() < 0.18 && b.panic < 0.2)
            b.glide = between(0.4, 1.4); // wings out
        }
        // a bird does not flip round in the air: it turns once it has really gone the other way
        if (abs(b.vx) > 40 * unit && (b.vx > 0 ? 1 : -1) !== b.face) b.face = -b.face;
        b.tilt += (max(-0.45, min(0.45, atan2(b.vy, abs(b.vx) + 1))) - b.tilt) * min(1, dt * 5);
        continue;
      }
      if (b.mode === "sit") {
        // looking about, preening, fluffing up, a song now and then; sometimes she turns round
        b.until -= dt;
        if (b.until < 0) {
          if (b.pose !== SIT) {
            b.pose = SIT;
            b.until = between(2, 7);
          } else {
            const r = random();
            if (r < 0.15) b.face = -b.face;
            b.pose = r < 0.45 ? LOOK : r < 0.7 ? PREEN : r < 0.88 ? FLUFF : SING;
            b.until = b.pose === LOOK ? between(0.5, 1.6) : between(1, 3);
          }
        }
        continue;
      }
      if (b.mode !== "land") continue;
      // Coming in: slow down, drop in, fold up.
      const [tx, ty] = s.spots[b.seat],
        dx = tx - b.x,
        dy = ty - b.y,
        dist = hypot(dx, dy),
        want = min(rules.max, dist * 2.2 + 20 * unit),
        ease = min(1, dt * 4);
      b.vx += ((dx / (dist || 1)) * want - b.vx) * ease;
      b.vy += ((dy / (dist || 1)) * want - b.vy) * ease;
      b.z -= b.z * ease;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      if (abs(b.vx) > 8) b.face = b.vx > 0 ? 1 : -1;
      if (dist < 3) {
        b.mode = "sit";
        b.x = tx;
        b.y = ty;
        b.z = 0;
        b.pose = SIT;
        b.until = between(1.5, 5);
      }
    }
    pointer.t -= dt;
  }

  function paint() {
    if (!sky || !art) return;
    const boil = floor(clock * 5) % 3;
    c.setTransform(1, 0, 0, 1, 0, 0);
    c.clearRect(0, 0, canvas.width, canvas.height);
    // On the branches first: they are behind whoever is flying.
    for (const b of birds) {
      if (b.mode !== "sit") continue;
      const s = perch * d;
      c.setTransform(s * b.face, 0, 0, s, b.x * d, (b.y - FOOT * perch) * d);
      art.tree.show(c, boil, b.pose);
    }
    const up = birds.filter((b) => b.mode === "fly" || b.mode === "land").sort((a, b) => a.z - b.z);
    for (const b of up) {
      const near = min(1, max(0, (b.z + DEPTH * 0.5) / DEPTH)),
        s = air * (0.7 + 0.3 * near) * d,
        // nose up when climbing, down when diving, never upside down
        tilt = b.mode === "land" ? max(-0.5, min(0.5, atan2(b.vy, abs(b.vx) + 1))) : b.tilt,
        cs = cos(tilt) * s,
        sn = sin(tilt) * s,
        pose = b.mode === "land" ? LAND : b.glide > 0 ? GLIDE : floor(b.flap);
      c.globalAlpha = 0.82 + 0.18 * near;
      c.setTransform(cs * b.face, sn, -sn * b.face, cs, b.x * d, b.y * d);
      art.air.show(c, boil, pose);
    }
    c.globalAlpha = 1;
  }

  function restless() {
    if (state !== "sat") return;
    if (!seen || document.hidden) timer = window.setTimeout(restless, 5000);
    else {
      const s = sky!;
      burst(s.crown.x + (random() - 0.5) * s.crown.r, s.crown.y + s.crown.r);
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
   * Sitting, eight times a second is plenty: only a head turns, and the lines boil.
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
    const every = state === "sat" ? 125 : small ? 32 : 0;
    if (now - drawn < every) return;
    drawn = now;
    // while they sit the frames are further apart, but time still passes at its own pace
    const dt = min(every > 32 ? 0.2 : 0.05, (now - last) / 1000);
    last = now;
    if (dt > 0) update(dt);
    paint();
  }

  const watch = new IntersectionObserver(([e]) => {
    seen = e.isIntersecting;
    wake();
  });
  watch.observe(host);
  if (!calm) {
    const where = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      return [e.clientX - r.left, e.clientY - r.top];
    };
    addEventListener(
      "pointermove",
      (e) => {
        if (!sky || !seen) return;
        const [x, y] = where(e);
        if (y > sky.h || y < 0) return;
        const fast = hypot(x - pointer.x, y - pointer.y) > 40;
        pointer = { x, y, t: 0.6 };
        if (fast)
          startle(
            birds.filter((b) => b.mode === "fly"),
            x,
            y,
            90 * unit,
            0.8,
          );
        if (state === "sat" && fast && hypot(x - sky.crown.x, y - sky.crown.y) < sky.crown.r * 0.8)
          burst(x, y);
      },
      { passive: true, signal },
    );
    addEventListener(
      "pointerdown",
      (e) => {
        if (!sky || !seen) return;
        const [x, y] = where(e);
        if (y > sky.h || y < 0) return;
        startle(
          birds.filter((b) => b.mode === "fly"),
          x,
          y,
          170 * unit,
          1,
        );
        if (state === "sat" && hypot(x - sky.crown.x, y - sky.crown.y) < sky.crown.r * 1.3)
          burst(x, y);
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
      if (state !== "fly" && state !== "roost") return;
      let cx = 0,
        cy = 0,
        n = 0;
      for (const b of birds)
        if (b.mode === "fly" && b.x > 0 && b.x < sky.w) {
          cx += b.x;
          cy += b.y;
          n++;
        }
      return n > 5 ? { x: cx / n, y: cy / n } : undefined;
    },
  };
}
