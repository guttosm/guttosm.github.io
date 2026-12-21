import type { CSSProperties } from 'react';

/** The glass, open at the neck: also the shape that clips the liquid. */
const GLASS = 'M80 20V86L27 194Q15 222 45 222H155Q185 222 173 194L120 86V20';
const BOTTOM = 216;
const FULL = 104;

/** Half the inside width of the glass at a height: straight in the neck, then a cone. */
const halfWidth = (y: number) => 20 + (Math.max(0, y - 86) / 108) * 53;

// x, radius, seconds per rise, head start
const BUBBLES = [
  [58, 6, 2.6, 0.2], [82, 4, 2.1, 1.3], [101, 8, 3.1, 0.7], [122, 5, 2.4, 1.9], [143, 7, 2.9, 1.1],
  [70, 3, 1.8, 0.9], [112, 3.5, 1.9, 0.1], [133, 3, 2.2, 0.5], [92, 5, 2.7, 2.2],
] as const;
const FUMES = [[93, 5, 2.4, 0], [107, 3.5, 2.1, 0.8], [100, 6.5, 2.8, 1.5]] as const;

const bubble = ([cx, r, duration, start]: readonly [number, number, number, number], cy: number) => (
  <circle
    key={cx}
    cx={cx}
    cy={cy}
    r={r}
    fill="url(#flask-bubble)"
    style={{ animationDuration: `${duration}s`, animationDelay: `${-start}s` } as CSSProperties}
  />
);

interface TestFlaskProps {
  /** Test suites passed so far: each one raises the liquid */
  passed: number;
  total: number;
}

/** The tests as an experiment: a glass flask of green liquid that fills and bubbles as each suite passes. */
export function TestFlask({ passed, total }: TestFlaskProps) {
  const levelAt = (suites: number) => BOTTOM - (BOTTOM - FULL) * (suites / total);
  const level = levelAt(passed);

  return (
    <svg className="flask" viewBox="0 -34 200 276" data-full={passed >= total ? '' : undefined}>
      <defs>
        <clipPath id="flask-inside">
          <path d={`${GLASS}Z`} />
        </clipPath>
        <linearGradient id="flask-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#5df08f" />
          <stop offset="0.45" stopColor="#22c55e" />
          <stop offset="1" stopColor="#0b7a3b" />
        </linearGradient>
        {/* Darker towards the walls, so the flask reads as round */}
        <linearGradient id="flask-round" x1="0" x2="1">
          <stop offset="0" stopColor="#04301a" stopOpacity="0.55" />
          <stop offset="0.28" stopColor="#ffffff" stopOpacity="0.16" />
          <stop offset="0.6" stopColor="#ffffff" stopOpacity="0" />
          <stop offset="1" stopColor="#04301a" stopOpacity="0.6" />
        </linearGradient>
        <linearGradient id="flask-wall" x1="0" x2="1">
          <stop offset="0" stopColor="#a78bfa" />
          <stop offset="0.5" stopColor="#dbeafe" />
          <stop offset="1" stopColor="#22d3ee" />
        </linearGradient>
        <linearGradient id="flask-glaze" x1="0" x2="1">
          <stop offset="0" stopColor="#a78bfa" stopOpacity="0.38" />
          <stop offset="0.3" stopColor="#ffffff" stopOpacity="0.1" />
          <stop offset="0.7" stopColor="#ffffff" stopOpacity="0.06" />
          <stop offset="1" stopColor="#22d3ee" stopOpacity="0.36" />
        </linearGradient>
        <radialGradient id="flask-bubble" cx="0.35" cy="0.3" r="0.75">
          <stop offset="0" stopColor="#ffffff" />
          <stop offset="0.35" stopColor="#bbf7d0" stopOpacity="0.75" />
          <stop offset="1" stopColor="#22c55e" stopOpacity="0.5" />
        </radialGradient>
        <radialGradient id="flask-glow">
          <stop offset="0" stopColor="#4ade80" stopOpacity="0.75" />
          <stop offset="1" stopColor="#4ade80" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* The light the liquid throws on the table and around it, stronger with every suite */}
      <g className="flask-light" style={{ opacity: passed / total }}>
        <ellipse cx="100" cy="160" rx="100" ry="84" fill="url(#flask-glow)" opacity="0.45" />
        <ellipse cx="100" cy="225" rx="96" ry="13" fill="url(#flask-glow)" />
      </g>
      <ellipse className="flask-shadow" cx="100" cy="225" rx="72" ry="7" />

      <path d={`${GLASS}Z`} fill="url(#flask-glaze)" />
      <g clipPath="url(#flask-inside)">
        <g className="flask-level" style={{ transform: `translateY(${level}px)` }}>
          <rect x="0" width="200" height="150" fill="url(#flask-liquid)" />
          <g className="flask-bubbles">{BUBBLES.map((item) => bubble(item, 118))}</g>
          <rect x="14" width="172" height="150" fill="url(#flask-round)" />
          {/* The surface is an ellipse as wide as the glass at that height; it rocks a little */}
          <g className="flask-surface" style={{ transform: `translateX(100px) scaleX(${halfWidth(level) / 60})` }}>
            <g className="flask-rock">
              <ellipse rx="62" ry="8" fill="#16a34a" />
              <ellipse cy="-1.5" rx="60" ry="6.5" fill="#86efac" />
              <ellipse cx="-16" cy="-3" rx="26" ry="2.2" fill="#dcfce7" opacity="0.85" />
            </g>
          </g>
        </g>
      </g>
      <g className="flask-fumes">{FUMES.map((item) => bubble(item, 12))}</g>

      {Array.from({ length: total }, (_, index) => {
        const y = levelAt(index + 1);
        const wall = 100 + halfWidth(y);
        return (
          <path
            key={index}
            className="flask-mark"
            data-shown={index < passed ? '' : undefined}
            d={`M${wall - 26} ${y + 4}Q${wall - 14} ${y + 3} ${wall - 6} ${y}`}
          />
        );
      })}

      {/* Thick glass: a coloured wall with a bright line inside it, then the reflections */}
      <path className="flask-glass" d={GLASS} stroke="url(#flask-wall)" />
      <path className="flask-glass flask-glass-inner" d={GLASS} />
      <path className="flask-shine" d="M89 34V88L46 178Q41 190 44 199" />
      <path className="flask-shine flask-shine-thin" d="M113 40V84M126 110L156 172" />
      <ellipse className="flask-spot" cx="60" cy="205" rx="9" ry="3.5" transform="rotate(18 60 205)" />

      {/* The rim is a ring seen from slightly above */}
      <ellipse cx="100" cy="19" rx="29" ry="8" fill="url(#flask-wall)" />
      <ellipse className="flask-mouth" cx="100" cy="17.5" rx="21" ry="4.6" />
      <path className="flask-shine flask-shine-thin" d="M76 21Q84 25.5 97 26" />

      {/* Where the particles of each suite fall in: the mouth of the flask */}
      {Array.from({ length: total }, (_, index) => (
        <rect key={index} data-target="" x="92" y="9" width="16" height="16" fill="none" />
      ))}
    </svg>
  );
}
