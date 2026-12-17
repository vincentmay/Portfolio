import { words } from "../portfolio";
import { Words } from "../hill/drawn";
import { INDIGO, rough } from "../hill/sketch";

type Pt = [number, number];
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
 * Everyone else: steady, all day. The team: out from behind their desks, along the floor, then straight up.
 * Both run in from far left of the picture, which a wide screen shows.
 */
const normie: Pt[] = [
  [-420, 216],
  [880, 208],
];
const team: Pt[] = [
  [-420, 394],
  [610, 389],
  ...curve([610, 389], [790, 387], [872, 310], [888, 54]),
];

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
    `<g transform="translate(0 -46) scale(1.4)" stroke-width="2">
      <ellipse rx="22" ry="16" stroke="${INDIGO}" stroke-dasharray="7 4" style="fill:var(--bone)"/>
      <path d="M-17-7L-15-27L-5-15M17-7L15-27L5-15" stroke="${INDIGO}"/>
      <path d="M-8-1h.1M8-1h.1" stroke-width="3.8"/>
      <path d="M-2 5L0 7L2 5M-13 5L-30 1M-13 9L-29 12M13 5L30 1M13 9L29 12" stroke-width="1.5"/>
    </g>`,
  )}
</g>`;

/** Cat-Driven Development: what Marla and Manuka value, how that works out against the average developer, and a nameplate each to sit on. */
export function Team() {
  return (
    <div className="team">
      <div className="cdd">
        <h3 aria-label={t.title}>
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
      <svg viewBox="0 0 1000 435" preserveAspectRatio="xMaxYMid meet" role="img" aria-label={t.chart}>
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
