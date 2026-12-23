import { useEffect, type CSSProperties, type ReactNode } from "react";
import { Link, useNavigate, useParams } from "@tanstack/react-router";
import { useDocument } from "../app/page";
import { work, words as t, type CaseStudy } from "../portfolio";
import { Art, Words } from "../drawing/Drawn";
import { brand, exitArrow, frame, patch, underline } from "../drawing/sketch";
import { logoFor } from "../drawing/toolLogos";
import { CopyMail, EMAIL } from "./Mail";
import { Marked } from "./Marked";
import { Out } from "./Out";
import { Sheet, Title } from "./Sheet";

/** A link drawn as a box. The first one gets the indigo scribble. */
const Cta = ({
  href,
  children,
  seed,
  main = false,
}: {
  href: string;
  children: ReactNode;
  seed: number;
  main?: boolean;
}) => (
  <a className={main ? "cta main" : "cta"} href={href} target="_blank" rel="noreferrer">
    {main && <Art svg={patch(300, 80, seed, 9, 4, 8)} />}
    <span>
      {children}
      <span className="sr"> (opens in a new tab)</span>
    </span>
    <Art svg={exitArrow(seed)} />
    <Art svg={frame(seed)} />
  </a>
);

export function Case() {
  const { project: id } = useParams({ strict: false });
  const project = work.find((p) => p.id === id);
  return project ? <Study key={project.id} project={project} /> : <Missing />;
}

