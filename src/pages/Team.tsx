import { words } from "../portfolio";
import { Words } from "../hill/drawn";
import { INDIGO, rough } from "../hill/sketch";

type Pt = [number, number];
const t = words.team;

/** Hours across, productivity up. Both made up. */
const X = (h: number) => 64 + (h * 496) / 24,
  Y = (v: number) => 270 - v * 220,
  at = (series: Pt[]) => series.map(([h, v]): Pt => [X(h), Y(v)]);

const normie = at([
  [0, 0.06],
  [7, 0.07],
  [8.3, 0.3],
  [9.5, 0.52],
  [11.5, 0.56],
  [12.3, 0.34],
  [13.3, 0.5],
  [15.5, 0.54],
  [16.8, 0.36],
  [17.6, 0.1],
  [19, 0.06],
  [24, 0.06],
]);
const team = at([
  [0, 0.04],
  [5.6, 0.04],
  [6, 1],
  [6.35, 0.05],
  [9.8, 0.05],
  [10.1, 0.74],
  [10.45, 0.05],
  [14.4, 0.05],
  [14.7, 0.62],
  [15, 0.38],
  [15.3, 0.8],
  [15.6, 0.46],
  [15.9, 0.86],
  [16.2, 0.05],
  [19.6, 0.05],
  [20, 0.95],
  [20.35, 0.05],
  [22.6, 0.05],
  [24, 1.12],
]);
/** The same line without the pencil, for the cat to ride along. */
const ride = `M${team.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`;
const end = team[team.length - 1];

const notes: [string, number, number][] = [
  ["zzz", X(2.4), Y(0.04) - 12],
  ["breakfast alert", X(6), Y(1) - 12],
  ["cuddle attack", X(10.1), Y(0.74) - 12],
  ["Fishy found", X(15.3), Y(0.86) - 12],
  ["nap", X(12.4), Y(0.05) - 12],
  ["dinner", X(20), Y(0.95) - 12],
];

const plot = `
<g fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round">
  <path d="${rough(
    [
      [64, 18],
      [64, 272],
    ],
    { seed: 5, wobble: 0.8, step: 60 },
  )}" stroke-width="2.2"/>
  <path d="${rough(
    [
      [60, 270],
      [578, 270],
    ],
    { seed: 6, wobble: 0.8, step: 60 },
  )}" stroke-width="2.2"/>
  <path d="M56 28L64 16L72 28M566 262L579 270L566 278" stroke-width="2"/>
  <path class="normie" d="${rough(normie, { seed: 8, wobble: 1, passes: 1, step: 26 })}" stroke-width="2.2" stroke-dasharray="9 7" opacity=".55"/>
  <path class="run" pathLength="1" d="${rough(team, { seed: 9, wobble: 0.9, passes: 1, step: 18 })}" stroke="${INDIGO}" stroke-width="3.2"/>
</g>
<g font-size="15" fill="currentColor" text-anchor="middle">
  ${notes.map(([s, x, y]) => `<text x="${x.toFixed(1)}" y="${y.toFixed(1)}">${s}</text>`).join("")}
  <g class="ticks" font-size="13" opacity=".7">
    ${[0, 6, 12, 18, 24].map((h) => `<text x="${X(h).toFixed(1)}" y="296">${String(h).padStart(2, "0")}:00</text>`).join("")}
  </g>
  <text font-size="13" opacity=".7" transform="translate(34 146) rotate(-90)">productivity (biscuits per hour)</text>
</g>
<g transform="translate(578 257)" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" opacity=".7">
  <circle r="12"/><path d="M-4.5-2.5h.1M4.5-2.5h.1M-4.5 5h9"/>
</g>
<g class="key" font-size="14" fill="currentColor">
  <path d="M120 326h34" stroke="currentColor" stroke-width="2.2" stroke-dasharray="9 7" opacity=".55"/>
  <text x="162" y="331">average developer</text>
  <path d="M340 326h34" stroke="${INDIGO}" stroke-width="3.2" stroke-linecap="round"/>
  <text x="382" y="331" font-weight="700">the team</text>
</g>
<g class="rider" style="--x:${end[0].toFixed(1)}px;--y:${end[1].toFixed(1)}px;--ride:path('${ride}')">
  <g transform="translate(0 -15)" fill="none" stroke="${INDIGO}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
    <ellipse rx="19" ry="14" style="fill:var(--bone)" stroke-dasharray="7 4"/>
    <path d="M-15-6L-13-24L-4-13M15-6L13-24L4-13"/>
    <path d="M-7-1h.1M7-1h.1" stroke="currentColor" stroke-width="3.4"/>
    <path d="M-2 4L0 6L2 4M-12 5L-27 2M-12 8L-26 10M12 5L27 2M12 8L26 10" stroke="currentColor" stroke-width="1.4"/>
  </g>
</g>`;

/** Marla and Manuka, at work. Each has a nameplate to sit on, and while they are in here they dress for it. */
export function Team() {
  const [marla, manuka] = t.members;
  const plate = (m: (typeof t.members)[number]) => (
    <div className="member" key={m.name} {...(m.name === "Manuka" ? { "data-root": "right" } : {})}>
      <p className="plate" data-perch="" data-kind="ground" data-for={m.name}>
        <b>{m.name}</b>
        <span>{m.role}</span>
      </p>
      <p className="duty">{m.duty}</p>
    </div>
  );
  return (
    <div className="team">
      <h3 aria-label={t.title}>
        <Words text={t.title} seed={83} look="outline" perch={false} />
      </h3>
      <p className="intro">{t.intro}</p>
      <div className="staff">
        {plate(marla)}
        <figure className="chart">
          <svg viewBox="0 0 600 340" role="img" aria-label={t.chart}>
            <g dangerouslySetInnerHTML={{ __html: plot }} />
          </svg>
          <figcaption>{t.source}</figcaption>
        </figure>
        {plate(manuka)}
      </div>
    </div>
  );
}
