import type { CSSProperties } from 'react';
import { CABLES, FRAME, NAMES, place, TOPIC_EVENTS } from '../../data/architecture';
import type { ArchitectureLabels } from '../../i18n/types';
import { cx } from '../../utils/cx';
import { showLoaded } from '../../utils/showLoaded';
import './ArchitecturePicture.css';

const FILE = import.meta.env.BASE_URL + 'architecture';

const percent = (value: number) => `${Math.round(value * 100) / 100}%`;

/** Each event runs along its cable: from one point of the picture to another. */
const EVENTS = [...CABLES, ...TOPIC_EVENTS].map(({ points, at }): CSSProperties => {
  const [from, to] = [place(points[0]), place(points[points.length - 1])];
  return {
    '--from-x': `${from.left.toFixed(2)}cqw`,
    '--from-y': `${from.top.toFixed(2)}cqh`,
    '--to-x': `${to.left.toFixed(2)}cqw`,
    '--to-y': `${to.top.toFixed(2)}cqh`,
    '--at': at,
  } as CSSProperties;
});

interface ArchitecturePictureProps {
  labels: ArchitectureLabels;
  /** The events travel; set --flow-play to pause them */
  live?: boolean;
}

/**
 * The infrastructure Terraform builds, in 3D like the hero's server: the result of the Terraform step on the
 * About page, and the event-driven architecture on the home page. Screen readers get the names of its parts. Where it is narrow, the names move from the picture to a list under it.
 */
export function ArchitecturePicture({ labels, live = true }: ArchitecturePictureProps) {
  const names = NAMES.map(({ text, ...rest }) => ({ ...rest, text: typeof text === 'string' ? text : labels[text.key] }));

  return (
    <div className="architecture" data-live={live ? '' : undefined} role="img" aria-label={names.map(({ text }) => text).join(', ')}>
      <div className="architecture-picture" style={{ aspectRatio: `${FRAME.width} / ${FRAME.height}` }}>
        {/* The hidden one is not downloaded, because it is lazy */}
        {(['dark', 'light'] as const).map((theme) => (
          <img
            key={theme}
            data-for={theme}
            src={`${FILE}-${theme}.webp`}
            alt=""
            loading="lazy"
            decoding="async"
            draggable={false}
            onLoad={showLoaded}
          />
        ))}
        <div className="architecture-events">
          {EVENTS.map((style, index) => (
            <i key={index} className="architecture-pulse" style={style} />
          ))}
        </div>
        <div className="architecture-names">
          {names.map(({ text, at, below }) => {
            const { left, top } = place(at);
            return (
              <span key={text} className={cx(below && 'architecture-name-below')} style={{ left: percent(left), top: percent(top) }}>
                {text}
              </span>
            );
          })}
        </div>
      </div>
      <ul className="architecture-legend">
        {names.map(({ text }) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  );
}
