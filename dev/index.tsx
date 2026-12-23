/**
 * The front door of the dev tools: /dev on the dev server. The way to each of them and to every page,
 * and a cat to turn round by hand. Not part of the build.
 */
import { useEffect, useRef, useState, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import { Cat } from "../src/cats/rig/cat";
import { gait } from "../src/cats/rig/gait";
import { ready } from "../src/cats/household";
import type { Shape } from "../src/cats/rig/poses";
import { Art, Words } from "../src/drawing/Drawn";
import { paperGrain } from "../src/drawing/paper";
import { frame } from "../src/drawing/sketch";
import { work } from "../src/portfolio";
import { all, heading } from "./poses";
import "../src/styles.css";
import "../src/pages/paper.css";
import "../src/pages/case.css";
import "./index.css";

const calm = matchMedia("(prefers-reduced-motion: reduce)"),
  { PI, sin } = Math;

/** Calls `draw` while the picture is in sight, about 24 times a second. Once, if nothing should move. */
function useDrawing(draw: (c: CanvasRenderingContext2D, seconds: number) => void) {
  const canvas = useRef<HTMLCanvasElement>(null),
    now = useRef(draw);
  now.current = draw;
  useEffect(() => {
    const el = canvas.current!,
      stop = new AbortController(),
      c = el.getContext("2d")!;
    let seen = false,
      last = 0;
    const eye = new IntersectionObserver(([e]) => (seen = e.isIntersecting));
    eye.observe(el);
    void ready(stop.signal).then((works) => {
      if (!works) return;
      const step = (t: number) => {
        if (stop.signal.aborted) return;
        requestAnimationFrame(step);
        if (!seen || t - last < 40) return;
        last = t;
        const k = devicePixelRatio;
        el.width = el.clientWidth * k;
        el.height = el.clientHeight * k;
        c.scale(k, k);
        now.current(c, t / 1000);
      };
      requestAnimationFrame(step);
    });
    return () => (stop.abort(), eye.disconnect());
  }, []);
  return canvas;
}

/** A few of the pictures on the wall, small. */
const scenes: [coat: "calico" | "tabby", pose: (t: number) => Shape, phi?: number, dressed?: boolean][] = [
  ["calico", (t) => gait(t * 1.1, 0, 0)],
  ["tabby", () => all(true).loaf],
  ["calico", () => all(false).stretch],
  ["tabby", (t) => ({ ...all(true).flop, headY: (all(true).flop.headY ?? 0) + sin(t * 2) })],
  ["tabby", (t) => gait(t * 1.5, 0.8, 1)],
  ["calico", () => all(false).front, PI / 2, true],
  ["tabby", () => all(true).wrapped],
  ["calico", () => all(false).big],
];

function Wall() {
  const cats = useRef<Cat[]>([]);
  const canvas = useDrawing((c, t) => {
    const cols = c.canvas.clientWidth > 520 ? 4 : 2,
      shown = scenes.slice(0, cols * 2),
      w = c.canvas.clientWidth / cols,
      h = c.canvas.clientHeight / 2;
    shown.forEach(([coat, pose, phi = 0, dressed = false], i) => {
      const cat = (cats.current[i] ??= new Cat(coat)),
        time = calm.matches ? 1 : t + i * 3;
      cat.dressed = dressed;
      cat.time = time;
      cat.set(pose(time));
      heading(cat, phi);
      c.save();
      c.translate((i % cols) * w, Math.floor(i / cols) * h);
      c.strokeStyle = "#c9c5b6";
      c.lineWidth = 1.5;
      c.beginPath();
      c.moveTo(w * 0.08, h * 0.9);
      c.lineTo(w * 0.92, h * 0.9);
      c.stroke();
      const s = Math.min(w / 190, h / 118);
      c.translate(w * 0.52, h * 0.9);
      c.scale(s, s);
      cat.draw(c);
      c.restore();
    });
  });
  return <canvas ref={canvas} />;
}

function Turntable() {
  const [who, setWho] = useState<"calico" | "tabby">("calico"),
    [pose, setPose] = useState("sit"),
    [dressed, setDressed] = useState(false),
    [angle, setAngle] = useState(calm.matches ? 40 : -1),
    cats = useRef<Partial<Record<string, Cat>>>({}),
    turning = useRef(40),
    held = useRef<number>(undefined),
    slider = useRef<HTMLInputElement>(null);
  const canvas = useDrawing((c, t) => {
    const cat = (cats.current[who] ??= new Cat(who)),
      { clientWidth: w, clientHeight: h } = c.canvas,
      s = Math.min(w / 190, h / 132);
    // slowly round by herself until you take her
    if (angle < 0) turning.current = (turning.current + 0.7) % 360;
    else turning.current = angle;
    slider.current!.value = `${turning.current}`;
    cat.dressed = dressed;
    cat.time = calm.matches ? 1 : t;
    cat.set(all(who === "tabby")[pose]);
    heading(cat, (turning.current * PI) / 180);
    c.translate(w / 2, h * 0.86);
    c.scale(s, s);
    cat.draw(c);
  });
  return (
    <div className="table">
      <canvas
        ref={canvas}
        aria-label="The cat you picked. Drag sideways to turn her round."
        role="img"
        onPointerDown={(e) => {
          e.currentTarget.setPointerCapture(e.pointerId);
          held.current = e.clientX;
          setAngle(Math.round(turning.current));
        }}
        onPointerMove={(e) => {
          if (held.current === undefined) return;
          const by = e.clientX - held.current;
          held.current = e.clientX;
          setAngle((a) => (a - by * 0.8 + 360) % 360);
        }}
        onPointerUp={() => (held.current = undefined)}
        onPointerCancel={() => (held.current = undefined)}
      />
      <Pick
        label="Which cat"
        of={[
          ["calico", "Manuka"],
          ["tabby", "Marla"],
        ]}
        is={who}
        set={setWho}
      />
      <label>
        Pose
        <select value={pose} onChange={(e) => setPose(e.target.value)}>
          {Object.keys(all(false)).map((name) => (
            <option key={name}>{name}</option>
          ))}
        </select>
      </label>
      <label className="turn">
        Turn
        <input
          type="range"
          ref={slider}
          min={0}
          max={359}
          defaultValue={40}
          onChange={(e) => setAngle(+e.target.value)}
        />
      </label>
      <label>
        <input type="checkbox" checked={dressed} onChange={(e) => setDressed(e.target.checked)} />
        Dressed for work
      </label>
    </div>
  );
}

/** One out of a few, side by side. */
function Pick<T extends string>({
  label,
  of,
  is,
  set,
}: {
  label: string;
  of: (readonly [T, string])[];
  is: T;
  set: (v: T) => void;
}) {
  return (
    <div className="pick" role="group" aria-label={label}>
      {of.map(([value, name]) => (
        <button key={value} aria-pressed={is === value} onClick={() => set(value)}>
          {name}
        </button>
      ))}
    </div>
  );
}

/** The way to every page, by the picture people see when it is shared. */
function Pages() {
  return (
    <section>
      <h2>Go to a page</h2>
      <ul className="pages">
        {[{ id: "", name: "Home" }, ...work].map(({ id, name }) => (
          <li key={name}>
            <a href={id ? `/work/${id}` : "/"}>
              <img src={`/og/${id || "home"}.jpg`} alt="" width={1200} height={630} />
              <h3>{name}</h3>
            </a>
          </li>
        ))}
      </ul>
      <p className="others">
        <a href="/legal-notice">Legal notice</a>
        <a href="/privacy">Privacy</a>
        <a href="/not-a-page">A page that does not exist</a>
      </p>
      <p className="others">
        These pictures are what people see when a page is shared. Redraw one:
        {work.map(({ id, name }) => (
          <a key={id} href={`./og.html?p=${id}`}>
            {name}
          </a>
        ))}
      </p>
    </section>
  );
}

type Note = { id: string; note: string; entry: string };

/** What you wrote down on the wall and on the board, the newest first. */
function Notes() {
  const [notes, setNotes] = useState<Note[]>([]);
  useEffect(() => {
    const read = () =>
      void fetch("/.preview/review/notes.jsonl")
        .then((r) => (r.ok && !r.headers.get("content-type")?.includes("html") ? r.text() : ""))
        .then((t) => setNotes(t.split("\n").filter(Boolean).map((l) => JSON.parse(l) as Note).reverse()));
    read();
    addEventListener("focus", read);
    return () => removeEventListener("focus", read);
  }, []);
  if (!notes.length) return null;
  return (
    <section>
      <h2>Your notes</h2>
      <ul className="reports">
        {notes.map(({ id, note, entry }) => (
          <li key={id}>
            <a href={`/.preview/review/${id}.jpg`}>
              <img src={`/.preview/review/${id}.jpg`} alt="The four seconds before the note" loading="lazy" />
            </a>
            <h3>{note || "No words, just the picture"}</h3>
            <p>{entry}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Tool({ to, name, children, picture }: { to: string; name: string; children: ReactNode; picture: ReactNode }) {
  return (
    <a className="tool" href={to}>
      <div className="picture">
        {picture}
        <Art svg={frame(name.length)} />
      </div>
      <h2>{name}</h2>
      <p>{children}</p>
    </a>
  );
}

function Tools() {
  const grain = useRef<HTMLDivElement>(null);
  useEffect(() => paperGrain(grain.current!), []);
  return (
    <div className="case dev">
      <div className="grain" ref={grain} />
      <header>
        <h1>
          <Words text="Dev tools" seed={4} perch={false} />
        </h1>
        <p>Only on this computer. None of it is on the site.</p>
      </header>
      <main>
        <div className="cats">
          <Tool to="./wall.html" name="Watch every animation" picture={<Wall />}>
            All of them at once. Click the one that looks off and write what is wrong with it.
          </Tool>
          <Tool to="./board.html" name="Watch the games" picture={<img src="/og/home.jpg" alt="" />}>
            Chases, falling letters, the star and the fly need the real page to play on.
          </Tool>
          <section>
            <Turntable />
            <h2>Turn a cat round</h2>
            <p>
              Any pose, from any side. Or{" "}
              <a href="./sheet.html?coat=calico">all of Manuka</a> and{" "}
              <a href="./sheet.html?coat=tabby">all of Marla</a> on one sheet.
            </p>
          </section>
        </div>
        <Pages />
        <Notes />
      </main>
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Tools />);