function Study({ project }: { project: CaseStudy }) {
  useDocument();
  const at = work.indexOf(project),
    count = work.length,
    prev = work[(at - 1 + count) % count],
    next = work[(at + 1) % count],
    s = project.name.length * 7,
    go = useNavigate();
  // Left and right arrow keys turn the pages, but only at the top and at the end, where the links
  // say so: in the middle of a text a key pressed by mistake would lose the place.
  useEffect(() => {
    const turn = (e: KeyboardEvent) => {
      const to = e.key === "ArrowLeft" ? prev : e.key === "ArrowRight" ? next : null;
      if (
        !to ||
        e.defaultPrevented ||
        e.altKey ||
        e.ctrlKey ||
        e.metaKey ||
        e.shiftKey ||
        e.repeat ||
        (visualViewport?.scale ?? 1) > 1 ||
        document.querySelector("dialog[open]") ||
        (scrollY > innerHeight &&
          document.querySelector(".next")!.getBoundingClientRect().top > innerHeight) ||
        (e.target as Element).closest?.("input, textarea, select, [contenteditable]")
      )
        return;
      e.preventDefault();
      void go({ to: "/work/$project", params: { project: to.id } });
    };
    addEventListener("keydown", turn);
    return () => removeEventListener("keydown", turn);
  }, [go, prev, next]);
  const links = [
    project.demo && { href: project.demo, label: project.demoLabel ?? project.name },
    project.source && { href: project.source, label: t.source },
  ].filter((link): link is { href: string; label: string } => !!link);

  return (
    <Sheet
      cats
      pager={
        <nav className="pager" aria-label="Projects">
          <Link
            to="/work/$project"
            params={{ project: prev.id }}
            aria-label={`${t.previous}: ${prev.name}`}
            aria-keyshortcuts="ArrowLeft"
          >
            <kbd aria-hidden="true">←</kbd> <span className="name">{prev.name}</span>
          </Link>
          <span className="count">
            {String(at + 1).padStart(2, "0")} / {String(count).padStart(2, "0")}
          </span>
          <Link
            to="/work/$project"
            params={{ project: next.id }}
            aria-label={`${t.next}: ${next.name}`}
            aria-keyshortcuts="ArrowRight"
          >
            <span className="name">{next.name}</span> <kbd aria-hidden="true">→</kbd>
          </Link>
        </nav>
      }
    >
      <section className="lead">
        <div className="what">
          <Title text={project.name} seed={20 + s} level="h1" />
          <p className="kind">{project.kind}</p>
          <p className="summary">{project.summary}</p>
          <div className="ctas">
            {links.map((link, i) => (
              <Cta key={link.href} href={link.href} seed={s + 40 + i} main={i === 0}>
                {link.label}
              </Cta>
            ))}
            <a className="more" href="#decisions">
              {t.how} <span aria-hidden="true">↓</span>
              <Art svg={underline(s + 45)} />
            </a>
          </div>
        </div>
        {/* What I did comes before the picture on every screen, what I used after it on a phone. */}
        <dl className="facts">
          <div>
            <dt>My contribution</dt>
            <dd>{project.contribution}</dd>
          </div>
          <div>
            <dt>Stage</dt>
            <dd>{project.stage}</dd>
          </div>
        </dl>
        <div className="hero">
          <Marked image={project} seed={s + 3} sizes="(max-width: 1240px) 92vw, 1140px" eager />
        </div>
        <dl className="facts stack">
          <div>
            <dt>Built with</dt>
            <dd>
              <ul>
                {project.stack.map((name, i) => {
                  const logo = logoFor(name);
                  return (
                    <li key={name}>
                      {logo && <Art svg={brand(logo, s + 100 + i)} />}
                      {name}
                      <Art svg={frame(s + i)} />
                    </li>
                  );
                })}
              </ul>
            </dd>
          </div>
        </dl>
      </section>

      {project.features && (
        <section className="features" aria-label={`${project.name} in use`}>
          {project.features.map((feature, i) => (
            <article className="feature" key={feature.image}>
              <div className="note">
                <h2>{feature.title}</h2>
                <p>{feature.body}</p>
              </div>
              <Marked image={feature} seed={s + 11 + i} sizes="(max-width: 1240px) 92vw, 1140px" />
            </article>
          ))}
        </section>
      )}

      {project.examples && (
        <section className="builds" aria-labelledby="builds">
          <h2 id="builds">{project.galleryHeading}</h2>
          <p>{project.galleryIntro}</p>
          <div>
            {project.examples.map((example, i) => (
              <div className={example.featured ? "wide" : undefined} key={example.image}>
                <Marked
                  image={example}
                  seed={s + 21 + i}
                  sizes={
                    example.featured
                      ? "(max-width: 1240px) 92vw, 1140px"
                      : "(max-width: 820px) 92vw, 46vw"
                  }
                />
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="decisions" aria-labelledby="decisions">
        <h2 className="drawn two" id="decisions">
          <Words text={t.engineering[0]} seed={s + 51} look="outline" />
          <Words text={t.engineering[1]} seed={s + 53} widest={t.engineering[0]} />
        </h2>
        <p className="intro">{project.intro}</p>
        <div className="flow">
          <h3 id="flow">{t.overview}</h3>
          <ol aria-labelledby="flow">
            {project.flow.map((step) => (
              <li key={step}>{step}</li>
            ))}
          </ol>
        </div>
        <div className={project.sections.length === 4 ? "why even" : "why"}>
          {project.sections.map((section) => (
            <section key={section.title}>
              <h3>{section.title}</h3>
              <p>{section.body}</p>
              {section.link && (
                <Out className="more" href={section.link.href}>
                  {section.link.label}
                  <Art svg={underline(s + 70)} />
                </Out>
              )}
            </section>
          ))}
        </div>
      </section>

      <section className="invite" aria-label={t.contact}>
        <p>{t.invite}</p>
        <p className="write">
          <a href={`mailto:${EMAIL}`}>{EMAIL}</a>
          <CopyMail />
          {links.map((link) => (
            <Out key={link.href} href={link.href}>
              {link.label}
            </Out>
          ))}
        </p>
      </section>

      <section className="next">
        <Link
          to="/work/$project"
          params={{ project: next.id }}
          aria-label={`${t.next}: ${next.name}`}
          style={{ "--n": next.name.length } as CSSProperties}
        >
          <Words text={next.name} seed={20 + next.name.length * 7} look="ink" />
          <Art svg={underline(s + 60)} />
        </Link>
        <p className="kind">
          <b>{at + 1 < count ? t.next : t.first}</b> {next.kind}
        </p>
        <div className="also">
          <Link to="/work/$project" params={{ project: prev.id }}>
            ← {t.previous}: <b>{prev.name}</b>
          </Link>
          <ol aria-label={t.back}>
            {work.map((p, i) => (
              <li key={p.id}>
                <Link
                  to="/work/$project"
                  params={{ project: p.id }}
                  aria-current={p === project ? "page" : undefined}
                >
                  <b>{String(i + 1).padStart(2, "0")}</b> {p.name}
                </Link>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </Sheet>
  );
}

/** The page for addresses that lead nowhere. */
export function Missing() {
  useDocument();
  return (
    <Sheet>
      <section className="lead plain">
        <p className="kind">404</p>
        <Title text="Page not found" seed={66} level="h1" />
        <p className="summary">
          There is nothing at this address. My projects are one click away.
        </p>
        <ol className="index" aria-label="Projects">
          {work.map((p, i) => (
            <li key={p.id}>
              <Link to="/work/$project" params={{ project: p.id }}>
                <b aria-hidden="true">{String(i + 1).padStart(2, "0")}</b> {p.name}
                <span>{p.kind.split(" · ")[0]}</span>
              </Link>
            </li>
          ))}
        </ol>
        <Link className="more" to="/">
          Go to the homepage
          <Art svg={underline(67)} />
        </Link>
      </section>
    </Sheet>
  );
}
