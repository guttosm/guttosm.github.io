import { useLayoutEffect, useRef } from 'react';
import { afterIntro } from '../../utils/afterIntro';
import './DecryptedText.css';

/** Between two steps. One letter is decrypted per step, and the others get another character. */
const STEP_MS = 60;
/** Letters this close to the pointer, in px, are encrypted again */
const REACH = 100;
/** Steps in which a letter calms down after the pointer has left */
const CALM_STEPS = 10;
const CHARACTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz!@#$%^&*()_+';

/**
 * A title that is decrypted letter by letter when it scrolls into view, and again around the pointer. The letters keep
 * their places: the other characters are only drawn over them (data-glyph in the styles). Screen readers get the text in
 * one piece. Moves like Decrypted Text from React Bits. With reduced motion it is plain text. To play it for another
 * text, give it a key.
 */
export function DecryptedText({ text }: { text: string }) {
  const host = useRef<HTMLSpanElement>(null);

  // Before the first paint, so that the text does not show before it is encrypted
  useLayoutEffect(() => {
    const element = host.current;
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    if (!element || !reduced || reduced.matches || typeof IntersectionObserver === 'undefined') return undefined;

    const letters = Array.from(element.querySelectorAll<HTMLElement>('.decrypted-text__letter'), (cell) => ({ cell, heat: 0 }));
    const pen = document.createElement('canvas').getContext('2d');
    let decrypted = 0;
    let running = false;
    let pointer: { x: number; y: number } | undefined;
    let timer: number | undefined;

    const widthOf = (character: string) => pen?.measureText(character).width ?? 0;
    const paint = () => {
      const { fontStyle, fontWeight, fontSize, fontFamily } = getComputedStyle(element);
      if (pen) pen.font = `${fontStyle} ${fontWeight} ${fontSize} ${fontFamily}`;
      letters.forEach(({ cell, heat }, index) => {
        if (index < decrypted && Math.random() >= heat * 2) {
          cell.removeAttribute('data-glyph');
          return;
        }
        const glyph = CHARACTERS[Math.floor(Math.random() * CHARACTERS.length)];
        cell.dataset.glyph = glyph;
        // A wide character is squeezed into the place of a narrow letter
        cell.style.setProperty('--squeeze', String(Math.min(1, widthOf(cell.textContent!) / widthOf(glyph) || 1)));
      });
    };

    const warm = () => {
      const places = pointer && letters.map(({ cell }) => cell.getBoundingClientRect());
      letters.forEach((letter, index) => {
        let near = 0;
        if (pointer && places) {
          const { left, top, width, height } = places[index];
          const distance = Math.hypot(left + width / 2 - pointer.x, top + height / 2 - pointer.y) / REACH;
          if (distance < 1) near = 1 - distance * distance * (3 - 2 * distance);
        }
        const heat = Math.max(letter.heat - 1 / CALM_STEPS, near);
        letter.heat = heat > 0.001 ? heat : 0;
      });
    };

    const tick = () => {
      if (running) decrypted += 1;
      if (decrypted >= letters.length) running = false;
      warm();
      paint();
      if (running || letters.some(({ heat }) => heat > 0)) return;
      window.clearInterval(timer);
      timer = undefined;
    };
    const play = () => {
      timer ??= window.setInterval(tick, STEP_MS);
    };

    const onMove = ({ clientX, clientY }: PointerEvent) => {
      if (reduced.matches) return;
      pointer = { x: clientX, y: clientY };
      play();
    };
    const onLeave = () => {
      pointer = undefined;
    };

    paint();
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        running = true;
        play();
      },
      { threshold: 0.1 },
    );
    const cancel = afterIntro(() => observer.observe(element));
    element.addEventListener('pointermove', onMove);
    element.addEventListener('pointerleave', onLeave);

    return () => {
      cancel();
      observer.disconnect();
      window.clearInterval(timer);
      element.removeEventListener('pointermove', onMove);
      element.removeEventListener('pointerleave', onLeave);
      letters.forEach(({ cell }) => cell.removeAttribute('data-glyph'));
    };
  }, []);

  return (
    <span ref={host} className="decrypted-text">
      <span className="sr-only">{text}</span>
      <span aria-hidden="true">
        {Array.from(text, (letter, index) =>
          letter === ' ' ? (
            letter
          ) : (
            <span key={index} className="decrypted-text__letter">
              {letter}
            </span>
          ),
        )}
      </span>
    </span>
  );
}
