import { useLayoutEffect, type RefObject } from 'react';

/** Elements that reach the screen together come in one after another, this far apart. */
const STAGGER_MS = 70;

/**
 * Plays the entrance of every element marked `data-reveal` inside `ref` when it scrolls into view,
 * once per page. The motion itself is in styles/reveal.css, which leaves everything visible for
 * visitors who prefer reduced motion. Without IntersectionObserver the content is simply shown.
 */
export function useReveal(ref: RefObject<HTMLElement>, page: string) {
  useLayoutEffect(() => {
    const root = ref.current;
    if (!root || typeof IntersectionObserver === 'undefined') return undefined;

    const targets = Array.from(root.querySelectorAll<HTMLElement>('[data-reveal]'));
    const show = (element: HTMLElement) => {
      element.dataset.reveal = '';
      element.style.removeProperty('--reveal-delay');
    };
    // Back to normal afterwards, so no leftover transform or filter affects the content.
    // Animations inside the element bubble up here too, so only its own entrance counts.
    const onEnd = (event: AnimationEvent) => {
      if (event.target instanceof HTMLElement && event.target.dataset.reveal === 'in') show(event.target);
    };

    const observer = new IntersectionObserver(
      (entries) => {
        entries
          .filter((entry) => entry.isIntersecting)
          .forEach(({ target }, order) => {
            const element = target as HTMLElement;
            observer.unobserve(element);
            element.style.setProperty('--reveal-delay', `${order * STAGGER_MS}ms`);
            element.dataset.reveal = 'in';
          });
      },
      { threshold: 0.1 },
    );

    targets.forEach((element) => {
      element.dataset.reveal = 'wait';
      observer.observe(element);
    });
    root.addEventListener('animationend', onEnd);

    return () => {
      observer.disconnect();
      root.removeEventListener('animationend', onEnd);
      targets.forEach(show);
    };
  }, [ref, page]);
}
