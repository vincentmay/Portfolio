/** Scene player: one cat, a fixed 60 Hz clock, scrub by replaying. */
import { DrawSDF, MANUKA, MARLA } from "../sdf";
import { SCENES, type Scene } from "./scenes";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const canvas = $<HTMLCanvasElement>("c"),
  draw = Object.assign(new DrawSDF(canvas), { zoom: 210, floor: 0.1 }),
  DT = 1 / 60;
let scene: Scene = SCENES[+(new URLSearchParams(location.search).get("scene") ?? 0)],
  run = scene.make(),
  t = 0,
  acc = 0,
  paused = false,
  speed = 1;

function start(s: Scene) {
  scene = s;
  draw.setCoat(s.who === "marla" ? MARLA : MANUKA);
  run = s.make();
  t = 0;
  acc = 0;
}
const bar = $("scenes");
SCENES.forEach((s) => {
  const b = document.createElement("button");
  b.textContent = s.name;
  b.onclick = () => {
    start(s);
    Array.from(bar.children).forEach((c) => c.classList.remove("on"));
    b.classList.add("on");
  };
  if (s === scene) b.classList.add("on");
  bar.append(b);
});
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "Play" : "Pause";
};
$<HTMLInputElement>("speed").oninput = (e) => (speed = +(e.target as HTMLInputElement).value);
const scrub = $<HTMLInputElement>("scrub");
$<HTMLInputElement>("close").onchange = (e) => Object.assign(cam, (e.target as HTMLInputElement).checked ? { zoom: 120, follow: 1 } : { zoom: 210, follow: 0 });
function hold(to: number) {
  paused = true;
  $("pause").textContent = "Play";
  start(scene);
  while (t + DT <= to) {
    run.step(DT);
    t += DT;
  }
  scrub.value = String(t / scene.length);
}
scrub.oninput = () => hold(+scrub.value * scene.length);
const cam = { zoom: 210, follow: 0 };
const styles = $("styles");
["Ink bean", "Pencil", "Flat shapes", "Soft cel"].forEach((name, i) => {
  const b = document.createElement("button");
  b.textContent = name;
  b.onclick = () => {
    draw.style = i;
    Array.from(styles.children).forEach((c) => c.classList.remove("on"));
    b.classList.add("on");
  };
  if (i === 0) b.classList.add("on");
  styles.append(b);
});
const r = (v: number[]) => v.map((x) => Math.round(x));
const dbg = () => {
  const s = run.skel();
  return { p: r(s.pelvis), w: r(s.waist), c: r(s.chest), n: r(s.neck), h: r(s.head), up: r(s.up.map((x) => x * 100)), legs: s.legs.map((l) => [r(l.top), r(l.root), r(l.mid), r(l.low), r(l.toe)].join(" ")) };
};
Object.assign(window, { dbg, style: (i: number) => (styles.children[i] as HTMLElement).click(), cam: (zoom: number, follow: number) => Object.assign(cam, { zoom, follow }), run: () => run, hold, pick: (i: number) => (bar.children[i] as HTMLElement).click() });

let last = performance.now();
function frame(now: number) {
  const real = Math.min(0.1, (now - last) / 1000) * speed;
  last = now;
  if (!paused) {
    acc += real;
    while (acc >= DT) {
      run.step(DT);
      t += DT;
      acc -= DT;
    }
    if (t > scene.length) start(scene);
    scrub.value = String(t / scene.length);
  }
  $("clock").textContent = t.toFixed(2) + " s";
  const s = run.skel(),
    cat = run.cat;
  draw.zoom = cam.zoom;
  draw.panX = cam.follow ? cat.at[0] : 0;
  const
    box = scene.props.find((p) => p.kind === "ledge"),
    toy = scene.props.find((p) => p.kind === "toy"),
    lift = cat.air ? cat.at[1] - cat.world.ground(cat.at[0], cat.at[2]) : 0,
    gy = cat.world.ground(cat.at[0], cat.at[2]),
    sy = gy * Math.cos(0.14) - cat.at[2] * Math.sin(0.14);
  draw.render(s, t, { box: box?.kind === "ledge" ? box : undefined, toy: toy?.kind === "toy" ? [toy.at[0], -toy.at[2] * Math.sin(0.14) + 4.5, 0.1] : undefined, shadow: [cat.at[0], sy, 30 * (1 - Math.min(0.6, lift / 120)), 0.35 * (1 - Math.min(0.8, lift / 80))] });
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
