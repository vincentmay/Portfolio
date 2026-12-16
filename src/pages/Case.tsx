import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { useDocument } from "../app/page";
import { showcase, work, words, type CaseStudy, type ProjectImage } from "../portfolio";
import { logo } from "../hill/logo";
import { Art, Words } from "../hill/drawn";
import { frame, INDIGO, patch, underline } from "../hill/sketch";
import { paperGrain } from "../hill/grain";
import { seeded } from "../lib/random";
import "./case.css";

const t = words.en,
  email = "contact@vincentmay.com";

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
 * A sheet of the same paper as the homepage, with the mark, a way back to the work and a footer
 * on a small hill. The case studies, the legal pages and the missing page all use it.
 */
export function Sheet({
  children,
  back = "work",
  cats = false,
}: {
  children: ReactNode;
  back?: string;
  cats?: boolean;
}) {
  const grain = useGrain(),
    root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    // Marla and Manuka come along to the case studies. Marla brings Fishy.
    if (!cats) return;
    const visit = new AbortController();
    void import("../cats/household").then(({ Household }) => {
      if (visit.signal.aborted || !root.current) return;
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
        <Link className="mark" to="/" aria-label="Vincent May, home">
          <Art svg={logo(INDIGO)} />
        </Link>
        <nav aria-label="Main">
          <Link
            to="/"
            hash={back}
            hashScrollIntoView={
              back.startsWith("work-") ? { block: "center", behavior: "instant" } : true
            }
          >
            {t.back}
          </Link>
          <Link to="/" hash="contact">
            {t.contact}
          </Link>
        </nav>
      </header>
      <main id="main" tabIndex={-1}>
        {children}
      </main>
      <footer className="foot">
        <Art svg={ground(5)} />
        <div>
          <span>© {new Date().getFullYear()} Vincent May</span>
          <a href={`mailto:${email}`}>{email}</a>
          <a href="https://github.com/vincentmay" target="_blank" rel="me noreferrer">
            GitHub
          </a>
          <a href="https://www.linkedin.com/in/vincent-may/" target="_blank" rel="me noreferrer">
            LinkedIn
          </a>
          <Link to="/legal-notice">{t.legal}</Link>
          <Link to="/privacy">{t.privacy}</Link>
        </div>
      </footer>
      <div className="grain" ref={grain} aria-hidden="true" />
    </div>
  );
}

/** A drawn heading. Screen readers get the words, the drawing is for the eyes. */
export const Title = ({
  text,
  label = text,
  seed,
  level: H = "h2",
  look,
}: {
  text: string;
  label?: string;
  seed: number;
  level?: "h1" | "h2";
  look?: "ink" | "outline";
}) => (
  <H className="drawn" aria-label={label} style={{ "--n": text.length } as CSSProperties}>
    <Words text={text} seed={seed} look={look} />
  </H>
);

/** A screenshot on a scribbled patch, with a pencil frame around it. Cats may sit on the frame. */
function Shot({
  image,
  seed,
  sizes,
  eager = false,
}: {
  image: ProjectImage;
  seed: number;
  sizes: string;
  eager?: boolean;
}) {
  const h = Math.round((1000 * image.imageHeight) / image.imageWidth);
  return (
    <figure className="fig">
      <div className="shot" data-perch="">
        <Art svg={patch(1000, h, seed, 17, 5, 20)} />
        <img
          src={image.image}
          srcSet={image.imageSrcSet}
          sizes={image.imageSrcSet ? sizes : undefined}
          alt={image.alt.en}
          width={image.imageWidth}
          height={image.imageHeight}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          decoding="async"
        />
        <Art svg={frame(seed)} />
      </div>
      <figcaption>{image.caption.en}</figcaption>
    </figure>
  );
}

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
    <span>{children}</span>
    <span className="arrow" aria-hidden="true">
      ↗
    </span>
    <Art svg={frame(seed)} />
  </a>
);

export function Case() {
  const { project: id } = useParams({ strict: false });
  const project = work.find((p) => p.id === id);
  return project ? <Study key={project.id} project={project} /> : <Missing />;
}

