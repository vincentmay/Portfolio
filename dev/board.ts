/**
 * Every animation, numbered, on the real homepage. Play it, slow it down, say what is wrong with it.
 * Development only: open /dev/board.html on the dev server. It is not part of the build.
 */
/* eslint-disable @typescript-eslint/no-explicit-any */
import type * as Cats from "../src/cats/debug";

type Any = any;
type Place = "crest" | "bough" | "word" | "shot" | "about" | "end";
type Entry = {
  name: string;
  note: string;
  who: "both" | "marla" | "manuka" | "pair";
  at: Place;
  play(h: Any, c: Any): void;
  fishy?: boolean;
  far?: boolean;
};

const act = (
  name: string,
  seconds: number,
  note: string,
  at: Place = "crest",
  who: Entry["who"] = "both",
): Entry => ({
  name,
  note,
  who,
  at,
  play: (h, c) => c.do(name, seconds, () => cats().decide(h, c)),
});
const does = (
  name: string,
  what: string,
  note: string,
  at: Place = "crest",
  who: Entry["who"] = "both",
): Entry => ({
  name,
  note,
  who,
  at,
  play: (h, c) => {
    if (c.perch) {
      h.met.set(c.perch, -1e9);
      h.fell.delete(c.perch);
    } // on the board the heading has been read long ago
    if (cats().begin(h, c, what) === false) say(`${name}: no room for it here`);
  },
});
const game = (name: string, kind: string, note: string): Entry => ({
  name,
  note,
  who: "marla",
  at: "crest",
  fishy: true,
  play: (h) => {
    if (!cats().playFishy(h, kind)) say(`${name}: no room for it here`);
  },
});
const pair = (name: string, kind: string, note: string, fishy = false): Entry => ({
  name,
  note,
  who: "pair",
  at: "crest",
  fishy,
  play: (h) => {
    if (!cats().playTogether(h, kind)) say(`${name}: not possible here`);
  },
});

