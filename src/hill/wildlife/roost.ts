/**
 * Starlings on a branch, and how they pass the time there: look about, preen, shuffle along, have
 * a stretch, sing, doze, and fall out over a spot. They keep an eye on the pointer and on the cats,
 * lose interest after a while, and make room for a hand that comes too close.
 */
import { any, between, clamp, toward } from "../../lib/maths";
import type { Perch } from "./birds";
import type { Bird } from "./starlings";

const { abs, atan2, hypot, max, PI, random, sin } = Math;

/** A pose, how long she holds it, and what else happens as she takes it up. */
type Beat = [time: number, pose: Partial<Perch>, then?: () => void];
export type Sitting = {
  /** Which of the seats is hers, or -1, and which way she faces. */
  seat: number;
  face: number;
  /** How she sits, and how she is about to. */
  is: Perch;
  want: Perch;
  /** What comes next, and how long until then. */
  todo: Beat[];
  until: number;
  /** Until she is off. */
  off: number;
  /** What is left of a hop, of how long, and from where to where and how high. */
  hop: number;
  leg: [long: number, x: number, y: number, u: number, v: number, up: number];
  /** For how much longer she watches somebody; below 0, for how long they bore her. */
  wary: number;
  /** For how much longer there is something to see. */
  stir: number;
};
/** Somebody to keep an eye on: how long since they were last seen, and since they last moved. */
type Eyed = { x: number; y: number; hand: boolean; seen: number; moved: number };

export const SIT: Perch = {
  x: 3.4,
  y: -15.6,
  look: 1,
  nod: 0.08,
  gape: 0,
  fluff: 0,
  crouch: 0,
  tail: 0.65,
  open: 0,
  shut: 0,
};

const again = (n: number, ...beats: Beat[]) => Array.from({ length: n | 0 }, () => beats).flat(),
  /** All her feathers up, and a good shake. */
  shake = (): Beat[] => [
    [0.25, { fluff: 1, y: -14.4 }],
    ...again(4, [0.05, { fluff: 1, x: 4.8, tail: 0.95 }], [0.05, { fluff: 1, x: 2, tail: 0.35 }]),
    [0.3, { fluff: 0.5 }],
  ],
  sing = (): Beat[] =>
    again(
      between(5, 11),
      [0.1, { nod: -0.55, gape: 1, y: -16.8, fluff: 0.4, open: 0.16 }],
      [0.08, { nod: -0.45, gape: 0.25, y: -16.4, fluff: 0.4, open: 0.04 }],
    ),
  /** The things she can do without going anywhere, the likelier ones twice. */
  HABITS: (() => Beat[])[] = [
    // over her shoulder, and down
    () => [
      [between(0.5, 1.7), { look: -1 }],
      [between(0.3, 1), { look: 1, nod: 0.5, x: 4.6, y: -14.6 }],
    ],
    () => [
      [between(0.4, 1.2), { look: -1, nod: -0.2 }],
      [between(0.4, 1.2), { y: -16.4, nod: -0.25 }],
    ],
    // her back, under a wing, and her front
    () => [
      ...again(
        between(4, 9),
        [0.13, { look: -0.7, nod: 1.15, x: 0.5, y: -13, fluff: 0.35 }],
        [0.11, { look: -0.7, nod: 0.75, x: 1, y: -13.8, fluff: 0.35 }],
      ),
      ...shake(),
    ],
    () =>
      again(
        between(4, 8),
        [0.14, { look: -1, nod: 0.95, x: 0.4, y: -12.6, open: 0.4 }],
        [0.12, { look: -1, nod: 0.6, x: 0.8, y: -13.4, open: 0.34 }],
      ),
    () =>
      again(
        between(3, 7),
        [0.13, { nod: 1.35, x: 3.9, y: -12.6, fluff: 0.45 }],
        [0.14, { nod: 1, x: 4.3, y: -13.6, fluff: 0.45 }],
      ),
    shake,
    sing,
    // a long stretch, one end first and then the other
    () => [
      [0.3, { crouch: 0.7, x: 6, y: -13.4 }],
      [between(0.6, 1.1), { open: 1, x: 5.4, y: -14.6, tail: 0.2 }],
      [0.35, { open: 0.5, y: -16.6, tail: 0.4 }],
    ],
    // forty winks
    () => [[between(4, 10), { x: 2.2, y: -13.2, nod: 0.4, fluff: 0.9, tail: 0.8, shut: 1 }], ...shake()],
  ];

