import type { CSSProperties } from 'react';
import { CABLES, FRAME, NAMES, place, TOPIC_EVENTS } from '../../data/architecture';
import { useI18n } from '../../i18n/useI18n';
import { cx } from '../../utils/cx';
import './EventArchitecture.css';

const percent = (value: number) => `${Math.round(value * 100) / 100}%`;

/** Each event runs along its cable: from one point of the picture to another. */
const EVENTS = [...CABLES, ...TOPIC_EVENTS].map(({ points, at }): CSSProperties => {
  const [from, to] = [place(points[0]), place(points[points.length - 1])];
  return {
    '--from-x': percent(from.left),
    '--from-y': percent(from.top),
    '--to-x': percent(to.left),
    '--to-y': percent(to.top),
    '--at': at,
  } as CSSProperties;
});

/**
 * The infrastructure Terraform builds, in 3D like the hero's server. Decorative: the event's path is
 * in words beside it. On narrow screens the names move from the picture to a list under it.
 */
export function EventArchitecture() {
  const { messages } = useI18n();
  const labels = messages.about.delivery.architecture;
  const names = NAMES.map(({ text, ...rest }) => ({ ...rest, text: typeof text === 'string' ? text : labels[text.key] }));

  return (
    <div className="event-architecture" aria-hidden="true">
      <div className="event-picture" style={{ aspectRatio: `${FRAME.width} / ${FRAME.height}` }}>
        {/* The hidden one is not downloaded, because it is lazy */}
        {(['dark', 'light'] as const).map((theme) => (
          <img key={theme} data-for={theme} src={`${import.meta.env.BASE_URL}architecture-${theme}.webp`} alt="" loading="lazy" draggable={false} />
        ))}
        {EVENTS.map((style, index) => (
          <i key={index} className="event-pulse" style={style} />
        ))}
        <div className="event-names">
          {names.map(({ text, at, below }) => {
            const { left, top } = place(at);
            return (
              <span key={text} className={cx(below && 'event-name-below')} style={{ left: percent(left), top: percent(top) }}>
                {text}
              </span>
            );
          })}
        </div>
      </div>
      <ul className="event-legend">
        {names.map(({ text }) => (
          <li key={text}>{text}</li>
        ))}
      </ul>
    </div>
  );
}