/** Make the dice fall a certain way for one decision. */
const keep = (value: number, f: () => void) => {
  const w = frame.contentWindow as Any,
    dice = w.Math.random;
  w.Math.random = () => value;
  try {
    f();
  } finally {
    w.Math.random = dice;
  }
};
let peeks = 0;
/** Holds a pose and turns her once round in six seconds: side, you, other side, back. */
const turntable = (act: string): Entry => ({
  name: `turn: ${act}`,
  note: "Every view of one pose, for anything drawn in the wrong order",
  who: "both",
  at: "crest",
  play: (_, c) => {
    c.do(act, 1e9);
    const t0 = performance.now(),
      id = setInterval(() => {
        if (c.act !== act) {
          clearInterval(id);
          c.view = undefined;
          return;
        }
        const hold = (window as { hold?: number }).hold; // a fixed angle, in degrees, set from the console
        c.view = hold === undefined ? ((performance.now() - t0) / 6000) * 2 * Math.PI : (hold * Math.PI) / 180;
        c.cat.facing = Math.cos(c.view) < 0 ? -1 : 1; // where she looks goes by where she faces, as it does when she turns by herself
      }, 16);
  },
});
const groups: [string, Entry[]][] = [
  [
    "Fishy",
    [
      game("hug", "hug", "Sitting up, rocking him, washing his head"),
      game("kick", "kick", "On her back, belly trap, all four on him"),
      game("lift", "lift", "Behold, then a hug"),
      game("brood", "brood", "Walks over him, sits down on him, very innocent, gets up and checks"),
      game("patter", "patter", "Both paws fast, smack, after him"),
      game("parade", "parade", "Round of honour with him in her mouth"),
      game("miss", "miss", "Long wiggle, jumps right over him"),
      game("toss", "toss", "Flings him up, waits for him under him"),
      game("duel", "duel", "Stare, wiggle, fight in a cloud"),
      {
        name: "patter (Nuki)",
        note: "The same for Manuka",
        who: "manuka",
        at: "crest",
        fishy: true,
        play: (h, c) => cats().playPatter(h, c, 1),
      },
    ],
  ],
  [
    "Fast",
    [
      {
        name: "fly hunt",
        note: "Legs spin, then full speed from end to end after the fly",
        who: "both",
        at: "crest",
        play: (h, c) => {
          h.hunted = -1;
          h.hunt = undefined;
          h.fly.start(cats().flyMark(h, c), false);
          setTimeout(() => cats().chaseAfter(h, c, "fly", true), 900);
        },
      },
      {
        name: "firefly",
        note: "Slower, quiet, no trail, and its light comes and goes",
        who: "both",
        at: "crest",
        play: (h, c) => {
          h.hunted = 20;
          h.hunt = undefined;
          h.fly.start(cats().flyMark(h, c), true);
        },
      },
      {
        name: "fly hunt on a word",
        note: "The letters go flying",
        who: "both",
        at: "word",
        play: (h, c) => {
          h.hunted = -1;
          h.hunt = undefined;
          h.fly.start(cats().flyMark(h, c), false);
          setTimeout(() => cats().chaseAfter(h, c, "fly", true), 900);
        },
      },
      {
        name: "eats the fly",
        note: "Cheeks, gulp, and then the belly rings",
        who: "both",
        at: "crest",
        play: (h, c) => {
          h.hunt = undefined;
          h.fly.start(cats().flyMark(h, c), false);
          h.fly.grab();
          h.caught = { c, how: "eat", t: 0 };
          cats().feast(h, c);
        },
      },
      {
        name: "claps the fly",
        note: "On the ground: it sits down in front of her, she pounces on it, a little look, gone. In the air: see fly hunt",
        who: "both",
        at: "crest",
        play: (h, c) => {
          h.hunted = -1;
          h.fly.start(cats().flyMark(h, c), false);
          setTimeout(() => {
            h.hunt = { c, prey: "fly", until: 1e9, t: 0, run: 0, going: true, tries: 0, hops: 0 };
            cats().pin(h, c, true);
          }, 400);
        },
      },
      {
        name: "zoomies alone",
        note: "Out on one side, in on the other, at mach 7",
        who: "both",
        at: "crest",
        play: (_h, c) => cats().zoom(c, true),
      },
      pair("zoomies together", "zoomies", "Both of them, ends in a collision"),
      pair("chase", "chase", "Marla after Manuka"),
      {
        name: "rev",
        note: "Legs first, then the cat",
        who: "both",
        at: "crest",
        play: (h, c) => {
          c.zoomies = 4;
          c.do("rev", 1, () =>
            cats().walk(c, c.along + 520, "run", () => {
              c.zoomies = 0;
              cats().skid(h, c);
              c.do("crouch", 0.5, () => cats().decide(h, c));
            }),
          );
        },
      },
      act("spin", 2.2, "After her own tail"),
      {
        name: "laser",
        note: "Rare, after the fly got away",
        who: "both",
        at: "crest",
        play: (h, c) => {
          h.fly.start(cats().flyMark(h, c), false);
          setTimeout(
            () =>
              h.fly.lure(c.x + 320, c.y - 190, 0.01, () => {
                h.zapped = 0;
                cats().fireLaser(h, c);
              }),
            700,
          );
        },
      },
    ],
  ],
  [
    "Letters",
    [
      does(
        "push a letter over",
        "letter",
        "Manuka: paw on it, eyes on you. Marla: sits on it and it gives way",
        "word",
      ),
      {
        name: "put it back",
        note: "Back against it, and push",
        who: "marla",
        at: "word",
        play: (h, c) => {
          const gs = cats().glyphs(h, c.perch),
            g = gs[gs.length - 1];
          if (!g.dataset.down)
            cats().roomBeside(h, c.perch, 1) ? cats().tipOver(h, g, 1) : cats().leanOn(h, g, 1);
          setTimeout(() => {
            if (cats().putBack(h, c) === false) say("put it back: no room for it here");
          }, 1300);
        },
      },
      does("knead", "knead", "Biscuits", "word"),
    ],
  ],
  [
    "Lying about",
    [
      act("flop", 8, "Tips over and shows her belly"),
      act("nap", 7, "Asleep on her side"),
      act("loaf", 6, "A loaf"),
      act("sleep", 6, "Curled up"),
      act("drape", 6, "Over the edge, legs hanging", "bough"),
      act("drape on a picture", 6, "", "shot"),
      does("stretch", "stretch", "Front half, then back half"),
      act("yawn", 2.4, ""),
    ],
  ],
  [
    "Sitting and looking",
    [
      act("sit", 5, ""),
      act("front", 5, "Facing you"),
      act("peer", 5, "At something below"),
      act("groom", 4, "Washing a paw"),
      act("tail", 5.6, "Her own tail gets away twice"),
      {
        name: "bat",
        note: "At the fly, when it is close",
        who: "both",
        at: "crest",
        play: (h, c) => {
          h.hunted = 1e9;
          h.fly.start(cats().flyMark(h, c), false);
          h.fly.lure(c.x + 44, c.y - 66, 0.01, () =>
            h.fly.lure(c.x + 40, c.y - 60, 0.6, () =>
              h.fly.lure(c.x + 46, c.y - 48, 1.6, () => {}),
            ),
          );
          c.do("bat", 3, () => cats().decide(h, c));
        },
      },
      does("admire", "admire", "Looks at a project", "shot"),
      {
        name: "hero",
        note: "Landed. Did you see that",
        who: "both",
        at: "crest",
        // a long jump along the crest, the way she gets there on the page
        play: (_, c) => cats().leap(c, c.perch, "hero", c.along + (c.along < 500 ? 320 : -320), true),
      },
      {
        name: "big",
        note: "Everything up, then back to reality",
        who: "both",
        at: "crest",
        play: (h, c) => c.do("big", 3.6, () => c.do("shake", 0.9, () => cats().decide(h, c))),
      },
    ],
  ],
  [
    "Getting about",
    [
      {
        name: "walk",
        note: "",
        who: "both",
        at: "crest",
        play: (h, c) =>
          cats().walk(c, c.along + (c.along < 500 ? 420 : -420), "walk", () => cats().decide(h, c)),
      },
      {
        name: "run",
        note: "",
        who: "both",
        at: "crest",
        play: (h, c) =>
          cats().walk(c, c.along + (c.along < 500 ? 480 : -480), "run", () => cats().decide(h, c)),
      },
      {
        name: "strut",
        note: "Proud",
        who: "both",
        at: "crest",
        play: (h, c) =>
          cats().walk(c, c.along + (c.along < 500 ? 300 : -300), "strut", () =>
            cats().decide(h, c),
          ),
      },
      does("sneak", "sneak", "Step, step, freeze"),
      {
        name: "fright",
        note: "Straight up, twice the size",
        who: "both",
        at: "crest",
        play: (_h, c) => cats().fright(c, c.x + 50),
      },
      {
        name: "climb up",
        note: "Hangs on the edge, then over",
        who: "both",
        at: "shot",
        play: (_h, c) => cats().scramble(c, c.perch),
      },
      {
        name: "come out",
        note: "Up from behind the ledge",
        who: "both",
        at: "shot",
        play: (_h, c) => cats().emerge(c, c.perch),
      },
      {
        name: "peek",
        note: "Out from behind the tree, four ways",
        who: "both",
        at: "crest",
        play: (_h, c) => {
          cats().peek(c, c.perch, -1);
          setTimeout(() => {
            c.variant = (peeks++ % 4) / 4 + 0.1;
          }, 60);
        },
      },
      does("hide", "hide", "Behind the tree and out again"),
    ],
  ],
  [
    "Star and tree",
    [
      {
        name: "star",
        note: "Boxing it",
        who: "both",
        at: "crest",
        play: (h, c) => {
          c.energy = 1;
          keep(0.9, () => cats().begin(h, c, "star"));
        },
      },
      does("swing", "swing", "Riding it"),
      does("scratch", "scratch", "The trunk"),
      {
        name: "shooting star",
        note: "Both look up",
        who: "pair",
        at: "crest",
        play: (h) => h.shooting(innerWidth * 0.25, 110, innerWidth * 0.5, 220),
      },
    ],
  ],
  [
    "The two of them",
    [
      pair("boop", "boop", "Noses"),
      pair("wash", "wash", "Manuka washes Marla"),
      pair("nap together", "nap", ""),
      pair("surprise", "surprise", "Marla sneaks up"),
      pair("tail", "tail", "Marla hits Manuka's tail, the tail hits back"),
      {
        name: "knock Fishy off",
        note: "Push, look, push, look, over",
        who: "pair",
        at: "shot",
        fishy: true,
        play: (h) => {
          const on = h.manuka.perch,
            wide = on.getBoundingClientRect().width;
          h.toy.put(on, 120);
          h.manuka.along = wide * 0.42;
          h.marla.along = wide - 60;
          setTimeout(() => {
            if (!cats().knock(h)) say("knock Fishy off: not possible here");
          }, 300);
        },
      },
      pair("gift", "gift", "Marla brings him to Manuka", true),
    ],
  ],
  [
    "Contact",
    [
      {
        name: "insist",
        note: "You. The letter. You.",
        who: "manuka",
        at: "end",
        play: (h) =>
          cats().showTheWay(
            h,
            h.perches.find((p: HTMLElement) => p.dataset.cue),
          ),
      },
    ],
  ],
  [
    "New",
    [
      act("stargaze", 7, "Head back, tail slow"),
      {
        name: "star, lazy",
        note: "One paw. Not today",
        who: "both",
        at: "crest",
        play: (h, c) => {
          c.energy = 0.1;
          keep(0.1, () => cats().begin(h, c, "star"));
        },
      },
      act("circle", 2.4, "Round and round before lying down"),
      act("shake", 0.9, "Back to reality"),
      ...[
        ["face", 0.1],
        ["chest", 0.5],
        ["flank", 0.9],
      ].map(([name, v]): Entry => ({
        name: `groom: ${name}`,
        note: "",
        who: "both",
        at: "crest",
        play: (h, c) => {
          c.do("groom", 4.5, () => cats().decide(h, c));
          c.variant = v;
        },
      })),
      ...[
        ["φ", 0.9],
        ["1.83", 0.5],
        ["2.07", 0.1],
      ].map(([name, v]): Entry => ({
        name: `loaf: ${name}`,
        note: "Measured. Paws and tail in make the golden ratio",
        who: "both",
        at: "crest",
        play: (h, c) => {
          c.do("loaf", 6, () => cats().decide(h, c));
          c.variant = v;
          cats().measure(h, c);
        },
      })),
      {
        name: "letter gone",
        note: "The ground is missing. She notices later",
        who: "both",
        at: "word",
        play: (h, c) => {
          const gs = cats().glyphs(h, c.perch),
            g = gs[gs.length - 1],
            r = g.getBoundingClientRect();
          c.along = r.left + r.width / 2 - c.perch.getBoundingClientRect().left;
          setTimeout(() => cats().sweepAway(h, g, 1), 500);
        },
      },
      {
        name: "purr",
        note: "Manuka: the whole neighbourhood. Marla: listen closely",
        who: "both",
        at: "crest",
        play: (h, c) => h.content(c, 7),
      },
      does("forget", "forget", "She was on her way to", "crest", "marla"),
    ],
  ],
];
groups.push([
  "Turntable",
  ["stand", "sit", "crouch", "loaf", "sleep", "groom", "peer", "hang", "flop", "stretch", "rear"].map(
    turntable,
  ),
]);

