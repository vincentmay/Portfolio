/**
 * The same two cats doing the same things at the same moment, drawn by three different hands. This is
 * the real engine three times over: pet them, pick them up, turn them round.
 * Development only: /dev/looks.html. `node dev/looks.mjs <file>` packs it into one HTML file.
 */
import { Household } from "../src/cats/household";
import type { Resident } from "../src/cats/resident";
import type { Act } from "../src/cats/acts";
import type { Style } from "../src/cats/rig/look";
import { place, walk } from "../src/cats/moves/travel";
import { playFishy } from "../src/cats/play/fishy";
import { ledge } from "../src/cats/ledges";
import { look } from "../src/lib/view";

const { PI, cos, max, min, random } = Math;

const hands: { style: Style; name: string; what: string }[] = [
  {
    style: "fur",
    name: "A. Coloured pencil",
    what: "Every hair is a stroke. Real proportions and the closest to your photos, like a page from a picture book.",
  },
  {
    style: "pencil",
    name: "B. Pencil",
    what: "The site's current look on the new body. Big heads, a bold soft line, fur in flat patches of strokes.",
  },
  {
    style: "ink",
    name: "C. Ink",
    what: "Flat black shapes, pale lines where she overlaps herself, very big eyes. The ABOO and Luo Xiaohei direction.",
  },
];

const inline = document.body.classList.contains("inline"),
  bar = document.getElementById("bar")!,
  rows = document.getElementById("looks")!,
  narrow = innerWidth < 560,
  size = innerWidth < 560 ? 1 : innerWidth < 900 ? 1.42 : 1.75;
if (!inline) document.body.classList.add("page");
look();

/** One sheet of glass per household over the whole page, because they live in page coordinates. */
const sheets: HTMLElement[] = [],
  cover = () => {
    const end = rows.getBoundingClientRect().bottom + scrollY;
    for (const s of sheets) s.style.height = `${end}px`;
  };
new ResizeObserver(cover).observe(document.body);
const homes = hands.map(({ style, name, what }) => {
  const row = document.createElement("section");
  row.className = "look";
  row.innerHTML = `<h2>${name}</h2><p>${what}</p><div class="air"></div><div class="ground" data-perch="0" data-kind="ground"><svg viewBox="0 0 100 8" preserveAspectRatio="none" aria-hidden="true"><path d="M0 3.4C9 2.7 16 4 27 3.3S45 2.6 55 3.5s20-.5 28 0 12-.4 17-.1" fill="none" stroke="#26211d" stroke-width="1.4" vector-effect="non-scaling-stroke"/></svg></div>`;
  row.querySelector<HTMLElement>(".air")!.style.height = `${size * (narrow ? 178 : 150)}px`;
  rows.append(row);
  return { style, row, ground: row.querySelector<HTMLElement>(".ground")! };
}).map(({ style, ground }, i) => {
  const host = document.createElement("div");
  host.style.cssText = `position:absolute;left:0;top:0;width:100%;pointer-events:none`;
  sheets.push(host);
  document.body.append(host);
  const home = new Household({
    host,
    signal: new AbortController().signal,
    size: size / max(0.74, min(1.12, innerWidth / 1300)),
  });
  home.perches.push(ground);
  home.mouse = false;
  home.debug = { rest: (c: Resident) => c.do("sit", 1e9) };
  for (const c of home.cats) c.cat.style = style;
  const at = [0.24, 0.78];
  home.cats.forEach((_, k) => {
    const c = k ? home.marla : home.manuka;
    place(c, ground);
    c.along = ledge(ground).width * at[k];
    c.face(k ? -1 : 1);
    c.do("front", 1e9);
  });
  home.start(null, null);
  return { home, ground, i };
});

type Home = (typeof homes)[number];
type Step = (h: Home, c: Resident, done: () => void) => void;
const w = (h: Home) => ledge(h.ground).width,
  does =
    (act: Act, seconds: number): Step =>
    (_, c, done) =>
      c.do(act, seconds, done),
  goes =
    (to: number, how: "walk" | "run" | "sneak" = "walk"): Step =>
    (h, c, done) =>
      walk(c, w(h) * to, how, done),
  /** Once round, slowly: side, face, other side, back. */
  turns =
    (act: Act = "front", seconds = 6): Step =>
    (_, c, done) => {
      c.do(act, 1e9);
      const t0 = performance.now(),
        from = c.cat.facing > 0 ? 0 : PI,
        round = () => {
          const t = (performance.now() - t0) / 1000 / seconds;
          if (t >= 1 || c.act !== act) {
            c.view = undefined;
            return done();
          }
          heading(c, from + t * 2 * PI);
          requestAnimationFrame(round);
        };
      round();
    },
  then =
    (...steps: Step[]): Step =>
    (h, c, done) => {
      const next = (k: number): void => (k < steps.length ? steps[k](h, c, () => next(k + 1)) : done());
      next(0);
    };
