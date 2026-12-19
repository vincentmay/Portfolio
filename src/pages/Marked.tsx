import { useEffect, useRef, type CSSProperties, type ReactNode } from "react";
import type { Mark, ProjectImage } from "../portfolio";
import { Art } from "../hill/drawn";
import { arrow, frame, patch, ring, strike } from "../hill/sketch";

const W = 1000;
const middle = (m: Mark) => m.y ?? m.at[1] + m.at[3] / 2;

/**
 * The pencil marks as one drawing over the picture, 1000 units wide and as tall as the picture.
 * Each mark is one path, so it draws itself in one go: the loop first, then the arrow to its note.
 */
function drawing(marks: Mark[], h: number, seed: number, arrows: boolean) {
  let n = 0;
  return marks
    .map((m, i) => {
      const x = m.at[0] * 10,
        y = (m.at[1] * h) / 100,
        w = m.at[2] * 10,
        t = (m.at[3] * h) / 100,
        s = seed * 31 + i * 7;
      const d = m.line ? strike(x, y + t, w, s) : ring(x, y, w, t, s);
      let to = "";
      if (arrows && m.note) {
        const left = m.side === "left",
          edge = m.line ? x + w / 2 : left ? x - 26 : x + w + 26;
        to = `<path class="to" pathLength="1" style="--i:${i}" d="${arrow(
          [left ? -50 : W + 50, (middle(m) * h) / 100],
          [edge, m.line ? y + t + 18 : y + t / 2],
          s + 3,
        )}"/>`;
      }
      const no = m.note
        ? `<g class="no" style="--i:${i}" transform="translate(${m.no ? m.no[0] * 10 : Math.max(20, x - 34)} ${m.no ? (m.no[1] * h) / 100 : Math.max(20, m.line ? y + t + 4 : y - 30)})"><circle r="19"/><text>${++n}</text></g>`
        : "";
      return `<path pathLength="1" style="--i:${i}" d="${d}"/>${to}${no}`;
    })
    .join("");
}

/**
 * A screenshot with the pencil on it. With `notes="margin"` the notes sit beside the picture with
 * arrows (on wide screens); with `"legend"` they are a numbered list under it. Marks draw themselves
 * when the picture comes into view; with reduced motion, or without JavaScript, they are just there.
 */
export function Marked({
  image,
  seed,
  sizes,
  eager = false,
  notes = "legend",
  // On its own the picture opens full size: a desktop screenshot is small on a phone.
  shot = (children) => (
    <a className="shot" href={image.image} target="_blank" title="Open full size" data-perch="">
      {children}
    </a>
  ),
}: {
  image: ProjectImage;
  seed: number;
  sizes: string;
  eager?: boolean;
  notes?: "margin" | "legend";
  /** The element the picture sits in: on the homepage a link to the case study. */
  shot?: (children: ReactNode) => ReactNode;
}) {
  const root = useRef<HTMLElement>(null),
    pic = useRef<HTMLImageElement>(null),
    marks = image.marks ?? [],
    noted = marks.filter((m) => m.note),
    h = Math.round((W * image.imageHeight) / image.imageWidth);
  useEffect(() => {
    const el = root.current;
    if (
      !el ||
      !marks.length ||
      matchMedia("(prefers-reduced-motion: reduce)").matches ||
      el.getBoundingClientRect().top < innerHeight * 0.8
    )
      return;
    el.classList.add("later");
    const look = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        el.classList.replace("later", "now");
        look.disconnect();
      },
      { rootMargin: "0px 0px -15% 0px" },
    );
    look.observe(el);
    return () => look.disconnect();
  }, [marks.length]);

  // Lazy pictures still load once the page has settled, so a quick scroll never finds an empty frame.
  useEffect(() => {
    const wait = setTimeout(() => pic.current && (pic.current.loading = "eager"), 2500);
    return () => clearTimeout(wait);
  }, []);

  return (
    <figure className={`fig marked ${notes}`} ref={root}>
      <div className="board">
        {shot(
          <>
            <Art svg={patch(1000, h, seed, 17, 5, 20)} />
            <span className="pic">
              <img
                ref={pic}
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
            </span>
            <Art svg={frame(seed)} />
          </>,
        )}
        {marks.length > 0 && (
          <svg
            className="marks"
            viewBox={`0 0 ${W} ${h}`}
            aria-hidden="true"
            dangerouslySetInnerHTML={{ __html: drawing(marks, h, seed, notes === "margin") }}
          />
        )}
        {noted.length > 0 && (
          <ol className="notes">
            {noted.map((m) => (
              <li
                key={m.note}
                className={m.side ?? "right"}
                style={{ "--y": middle(m) / 100, "--i": marks.indexOf(m) } as CSSProperties}
              >
                {m.note}
              </li>
            ))}
          </ol>
        )}
      </div>
      <figcaption>{image.caption}</figcaption>
    </figure>
  );
}
