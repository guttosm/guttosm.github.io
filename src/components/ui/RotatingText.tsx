import { useLayoutEffect, useRef, useState } from 'react';
import { spring } from '../../utils/spring';
import './RotatingText.css';

/** From the moment one word starts to leave until the next one does */
const INTERVAL_MS = 2000;
/** Between letters; the last one goes first */
const STAGGER_MS = 25;
/** The block follows the letters a moment later */
const WIDTH_DELAY_MS = 30;
const LETTER = spring(300, 25);
const WIDTH = spring(320, 34);

const slide = (from: number, to: number) =>
  LETTER.samples.map((done) => `translateY(${(from + (to - from) * done).toFixed(3)}%)`);
const ENTER = { opacity: LETTER.samples.map((done) => Math.min(done, 1)), transform: slide(100, 0) };
const LEAVE = { opacity: LETTER.samples.map((done) => Math.max(1 - done, 0)), transform: slide(0, -120) };

/** Whole characters, so an accent stays on its letter. Some older browsers can't tell. */
const split = (word: string) =>
  typeof Intl.Segmenter === 'function'
    ? Array.from(new Intl.Segmenter().segment(word), (part) => part.segment)
    : Array.from(word);

const contentWidth = (element: HTMLElement) => parseFloat(getComputedStyle(element).width);

/**
 * Words that take turns on a solid block: the letters slide out one by one, the next word slides in and
 * the block springs to its width. With reduced motion the word just stays. Purely visual, so say the words to screen readers elsewhere.
 */
export function RotatingText({ words }: { words: readonly string[] }) {
  const blockRef = useRef<HTMLSpanElement>(null);
  /** The word that just left: how wide it was, and when it started to leave */
  const previous = useRef<{ width: number; leftAt: number }>();
  const [turn, setTurn] = useState(0);
  const word = words[turn % words.length];
  const rotates = words.length > 1;

  // One word's whole stay is planned at once, off the main thread. Its end brings the next word.
  useLayoutEffect(() => {
    const block = blockRef.current;
    // jsdom has no animations
    if (!block || !rotates || typeof block.animate !== 'function') return undefined;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return undefined;

    const before = previous.current;
    previous.current = undefined;
    // Part of the interval went to the previous word leaving; more than half only if the browser held things up
    const now = performance.now();
    const spent = before ? Math.min(now - before.leftAt, INTERVAL_MS / 2) : 0;
    const leaveAt = INTERVAL_MS - spent;
    const letters = Array.from(block.querySelectorAll('.rotating-text-letter'));
    const { duration } = LETTER;

    const animations = letters.flatMap((letter, i) => {
      const delay = (letters.length - 1 - i) * STAGGER_MS;
      return [
        letter.animate(LEAVE, { duration, delay: leaveAt + delay, fill: 'forwards' }),
        letter.animate(ENTER, { duration, delay, fill: 'backwards' }),
      ];
    });
    // The first letter is the last to leave
    const [last] = animations;
    last.onfinish = () => {
      previous.current = { width: contentWidth(block), leftAt: Number(last.startTime) + leaveAt };
      setTurn((current) => current + 1);
    };
    if (before) {
      const change = contentWidth(block) - before.width;
      const width = WIDTH.samples.map((done) => `${before.width + change * done}px`);
      animations.push(block.animate({ width }, { duration: WIDTH.duration, delay: WIDTH_DELAY_MS, fill: 'backwards' }));
    }
    animations.forEach((animation) => {
      animation.startTime = now;
    });

    let inView = true;
    const sync = () => {
      const running = inView && !document.hidden;
      for (const animation of animations) {
        // Not the finished ones: they would start over
        if (running && animation.playState === 'paused') animation.play();
        else if (!running && animation.playState === 'running') animation.pause();
      }
    };
    const visibility = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      sync();
    });
    sync();
    visibility.observe(block);
    document.addEventListener('visibilitychange', sync);
    return () => {
      visibility.disconnect();
      document.removeEventListener('visibilitychange', sync);
      animations.forEach((animation) => animation.cancel());
    };
  }, [turn, word, rotates]);

  return (
    <span ref={blockRef} className="rotating-text" aria-hidden="true">
      <span className="rotating-text-word">
        {split(word).map((letter, i) => (
          <span key={i} className="rotating-text-letter">
            {letter}
          </span>
        ))}
      </span>
    </span>
  );
}
