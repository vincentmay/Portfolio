/** What to do next. */
import type { Household } from "./household";
import { showTheWay } from "./play/cue";
import { view } from "../lib/view";
import { buttonBox, clear, holds, inView, type Kind, kindOf, ledge, level } from "./page/ledges";
import { admire, playStar, scratchTree, starPerch } from "./play/star";
import { fetch, playFishy, putDown } from "./play/fishy";
import { fallen, knead, pushLetter, putBack, stalk, stumble } from "./play/letters";
import { freeSpot, goTo, hide, leap, takenOn, walk } from "./moves/travel";
import { choosePerch, isTaken, nearestPerch, perchAhead } from "./page/places";
import { duet } from "./play/together";
import { between, clamp } from "../lib/maths";
import type { Resident } from "./resident";
import type { Act } from "./acts/facts";
import { climb } from "./moves/air";
import { zoom } from "./moves/zoom";
import { calm } from "../lib/device";

const { min, abs, sign, max, random, hypot } = Math;

/** The big moments. They share one clock, so they stay special. */
const lively = new Set("star swing scratch claw sneak tail zoom fishy hide letter spin".split(" "));

/** What they have in mind, and what only happens now and then. */
export class Plans {
  /** Seconds until they do something together, and until one of them does something big. */
  together = between(22, 30);
  spark = between(9, 14);
  /** Seconds until quick hands scare her again. */
  wary = 0;
  /** Somebody has the star in hand. And when that will be an invitation again. */
  dangled = false;
  invited = 0;
  /** How long each call to action has been in front of the reader, and how often she has shown the way to one. */
  readonly waited = new Map<HTMLElement, number>();
  asked = 0;
  /** Seconds until a slow hand on the page tempts her again. */
  tempted = 0;

  /** Most of the time they are cats on a hill. Something big happens, and then nothing does for a while. */
  calmFor(seconds: number) {
    this.spark = max(this.spark, seconds);
    this.together = max(this.together, seconds * 0.8);
  }
}

export function direct(home: Household, dt: number) {
  if (import.meta.env.DEV && home.debug) return;
  const { manuka: m, marla: a, plans } = home;
  plans.spark -= dt;
  for (const [cue, t] of plans.waited) {
    const r = buttonBox(cue),
      seen = r.top > 60 && r.bottom < view.h;
    plans.waited.set(cue, seen ? t + dt : min(t, 0));
    if (
      seen &&
      t > parseFloat(cue.dataset.wait ?? "14") &&
      ledge(cue).width &&
      !m.busy &&
      m.perch &&
      m.visible &&
      home.toy.mode !== "held"
    ) {
      plans.waited.set(cue, -min(120, 30 + 30 * plans.asked++));
      showTheWay(home, cue);
      return;
    }
  }
  if (home.star?.held && !plans.dangled) {
    plans.dangled = true;
    for (const c of home.cats) if (!c.asleep) c.perk = 2;
  } else if (plans.dangled && !home.star?.held) {
    // somebody is playing. that is an invitation
    plans.dangled = false;
    if (
      m.mode === "ground" &&
      !m.busy &&
      home.star!.speed > 1 &&
      performance.now() > plans.invited &&
      playStar(home, m)
    )
      plans.invited = performance.now() + 14000;
  }
  if (home.wanted && !a.busy) fetch(home);
  stalk(home, dt);
  const gap = m.x - a.x;
  if (
    m.mode === "ground" &&
    a.mode === "ground" &&
    !m.moving &&
    !a.moving &&
    !m.sink &&
    !a.sink &&
    m.fond < 0 &&
    a.fond < 0 &&
    m.zoomies <= 0 &&
    a.zoomies <= 0 &&
    !home.hunt &&
    abs(m.y - a.y) < 40 &&
    abs(gap) < 84 * m.size &&
    ![m.act, a.act].some((x) => ["wash", "big", "sleep", "nap", "push", "insist"].includes(x))
  ) {
    // a little room, please
    const c = a.busy || a.act === "knead" ? m : a,
      l = ledge(c.perch!),
      away = (c === m ? sign(gap) : -sign(gap)) || 1,
      to = c.along + away * 110 * c.size;
    if (c.busy) {
      /* she is about to leave anyway */
    } else if (to > 30 && to < l.width - 30) walk(c, to);
    else {
      const on = choosePerch(home, c, c.perch);
      if (on) leap(c, on);
      else walk(c, c.along - away * 200 * c.size);
    }
  }
  plans.together -= dt;
  if (plans.together < 0) {
    plans.together = 4;
    if (duet(home)) {
      plans.together = between(34, 52);
      plans.spark = max(plans.spark, between(16, 24));
    }
  }
}

