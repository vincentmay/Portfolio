/**
 * The share picture of a case study, 1200 × 630: its name in pencil, what it is, and its first
 * screenshot. Development only. Open /dev/og.html?p=<project> on the dev server and capture it:
 *
 *   chrome --headless=new --hide-scrollbars --window-size=1200,630 --virtual-time-budget=6000 \
 *     --screenshot=.preview/og/<project>.png "http://localhost:5173/dev/og.html?p=<project>"
 *
 * The homepage's picture is the top of the production build (`pnpm preview`), captured the same
 * way. Save both as JPEG (quality about 85) in public/og: link previews in some messengers
 * disappear when the picture is over about 300 KB.
 */
import { useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { work } from "../src/portfolio";
import { Art, Words } from "../src/drawing/Drawn";
import { INDIGO } from "../src/drawing/colours";
import { frame } from "../src/drawing/sketch";
import { logo } from "../src/drawing/logo";
import { paperGrain } from "../src/drawing/paper";
import "../src/styles.css";
import "../src/pages/paper.css";
import "../src/pages/case.css";

const project = work.find((p) => p.id === new URLSearchParams(location.search).get("p")) ?? work[0];

function Card() {
  const grain = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (grain.current) paperGrain(grain.current);
  }, []);
  const s = project.name.length * 7;
  return (
    <div className="case" style={{ width: 1200, height: 630, minHeight: 0, overflow: "hidden" }}>
      <div style={{ position: "absolute", left: 64, top: 52, display: "flex", gap: 16 }}>
        <span style={{ width: 54, height: 54, display: "block" }}>
          <Art svg={logo(INDIGO)} />
        </span>
        <p style={{ fontSize: 19, lineHeight: 1.35, fontWeight: 650 }}>
          Vincent May
          <br />
          <span style={{ color: "var(--dim)", fontWeight: 500 }}>Full-stack developer</span>
        </p>
      </div>
      <div style={{ position: "absolute", left: 64, top: 190, width: 440 }}>
        <h1 style={{ width: Math.min(440, project.name.length * 64) }}>
          <Words text={project.name} seed={20 + s} perch={false} />
        </h1>
        <p style={{ marginTop: 30, fontSize: 25, lineHeight: 1.35, fontWeight: 650 }}>
          {project.kind.split(" · ").map((part, i) => (
            <span key={part} style={{ display: "block", color: i ? "var(--dim)" : undefined }}>
              {part}
            </span>
          ))}
        </p>
      </div>
      <p style={{ position: "absolute", left: 64, bottom: 48, fontSize: 18, color: "var(--dim)" }}>
        vincentmay.com/work/{project.id}
      </p>
      <div
        style={{
          position: "absolute",
          left: 556,
          top: 112,
          width: 700,
          height: 470,
          padding: 12,
          transform: "rotate(-1.6deg)",
        }}
      >
        <img
          src={project.image}
          alt=""
          style={{
            display: "block",
            width: "100%",
            height: "100%",
            objectFit: "cover",
            objectPosition: "left top",
          }}
        />
        <Art svg={frame(s + 3)} />
      </div>
      <div className="grain" ref={grain} aria-hidden="true" />
    </div>
  );
}

createRoot(document.getElementById("root")!).render(<Card />);
