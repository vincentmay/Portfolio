/**
 * Everything the cats do on one page, so that whatever is wrong jumps out. The pictures take turns, as
 * many at a time as the computer can move smoothly, and the one you point at always plays. Click it,
 * say what is wrong, and the note goes to .preview/review with the last four seconds as a picture.
 * Development only: open /dev/wall.html on the dev server. It is not part of the build.
 */
import { ready, Household } from "../src/cats/household";
import * as cats from "../src/cats/debug";
import type { Resident } from "../src/cats/resident";
import type { Act } from "../src/cats/acts/facts";
import { PAPER } from "../src/drawing/colours";
import { look } from "../src/lib/view";

type Play = (home: Household, cat: Resident, done: () => void, picture: Picture) => void;
type Tile = {
  name: string;
  play: Play;
  /** Who does it: both of them, each for herself, or one, or the two together. */
  who?: "marla" | "manuka" | "pair";
  wide?: boolean;
  /** On a ledge with room under it. */
  high?: boolean;
  fishy?: boolean;
  work?: boolean;
};

/** What an act is called here where its name alone says too little. */
const plain: Partial<Record<Act, string>> = {
  front: "sits and looks at you",
  tail: "plays with her tail",
  peer: "peers over the edge",
  big: "makes herself big",
  spin: "spins after her tail",
  circle: "circles before she lies down",
  bat: "bats at something",
  kick: "kicks on her back",
  drape: "hangs over the edge",
  rear: "up on her hind legs",
  nap: "asleep on her back",
  sleep: "asleep, curled up",
};
const act = (name: Act, seconds: number, more: Partial<Tile> = {}, variant?: number): Tile => ({
    name: plain[name] ?? name,
    play: (_, c, done) => {
      c.do(name, seconds, done);
      if (variant !== undefined) c.variant = variant;
    },
    ...more,
  }),
  goes = (name: Act & ("walk" | "run" | "strut" | "sneak"), more: Partial<Tile> = {}): Tile => ({
    name,
    wide: true,
    // there, and then back again
    play: (_, c, done) => {
      const from = c.along,
        half = ledgeOf(c) / 2,
        to = from < half ? half * 0.82 : half * 1.18;
      cats.walk(c, to, name, () => {
        c.do("stand", 0.5, () => cats.walk(c, from, name, done));
      });
    },
    ...more,
  }),
  game = (name: string): Tile => ({
    name: `Fishy: ${name}`,
    who: "marla",
    wide: true,
    fishy: true,
    play: (h) => cats.playFishy(h, name as Parameters<typeof cats.playFishy>[1]),
  }),
  pair = (name: string, more: Partial<Tile> = {}): Tile => ({
    name: `together: ${name}`,
    who: "pair",
    wide: true,
    play: (h) => cats.playTogether(h, name as Parameters<typeof cats.playTogether>[1]),
    ...more,
  }),
  turns = (name: Act): Tile => ({
    name: `${plain[name] ?? name}, all round`,
    play: (_, c, done, p) => {
      const from = p.time,
        turn = () => {
          c.view = ((p.time - from) / 7) * 2 * Math.PI;
          c.cat.facing = Math.cos(c.view) < 0 ? -1 : 1;
          if (p.time - from < 7) return p.after(0, turn);
          c.view = undefined;
          done();
        };
      c.do(name, 1e9);
      turn();
    },
  }),
  /** Coming in from somewhere, she picks a spot of her own. Here she takes the one she has. */
  arrive = (c: Resident, how: (c: Resident, el: HTMLElement) => void) => {
    const at = c.along;
    how(c, c.perch!);
    const d = at - c.along;
    c.along += d;
    c.x += d;
    c.was.x += d;
    if (c.flight) c.flight.along += d;
  };
const ledgeOf = (c: Resident) => c.perch!.getBoundingClientRect().width;

