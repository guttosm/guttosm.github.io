import type { CSSProperties } from 'react';

/** The glass, open at the neck: also the shape that clips the liquid. */
const GLASS = 'M80 22V86L27 194Q15 222 45 222H155Q185 222 173 194L120 86V22';
const BOTTOM = 224;
const FULL = 98;
/** One wave is 100 wide; it repeats so it can slide by one wave without a seam. */
const WAVE = `M-100 6${'q25 -12 50 0t50 0'.repeat(4)}V160H-100Z`;

// x, radius, seconds per rise, head start
const BUBBLES = [
  [58, 6, 2.6, 0.2], [82, 4, 2.1, 1.3], [101, 8, 3.1, 0.7], [122, 5, 2.4, 1.9], [143, 7, 2.9, 1.1],
  [70, 3, 1.8, 0.9], [112, 3.5, 1.9, 0.1], [133, 3, 2.2, 0.5], [92, 5, 2.7, 2.2],
] as const;
const FUMES = [[94, 4, 2.4, 0], [106, 3, 2.1, 0.8], [100, 5, 2.8, 1.5]] as const;

const bubble = ([cx, r, duration, start]: readonly [number, number, number, number], cy: number) => (
  <circle
    key={cx}
    cx={cx}
    cy={cy}
    r={r}
    style={{ animationDuration: `${duration}s`, animationDelay: `${-start}s` } as CSSProperties}
  />
);

interface TestFlaskProps {
  /** Test suites passed so far: each one raises the liquid */
  passed: number;
  total: number;
}

/** The tests as an experiment: a flask of green liquid that fills and bubbles as each suite passes. */
export function TestFlask({ passed, total }: TestFlaskProps) {
  const level = BOTTOM - (BOTTOM - FULL) * (passed / total);

  return (
    <svg className="flask" viewBox="0 -34 200 266" data-full={passed >= total ? '' : undefined}>
      <defs>
        <clipPath id="flask-glass">
          <path d={`${GLASS}Z`} />
        </clipPath>
        <linearGradient id="flask-liquid" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#4ade80" />
          <stop offset="1" stopColor="#15803d" />
        </linearGradient>
      </defs>
      <path className="flask-back" d={`${GLASS}Z`} />
      <g clipPath="url(#flask-glass)">
        <g className="flask-level" style={{ transform: `translateY(${level}px)` }}>
          <path className="flask-wave flask-wave-back" d={WAVE} />
          <path className="flask-wave" d={WAVE} fill="url(#flask-liquid)" />
          <g className="flask-bubbles">{BUBBLES.map((item) => bubble(item, 122))}</g>
        </g>
      </g>
      <g className="flask-fumes">{FUMES.map((item) => bubble(item, 14))}</g>
      <path className="flask-shine" d="M90 34V88L52 168" />
      {Array.from({ length: total }, (_, index) => {
        const y = BOTTOM - ((BOTTOM - FULL) * (index + 1)) / total;
        // The right wall of the glass at this height
        const x = 120 + ((y - 86) / 108) * 53;
        return <path key={index} className="flask-mark" data-shown={index < passed ? '' : undefined} d={`M${x - 20} ${y}H${x - 5}`} />;
      })}
      <path className="flask-glass" d={GLASS} />
      <rect className="flask-lip" x="72" y="12" width="56" height="11" rx="5.5" />
      {/* Where the particles of each suite fall in: the mouth of the flask */}
      {Array.from({ length: total }, (_, index) => (
        <rect key={index} data-target="" x="92" y="8" width="16" height="16" fill="none" />
      ))}
    </svg>
  );
}
