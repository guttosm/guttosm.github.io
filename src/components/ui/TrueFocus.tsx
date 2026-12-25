import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { cx } from '../../utils/cx';
import './TrueFocus.css';

/** How long a word stays in focus and how long the move to the next one takes, in ms. The move is in the styles too. */
const PAUSE = 1000;
const MOVE = 500;

const CORNERS = ['top-left', 'top-right', 'bottom-left', 'bottom-right'] as const;

interface FocusWord {
  text: string;
  className?: string;
}

interface TrueFocusProps {
  words: readonly FocusWord[];
  /** Without it, the words simply stand there */
  play: boolean;
  /** Every word has had its turn, and all of them are sharp */
  onDone: () => void;
}

/**
 * Four corners focus on one word after another, while the others are blurred. Then all of it is sharp and the corners
 * leave. The words are real text all along. Waits for the boot intro, which covers the page.
 * Moves like True Focus from React Bits, which goes round and round instead.
 */
export function TrueFocus({ words, play, onDone }: TrueFocusProps) {
  const host = useRef<HTMLSpanElement>(null);
  const [started, setStarted] = useState(false);
  // Past the last word: nothing is blurred any more
  const [current, setCurrent] = useState(0);
  const [frame, setFrame] = useState<{ x: number; y: number; width: number; height: number }>();
  const done = useRef(onDone);
  done.current = onDone;

  useEffect(() => {
    if (!play) return undefined;
    const root = document.documentElement;
    const timers: number[] = [];
    const start = () => {
      if ('booting' in root.dataset) return;
      observer.disconnect();
      setStarted(true);
      for (let turn = 1; turn <= words.length; turn++) {
        timers.push(window.setTimeout(() => setCurrent(turn), turn * (PAUSE + MOVE)));
      }
      timers.push(window.setTimeout(() => done.current(), words.length * (PAUSE + MOVE) + MOVE));
    };
    const observer = new MutationObserver(start);
    observer.observe(root, { attributes: true, attributeFilter: ['data-booting'] });
    start();
    return () => {
      observer.disconnect();
      timers.forEach((timer) => window.clearTimeout(timer));
    };
  }, [play, words.length]);

  // Where the corners go. Fonts that arrive late and a new window size move them too
  useLayoutEffect(() => {
    const word = host.current?.children[Math.min(current, words.length - 1)];
    if (!play || !(word instanceof HTMLElement)) return undefined;
    const measure = () => setFrame({ x: word.offsetLeft, y: word.offsetTop, width: word.offsetWidth, height: word.offsetHeight });
    measure();
    if (typeof ResizeObserver === 'undefined') return undefined;
    const observer = new ResizeObserver(measure);
    for (const element of [host.current!, ...host.current!.children]) observer.observe(element);
    return () => observer.disconnect();
  }, [play, current, words.length]);

  return (
    <span ref={host} className="true-focus" data-playing={play ? '' : undefined}>
      {words.map(({ text, className }, index) => [
        index > 0 && ' ',
        <span key={text} className={cx('true-focus__word', className)} data-blurred={play && current < words.length && index !== current ? '' : undefined}>
          {text}
        </span>,
      ])}
      {play && started && frame && (
        <span className="true-focus__frame" data-leaving={current >= words.length ? '' : undefined} aria-hidden="true">
          {CORNERS.map((corner) => {
            const x = frame.x + (corner.endsWith('right') ? frame.width : 0);
            const y = frame.y + (corner.startsWith('bottom') ? frame.height : 0);
            return <span key={corner} data-corner={corner} style={{ transform: `translate(${x}px, ${y}px)` }} />;
          })}
        </span>
      )}
    </span>
  );
}