const wall: [string, Tile[]][] = [
  [
    "Getting about",
    [
      goes("walk"),
      goes("strut"),
      goes("sneak"),
      goes("run"),
      {
        name: "leap",
        wide: true,
        play: (_, c, done, p) => {
          const half = ledgeOf(c) / 2;
          cats.leap(c, c.perch!, "hero", c.along < half ? half * 0.82 : half * 1.18, true);
          p.after(3.2, done);
        },
      },
      { name: "fright", wide: true, play: (_, c) => cats.fright(c, c.x + 50) },
      { name: "climb up", high: true, play: (_, c) => arrive(c, cats.scramble) },
      { name: "come out", high: true, play: (_, c) => arrive(c, cats.emerge) },
    ],
  ],
  [
    "Sitting and looking",
    [
      act("sit", 5),
      act("front", 5),
      act("groom", 4.5, { name: "groom: a paw" }, 0.1),
      act("groom", 4.5, { name: "groom: her chest" }, 0.6),
      act("groom", 4.5, { name: "groom: her side" }, 0.9),
      act("tail", 5.6),
      act("peer", 5),
      act("stargaze", 6),
      act("yawn", 2.4),
      act("shake", 0.9),
      act("big", 3.6),
      act("spin", 2.6),
      act("circle", 2.4),
      act("rub", 3),
      act("bat", 3),
      act("scratch", 4),
    ],
  ],
  [
    "Lying about",
    [
      act("flop", 8),
      act("nap", 7),
      act("kick", 5),
      act("loaf", 6),
      act("sleep", 10),
      act("stretch", 3.2),
      act("knead", 5),
      act("drape", 6, { high: true }),
    ],
  ],
  [
    "At work",
    [
      goes("walk", { name: "walk, dressed", work: true }),
      act("sit", 5, { name: "sit, dressed", work: true }),
      act("flop", 7, { name: "flop, dressed", work: true }),
    ],
  ],
  ["Fishy", ["hug", "kick", "brood", "patter", "parade", "miss", "toss", "duel"].map(game)],
  ["The two of them", ["boop", "wash", "nap", "surprise", "tail"].map((n) => pair(n))],
  ["All round", (["stand", "sit", "crouch", "loaf", "sleep", "flop", "big", "rear"] as Act[]).map(turns)],
];

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!,
  main = $("main"),
  note = $<HTMLFormElement>("#note"),
  words = $<HTMLTextAreaElement>("#words"),
  shown = $<HTMLCanvasElement>("#film");
/** The mouse is for pointing at them here, not for playing with them. */
for (const type of ["pointermove", "pointerdown"])
  addEventListener(type, (e) => e.stopImmediatePropagation(), true);

let rate = 1;
/**
 * One drawing of a cat takes a millisecond or two, so thirty cats at once would be a slide show. So the
 * pictures take turns: a few of them play, every one of those as smoothly as on the site, and the others
 * hold still until one is done. How many play is measured as they go. The one under the mouse always does.
 */
const queue = new Map<FrameRequestCallback, Picture>(),
  nextFrame = window.requestAnimationFrame.bind(window);
let owner: Picture | undefined,
  pointed: Picture | undefined,
  seats = 4,
  busy = 0,
  drawn = 0,
  begun = 0,
  turn = 0;
window.requestAnimationFrame = (f) => {
  if (!owner) return nextFrame(f);
  queue.set(f, owner);
  return 0;
};
const run = (f: FrameRequestCallback, p: Picture, now: number) => {
    queue.delete(f);
    if (!p.running) return;
    owner = p;
    p.tick(now);
    f(now);
    owner = undefined;
  },
  /** Whoever has waited longest is next. */
  usher = () => {
    const all = [...pictures.values()].filter((p) => p.running && !p.held),
      now = all.filter((p) => p.playing && p !== pointed);
    for (const p of now.slice(seats)) p.playing = false;
    if (pointed?.running) pointed.playing = true;
    const waiting = all.filter((p) => !p.playing).sort((a, b) => a.turn - b.turn);
    for (const p of waiting.slice(0, Math.max(0, seats - now.length))) {
      p.playing = true;
      p.turn = ++turn;
    }
  },
  frames = (now: number) => {
    nextFrame(frames);
    const from = performance.now();
    // a few milliseconds at a time, so that the page itself stays quick; whoever is left over is first next time
    for (const [f, p] of [...queue]) if (p === pointed) run(f, p, now);
    for (const [f, p] of [...queue])
      if (p !== pointed && (p.playing || p.fresh) && performance.now() - from < 7) run(f, p, now);
    busy += performance.now() - from;
    drawn++;
    if (now - begun < 700) return usher();
    const share = busy / (now - begun),
      pace = (now - begun) / drawn;
    if (share > 0.62 || (pace > 24 && drawn > 4)) seats = Math.max(2, seats - 1);
    else if (share < 0.42) seats = Math.min(14, seats + 1);
    busy = drawn = 0;
    begun = now;
    usher();
  };