const $ = <T extends HTMLElement>(s: string) => document.querySelector<T>(s)!,
  frame = $<HTMLIFrameElement>("iframe"),
  now = $("#now"),
  list = $("#list");
/** What changed since the last review, by number. Claude keeps this up to date; the review starts with these. */
const changed: Record<number, string> = {
  41: "The back stays firm, no bounce and no dip. The tail is joined on in one place",
  42: "The same, running",
  43: "The same, proud",
  44: "The same, low",
  24: "Hind leg folded with a real thigh",
  25: "The same, asleep",
  28: "Legs hang where they belong",
  29: "The same on a picture",
  46: "She jumps up from below and catches the edge. She no longer appears on it",
  4: "Fishy is squeezed once, slowly. No more shivering",
  5: "She sits down to do it",
  7: "The head turns first, then the rest of her",
  32: "The tail comes round in one clean line",
  27: "The same, asleep",
  38: "The paw never flips over",
  52: "No wish any more afterwards",
  64: "Her real coat from every side",
  69: "Not every loaf gets a card for free",
  70: "The same, better",
  71: "No floating. The tail goes round behind her, and a scorecard comes up",
  73: "Manuka's purr is softer",
};
const key = "animation-board",
  marks: Record<string, { v?: string; note?: string }> = JSON.parse(
    localStorage.getItem(key) ?? "{}",
  ),
  save = () => localStorage.setItem(key, JSON.stringify(marks));