// ---------------------------------------------------------------- what next?
/** How much she feels like doing each thing, here. Nobody loafs on a branch. */
function menuFor(home: Household, c: Resident): Record<string, number> {
  const m = c.marla,
    star = starPerch(home) ? 1 : 0,
    fishy = m && home.toy.mode === "lie" && home.toy.visible ? 1 : 0,
    broken = fallen(home) ? (m ? 9 : 1.5) : 0;
  return { ...menuAt(c, m, star, fishy), fix: broken, lure: bait(home, c) ? 6 : 0 }; // whatever got knocked over, Marla puts back
}
/** A place in view that she likes more than the others (`data-lure`), free, and not where she is. */
const bait = (home: Household, c: Resident) =>
  home.perches.find(
    (el) =>
      el.dataset.lure !== undefined &&
      el !== c.perch &&
      ledge(el).width > 40 &&
      inView(el) &&
      !isTaken(home, c, el),
  );

function menuAt(
  c: Resident,
  m: boolean,
  star: number,
  fishy: number,
): Record<string, number> {
  if (c.slick) return { skate: 7, sit: 2, front: 2, groom: 1, walk: 2, move: 2 };
  switch (kindOf(c.perch!)) {
    case "branch":
      return {
        drape: 5,
        peer: 3,
        sit: 2,
        groom: 2,
        walk: 1.4,
        move: 2,
        stretch: 1,
        claw: m ? 0 : 2,
        star: star * 4,
        swing: m ? 0 : star * 4,
      };
    case "project":
      return { admire: 7, sit: 2, drape: 2, groom: 1.4, walk: 1.6, move: 2.4 };
    case "text":
      return {
        knead: m ? 5 : 0.6,
        loaf: 3,
        sit: 2,
        groom: 2,
        peer: 1,
        walk: 1.4,
        move: 2.4,
        sleep: 2,
        stretch: 1,
        letter: m ? 1.6 : 4,
        fishy: fishy * 5,
      };
    case "cue":
      return { loaf: 2, groom: 2, sit: 1, move: 2 };
    default:
      return {
        purr: 1.6,
        forget: m ? 2 : 0,
        loaf: 3,
        sit: 2,
        stargaze: 1.8,
        groom: 2,
        front: 2,
        walk: 2.2,
        move: 1.6,
        flop: 2,
        knead: m ? 2.4 : 0.3,
        stare: m ? 1.2 : 0.3,
        sleep: 2.4,
        stretch: 1,
        star: star * 5,
        swing: m ? 0 : star * 4,
        scratch: m ? 1 : 4,
        sneak: m ? 0 : 2.4,
        tail: 1.6,
        hide: m ? 1 : 3,
        zoom: m ? 0.8 : 1.8,
        fishy: fishy * 9,
        spin: m ? 0.5 : 1.4,
      };
  }
}

/**
 * What makes sense after what she just did. Fun comes out of the blue and only now and then.
 * After it she sits, washes as if nothing had happened, lies down, and only then sleeps.
 */
function appetite(home: Household, c: Resident, what: string) {
  const e = c.energy,
    last = c.recent[0],
    settled = ["loaf", "knead", "drape", "flop", "groom"].includes(last);
  if (lively.has(what)) return home.plans.spark < 0 && e < 0.5 ? 2 : 0;
  switch (what) {
    case "sleep":
      return e < 0.16 && settled ? 1.6 : 0;
    case "purr":
    case "loaf":
    case "drape":
    case "flop":
    case "knead":
      return clamp(1.25 - e * 2.6, 0, 1);
    case "groom":
      return last === "groom" ? 0 : e > 0.3 ? 2.6 : 0.6;
    case "stretch":
      return last === "sleep" || last === "loaf" || last === "drape" ? 1.6 : 0;
    case "walk":
    case "move":
      return e > 0.6 ? 0.2 : 0.8;
    default:
      return 1;
  }
}