nextFrame(frames);
const FRAMES = 40;

/** One picture on the wall. It only runs while you can see it. */
class Picture {
  readonly el = document.createElement("div");
  private ledge = document.createElement("div");
  private home?: Household;
  private stop?: AbortController;
  /** The last four seconds, ten a second, round and round on one sheet. */
  private film = document.createElement("canvas");
  private frame = 0;
  cols = 8;
  cell = [230, 130];
  held = false;
  /** Whether it is its turn, when that was, and how long it has played altogether, in seconds. */
  playing = false;
  turn = 0;
  time = 0;
  private last = 0;
  private filmed = 0;
  private jobs: { at: number; f: () => void }[] = [];
  get running() {
    return !!this.home;
  }
  /** It has only just come into sight: it needs a first picture. */
  get fresh() {
    return this.time < 0.1;
  }
  /** In so many seconds of its own time, which stands still when it does. */
  after(seconds: number, f: () => void) {
    this.jobs.push({ at: this.time + seconds, f });
  }
  tick(now: number) {
    const dt = Math.min((now - this.last) / 1000, 0.05) * (this.held ? 0 : rate);
    this.last = now;
    this.time += dt;
    this.home!.rate = this.held ? 0 : rate;
    const due = this.jobs.filter((j) => j.at <= this.time);
    this.jobs = this.jobs.filter((j) => j.at > this.time);
    for (const j of due) j.f();
    if ((this.filmed += dt) < 0.1) return;
    this.filmed = 0;
    this.beat();
  }

  constructor(
    readonly title: string,
    readonly tile: Tile,
  ) {
    const { el, ledge } = this;
    el.className = `tile${tile.high ? " high" : ""}`;
    ledge.className = "ledge";
    ledge.dataset.perch = "0";
    ledge.dataset.kind = "project";
    const ask = document.createElement("button");
    ask.className = "ask";
    ask.textContent = tile.name;
    ask.setAttribute("aria-label", `${tile.name}: something is off`);
    ask.onclick = () => open(this);
    ask.onmouseenter = ask.onfocus = () => {
      pointed = this;
      this.playing = true;
    };
    ask.onmouseleave = ask.onblur = () => {
      if (pointed === this) pointed = undefined;
    };
    el.append(ledge, ask);
  }

