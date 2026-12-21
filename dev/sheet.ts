/**
 * Every pose from every side, standing still: for checking the body, the legs and what is drawn
 * in front of what. Development only: /dev/sheet.html?coat=calico&poses=stand,sit&w=170&s=1.1
 */
import { Cat as Now } from "../src/cats/rig/cat";
// dev/old holds earlier rigs to compare with (git archive, not committed): ?old=b1 is dev/old/b1/src
const Old = import.meta.glob("./old/**/src/cats/rig/cat.ts") as Record<
  string,
  () => Promise<{ Cat: typeof Now }>
>;
import { poses, type Shape } from "../src/cats/rig/poses";
import { gait } from "../src/cats/rig/gait";

const q = new URLSearchParams(location.search),
  dressed = q.has("dressed"),
  coat = (q.get("coat") ?? "calico") as "calico" | "tabby",
  W = Number(q.get("w") ?? 170),
  H = Number(q.get("h") ?? 150),
  S = Number(q.get("s") ?? 1.05),
  old = q.get("old"),
  Cat = old ? (await Old[old === "1" ? "./old/src/cats/rig/cat.ts" : `./old/${old}/src/cats/rig/cat.ts`]()).Cat : Now,
  angles = (q.get("a") ?? "0,30,60,90,120,150,180,210,240,270,300,330").split(",").map(Number);
const walk = (t: number): Shape => ({ ...gait(t, 0, coat === "tabby" ? 1 : 0) });
const all: Record<string, Shape> = {
  ...(poses as Record<string, Shape>),
  walk1: walk(0.1),
  walk2: walk(0.35),
  walk3: walk(0.6),
  trot: { ...gait(0.3, 0.3, 0.5) },
  run: { ...gait(0.2, 1, 0.5) },
  wrapped: { ...poses.sit, wrap: 1 },
};
// ?wrap=6: every pose once, seen from the first angle, side by side
const wrap = Number(q.get("wrap") ?? 0);
const rows = (q.get("poses") ?? "stand,walk1,walk2,sit,crouch,loaf,front,groom,stretch,peer,rear")
  .split(",")
  .filter((n) => all[n]);
const grid = document.getElementById("grid")!;
grid.style.gridTemplateColumns = wrap
  ? `repeat(${wrap}, 18px ${W}px)`
  : `18px repeat(${angles.length}, ${W}px)`;
if (!wrap) grid.append(document.createElement("div"));
for (const a of wrap ? [] : angles) {
  const h = document.createElement("div");
  h.className = "h";
  h.textContent = `${a}°`;
  grid.append(h);
}
const dpr = 2;
for (const name of rows) {
  const r = document.createElement("div");
  r.className = "r";
  r.textContent = name;
  grid.append(r);
  for (const deg of angles) {
    const cv = document.createElement("canvas");
    cv.width = W * dpr;
    cv.height = H * dpr;
    cv.style.width = `${W}px`;
    cv.style.height = `${H}px`;
    grid.append(cv);
    const c = cv.getContext("2d")!,
      cat = new Cat(coat),
      phi = (deg * Math.PI) / 180;
    cat.dressed = dressed;
    cat.set(all[name]);
    cat.time = 1.3;
    cat.turn = Math.cos(phi);
    if (Math.abs(cat.turn) > 0.999) cat.turn = Math.sign(cat.turn);
    cat.away = Math.sin(phi) < -0.03;
    cat.facing = Math.cos(phi) < 0 ? -1 : 1;
    cat.nape = phi;
    c.scale(dpr, dpr);
    c.translate(W / 2 - Number(q.get("dx") ?? 0), H - 14 + Number(q.get("dy") ?? 0));
    c.strokeStyle = "#0002";
    c.beginPath();
    c.moveTo(-W / 2, 0);
    c.lineTo(W / 2, 0);
    c.stroke();
    c.scale(S, S);
    cat.draw(c);
  }
}
(window as unknown as { ready: boolean }).ready = true;