let rate = 1,
  repeat = true,
  live = false,
  current: { e: Entry; n: number; who: string } | undefined,
  timer = 0;
const say = (text: string) => {
  now.textContent = text;
};
const home = (): Any => (frame.contentWindow as Any)?.home;
/** The cats' own functions, from inside the frame, where their state lives. */
const cats = (): typeof Cats => (frame.contentWindow as Any).cats;
const spots: Record<Place, string> = {
  crest: "#crest",
  bough: "#bough",
  word: "#work-lemma .word",
  shot: "#work-lemma .shot",
  about: "#about .word",
  end: "#soil",
};

async function play(e: Entry, n: number, who: string) {
  clearTimeout(timer);
  const h = home();
  if (!h) return say("The page is still loading");
  current = { e, n, who };
  live = false;
  $("#auto").setAttribute("aria-pressed", "false");
  document.querySelectorAll(".item.on").forEach((x) => x.classList.remove("on"));
  document.querySelector(`[data-n="${n}"]`)?.classList.add("on");
  const w = frame.contentWindow!,
    d = frame.contentDocument!,
    el = d.querySelector<HTMLElement>(spots[e.at]) ?? h.perches[0],
    c = who === "marla" ? h.marla : h.manuka,
    o = c.other;
  h.debug = undefined;
  const r = el.getBoundingClientRect(),
    y =
      e.at === "crest" || e.at === "bough"
        ? 0
        : e.at === "end"
          ? 1e6
          : w.scrollY + r.top - w.innerHeight * 0.5;
  if (Math.abs(w.scrollY - y) > 4) {
    w.scrollTo({ top: y, behavior: "instant" });
    await new Promise((f) => setTimeout(f, 350));
  }
  for (const q of [c, o]) {
    q.cat.carrying = false;
    q.zoomies = q.dizzy = q.aghast = q.struck = q.bite = q.low = 0;
    q.spook = -1;
    q.loose = false;
    q.bolt = undefined;
  }
  h.lift = h.shunt = h.tag = h.tease = h.caught = undefined;
  for (const g of d.querySelectorAll<HTMLElement>(".glyph[data-down]")) h.restore.get(g)?.();
  h.hunt = undefined;
  h.zap?.beam?.remove();
  h.zap = undefined;
  h.teeter = undefined;
  h.fly.vanish();
  h.toy.mode = "away";
  h.toy.perch = undefined;
  let done = 0;
  h.debug = {
    rest(q: Any) {
      q.do(q === c ? "front" : "sit", 1e9);
      if (q === c && !done) {
        done = 1;
        say(`${n} ${e.name}: done`);
        if (repeat && current?.n === n) timer = window.setTimeout(() => play(e, n, who), 900);
      }
    },
  };
  const wide = el.getBoundingClientRect().width,
    near = e.at === "crest" ? 0.3 : 0.5;
  cats().place(c, el);
  c.along = wide * near;
  c.face(1);
  c.do("front", 1e9);
  if (e.who === "pair" || e.at === "crest") {
    cats().place(o, el);
    o.along = wide * (e.who === "pair" ? 0.42 : 0.86);
    o.face(-1);
    o.do("sit", 1e9);
  } else {
    o.mode = "away";
    o.perch = undefined;
    o.fetching = true;
  }
  o.fetching = e.who !== "pair" && e.at !== "crest";
  if (e.fishy) h.toy.put(el, wide * 0.4);
  await new Promise((f) => setTimeout(f, 320));
  if (current?.n !== n) return;
  say(`${n} ${e.name}`);
  e.play(h, c);
}