  async show() {
    if (this.stop) return;
    const stop = (this.stop = new AbortController());
    if (!(await ready(stop.signal))) return;
    look();
    const { el, ledge, tile } = this,
      host = document.createElement("div"),
      room = document.createElement("div");
    host.style.cssText = room.style.cssText = "position:absolute;inset:0";
    if (tile.work) room.dataset.dress = "";
    room.append(ledge);
    host.append(room);
    el.prepend(host);
    const h = (this.home = new Household({ host, signal: stop.signal })),
      box = el.getBoundingClientRect(),
      width = ledge.getBoundingClientRect().width;
    Object.assign(h.layer.style, {
      inset: "auto",
      left: `${-(box.left + scrollX + 1.5)}px`,
      top: `${-(box.top + scrollY + 1.5)}px`,
      width: "100vw",
      height: `${document.documentElement.scrollHeight}px`,
    });
    this.cols = tile.wide ? 5 : 8;
    const across = tile.wide ? 370 : 230;
    this.cell = [across, Math.round((across * box.height) / box.width)];
    this.film.width = this.cols * this.cell[0];
    this.film.height = (FRAMES / this.cols) * this.cell[1];
    this.frame = this.time = 0;
    this.jobs = [];
    const cast =
        tile.who === "marla" ? [h.marla] : tile.who === "manuka" ? [h.manuka] : [h.manuka, h.marla],
      spots = new Map(
        cast.map((c, i) => [c, width * (cast.length === 1 ? 0.4 : tile.who === "pair" ? 0.36 + i * 0.3 : tile.wide ? 0.2 + i * 0.6 : tile.high ? 0.22 + i * 0.52 : 0.27 + i * 0.47)]),
      );
    for (const c of h.cats)
      if (!spots.has(c)) {
        c.mode = "away";
        c.fetching = true;
      }
    const put = (c: Resident) => {
      cats.place(c, ledge);
      c.along = spots.get(c)!;
      c.face(tile.who === "pair" && c === h.marla ? -1 : 1);
      c.do("front", 1e9);
    };
    const begin = (c: Resident) => {
      if (stop.signal.aborted) return;
      put(c);
      if (tile.who === "pair") put(c.other);
      if (tile.fishy) h.toy.put(ledge, width * 0.58);
      this.after(0.6, () => tile.play(h, c, () => again(c), this));
    };
    // each for herself, but they start together
    const does = tile.who === "pair" ? cast.slice(0, 1) : cast,
      rested = new Set<Resident>(),
      again = (c: Resident) => {
        if (rested.has(c)) return;
        rested.add(c);
        c.do("front", 1e9);
        if (rested.size < does.length) return;
        this.after(0.9, () => {
          rested.clear();
          does.forEach(begin);
          if (this === pointed) return;
          this.playing = false; // the next one, please
          usher();
        });
      };
    h.debug = {
      rest: (c) => {
        // whoever it is about starts over, the other one waits for her
        if (does.includes(c)) again(c);
        else c.do("sit", 1e9);
      },
    };
    owner = this;
    h.start(null, null);
    owner = undefined;
    does.forEach(begin);
  }

  hide() {
    if (this.held) return;
    this.stop?.abort();
    this.home?.leave();
    this.home = this.stop = undefined;
    this.playing = false;
    this.el.prepend(this.ledge);
  }

  /** Ten times a second, one more picture for the film. */
  private beat() {
    const { film, el, cols } = this,
      home = this.home!,
      [w, h] = this.cell,
      c = film.getContext("2d")!,
      i = this.frame++ % FRAMES,
      box = el.getBoundingClientRect(),
      k = w / box.width;
    c.save();
    c.translate((i % cols) * w, Math.floor(i / cols) * h);
    c.beginPath();
    c.rect(0, 0, w, h);
    c.clip();
    c.fillStyle = PAPER;
    c.fillRect(0, 0, w, h);
    c.scale(k, k);
    c.fillStyle = "#b9b4a4";
    c.fillRect(0, this.ledge.getBoundingClientRect().top - box.top, box.width, 1.5);
    for (const one of home.layer.querySelectorAll("canvas")) {
      if (one.style.visibility === "hidden" || !parseFloat(one.style.width)) continue;
      const r = one.getBoundingClientRect();
      if (r.width) c.drawImage(one, r.left - box.left, r.top - box.top, r.width, r.height);
    }
    c.restore();
  }

  /** Those four seconds in the right order, numbered. */
  develop(out: HTMLCanvasElement, marked = -1) {
    const n = FRAMES,
      { cols, film } = this,
      [w, h] = this.cell,
      from = this.frame > n ? this.frame % n : 0,
      many = Math.min(this.frame, n),
      c = out.getContext("2d")!;
    out.width = film.width;
    out.height = film.height;
    c.font = "700 12px system-ui";
    for (let i = 0; i < many; i++) {
      const s = (from + i) % n,
        [x, y] = [(i % cols) * w, Math.floor(i / cols) * h];
      c.drawImage(film, (s % cols) * w, Math.floor(s / cols) * h, w, h, x, y, w, h);
      c.fillStyle = "#625d52";
      c.fillText(String(i + 1), x + 6, y + 15);
      c.lineWidth = i === marked ? 5 : 1;
      c.strokeStyle = i === marked ? "#b23a2c" : "#c9c5b6";
      c.strokeRect(x + c.lineWidth / 2, y + c.lineWidth / 2, w - c.lineWidth, h - c.lineWidth);
    }
  }
}

