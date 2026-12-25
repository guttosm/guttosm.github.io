import { useCallback, useLayoutEffect, useRef, useState, type FocusEvent, type ReactNode } from 'react';
import { useMediaQuery } from '../../hooks/useMediaQuery';
import { useI18n } from '../../i18n/useI18n';
import type { CraftLayerId } from '../../i18n/types';
import { LayerStack } from '../ui/LayerStack';
import { ContactSheet } from './ContactSheet';
import { badgeAt, frameAt, readingAt, readyAt, type Sizes } from './craftMotion';
import './Craft.css';

const times = (count: number) => Array.from({ length: count }, (_, index) => index);

/** Bottom layer first. */
const LAYERS: readonly { id: CraftLayerId; art: ReactNode }[] = [
  { id: 'tests', art: <div className="craft-cells">{times(8).map((index) => <span key={index} />)}</div> },
  { id: 'code', art: <div className="craft-dots" /> },
  { id: 'delivery', art: <div className="craft-lines">{times(5).map((index) => <span key={index} />)}</div> },
];

/** Tall enough to pin the story, for visitors who accept motion. On paper everything simply stands there. */
const STORY_QUERY =
  'screen and (min-width: 700px) and (min-height: 560px) and (prefers-reduced-motion: no-preference), ' +
  'screen and (max-width: 699.98px) and (min-height: 520px) and (prefers-reduced-motion: no-preference)';

/**
 * What the work stands on: tests, clean code and delivery, each with a line by Robert C. Martin. As the page scrolls the
 * stack opens, and its top plate turns to the visitor with the contact details on it. On short screens and with reduced
 * motion it all stands open, one below the other.
 */
export function Craft() {
  const copy = useI18n().messages.contact.craft;
  const story = useMediaQuery(STORY_QUERY);
  const [reading, setReading] = useState(0);
  const [ready, setReady] = useState(false);
  const [badgeDown, setBadgeDown] = useState(false);
  const track = useRef<HTMLDivElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const stack = useRef<HTMLDivElement>(null);
  const points = useRef<HTMLUListElement>(null);
  const sheet = useRef<HTMLDivElement>(null);
  const fit = useRef(1);
  const onFit = useCallback((value: number) => {
    fit.current = value;
  }, []);

  useLayoutEffect(() => {
    const trackElement = track.current;
    const stageElement = stage.current;
    const stackElement = stack.current;
    const pointsElement = points.current;
    const sheetElement = sheet.current;
    if (!story || !trackElement || !stageElement || !stackElement || !pointsElement || !sheetElement) return undefined;

    // Each part has its own properties, so the browser only works on what moves
    const draw = (element: HTMLElement, properties: Record<string, string>) =>
      Object.entries(properties).forEach(([name, value]) => element.style.setProperty(name, value));

    let sizes: Sizes;
    let pinnedAt = 0;
    let progress = -1;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = trackElement.getBoundingClientRect();
      const next = Math.min(1, Math.max(0, (pinnedAt - box.top) / (box.height - sizes.stage)));
      // Nothing to draw before and after the story
      if (next === progress) return;
      progress = next;
      const drawn = frameAt(next, sizes);
      draw(stackElement, drawn.stack);
      draw(pointsElement, drawn.points);
      draw(sheetElement, drawn.sheet);
      setReading(readingAt(next));
      setReady(readyAt(next));
      setBadgeDown((down) => badgeAt(next, down));
    };
    const measure = () => {
      const { top, height } = stageElement.getBoundingClientRect();
      const stackBox = stackElement.getBoundingClientRect();
      const sheetBox = sheetElement.getBoundingClientRect();
      sizes = {
        stage: height,
        stack: { middle: stackBox.top - top + stackBox.height / 2, height: stackBox.height },
        fit: fit.current,
        sheet: {
          top: sheetBox.top - top,
          width: sheetBox.width,
          height: sheetBox.height,
          radius: parseFloat(getComputedStyle(sheetElement.firstElementChild!).borderTopLeftRadius) || 0,
        },
      };
      pinnedAt = parseFloat(getComputedStyle(stageElement).top) || 0;
      progress = -1;
      update();
    };
    const schedule = () => {
      frame ||= requestAnimationFrame(update);
    };

    measure();
    const observer = new ResizeObserver(measure);
    [stageElement, stackElement, sheetElement].forEach((element) => observer.observe(element));
    window.addEventListener('scroll', schedule, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('scroll', schedule);
      [stackElement, pointsElement, sheetElement].forEach((element) => element.removeAttribute('style'));
    };
  }, [story]);

  // The keyboard can reach the sheet before it shows: go to where it does
  const reveal = (event: FocusEvent) => {
    if (!story || ready || !sheet.current!.contains(event.target)) return;
    const end = track.current!.getBoundingClientRect().bottom - window.innerHeight;
    window.scrollTo({ top: window.scrollY + end, behavior: 'instant' });
  };

  return (
    <section className="craft" aria-labelledby="craft-title">
      <div className="container craft-heading">
        <h2 id="craft-title">{copy.title}</h2>
        <p className="muted">{copy.lead}</p>
      </div>
      <div ref={track} className="craft-track" data-story={story ? '' : undefined} onFocus={reveal}>
        <div ref={stage} className="container craft-stage">
          <div ref={stack} className="craft-stack">
            <LayerStack
              layers={LAYERS.map(({ id, art }) => ({ id, art, label: copy.layers[id].label }))}
              active={story ? reading : undefined}
              onFit={onFit}
            />
          </div>
          <ul ref={points} className="craft-points">
            {LAYERS.map(({ id }, index) => (
              <li key={id} data-reading={index === reading ? '' : undefined}>
                <blockquote className="craft-quote">
                  <p>{copy.layers[id].quote}</p>
                </blockquote>
                <p className="craft-text">{copy.layers[id].text}</p>
              </li>
            ))}
          </ul>
          <div ref={sheet} className="craft-sheet" data-ready={ready ? '' : undefined}>
            <ContactSheet badgeDown={!story || badgeDown} />
          </div>
        </div>
      </div>
    </section>
  );
}
