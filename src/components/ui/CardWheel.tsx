import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { Accent } from '../../utils/accent';
import { cx } from '../../utils/cx';
import './CardWheel.css';

export interface WheelCard {
  id: string;
  accent: Accent;
  content: ReactNode;
}

interface CardWheelProps {
  cards: readonly WheelCard[];
  /** Shown beside the cards and pinned with them while the wheel turns; above them on narrow screens */
  aside: ReactNode;
  /** Degrees between neighbouring cards */
  step?: number;
  /** Roughly how many pixels separate neighbouring cards */
  gap?: number;
  className?: string;
}

// Tall enough for the pinned cards, and only for visitors who accept motion. Below 901px the text is not pinned
// with them, so they need less height.
const WHEEL_QUERY =
  '(min-width: 901px) and (min-height: 640px) and (prefers-reduced-motion: no-preference), ' +
  '(max-width: 900px) and (min-height: 480px) and (prefers-reduced-motion: no-preference)';

const pad = (value: number) => String(value).padStart(2, '0');

/**
 * Cards on a drum that turns as the page scrolls, one card facing front at a time.
 * On a phone the text scrolls by first and only the drum is pinned.
 * On short screens and with reduced motion the same cards are a plain list.
 */
export function CardWheel({ cards, aside, step = 58, gap = 30, className }: CardWheelProps) {
  const root = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const beside = useRef<HTMLDivElement>(null);
  const drum = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const [wheel, setWheel] = useState(false);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const query = window.matchMedia?.(WHEEL_QUERY);
    if (!query) return undefined;
    const sync = () => setWheel(query.matches);
    sync();
    query.addEventListener('change', sync);
    return () => query.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    const rootElement = root.current;
    const stageElement = stage.current;
    const besideElement = beside.current;
    const drumElement = drum.current;
    const items = Array.from(list.current?.children ?? []) as HTMLElement[];
    if (!wheel || !rootElement || !stageElement || !besideElement || !drumElement) return undefined;

    let frame = 0;
    const update = () => {
      frame = 0;
      const box = rootElement.getBoundingClientRect();
      // The stylesheet pins either the whole stage or, on narrow screens, only the drum below the text
      const drumOnly = getComputedStyle(drumElement).position === 'sticky';
      const pinned = drumOnly ? drumElement : stageElement;
      const start = drumOnly ? besideElement.getBoundingClientRect().bottom : box.top;
      const pinnedAt = parseFloat(getComputedStyle(pinned).top) || 0;
      const distance = box.top + box.height - start - pinned.offsetHeight;
      const progress = distance > 0 ? Math.min(1, Math.max(0, (pinnedAt - start) / distance)) : 0;
      const position = progress * (items.length - 1);
      items.forEach((item, index) => {
        const turn = (position - index) * step;
        // Far enough from the axis that neighbouring edges sit about `gap` pixels apart
        const depth = item.offsetHeight / 2 / Math.tan((step * Math.PI) / 360) + gap;
        // A card turned past a right angle shows its hidden back, yet stays in the page for screen readers
        item.style.transform = `translateZ(${-depth}px) rotateX(${turn.toFixed(2)}deg) translateZ(${depth}px)`;
        item.style.setProperty('--shade', Math.min(Math.abs(turn) / 120, 0.55).toFixed(3));
      });
      setActive(Math.round(position));
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      items.forEach((item) => {
        item.style.removeProperty('transform');
        item.style.removeProperty('--shade');
      });
    };
  }, [wheel, step, gap, cards.length]);

  return (
    <div
      ref={root}
      className={cx('card-wheel', className)}
      data-wheel={wheel ? '' : undefined}
      style={{ '--cards': cards.length } as CSSProperties}
    >
      <div ref={stage} className="card-wheel__stage">
        <div ref={beside} className="card-wheel__aside">{aside}</div>
        <div ref={drum} className="card-wheel__drum">
          <ul ref={list} className="card-wheel__list">
            {cards.map((card, index) => (
              <li
                key={card.id}
                className={`card card-wheel__card accent-${card.accent}`}
                aria-current={wheel && index === active ? 'step' : undefined}
              >
                {card.content}
                <span className="card-wheel__count" aria-hidden="true">
                  {pad(index + 1)} / {pad(cards.length)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}