let asked: Picture | undefined,
  marked = -1,
  count = 0;
const open = (p: Picture) => {
    close();
    asked = p;
    marked = -1;
    p.held = true;
    p.el.classList.add("on");
    $("#what").textContent = `${p.title}: ${p.tile.name}.`;
    p.develop(shown);
    note.hidden = false;
    // the picture itself stays in sight above the note
    const hidden = p.el.getBoundingClientRect().bottom - note.getBoundingClientRect().top + 12;
    if (hidden > 0) scrollBy(0, hidden);
    words.value = "";
    words.focus();
  },
  close = () => {
    note.hidden = true;
    if (!asked) return;
    asked.held = false;
    asked.el.classList.remove("on");
    asked = undefined;
  };
shown.onclick = (e) => {
  if (!asked) return;
  const { cell, cols } = asked,
    r = shown.getBoundingClientRect(),
    k = Math.min(r.width / shown.width, r.height / shown.height),
    [x, y] = [(e.clientX - r.left) / k, (e.clientY - r.top - (r.height - shown.height * k) / 2) / k],
    i = Math.floor(x / cell[0]) + Math.floor(y / cell[1]) * cols;
  marked = i === marked || x > shown.width ? -1 : i;
  asked.develop(shown, marked);
  words.focus();
};
note.onsubmit = async (e) => {
  e.preventDefault();
  if (!asked || (!words.value.trim() && marked < 0)) return words.focus();
  const { el, title, tile } = asked,
    ok = await fetch("/__review", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        note: words.value.trim(),
        entry: `wall: ${title} / ${tile.name}`,
        frame: marked < 0 ? null : marked + 1,
        sheet: shown.toDataURL("image/jpeg", 0.85),
      }),
    }).then(
      (r) => r.ok,
      () => false,
    );
  if (ok) {
    el.classList.add("noted");
    count++;
    close();
  }
  $("#saved").textContent = ok
    ? `Saved. ${count} note${count === 1 ? "" : "s"} for Claude`
    : "Could not save. Is the dev server running?";
};
$("#cancel").onclick = close;
addEventListener("keydown", (e) => {
  if (e.key === "Escape") close();
  if (e.key === "Enter" && !e.shiftKey && e.target === words) {
    e.preventDefault();
    note.requestSubmit();
  }
});

for (const v of [0, 0.25, 0.5, 1]) {
  const b = document.createElement("button");
  b.textContent = v ? `${v}x` : "Pause";
  b.setAttribute("aria-pressed", String(v === rate));
  b.onclick = () => {
    rate = v;
    for (const q of $("#speed").children) q.setAttribute("aria-pressed", String(q === b));
  };
  $("#speed").append(b);
}

const pictures = new Map<Element, Picture>();
for (const [title, tiles] of wall) {
  const h2 = document.createElement("h2"),
    grid = document.createElement("div");
  h2.textContent = title;
  grid.className = `wall${tiles.some((t) => t.wide) ? " broad" : ""}`;
  for (const t of tiles) {
    const p = new Picture(title, t);
    pictures.set(p.el, p);
    grid.append(p.el);
  }
  main.append(h2, grid);
}
const seen = new IntersectionObserver((all) => {
  for (const { target, isIntersecting } of all) {
    const p = pictures.get(target)!;
    if (isIntersecting) void p.show();
    else p.hide();
  }
});
for (const el of pictures.keys()) seen.observe(el);
let later = 0;
addEventListener("resize", () => {
  clearTimeout(later);
  later = window.setTimeout(() => location.reload(), 400);
});
