import { useEffect, useRef, type CSSProperties } from "react";
import { Link } from "@tanstack/react-router";
import portrait from "../assets/vincent-may-about-cutout-v3.webp";
import { useDocument } from "../app/page";
import { work, words as t } from "../portfolio";
import { logo } from "../hill/logo";
import { Art, Words } from "../hill/drawn";
import { exitArrow, frame, INDIGO, letterSign, patch, star, underline } from "../hill/sketch";
import { CopyMail, EMAIL } from "./Mail";
import { Marked } from "./Marked";
import { Team } from "./Team";
import "./home.css";

const BONE = "#e7e5dc";

/**
 * The homepage is one sheet of paper. It starts on a hill with a tree, a pencil line grows
 * out of it and leads past the work, and it ends on another hill, with a signpost that has a letter hanging off it. All words,
 * links and pictures are in the markup. The scene and the two cats are added in the browser.
 */
export function Home() {
  const root = useRef<HTMLDivElement>(null);
  useDocument();
  useEffect(() => {
    const visit = new AbortController();
    void import("../hill/scene").then(({ mount }) => {
      if (!visit.signal.aborted) mount(root.current!, visit.signal);
    });
    return () => visit.abort();
  }, []);

  return (
    <div className="hill" ref={root}>
      <a className="skip" href="#main">
        {t.skip}
      </a>
      <header className="bar">
        <a className="mark" href="#top" aria-label="Vincent May, to the top">
          <Art svg={logo(INDIGO)} />
        </a>
        <nav aria-label="Main">
          <a href="#work">{t.work}</a>
          <a href="#about">{t.about}</a>
          <a href="#contact">{t.contact}</a>
        </nav>
      </header>
      <div id="roots" aria-hidden="true" />
      <main id="main" tabIndex={-1}>
        <div className="top" id="top">
          <canvas id="land" aria-hidden="true" />
          <div className="name">
            <h1>
              <Words text="Vincent May" seed={12} look="ink" perch={false} />
            </h1>
            <p>
              <b>{t.tag[0]}</b> <span>{t.tag[1]}</span>
            </p>
          </div>
          <i className="ledge" id="crest" data-perch="" data-kind="ground" />
          <i className="ledge" id="bough" data-perch="" data-kind="branch" />
          <i className="ledge" id="trunk" data-scratch="" />
          <a className="sign" id="go" href="#work">
            <svg viewBox="0 0 250 190" aria-hidden="true">
              <path d="M112 74L109 188L127 189L124 72Z" fill="currentColor" />
              <path
                d="M8 22L206 12L242 46L209 82L10 78L5 50Z"
                fill={BONE}
                stroke="currentColor"
                strokeWidth="5"
                strokeLinejoin="round"
              />
              <path
                d="M20 66Q60 70 96 67M150 26Q176 22 196 23"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                opacity=".5"
              />
              <circle cx="118" cy="24" r="2.6" fill="currentColor" />
              <circle cx="118" cy="71" r="2.6" fill="currentColor" />
            </svg>
            <span>{t.cta}</span>
          </a>
        </div>

        <section className="deep">
          <div className="seed" aria-hidden="true">
            <svg viewBox="-50 -54 100 108" dangerouslySetInnerHTML={{ __html: star("seed") }} />
          </div>
          <h2 id="work">
            <Words text={t.hero[0]} seed={61} look="outline" widest={t.hero[1]} />
            <Words text={t.hero[1]} seed={63} />
          </h2>
          <p>{t.intro}</p>
        </section>

        <div>
          {work.map((project, i) => {
            // The pencil line comes down on the side with fewer notes.
            const left = project.marks?.filter((m) => m.note && m.side === "left").length ?? 0,
              right = project.marks?.filter((m) => m.note && m.side !== "left").length ?? 0,
              root = left === right ? (i % 2 ? "left" : "right") : left < right ? "left" : "right";
            return (
              <section
                className="work"
                id={`work-${project.id}`}
                key={project.id}
                style={{ "--ratio": project.imageWidth / project.imageHeight } as CSSProperties}
              >
                <header>
                  <h2
                    style={{ "--w": `${project.name.length * 46}px` } as CSSProperties}
                  >
                    <Words text={project.name} seed={20 + i * 20} />
                  </h2>
                  <p className="kind">
                    <b>{String(i + 1).padStart(2, "0")}</b> {project.kind}
                  </p>
                </header>
                <Marked
                  image={project}
                  seed={7 + i}
                  notes="margin"
                  sizes="(max-width: 1199px) 92vw, 60vw"
                  shot={(children) => (
                    <Link
                      className="shot"
                      to="/work/$project"
                      params={{ project: project.id }}
                      data-perch=""
                      data-root={root}
                      tabIndex={-1}
                      aria-label={`${t.read} ${project.name}`}
                    >
                      {children}
                    </Link>
                  )}
                />
                <div className="say">
                  <p>{project.summary}</p>
                  <p className="go">
                    <Link className="more" to="/work/$project" params={{ project: project.id }}>
                      {t.read} {project.name}
                      <Art svg={underline(30 + i)} />
                    </Link>
                    {project.demo && (
                      <a className="more live" href={project.demo} target="_blank" rel="noreferrer">
                        {project.demoLabel}
                        <span className="sr"> (opens in a new tab)</span>
                        <Art svg={exitArrow(60 + i)} />
                        <Art svg={underline(40 + i)} />
                      </a>
                    )}
                  </p>
                </div>
              </section>
            );
          })}
        </div>

        <section className="about" id="about" data-dress="">
          <div className="me">
            <div>
              <h2>
                <Words text="About" seed={31} />
              </h2>
              {t.aboutBody.map((p) => (
                <p key={p}>{p}</p>
              ))}
            </div>
            <figure data-root="top">
              <Art svg={patch(800, 760, 91, 24, 8, 26)} />
              <img
                src={portrait}
                alt="Portrait of Vincent May"
                width="1254"
                height="1254"
                loading="lazy"
                decoding="async"
              />
              <Art svg={frame(17)} />
              <i className="ledge" id="sill" data-perch="" data-kind="project" data-halo="" />
            </figure>
          </div>
          <Team />
        </section>

        <section className="end" id="contact">
          <h2>
            <Words text="Let's talk" seed={44} />
          </h2>
          <p>{t.contactBody}</p>
          <p className="write">
            <a href={`mailto:${EMAIL}`}>{EMAIL}</a> <CopyMail />
            <span>
              or find me on <a href="https://www.linkedin.com/in/vincent-may/" rel="me">LinkedIn</a>{" "}
              and <a href="https://github.com/vincentmay" rel="me">GitHub</a>
            </span>
          </p>
          <div className="field">
            <canvas id="field" aria-hidden="true" />
            <a className="post" id="post" href={`mailto:${EMAIL}`}>
              <Art svg={letterSign(BONE)} />
              <span>Write to me</span>
            </a>
            <i className="ledge" id="soil" data-perch="" data-kind="ground" />
            <i className="ledge" id="jetty" data-perch="" data-kind="ground" data-lure="300" data-walk="" />
            <i className="ledge" id="ask" data-perch="" data-cue="#post .letter" data-wait="5" />
            <div className="soil">
              <a className="mail" href={`mailto:${EMAIL}`} aria-label={EMAIL}>
                <Words
                  text={EMAIL.replace("@", "@ ")}
                  say={EMAIL}
                  seed={52}
                  gap={20}
                  look="ink"
                  perch={false}
                />
                <Art svg={underline(47)} />
              </a>
              <footer>
                <span>© {new Date().getFullYear()} Vincent May</span>
                <a href="https://github.com/vincentmay" rel="me">
                  GitHub
                </a>
                <a href="https://www.linkedin.com/in/vincent-may/" rel="me">
                  LinkedIn
                </a>
                <Link to="/legal-notice">
                  {t.legal[0]} / <span lang="de">{t.legal[1]}</span>
                </Link>
                <Link to="/privacy">
                  {t.privacy[0]} / <span lang="de">{t.privacy[1]}</span>
                </Link>
              </footer>
            </div>
          </div>
        </section>
      </main>
      <div className="grain" aria-hidden="true" />
    </div>
  );
}