export function begin(home: Household, c: Resident, what: string): boolean {
  const l = ledge(c.perch!),
    doze = () => {
      const lie = () => {
        if (c.marla && c.act === "circle") c.face(-c.cat.facing); // once round too many, and now she lies the other way. fine
        c.do("sleep", between(14, 24));
      };
      if (l.width > 190 * c.size && kindOf(c.perch!) !== "branch")
        c.do("circle", between(1.7, 2.5), lie);
      else lie();
    };
  switch (what) {
    case "fishy":
      return c.marla && playFishy(home);
    case "purr":
      home.content(c, between(6, 10));
      return true;
    case "forget": {
      if (l.width < 260 * c.size) return false;
      const d = c.along < l.width / 2 ? 1 : -1;
      walk(c, c.along + d * between(90, 170) * c.size, "walk", () => {
        c.stare = 1.6;
        c.do("stand", 1.2, () => {
          c.face(-d); // back where she came from: was it there?
          c.do("stand", 1, () => {
            c.face(d);
            c.emote("what");
            // it was important. it is gone. there is a paw here, though
            c.do("sit", between(2, 3), () => {
              c.blep = 3;
              c.do("front", 2, () => c.do("groom", 4));
            });
          });
        });
      });
      return true;
    } // she was on her way to
    case "drape":
      if (l.width < 150 * c.size) return false;
      c.do("drape", between(11, 18));
      return true;
    case "peer":
      c.do("peer", between(4, 6));
      return true;
    case "flop":
      if (l.width < 170 * c.size) return false;
      c.do("flop", between(6, 10), () => {
        if (c.energy < 0.2 && random() < 0.4) {
          c.do("nap", between(6, 10));
        } else decide(home, c);
      });
      return true;
    case "admire":
      admire(c);
      return true;
    case "claw":
      c.do("claw", 2.6, () => c.bigStretch());
      return true;
    case "scratch":
      return scratchTree(home, c);
    case "star":
      return playStar(home, c);
    case "tail":
      c.tailPlay();
      return true;
    case "hide":
      return hide(c);
    case "swing": {
      if (c.other.mode === "swing") return false;
      const s = home.star?.rest,
        on = starPerch(home);
      if (!s || !on || (c.other.perch === on && abs(c.other.x - s.x) < 130 * c.size)) return false;
      return goTo(
        c,
        s.x - (sign(s.x - c.x) || 1) * 46 * c.size,
        level(on),
        false,
        () => {
          c.face(s.x - c.x);
          c.do("wiggle", 0.9, () => climb(c, c.cat.facing * 680));
        },
        on,
      );
    }
    case "sneak": {
      if (l.width < 330 * c.size) return false;
      const d = c.along < l.width / 2 ? 1 : -1;
      walk(c, clamp(c.along + d * between(150, 260) * c.size, 40, l.width - 40), "sneak", () =>
        c.do("wiggle", 1.1, () => {
          const to = c.along + d * 120 * c.size;
          if (!c.perch || to < 40 || to > ledge(c.perch).width - 40) return c.do("front", 2);
          c.errand = () =>
            c.do("cupped", 1.7, () => {
              c.emote("what");
              c.smirk = 2;
              c.do("front", 2.4);
            });
          leap(c, c.perch, "crouch", to, true, true, 0.9);
        }),
      );
      return true;
    } // there was something there. there was
    case "zoom":
      if (l.width < 440 * c.size || home.still > 40) return false;
      zoom(c);
      return true;
    case "skate": {
      // a run-up, and from there on it is up to the ice
      if (l.width < 200 * c.size || c.other.perch === c.perch) return false;
      const d = c.along < l.width / 2 ? 1 : -1;
      walk(c, c.along + d * min(l.width * 0.4, 190 * c.size), "run", () => {
        if (c.marla) c.emote("what");
        else c.smirk = 2.4;
        c.do("front", 2.4);
      });
      return true;
    }
    case "letter":
      return pushLetter(home, c);
    case "spin":
      c.do("spin", between(2.6, 3.4), () => c.do("sit", 2.6, () => c.do("groom", 3)));
      return true;
    case "fix":
      return putBack(home, c);
    case "stargaze":
      c.do("stargaze", between(6, 10));
      if (random() < 0.3 && c.perch?.id === "crest")
        setTimeout(() => {
          if (c.act === "stargaze")
            home.shooting(
              view.x + view.w * between(0.15, 0.4),
              view.y + between(80, 140),
              view.x + view.w * between(0.5, 0.75),
              view.y + between(170, 260),
            );
        }, 2600);
      return true;
    case "loaf":
      c.do("loaf", between(10, 18));
      if (random() < 0.45) measure(home, c);
      return true;
    case "stretch":
      c.bigStretch();
      return true;
    case "knead":
      knead(c, between(6, 10));
      return true;
    case "sleep":
      c.do("yawn", 2.3, doze);
      return true;
    case "stare":
      c.stare = 4.5;
      c.do("sit", 4.5);
      return true;
    case "front":
      if (!c.marla && random() < 0.6) c.smirk = 3;
      if (c.marla && random() < 0.5) c.blep = 3;
      c.do("front", between(4, 7));
      return true;
    case "walk": {
      if (l.width < 260 * c.size) return false;
      let to = c.along,
        ok = false;
      const o = c.other,
        met = o.perch === c.perch && o.mode === "ground";
      for (let i = 0; i < 12 && !ok; i++) {
        to = between(50, l.width - 50);
        ok =
          abs(to - c.along) > 110 * c.size &&
          (!met ||
            (abs(o.along - to) > 130 * c.size &&
              (l.width > 900 * c.size || o.along > c.along === o.along > to)));
      }
      if (!ok && met) return false;
      walk(c, clamp(to, c.along - 520, c.along + 520));
      return true;
    }
    case "move":
    case "lure": {
      const to = what === "lure" ? bait(home, c) : choosePerch(home, c, c.perch);
      if (!to) return false;
      leap(c, to);
      return true;
    }
  }
  c.do(what as Act, between(5, 10));
  return true;
}