let n = 0;
for (const [title, entries] of groups) {
  const h2 = document.createElement("h2");
  h2.textContent = title;
  list.append(h2);
  for (const e of entries) {
    const id = ++n,
      k = `${title}/${e.name}`,
      div = document.createElement("div");
    div.className = "item";
    div.dataset.n = String(id);
    if (e.name === "drape on a picture")
      e.play = (h, c) => c.do("drape", 6, () => cats().decide(h, c));
    const who = e.who === "both" ? ["manuka", "marla"] : e.who === "pair" ? ["manuka"] : [e.who];
    div.innerHTML = `<b>${id}</b><div>${e.name}<small>${e.note}</small></div><div class="row">${who.map((w) => `<button data-who="${w}">${e.who === "pair" ? "Play" : w === "marla" ? "Marla" : "Nuki"}</button>`).join("")}</div><div class="mark">${["good", "meh", "bad"].map((v) => `<button data-v="${v}" aria-pressed="${marks[k]?.v === v}">${v[0].toUpperCase() + v.slice(1)}</button>`).join("")}<input aria-label="Note on ${e.name}" placeholder="What is wrong with it?" /></div>`;
    const input = div.querySelector("input")!;
    input.value = marks[k]?.note ?? "";
    input.oninput = () => {
      (marks[k] ??= {}).note = input.value;
      save();
    };
    for (const b of div.querySelectorAll<HTMLButtonElement>("[data-who]"))
      b.onclick = () => void play(e, id, b.dataset.who!);
    for (const b of div.querySelectorAll<HTMLButtonElement>("[data-v]"))
      b.onclick = () => {
        const m = (marks[k] ??= {});
        m.v = m.v === b.dataset.v ? undefined : b.dataset.v;
        save();
        for (const q of div.querySelectorAll<HTMLButtonElement>("[data-v]"))
          q.setAttribute("aria-pressed", String(q.dataset.v === m.v));
      };
    list.append(div);
  }
}
for (const v of [0, 0.1, 0.25, 0.5, 1]) {
  const b = document.createElement("button");
  b.textContent = v ? `${v}x` : "Pause";
  b.setAttribute("aria-pressed", String(v === 1));
  b.onclick = () => {
    rate = v;
    for (const q of $("#speed").children) q.setAttribute("aria-pressed", String(q === b));
  };
  $("#speed").append(b);
}
const start = () => {
  const h = home();
  if (!h) return;
  h.debug = undefined;
  for (const c of h.cats) {
    c.fetching = false;
    if (c.perch) cats().decide(h, c);
  }
  if (h.toy.mode === "away") h.toy.put(frame.contentDocument!.querySelector("#crest"), 300);
};
const toggle = (id: string, f: (on: boolean) => void) => {
  const b = $(id);
  b.onclick = () => {
    const on = b.getAttribute("aria-pressed") !== "true";
    b.setAttribute("aria-pressed", String(on));
    f(on);
  };
};
toggle("#loop", (on) => {
  repeat = on;
});
toggle("#phone", (on) => $("#stage").classList.toggle("phone", on));
toggle("#auto", (on) => {
  live = on;
  clearTimeout(timer);
  current = undefined;
  if (on) {
    start();
    say("They do what they want");
  }
});
$("#copy").onclick = async () => {
  let i = 0;
  const text = groups
    .flatMap(([t, es]) =>
      es.map((e) => {
        const m = marks[`${t}/${e.name}`];
        i++;
        return m && (m.v || m.note)
          ? `${i} ${t} / ${e.name}: ${m.v ?? "-"}${m.note ? `. ${m.note}` : ""}`
          : "";
      }),
    )
    .filter(Boolean)
    .join("\n");
  await navigator.clipboard.writeText(text || "Nothing marked yet");
  $("#copy").textContent = "Copied";
  setTimeout(() => {
    $("#copy").textContent = "Copy feedback";
  }, 1200);
};
setInterval(() => {
  const h = home();
  if (!h) return;
  h.rate = rate;
  for (const a of frame.contentDocument!.getAnimations())
    if (a.playbackRate !== (rate || 0.0001)) a.playbackRate = rate || 0.0001;
  if (live)
    say([h.manuka, h.marla].map((c: Any) => `${c.marla ? "Marla" : "Nuki"}: ${c.act}`).join("   "));
}, 60);

