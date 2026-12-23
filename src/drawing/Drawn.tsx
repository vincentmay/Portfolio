import { word, type Look } from "./sketch";

/** A drawing that takes no part in the layout itself. */
export const Art = ({ svg, className = "" }: { svg: string; className?: string }) => (
  <span
    className={`art ${className}`}
    aria-hidden="true"
    dangerouslySetInnerHTML={{ __html: svg }}
  />
);

const pct = (v: number) => `${(v * 100).toFixed(3)}%`;

/**
 * Big drawn words on one line. Every word is a place for a cat, the gaps between them are not.
 * Every letter is its own drawing (`.glyph`), so the cats can play with them.
 * `widest` lines this up with another line of the same heading.
 */
export function Words({
  text,
  seed,
  look,
  widest,
  gap = 46,
  perch = true,
  say = text,
}: {
  text: string;
  /** The words as text, when the drawing splits them differently. */
  say?: string;
  seed: number;
  look?: Look;
  widest?: string;
  gap?: number;
  perch?: boolean;
}) {
  const measure = (t: string) =>
    t.split(" ").reduce((sum, w) => sum + word(w, seed, "ink").width + gap, -gap);
  const drawn = text.split(" ").map((w, i) => word(w, seed + i * 7, look)),
    total = drawn.reduce((sum, w) => sum + w.width + gap, -gap);
  return (
    <>
      {/* The words as text, for search engines, screen readers and copying. The drawing is for the eyes. */}
      <span className="sr">{`${say} `}</span>
      <span
        className="words"
        aria-hidden="true"
        style={{
          gap: pct(gap / total),
          ...(widest ? { width: pct(total / measure(widest)) } : {}),
        }}
      >
        {drawn.map((w, i) => (
          <span
            key={i}
            className="word"
            {...(perch ? { "data-perch": "4", "data-kind": "text" } : {})}
            style={{
              width: pct(w.width / total),
              aspectRatio: `${w.width.toFixed(1)} / ${w.height.toFixed(1)}`,
            }}
          >
            {w.letters.map((g, j) => (
              <span
                key={j}
                className="glyph"
                style={{ left: pct(g.left / w.width), width: pct(g.width / w.width) }}
                dangerouslySetInnerHTML={{ __html: g.svg }}
              />
            ))}
          </span>
        ))}
      </span>
    </>
  );
}