/** Somebody measured the loaf. Paws in, tail in: the golden ratio. */
export function measure(home: Household, c: Resident) {
  setTimeout(() => {
    if (c.act !== "loaf" || !c.visible || !c.perch || calm.matches) return;
    const { pose: p, laid, build: b } = c.cat,
      hip = p.hipR + b.plump,
      chest = p.chestR + b.plump * 0.7,
      tail = laid && p.stow < 0.985 ? laid.line : [];
    // the edge of the loaf as it is drawn, in her own build, and her tail if it is not tucked in
    home.fx.measure(
      c.x,
      c.y,
      c.size,
      c.cat.facing,
      Math.min(p.hipX * b.long - hip - 2.5, ...tail.map(([x]) => x - b.tailWidth / 2)),
      p.chestX * b.long + chest + 2,
      -Math.min((p.hipY - hip) * 1.06, p.chestY - chest),
    );
  }, 1700);
}

/** Something quiet that suits the place, for when the reader arrives. */
export function settle(c: Resident) {
  const quiet: Record<Kind, Act[]> = {
      branch: ["drape", "peer", "sit"],
      project: ["peer", "sit", "drape", "flop"],
      text: ["loaf", "groom", "sit", "knead"],
      ground: ["flop", "loaf", "sit", "groom", "front"],
      cue: ["sit"],
    },
    all = quiet[kindOf(c.perch!)].filter((a) => a !== c.recent[0]),
    act = all[Math.floor(random() * all.length)],
    spot = freeSpot(c, c.perch!, c.along);
  if (abs(spot - c.along) > 20 * c.size) return walk(c, spot, "walk", () => settle(c)); // not in front of the caption
  c.note(act);
  c.do(act, between(7, 13));
}

