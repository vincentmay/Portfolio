import type { CSSProperties, ReactNode } from "react";
import { Link, useParams } from "@tanstack/react-router";
import { useDocument } from "../app/page";
import { showcase, work, words as t, type CaseStudy, type ProjectImage } from "../portfolio";
import { Art, Words } from "../hill/drawn";
import { arrow, brand, frame, patch, underline } from "../hill/sketch";
import { logoFor } from "../hill/logos";
import { Sheet, Title } from "./Sheet";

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
          alt={image.alt}
          width={image.imageWidth}
          height={image.imageHeight}
          loading={eager ? "eager" : "lazy"}
          fetchPriority={eager ? "high" : undefined}
          decoding="async"
        />
        <Art svg={frame(seed)} />
      </div>
      <figcaption>{image.caption}</figcaption>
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
    <Art svg={arrow(seed)} />
    <Art svg={frame(seed)} />
  </a>
);

export function Case() {
  const { project: id } = useParams({ strict: false });
  const project = work.find((p) => p.id === id);
  return project ? <Study key={project.id} project={project} /> : <Missing />;
}

function Study({ project }: { project: CaseStudy }) {
  useDocument(project.seo.title, project.seo.description);
  const at = showcase.indexOf(project),
    next = showcase[(at + 1) % showcase.length],
    s = project.name.length * 7;
  const links = [
    project.demo && { href: project.demo, label: project.demoLabel ?? t.demo },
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
        <p className="kind">{project.kind}</p>
        <p className="summary">{project.summary}</p>
        <dl className="facts">
          <div>
            <dt>My contribution</dt>
            <dd>{project.contribution}</dd>
          </div>
          <div>
            <dt>Stage</dt>
            <dd>{project.stage}</dd>
          </div>
          <div className="stack">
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
                <h2>{feature.title}</h2>
                <p>{feature.body}</p>
              </div>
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
        <p className="intro">{project.intro}</p>
        <ol className="flow" aria-label={t.overview}>
          {project.flow.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
        <div className={project.sections.length === 4 ? "why even" : "why"}>
          {project.sections.map((section) => (
            <section key={section.title}>
              <h3>{section.title}</h3>
              <p>{section.body}</p>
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
          <b>{t.next}</b> {next.kind}
        </p>
      </section>
    </Sheet>
  );
}

/** The page for addresses that lead nowhere. */
export function Missing() {
  useDocument(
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
