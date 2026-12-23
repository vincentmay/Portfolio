import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type MouseEvent,
  type ReactNode,
} from "react";
import type { Mark, ProjectImage } from "../portfolio";
import { Art } from "../drawing/Drawn";
import { arrow, frame, patch, ring, strike } from "../drawing/sketch";
import { Zoom } from "./Zoom";

const W = 1000;
const middle = (m: Mark) => m.y ?? m.at[1] + m.at[3] / 2;

/** A part of a picture, in percent, as the numbers styles.css cuts it out with. */
const cut = ([x, y, w, h]: [number, number, number, number], image: ProjectImage) =>
  ({
    "--cx": x / 100,
    "--cy": y / 100,
    "--cw": w / 100,
    "--ch": h / 100,
    "--tall": image.imageHeight / image.imageWidth,
  }) as CSSProperties;

const peek = ([x, y, w, h]: [number, number, number, number], image: ProjectImage) => ({
  aspectRatio: `${w * image.imageWidth} / ${h * image.imageHeight}`,
  background: `url(${image.image}) ${w < 100 ? (x / (100 - w)) * 100 : 0}% ${h < 100 ? (y / (100 - h)) * 100 : 0}% / ${10000 / w}% auto no-repeat`,
});

/** The surroundings of a mark, about 500 pixels of the screen, for the note on a phone. */
function around({ at: [x, y, w, h] }: Mark, image: ProjectImage): [number, number, number, number] {
  const wide = Math.min(100, Math.max((500 / Math.min(image.imageWidth, 1440)) * 100, w * 1.12)),
    high = Math.min(100, Math.max((wide * image.imageWidth) / image.imageHeight / 2.6, h * 1.25)),
    within = (middle: number, size: number) => Math.min(100 - size, Math.max(0, middle - size / 2));
  return [within(x + w / 2, wide), within(y + h / 2, high), wide, high];
}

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
          edge = left ? x - 24 : x + w + 24;
        to = `<path class="to" pathLength="1" style="--i:${i}" d="${arrow(
          [left ? -50 : W + 50, (middle(m) * h) / 100],
          [edge, m.line ? y + t : y + t / 2],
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
 * arrows (on wide screens; a phone leaves them to the case study); with `"legend"` they are a
 * numbered list under it, each with its part of the picture on a phone. Marks draw themselves
 * when the picture comes into view; with reduced motion, or without JavaScript, they are just there.
 */
export function Marked({
  image,
  seed,
  sizes,
  eager = false,
  notes = "legend",
  shot,
}: {
  image: ProjectImage;
  seed: number;
  sizes: string;
  eager?: boolean;
  notes?: "margin" | "legend";
  /** The element the picture sits in: on the homepage a link to the case study. On its own the picture opens large. */
  shot?: (children: ReactNode) => ReactNode;
}) {
  const root = useRef<HTMLElement>(null),
    pic = useRef<HTMLImageElement>(null),
    /** The picture is open large, with this place in it to look at first. */
    [big, setBig] = useState<[number, number]>(),
    marks = image.marks ?? [],
    noted = marks.filter((m) => m.note),
    h = Math.round((W * image.imageHeight) / image.imageWidth),
    // Where the notes stand under the picture, a phone needs all of it for the numbers.
    part = notes === "margin" || !noted.length ? image.phone : undefined,
    [failed, setFailed] = useState(false);
  // The open picture is a step in the history, so that Back puts it away, as on every phone, and
  // does not leave the page. The router does not hear of it: for it nothing has changed.
  const open = ([x, y, w, h]: Mark["at"]) => (e: MouseEvent) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; // a new tab or window, as asked
      e.preventDefault();
      History.prototype.pushState.call(window.history, { ...window.history.state, zoom: true }, "");
      setBig([(x + w / 2) / 100, (y + h / 2) / 100]);
    },
    close = () => (window.history.state?.zoom ? window.history.back() : setBig(undefined)),
    here = open(part ?? marks[0]?.at ?? [0, 0, 100, 60]);
  useEffect(() => {
    if (!big) return;
    const back = (e: PopStateEvent) => {
      e.stopImmediatePropagation();
      setBig(undefined);
    };
    addEventListener("popstate", back, true);
    return () => {
      removeEventListener("popstate", back, true);
      root.current?.querySelector<HTMLElement>(".shot")?.focus({ preventScroll: true });
    };
  }, [big]);
  const hold =
    shot ??
    ((children: ReactNode) => (
      <a className="shot" href={image.image} title="Open larger" data-perch="" onClick={here}>
        <span className="sr">Open larger: </span>
        {children}
      </a>
    ));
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
    const img = pic.current!;
    if (img.complete && !img.naturalWidth) setFailed(true); // before this script was here
    let wait = 0;
    const settle = () => (wait = window.setTimeout(() => (img.loading = "eager"), 2500));
    if (document.readyState === "complete") settle();
    else addEventListener("load", settle, { once: true });
    return () => {
      removeEventListener("load", settle);
      clearTimeout(wait);
    };
  }, []);

  return (
    <figure
      className={`fig marked ${notes}${part ? " part" : ""}`}
      ref={root}
      style={part && cut(part, image)}
    >
      <div className="board">
        {hold(
          <>
            <Art svg={patch(1000, h, seed, 17, 5, 20)} />
            <span
              className={failed ? "pic failed" : "pic"}
              style={{ "--shape": image.imageWidth / image.imageHeight } as CSSProperties}
            >
              <img
                ref={pic}
                src={image.image}
                srcSet={image.imageSrcSet}
                sizes={
                  image.imageSrcSet &&
                  (part ? `(max-width: 640px) ${Math.round(9200 / part[2])}vw, ${sizes}` : sizes)
                }
                alt={image.alt}
                width={image.imageWidth}
                height={image.imageHeight}
                loading={eager ? "eager" : "lazy"}
                fetchPriority={eager ? "high" : undefined}
                decoding="async"
                onError={() => setFailed(true)}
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
                <span>{m.note}</span>
                {notes === "legend" && (
                  <a
                    className="peek"
                    href={image.image}
                    aria-label={`Enlarge: ${m.note}`}
                    onClick={open(m.peek ?? m.at)}
                    style={peek(m.peek ?? around(m, image), image)}
                  />
                )}
              </li>
            ))}
          </ol>
        )}
      </div>
      <figcaption>
        {image.caption}
        {!shot && (
          <a className="tap" href={image.image} onClick={here}>
            Tap to enlarge
          </a>
        )}
      </figcaption>
      {big && <Zoom image={image} at={big} onClose={close} />}
    </figure>
  );
}