// ------------------------------------------------------------------ watch, and say stop
/** The last few seconds of both cats, always. When you press the key they are already there. */
type Shot = { t: number; img: HTMLCanvasElement; what: string };
const W = 250,
  H = 190,
  STEP = 100,
  KEEP = 40,
  film: Shot[] = [];
let frozen: Shot[] | undefined,
  picked: string | undefined,
  resume = 1;
const snap = () => {
  const h = home(),
    w = frame.contentWindow as Any;
  if (!h || frozen || !rate) return;
  const cats = [h.manuka, h.marla],
    shot: Shot = {
      t: performance.now(),
      img: document.createElement("canvas"),
      what: cats
        .map(
          (c: Any) =>
            `${c.marla ? "Marla" : "Nuki"} ${c.mode === "ground" ? c.act : `${c.act}/${c.mode}`}`,
        )
        .join(", "),
    };
  shot.img.width = W * 2;
  shot.img.height = H;
  const x = shot.img.getContext("2d")!,
    S = 1.15;
  x.fillStyle = "#e7e5dc";
  x.fillRect(0, 0, W * 2, H);
  cats.forEach((c: Any, i) => {
    // only what is near her, drawn from the page itself
    if (c.mode === "away") return;
    x.save();
    x.beginPath();
    x.rect(i * W, 0, W, H);
    x.clip();
    x.translate(i * W, 0);
    x.scale(S, S);
    x.translate(-(c.x - W / S / 2), -(c.y - (H / S) * 0.74));
    x.strokeStyle = "#b9b4a4";
    if (c.perch) {
      const r = c.perch.getBoundingClientRect();
      if (r.height < 900) x.strokeRect(r.left + w.scrollX, r.top + w.scrollY, r.width, r.height);
    }
    const land = w.document.querySelector("#land"),
      r = land?.getBoundingClientRect();
    if (r && r.bottom > 0)
      x.drawImage(land, r.left + w.scrollX, r.top + w.scrollY, r.width, r.height);
    for (const cv of w.document.querySelectorAll("canvas")) {
      if (cv.parentElement !== h.layer || cv.style.visibility === "hidden") continue;
      const m = new w.DOMMatrix(w.getComputedStyle(cv).transform),
        a = parseFloat(cv.style.width),
        b = parseFloat(cv.style.height);
      if (!a) continue;
      x.save();
      x.globalAlpha = +w.getComputedStyle(cv).opacity;
      x.translate(m.e + a / 2, m.f + b / 2);
      x.rotate(Math.atan2(m.b, m.a));
      x.drawImage(cv, -a / 2, -b / 2, a, b);
      x.restore();
    }
    x.restore();
  });
  film.push(shot);
  if (film.length > KEEP) film.shift();
};
setInterval(snap, STEP);
const flag = $("#flag"),
  strip = $("#strip"),
  words = $<HTMLTextAreaElement>("#words"),
  sent = $("#sent"),
  pickRate = (v: number) => {
    rate = v;
    [0, 0.1, 0.25, 0.5, 1].forEach((q, i) =>
      $("#speed").children[i].setAttribute("aria-pressed", String(q === v)),
    );
  };