function heading(c: Resident, phi: number) {
  c.view = phi;
  c.cat.facing = cos(phi) < 0 ? -1 : 1;
}

/** What each of them does at the same time: Manuka, then Marla. */
const things: Record<string, [Step, Step]> = {
  Walk: [then(goes(0.62), goes(0.24)), then(goes(0.4), goes(0.78))],
  "Turn round": [turns("await"), turns("await")],
  Sit: [does("sit", 3), does("front", 3)],
  Wash: [does("groom", 4.5), does("wash", 4.5)],
  Loaf: [does("loaf", 4), does("loaf", 4)],
  Stretch: [
    then(does("stretch", 3.2), does("reach", 1.8)),
    then(does("stretch", 3.2), does("reach", 1.8)),
  ],
  Run: [then(goes(0.8, "run"), goes(0.24, "run")), then(goes(0.2, "run"), goes(0.78, "run"))],
  Sneak: [then(goes(0.5, "sneak"), does("crouch", 1.2)), does("peer", 3.4)],
  Belly: [then(does("flop", 2), does("kick", 3)), then(does("flop", 2), does("kick", 3))],
  Knead: [does("knead", 4), does("knead", 4)],
  Bat: [does("bat", 3), does("rear", 2.6)],
  Scare: [does("big", 3), does("big", 3)],
  Sleep: [does("sleep", 5), does("nap", 5)],
};
const tour = ["Sit", "Walk", "Wash", "Turn round", "Stretch", "Run", "Loaf", "Belly", "Sneak", "Knead", "Scare", "Bat", "Sleep"];

let show = 0,
  touring = true;
/** The same dice for all three, so that they do the same thing in the same way. */
const alike = (seed: number, f: () => void) => {
  const dice = Math.random;
  let s = seed;
  Math.random = () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
  try {
    f();
  } finally {
    Math.random = dice;
  }
};
function play(name: string) {
  const id = ++show,
    seed = 1 + Math.floor(random() * 1e6);
  for (const b of bar.querySelectorAll("button[data-act]"))
    b.setAttribute("aria-pressed", String((b as HTMLElement).dataset.act === name));
  let left = homes.length * 2;
  const done = () => {
    if (--left || id !== show) return;
    if (touring) setTimeout(() => id === show && play(tour[(tour.indexOf(name) + 1) % tour.length]), 350);
  };
  for (const h of homes)
    alike(seed, () => {
      h.home.toy.mode = "away";
      h.home.toy.perch = undefined;
      [h.home.manuka, h.home.marla].forEach((c, k) => {
        c.view = undefined;
        if (c.mode !== "ground" || !c.perch) place(c, h.ground);
        things[name][k](h, c, () => {
          if (id === show) c.do("sit", 1e9);
          done();
        });
      });
    });
}

const button = (label: string, click: (b: HTMLButtonElement) => void, act?: string) => {
  const b = document.createElement("button");
  b.type = "button";
  b.textContent = label;
  b.setAttribute("aria-pressed", "false");
  if (act) b.dataset.act = act;
  b.onclick = () => click(b);
  bar.append(b);
  return b;
};
const all = button("Play all", (b) => {
  touring = true;
  b.setAttribute("aria-pressed", "true");
  play(tour[0]);
});
for (const name of Object.keys(things))
  button(
    name,
    () => {
      touring = false;
      all.setAttribute("aria-pressed", "false");
      play(name);
    },
    name,
  );
button("Hug Fishy", () => {
  touring = false;
  all.setAttribute("aria-pressed", "false");
  show++;
  for (const { home, ground } of homes) {
    home.marla.view = home.manuka.view = undefined;
    home.marla.do("sit", 1e9);
    home.toy.put(ground, ledge(ground).width * 0.6);
    setTimeout(() => playFishy(home, "hug"), 300);
  }
});
button("Slow motion", (b) => {
  const slow = b.getAttribute("aria-pressed") !== "true";
  b.setAttribute("aria-pressed", String(slow));
  for (const { home } of homes) home.rate = slow ? 0.3 : 1;
});
const label = document.createElement("label");
label.innerHTML = `Turn them <input type="range" min="0" max="360" value="0" />`;
label.querySelector("input")!.oninput = (e) => {
  touring = false;
  all.setAttribute("aria-pressed", "false");
  show++;
  for (const { home } of homes)
    for (const c of home.cats) {
      if (c.view === undefined || c.goal !== undefined) c.do("await", 1e9);
      c.goal = undefined;
      heading(c, (Number((e.target as HTMLInputElement).value) * PI) / 180);
    }
};
bar.append(label);
cover();
all.setAttribute("aria-pressed", "true");
setTimeout(() => play(tour[0]), 600);
(window as unknown as { looks: unknown }).looks = { homes, play };
