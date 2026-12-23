import { words } from "../portfolio";
import { Words } from "../drawing/Drawn";
import { INDIGO } from "../drawing/colours";
import type { Pt } from "../drawing/pencil";
import { rough } from "../drawing/sketch";

const t = words.team;

/** Points along a cubic curve. */
const curve = (a: Pt, b: Pt, c: Pt, d: Pt, n = 14) =>
  Array.from({ length: n }, (_, i): Pt => {
    const s = (i + 1) / n,
      v = 1 - s;
    return [
      v ** 3 * a[0] + 3 * v * v * s * b[0] + 3 * v * s * s * c[0] + s ** 3 * d[0],
      v ** 3 * a[1] + 3 * v * v * s * b[1] + 3 * v * s * s * c[1] + s ** 3 * d[1],
    ];
  });

/**
 * Everyone else: steady, all day. The team: out from behind their desks, rising a little, then more, then straight up.
 * Both run in from far left of the picture, which a wide screen shows.
 */
const normie: Pt[] = [
  [-420, 216],
  [880, 208],
];
const team: Pt[] = [[-420, 396], ...curve([-420, 396], [600, 394], [884, 372], [888, 54], 40)];

/** Something that rides the tip of a line: the arrowhead turns with it, the face stays upright. */
function tip(line: Pt[], className: string, head: string, face: string) {
  const ride = `path('M${line.map(([x, y]) => `${x} ${y.toFixed(1)}`).join("L")}')`,
    [x, y] = line[line.length - 1],
    [px, py] = line[line.length - 2],
    a = (Math.atan2(y - py, x - px) * 180) / Math.PI,
    at = `--ride:${ride};--x:${x}px;--y:${y.toFixed(1)}px`;
  return `
<g class="tip ${className}" style="${at};--a:${a.toFixed(1)}deg">${head}</g>
<g class="face ${className}" style="${at};--a:0deg">${face}</g>`;
}

const arrow = `<path d="M-13-8L1 0L-13 8" fill="none"/>`;

const picture = `
<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.4">
  <path class="line them" pathLength="1" d="${rough(normie, { seed: 8, wobble: 1.1, passes: 1, step: 44 })}" opacity=".6"/>
  <path class="line us" pathLength="1" d="${rough(team, { seed: 9, wobble: 0.9, passes: 1, step: 22 })}" stroke="${INDIGO}" stroke-width="3.2"/>
  ${tip(
    normie,
    "them",
    `<g opacity=".6">${arrow}</g>`,
    `<g opacity=".7"><g transform="translate(30 -2) scale(1.4)"><ellipse rx="11" ry="14"/><path d="M-4-3h.1M4-3h.1M-4 6h8" stroke-width="2.6"/></g>
      <text x="30" y="50" font-size="18" fill="currentColor" stroke="none" text-anchor="middle">${t.normie}</text></g>`,
  )}
  ${tip(
    team,
    "us",
    `<g stroke="${INDIGO}" stroke-width="3">${arrow}</g>`,
    `<g transform="translate(0 -40) scale(1.5)" stroke="${INDIGO}" stroke-width="2">
      <path d="M-21-14Q-12-8-5-9Q0-10 5-9Q12-8 21-14Q18-4 15 0Q16 8 0 9Q-16 8-15 0Q-18-4-21-14Z" style="fill:var(--bone)"/>
      <path d="M-6-2.5h.1M6-2.5h.1" stroke-width="3.4"/><path d="M-3 2Q0 4.5 3 2" stroke-width="1.6"/>
      <path d="M-27-2h4M-26 5l4-2M27-2h-4M26 5l-4-2" stroke-width="1.8"/>
    </g>
      <text x="-50" y="-34" font-size="18" font-weight="700" stroke="none" text-anchor="end" style="fill:var(--violet)">${t.us}</text>`,
  )}
</g>`;

/** Cat-Driven Development: what Marla and Manuka value, how that works out against the average developer, and a nameplate each to sit on. */
export function Team() {
  return (
    <div className="team">
      <div className="cdd">
        <h3>
          <Words text={t.title} seed={83} look="outline" perch={false} />
        </h3>
        <p>{t.values}</p>
        <ul>
          {t.manifesto.map(([ours, theirs]) => (
            <li key={ours}>
              <b>{ours}</b> over <s>{theirs}</s>
            </li>
          ))}
        </ul>
      </div>
      <svg
        viewBox="0 0 1000 435"
        preserveAspectRatio="xMaxYMid meet"
        role="img"
        aria-label={t.chart}
      >
        <g dangerouslySetInnerHTML={{ __html: picture }} />
      </svg>
      <div className="desks">
        {t.members.map((m) => (
          <p key={m.name} className="plate" data-perch="" data-kind="ground" data-for={m.name}>
            <b>{m.name}</b>
            <span>{m.role}</span>
          </p>
        ))}
      </div>
    </div>
  );
}