export function roost(tree: {
  birds(): Bird[];
  seats(): [number, number][];
  /** CSS pixels per drawing unit on a branch, and for everything else. */
  size(): number;
  unit(): number;
  /** She is in the air, or on her way to another branch. */
  off(b: Bird): void;
  flit(b: Bird, seat: number): void;
}) {
  let eyed: Eyed[] = [],
    /** Until two of them want the same spot. */
    row = 8;
  const { birds, seats, size } = tree,
    far = (seat: number, x: number, y: number) => hypot(seats()[seat][0] - x, seats()[seat][1] - y),
    /** Nobody within `gap` of that seat, apart from `but`. */
    clear = (seat: number, gap: number, ...but: Bird[]) =>
      birds().every((b) => b.seat < 0 || but.includes(b) || far(seat, ...seats()[b.seat]) > gap * size()),
    /** On her way to another seat, and not to be stopped halfway. */
    going = (b: Bird) => b.hop > 0 || (b.todo.length > 0 && far(b.seat, b.x, b.y) > size()),
    settled = () => birds().filter((b) => b.mode === "sit" && !b.off && !going(b));

  /** A free place on a branch: high up, not too close to anybody, and one that `ok` agrees with. */
  function free(ok = (_x: number, _y: number) => true, gap = 27, ...but: Bird[]) {
    let best = -1,
      high = 1e9;
    seats().forEach(([x, y], i) => {
      const at = y + between(0, 90);
      if (at > high || !ok(x, y) || !clear(i, gap, ...but)) return;
      high = at;
      best = i;
    });
    return best;
  }

  /** One hop, `up` drawing units high, to somewhere else or on the spot. */
  function hop(b: Bird, x: number, y: number, long: number, up: number) {
    b.leg = [long, b.x, b.y, x, y, up * size()];
    b.hop = long;
    b.stir = long + 0.4;
  }
  /** Over to another seat, on foot if it is on the same branch and on the wing if it is far. */
  function go(b: Bird, seat: number) {
    const [x, y] = seats()[seat],
      l = hypot(x - b.x, y - b.y) / size();
    b.seat = seat;
    if (l > 62) return tree.flit(b, seat);
    if (abs(x - b.x) > 2) b.face = x > b.x ? 1 : -1;
    const near = l < 26 && abs(y - b.y) < 0.5 * abs(x - b.x),
      n = near ? Math.ceil(l / 5) : 1,
      [u, v] = [b.x, b.y];
    b.todo = [
      [near ? 0.01 : 0.12, near ? {} : { crouch: 1, x: 5 }],
      ...Array.from({ length: n }, (_, i): Beat => {
        const q = (i + 1) / n;
        return [
          near ? 0.17 : 0.34,
          near ? { x: i % 2 ? 4.8 : 3, crouch: 0.15 } : { open: 1, x: 5, tail: 0.1 },
          () => hop(b, u + (x - u) * q, v + (y - v) * q, near ? 0.12 : 0.3, near ? 1.2 : 9),
        ];
      }),
      [0.15, near ? {} : { crouch: 0.8, open: 0.3 }],
      ...b.todo,
    ];
    b.until = 0;
  }
  /** Somewhere else in the tree, `from` at least that far from (x, y). */
  function away(b: Bird, x: number, y: number, from: number, most: number) {
    const seat = free((u, v) => hypot(u - x, v - y) > from && hypot(u - b.x, v - b.y) < most, 20, b);
    if (seat < 0) return false;
    b.todo = [];
    go(b, seat);
    return true;
  }

  /** One of them comes and sits down right beside another. There are words, and one of them goes. */
  function quarrel() {
    const all = settled().filter((b) => b.wary <= 0),
      host = any(all);
    if (!host) return;
    const { x, y } = host,
      s = size(),
      seat = seats().findIndex((_, i) => {
        const l = far(i, x, y);
        return l > 14 * s && l < 25 * s && clear(i, 17, host);
      }),
      guest = all
        .filter((b) => b !== host)
        .reduce<Bird | undefined>((p, b) => (p && hypot(p.x - x, p.y - y) < hypot(b.x - x, b.y - y) ? p : b), undefined);
    if (seat < 0 || !guest || hypot(guest.x - x, guest.y - y) > 220 * tree.unit()) return;
    const lunges = (n: number) =>
        again(
          n,
          [0.12, { gape: 1, x: 7.4, y: -13.8, open: 1, nod: 0.05, tail: 0.15 }],
          [0.13, { gape: 0.6, x: 2.4, y: -16.2, open: 0.3, nod: -0.1 }],
        ),
      words = () => {
        if (host.mode !== "sit" || host.off || going(host) || guest.mode !== "sit") return;
        const n = between(3, 7),
          [loser, winner] = random() < 0.5 ? [host, guest] : [guest, host];
        guest.face = host.x > guest.x ? 1 : -1;
        host.face = -guest.face;
        host.wary = guest.wary = -3;
        guest.todo = lunges(n);
        host.todo = [[0.1, { y: -16.8, fluff: 0.6 }], ...lunges(n)];
        host.until = 0;
        loser.todo.push([0.1, { crouch: 1 }, () => away(loser, winner.x, winner.y, 34 * size(), 260 * tree.unit())]);
        winner.todo.push([0.5, { y: -16.8 }], ...shake(), ...sing());
      };
    guest.todo = [[0.1, { y: -16.6 }, words]];
    go(guest, seat);
  }

  /** What she does next, when nobody is watching. */
  function idle(b: Bird) {
    const dice = random(),
      { x, y } = b,
      reach = 24 * size();
    if (dice < 0.12) {
      // a few steps along the branch
      const next = seats().findIndex(
        ([u, v], i) =>
          abs(u - x) > 6 && abs(u - x) < reach && abs(v - y) < 0.5 * abs(u - x) && clear(i, 20, b) && random() < 0.5,
      );
      if (next >= 0) go(b, next);
    } else if (dice < 0.19) away(b, x, y, reach, reach * 7);
    else if (dice < 0.3) {
      b.face = -b.face;
      hop(b, x, y, 0.2, 4);
    } else b.todo = any(HABITS)();
    b.todo.push([between(1, 5), {}]);
  }

  /** The nearest pair of eyes, if it is near enough to matter. */
  function watch(b: Bird, dt: number) {
    let who: Eyed | undefined,
      l = 270 * tree.unit();
    for (const e of eyed) {
      const q = hypot(e.x - b.x, e.y - b.y);
      if (q < l) [who, l] = [e, q];
    }
    const was = b.wary;
    b.wary = was > 0 ? max(0, was - dt) : Math.min(0, was + dt);
    if (!who) {
      if (b.wary > 0) b.wary = 0;
      return false;
    }
    // too close: off to another branch
    const reach = (who.hand ? 46 : 100) * tree.unit();
    if (l < reach && who.moved < 0.6 && random() < dt * 7 && away(b, who.x, who.y, reach * 1.9, 1e4)) return false;
    if (!b.wary && (who.moved < 0.4 ? random() < dt * 6 : random() < dt / 9))
      b.wary = who.moved < 0.4 ? between(1.6, 5) : between(0.8, 2);
    // seen enough
    if (was > 0 && !b.wary) b.wary = -between(0.6, 4);
    if (b.wary <= 0) return false;
    const dx = who.x - b.x,
      dy = who.y - b.y + 14 * size(),
      ahead = dx * b.face > 0;
    // she turns her head after them, and the rest of her if that goes on for long
    if (!ahead && random() < dt * 0.8) {
      b.face = -b.face;
      hop(b, b.x, b.y, 0.18, 2.5);
    }
    b.want = {
      ...SIT,
      look: abs(dx) < 16 ? 0.4 * Math.sign(dx * b.face || 1) : ahead ? 1 : -1,
      nod: clamp(atan2(dy, abs(dx) + 8), -1.1, 1.1),
      y: -16.8,
      x: 3,
      tail: 0.5,
    };
    b.todo = [];
    b.until = between(0.1, 0.8);
    if (who.moved < 0.3 || was <= 0) b.stir = 0.3;
    return true;
  }

  function sit(b: Bird, dt: number) {
    b.stir -= dt;
    if (b.off) {
      // down into her knees, then off
      b.stir = 1;
      b.off -= dt;
      if (b.off < 0.13) b.want = { ...SIT, crouch: 1, x: 6, y: -13, tail: 0.1, open: 0.2 };
      if (b.off <= 0) {
        b.off = b.hop = 0;
        return tree.off(b);
      }
    }
    for (const q in b.want) {
      const key = q as keyof Perch;
      b.is[key] += (b.want[key] - b.is[key]) * toward(dt, key === "open" ? 11 : key === "fluff" ? 6 : 18);
    }
    if (b.hop > 0) {
      b.hop = max(0, b.hop - dt);
      const [long, x, y, u, v, up] = b.leg,
        q = 1 - b.hop / long;
      b.x = x + (u - x) * q;
      b.y = y + (v - y) * q - sin(q * PI) * up;
    }
    if (b.off) return;
    if (!going(b) && watch(b, dt)) return;
    b.until -= dt;
    if (b.until > 0 || b.hop > 0 || b.mode !== "sit") return;
    if (!b.todo.length) idle(b);
    const next = b.todo.shift();
    if (!next) return;
    const [time, pose, then] = next;
    b.until = time;
    b.want = { ...SIT, ...pose };
    b.stir = 0.35;
    then?.();
  }

  return {
    free,
    /** Somebody at (x, y): the pointer, or a cat. */
    notice(x: number, y: number, moving: boolean, hand = false) {
      let e = eyed.find((e) => e.hand === hand && (hand || hypot(e.x - x, e.y - y) < 90 * tree.unit()));
      if (!e) eyed.push((e = { x, y, hand, seen: 0, moved: 9 }));
      Object.assign(e, { x, y, seen: 0 });
      if (moving) e.moved = 0;
    },
    step(dt: number, quiet: boolean) {
      for (const e of eyed) {
        e.seen += dt;
        e.moved += dt;
      }
      // a cat is seen four times a second, a hand only when it moves
      eyed = eyed.filter((e) => e.seen < (e.hand ? 2.5 : 0.7));
      for (const b of birds()) if (b.mode === "sit") sit(b, dt);
      row -= dt;
      if (row < 0) {
        row = between(6, 15);
        if (quiet) quarrel();
      }
    },
    /** With reduced motion: every third of them in the middle of something. */
    pose() {
      for (const b of birds()) if (b.id % 3 === 0) Object.assign(b.is, any(HABITS)()[0][1]);
    },
  };
}