function Study({ project }: { project: CaseStudy }) {
  useDocument("en", project.seo.title.en, project.seo.description.en);
  const at = showcase.indexOf(project),
    next = showcase[(at + 1) % showcase.length],
    s = project.name.length * 7;
  const links = [
    project.demo && { href: project.demo, label: project.demoLabel?.en ?? t.demo },
    project.source && { href: project.source, label: t.source },
    project.id === "gfos-code" && {
      href: "https://github.com/pingdotgg/t3code",
      label: "T3 Code upstream",
    },
  ].filter((link): link is { href: string; label: string } => !!link);

  return (
    <Sheet back={at < 0 ? "work" : `work-${project.id}`} cats>
      <section className="lead">
        <Title text={project.name} seed={20 + s} level="h1" />
        <p className="kind">{project.kind.en}</p>
        <p className="summary">{project.summary.en}</p>
        <dl className="facts">
          <div>
            <dt>My contribution</dt>
            <dd>{project.contribution.en}</dd>
          </div>
          <div>
            <dt>Stage</dt>
            <dd>{project.stage.en}</dd>
          </div>
          <div className="stack">
            <dt>Built with</dt>
            <dd>
              <ul>
                {project.stack.map((name, i) => (
                  <li key={name}>
                    {name}
                    <Art svg={frame(s + i)} />
                  </li>
                ))}
              </ul>
            </dd>
          </div>
        </dl>
        {links.length > 0 && (
          <div className="ctas">
            {links.map((link, i) => (
              <Cta key={link.href} href={link.href} seed={s + 40 + i} main={i === 0}>
                {link.label}
              </Cta>
            ))}
          </div>
        )}
      </section>

      <div className="hero">
        <Shot image={project} seed={s + 3} sizes="(max-width: 1240px) 92vw, 1140px" eager />
      </div>

      {project.features && (
        <section className="features" aria-label={`${project.name} in use`}>
          {project.features.map((feature, i) => (
            <article className="feature" key={feature.image}>
              <Shot image={feature} seed={s + 11 + i} sizes="(max-width: 820px) 92vw, 58vw" />
              <div className="note">
                <h2>{feature.title.en}</h2>
                <p>{feature.body.en}</p>
              </div>
            </article>
          ))}
        </section>
      )}

      {project.examples && (
        <section className="builds" aria-labelledby="builds">
          <h2 id="builds">{project.galleryHeading?.en}</h2>
          <p>{project.galleryIntro?.en}</p>
          <div>
            {project.examples.map((example, i) => (
              <div className={example.featured ? "wide" : undefined} key={example.image}>
                <Shot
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
        <h2 className="drawn two" id="decisions" aria-label={t.engineering}>
          <Words text="Engineering" seed={s + 51} look="outline" />
          <Words text="decisions" seed={s + 53} widest="Engineering" />
        </h2>
        <p className="intro">{project.intro.en}</p>
        <ol className="flow" aria-label={t.overview}>
          {project.flow.en.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className={project.sections.length === 4 ? "why even" : "why"}>
          {project.sections.map((section) => (
            <section key={section.title.en}>
              <h3>{section.title.en}</h3>
              <p>{section.body.en}</p>
            </section>
          ))}
        </div>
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
          <b>{t.next}</b> {next.kind.en}
        </p>
      </section>
    </Sheet>
  );
}

/** The page for addresses that lead nowhere. */
export function Missing() {
  useDocument(
    "en",
    "Page not found | Vincent May",
    "This page could not be found. Explore Vincent May’s selected projects.",
    true,
  );
  return (
    <Sheet>
      <section className="lead plain">
        <p className="kind">404</p>
        <Title text="Page not found" seed={66} level="h1" />
        <p className="summary">There is nothing on this page. The work is one click away.</p>
        <Link className="more" to="/">
          Back to the portfolio
          <Art svg={underline(67)} />
        </Link>
      </section>
    </Sheet>
  );
}