/** If the letter under her is gone, she steps onto one that is still there. */
export function footing(home: Household, c: Resident, then?: () => void) {
  const on = c.perch;
  if (!on || kindOf(on) !== "text" || c.mode !== "ground" || c.low) return false;
  const l = ledge(on),
    e = 10 * c.size,
    off = c.along < e || c.along > l.width - e;
  if (holds(on, c.along, c.size) && !off && !c.loose) return false;
  c.loose = false;
  stumble(home, c, then);
  return true;
}

export function decide(home: Household, cat: Resident) {
  const slept = cat.act === "sleep" || cat.act === "nap";
  if (import.meta.env.DEV && home.debug && !slept) return home.debug.rest(cat);
  if (!cat.perch) return;
  if (footing(home, cat)) return;
  const l = ledge(cat.perch),
    px = home.pointer.x + view.x,
    py = home.pointer.y + view.y;
  if (cat.cat.carrying) return putDown(home, () => decide(home, cat), cat);
  if (slept) return cat.bigStretch(); // nobody gets up without one
  const spot = clear(cat.perch, cat.along, cat.size, takenOn(cat, cat.perch));
  if (spot === undefined && kindOf(cat.perch) === "project") {
    // wherever she sat, she would hide the caption or sit on the other one. on to another one, in sight or not
    if (begin(home, cat, "move")) return;
    const next = perchAhead(home, cat);
    if (next) return leap(cat, next);
  }
  if (spot !== undefined && abs(spot - cat.along) > 20 * cat.size)
    return walk(cat, spot, "walk", () => decide(home, cat)); // out from under the caption, or from behind the sign, first
  if (
    cat === home.manuka &&
    home.still < 4 &&
    abs(px - cat.x) < 130 * cat.size &&
    abs(py - cat.y + 50 * cat.size) < 90 * cat.size
  ) {
    cat.face(px - cat.x);
    return cat.do("bat", 1.9);
  }
  if (
    cat.marla &&
    !cat.recent.slice(0, 3).includes("hand") &&
    home.still > 0.8 &&
    home.still < 12 &&
    random() < 0.4
  ) {
    // a resting hand is an invitation
    const near = nearestPerch(home, px, py + 40 * cat.size),
      stay = () => knead(cat, 4.5);
    if (near && !isTaken(home, cat, near) && abs(level(near) - py) < 260) {
      cat.note("hand");
      if (near === cat.perch)
        return walk(
          cat,
          px - l.left + (cat.along < px - l.left ? 40 : -40) * cat.size,
          "rub",
          stay,
        );
      if (goTo(cat, px, py, false, stay)) return;
    }
  }
  const menu = menuFor(home, cat);
  for (const k in menu) {
    menu[k] *= appetite(home, cat, k);
    const i = cat.recent.indexOf(k);
    if (i >= 0) menu[k] *= [0.02, 0.12, 0.3, 0.5, 0.7, 0.85][i];
    if (k === cat.other.act) menu[k] *= 0.4;
  } // and not what the other one is doing
  for (let tries = 0; tries < 6; tries++) {
    let roll = random() * Object.values(menu).reduce((a, b) => a + b, 0);
    const pick = Object.keys(menu).find((k) => (roll -= menu[k]) < 0) ?? "sit";
    if (begin(home, cat, pick)) {
      cat.note(pick);
      if (lively.has(pick)) home.plans.calmFor(between(15, 26));
      return;
    }
    menu[pick] = 0;
  }
  cat.do("sit", 4);
}

/** Quick hands. Manuka would rather be somewhere else. */
export function startle(home: Household) {
  const c = home.manuka;
  if (
    home.speed < 2.2 ||
    calm.matches ||
    c.busy ||
    home.plans.wary > 0 ||
    c.perch?.dataset.cue ||
    home.toy.mode === "held"
  )
    return;
  if (
    hypot(home.pointer.x + view.x - c.x, home.pointer.y + view.y - c.y + 45 * c.size) <
    100 * c.size
  ) {
    home.plans.wary = 14;
    const to = choosePerch(home, c, c.perch);
    if (to) leap(c, to);
  }
}
