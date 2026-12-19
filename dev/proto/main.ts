/** Prototype page: the same skeleton and animations, drawn two ways side by side. */
import { ANIMS, build, turntable, type Anim, type Skel } from "./skel";
import { Draw2D } from "./draw2d";
import { DrawSDF } from "./sdf";

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const ca = $<HTMLCanvasElement>("a"),
  cb = $<HTMLCanvasElement>("b"),
  ctx = ca.getContext("2d")!;
const only = new URLSearchParams(location.search).get("only");
if (only) {
  document.querySelectorAll("main figure").forEach((f) => {
    if (!f.querySelector("canvas#" + only)) (f as HTMLElement).style.display = "none";
  });
  document.querySelector("main")!.setAttribute("style", "grid-template-columns: 1fr");
}
const a = new Draw2D(ctx);
let c: DrawSDF | undefined;
try {
  c = new DrawSDF($<HTMLCanvasElement>("c"));
} catch (e) {
  console.error("C failed", e);
}
let anim: Anim = ANIMS[0](),
  t = 0,
  paused = false,
  speed = 1;
type Renderer = { render(s: Skel, time: number): void };
let b: Renderer | undefined;
(only && only !== "b" ? Promise.reject("skipped") : import("./three3d")).then((m) => Object.assign(window, { B: (b = new m.Draw3D(cb)), build, cur: () => anim })).catch((e) => console.warn("B not ready", e));

Object.assign(window, { rest: build({ ...turntable().at(0, 0), tail: { lift: 1, sway: 0, wrap: 0, time: 0 } }) });
const bar = $("anims");
ANIMS.forEach((make, i) => {
  const btn = document.createElement("button");
  btn.textContent = make().name;
  btn.onclick = () => {
    anim = make();
    t = 0;
    [...bar.children].forEach((c) => c.classList.remove("on"));
    btn.classList.add("on");
  };
  if (!i) btn.classList.add("on");
  bar.append(btn);
});
$("pause").onclick = () => {
  paused = !paused;
  $("pause").textContent = paused ? "Play" : "Pause";
};
$<HTMLInputElement>("speed").oninput = (e) => (speed = +(e.target as HTMLInputElement).value);
const scrub = $<HTMLInputElement>("scrub");
scrub.oninput = () => {
  paused = true;
  $("pause").textContent = "Play";
  const to = +scrub.value * anim.length;
  // walk keeps state: replay from the start in small steps
  t = 0;
  anim.at(0, 0);
  while (t < to) {
    t += 1 / 60;
    anim.at(t, 1 / 60);
  }
};
Object.assign(window, { hold: (s: number) => (scrub.value = String(s / anim.length), scrub.oninput!(new Event("input"))) });

function size(c: HTMLCanvasElement) {
  const r = c.getBoundingClientRect(),
    d = devicePixelRatio;
  if (c.width !== Math.round(r.width * d)) {
    c.width = Math.round(r.width * d);
    c.height = Math.round(r.height * d);
  }
}
let last = performance.now();
function frame(now: number) {
  const dt = Math.min(0.05, (now - last) / 1000) * speed;
  last = now;
  if (!paused) {
    t += dt;
    if (t > anim.length) t = 0;
    scrub.value = String(t / anim.length);
  }
  const s = build(anim.at(t, paused ? 0 : dt));
  size(ca);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ca.width, ca.height);
  const scale = ca.height / 230;
  // ground
  ctx.fillStyle = "#d9d3c4";
  ctx.fillRect(0, ca.height * 0.78, ca.width, ca.height);
  if (!only || only === "a") a.render(s, t, scale, ca.width / 2, ca.height * 0.8);
  b?.render(s, t);
  c?.render(s, t);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Object.assign(window, {
  tailCheck(at: number) {
    const s = build(anim.at(at, 0)),
      B = (window as any).B,
      o: unknown[] = [];
    for (const bn of B.bones) {
      if (!bn.name.startsWith("tail")) continue;
      const p = bn.getWorldPosition(bn.position.clone());
      o.push([bn.name, p.toArray().map(Math.round).join(","), s.tail[+bn.name.slice(5)].map(Math.round).join(",")]);
    }
    return o;
  },
});
