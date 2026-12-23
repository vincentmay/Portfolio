import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Link } from "@tanstack/react-router";
import { words as t } from "../portfolio";
import { logo } from "../drawing/logo";
import { Art, Words } from "../drawing/Drawn";
import { INDIGO } from "../drawing/sketch";
import { paperGrain } from "../drawing/paper";
import { seeded } from "../lib/random";
import { EMAIL } from "./Mail";
import { Out } from "./Out";
import "./case.css";

/** Fine paper grain, the same as on the homepage. */
function useGrain() {
  const grain = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (grain.current) paperGrain(grain.current);
  }, []);
  return grain;
}

/** A low hill for the bottom of the page, coloured in solid. */
function ground(seed: number) {
  const r = seeded(seed);
  let d = "M0 120L0 46";
  for (let x = 0; x <= 1000; x += 20)
    d += `L${x} ${(46 - Math.sin((x / 1000) * Math.PI) * 30 + (r() - 0.5) * 3).toFixed(1)}`;
  return `<svg class="ground" viewBox="0 0 1000 120" preserveAspectRatio="none"><path d="${d}L1000 120Z" fill="currentColor"/></svg>`;
}

/**
 * A sheet of the same paper as the homepage, with who made it, the same three links and a
 * footer on a small hill. The case studies, the legal pages and the missing page all use it.
 */
export function Sheet({
  children,
  cats = false,
  pager,
}: {
  children: ReactNode;
  cats?: boolean;
  /** Previous and next, for the case studies. */
  pager?: ReactNode;
}) {
  const grain = useGrain(),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Marla and Manuka come along to the case studies. Marla brings Fishy.
    if (!cats) return;
    const visit = new AbortController();
    void import("../cats/household").then(async ({ Household, ready }) => {
      if (!(await ready(visit.signal)) || !root.current) return;
      const home = new Household({
        host: root.current,
        signal: visit.signal,
        theme: { paper: "#e7e5dc", lead: "#14120f", ginger: INDIGO },
      });
      home.start(null, null);
      visit.signal.addEventListener("abort", () => home.leave());
      if (import.meta.env.DEV)
        void import("../cats/debug").then((cats) => Object.assign(window, { home, cats }));
    });
    return () => visit.abort();
  }, [cats]);
  return (
    <div className="case" ref={root}>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <header className="bar">
        <Link className="who" to="/">
          <span className="mark">
            <Art svg={logo(INDIGO)} />
          </span>
          <span>
            <b>Vincent May</b>
            <span className="role">
              <span className="sr">, </span>
              {t.role}
            </span>
          </span>
          <span className="sr">, home</span>
        </Link>
        <nav aria-label="Main">
          <Link to="/" hash="work">
            {t.work}
          </Link>
          <Link to="/" hash="about">
            {t.about}
          </Link>
          <Link to="/" hash="contact">
            {t.contact}
          </Link>
        </nav>
        {pager}
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="foot">
        <Art svg={ground(5)} />
        <div>
          <span>© {new Date().getFullYear()} Vincent May</span>
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <Out me href="https://github.com/vincentmay">
            GitHub
          </Out>
          <Out me href="https://www.linkedin.com/in/vincent-may/">
            LinkedIn
          </Out>
          <Link to="/legal-notice">
            {t.legal[0]} / <span lang="de">{t.legal[1]}</span>
          </Link>
          <Link to="/privacy">
            {t.privacy[0]} / <span lang="de">{t.privacy[1]}</span>
          </Link>
        </div>
      </footer>
      <div className="grain" ref={grain} aria-hidden="true" />
    </div>
  );
}

/** A drawn heading. The words are in it as text too (see Words). */
export const Title = ({
  text,
  seed,
  level: H = "h2",
  look,
}: {
  text: string;
  seed: number;
  level?: "h1" | "h2";
  look?: "ink" | "outline";
}) => (
  <H className="drawn" style={{ "--n": text.length } as CSSProperties}>
    <Words text={text} seed={seed} look={look} />
  </H>
);