/** Stop. Something was wrong just now. */
const stop = () => {
  if (frozen || !film.length) return;
  resume = rate || 1;
  frozen = [...film];
  pickRate(0);
  clearTimeout(timer);
  picked = undefined;
  flag.hidden = false;
  strip.replaceChildren(
    ...frozen.map((s, i) => {
      const b = document.createElement("button");
      b.type = "button";
      b.title = s.what;
      b.setAttribute("aria-pressed", "false");
      b.setAttribute("aria-label", `Frame ${i + 1}: ${s.what}`);
      b.append(s.img);
      b.onclick = () => {
        picked = picked === String(i) ? undefined : String(i);
        for (const q of strip.children)
          q.setAttribute("aria-pressed", String(q === b && picked !== undefined));
        words.focus();
      };
      return b;
    }),
  );
  strip.scrollLeft = 1e6;
  words.value = "";
  words.focus();
};
const go = () => {
  frozen = undefined;
  film.length = 0;
  flag.hidden = true;
  pickRate(resume);
  if (current && repeat && !live && !queue) void play(current.e, current.n, current.who);
};
const send = async (body: object) => {
  const r = await fetch("/__review", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  }).catch(() => undefined);
  return !!r?.ok;
};
let count = 0;
const report = async (note: string) => {
  const shots = frozen ?? [],
    cols = 5,
    sheet = document.createElement("canvas"),
    rows = Math.ceil(shots.length / cols);
  sheet.width = cols * W * 2;
  sheet.height = rows * (H + 16);
  const x = sheet.getContext("2d")!;
  x.fillStyle = "#fff";
  x.fillRect(0, 0, sheet.width, sheet.height);
  x.font = "11px sans-serif";
  const end = shots.at(-1)?.t ?? 0;
  shots.forEach((s, i) => {
    const a = (i % cols) * W * 2,
      b = Math.floor(i / cols) * (H + 16);
    x.drawImage(s.img, a, b + 16);
    x.fillStyle = String(i) === picked ? "#b23a2c" : "#14120f";
    x.fillText(`${i + 1}  ${((s.t - end) / 1000).toFixed(1)}s  ${s.what}`, a + 4, b + 12);
    if (String(i) === picked) {
      x.strokeStyle = "#b23a2c";
      x.lineWidth = 5;
      x.strokeRect(a + 2, b + 2, W * 2 - 4, H + 12);
    }
  });
  const ok = await send({
    note,
    entry: current && !live ? `${current.n} ${current.e.name} (${current.who})` : "free",
    frame: picked === undefined ? null : +picked + 1,
    doing: shots[picked === undefined ? shots.length - 1 : +picked]?.what,
    sheet: sheet.toDataURL("image/jpeg", 0.85),
  });
  if (ok) count++;
  sent.textContent = ok
    ? `Saved. ${count} note${count === 1 ? "" : "s"} for Claude`
    : "Could not save. Is the dev server running?";
  return ok;
};
$("#flag").onsubmit = async (e) => {
  e.preventDefault();
  if (!words.value.trim() && picked === undefined) return words.focus();
  if (await report(words.value.trim())) {
    const q = queue;
    go();
    if (q) q.next();
  }
};
$("#cancel").onclick = () => {
  go();
};
$("#stop").onclick = stop;

// ------------------------------------------------------------------ the review: one after the other, no list
let queue: { next(): void; ok(): void; back(): void } | undefined;
const reel = $("#reel");
$("#review").onclick = () => {
  const all = groups.flatMap((g) => g[1]),
    passed = new Set<string>(JSON.parse(localStorage.getItem("review-ok") ?? "[]")),
    jobs = Object.keys(changed)
      .map(Number)
      .flatMap((n) => {
        const e = all[n - 1];
        return (e.who === "both" ? ["manuka", "marla"] : [e.who === "pair" ? "manuka" : e.who]).map(
          (who) => ({ e, n, who, id: `${n}:${who}:${changed[n]}` }),
        );
      })
      .filter((j) => !passed.has(j.id));
  let i = -1;
  const show = () => {
    const j = jobs[i];
    if (!j) {
      queue = undefined;
      reel.hidden = true;
      live = true;
      current = undefined;
      clearTimeout(timer);
      $("#auto").setAttribute("aria-pressed", "true");
      start();
      say(
        jobs.length
          ? "Review done. They do what they want"
          : "Nothing new to review. They do what they want",
      );
      return;
    }
    reel.hidden = false;
    $("#what").textContent =
      `${j.e.name}, ${j.e.who === "pair" ? "both" : j.who === "marla" ? "Marla" : "Nuki"}`;
    $("#why").textContent = changed[j.n];
    $("#left").textContent = `${i + 1} of ${jobs.length}`;
    film.length = 0;
    void play(j.e, j.n, j.who);
  };
  queue = {
    next() {
      i++;
      show();
    },
    ok() {
      passed.add(jobs[i].id);
      localStorage.setItem("review-ok", JSON.stringify([...passed]));
      i++;
      show();
    },
    back() {
      i = Math.max(0, i - 1);
      show();
    },
  };
  queue.next();
};
$("#good").onclick = () => queue?.ok();
$("#back").onclick = () => queue?.back();
const keys = (e: KeyboardEvent) => {
  if (e.key === "Escape" && frozen) return go();
  if ((e.target as HTMLElement).closest?.("input, textarea")) {
    if (e.key === "Enter" && !e.shiftKey && e.target === words) {
      e.preventDefault();
      $<HTMLFormElement>("#flag").requestSubmit();
    }
    return;
  }
  if (frozen || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === " " || e.key === "f") {
    e.preventDefault();
    stop();
  } else if (queue && e.key === "Enter") {
    e.preventDefault();
    queue.ok();
  } else if (queue && e.key === "ArrowLeft") queue.back();
  else if (queue && e.key === "ArrowRight") queue.next();
  else if (e.key === "s") pickRate(rate === 1 ? 0.25 : 1);
};
addEventListener("keydown", keys);
frame.onload = () => {
  frame.contentWindow!.addEventListener("keydown", keys);
  say("Start the review, or just watch");
};
Object.assign(window, {
  play: (i: number, who = "marla") => {
    const e = groups.flatMap((g) => g[1])[i - 1];
    return play(e, i, e.who === "both" || e.who === "pair" ? who : e.who);
  },
  names: groups.flatMap((g) => g[1]).map((e) => e.name),
});
