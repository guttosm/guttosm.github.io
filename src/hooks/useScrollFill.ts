import { useEffect, type RefObject } from 'react';

/**
 * Sets `--fill` (0 to 1) on an element to how far the visitor has read down it. The reading line
 * sits at 60% of the screen and drops to the bottom edge by the end of the page, so the fill
 * always completes. Descendants marked `data-fill-mark` get `data-lit` once the fill reaches them.
 * Not set for visitors who prefer reduced motion.
 */
export function useScrollFill(ref: RefObject<HTMLElement>) {
  useEffect(() => {
    const element = ref.current;
    if (!element || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return undefined;

    element.dataset.filling = '';
    let frame = 0;
    const update = () => {
      frame = 0;
      const { top, height } = element.getBoundingClientRect();
      const distance = document.documentElement.scrollHeight - window.innerHeight;
      const scrolled = distance > 0 ? Math.min(1, Math.max(0, window.scrollY / distance)) : 1;
      const line = window.innerHeight * (0.6 + 0.4 * scrolled);
      const fill = height > 0 ? Math.min(1, Math.max(0, (line - top) / height)) : 0;
      element.style.setProperty('--fill', fill.toFixed(4));
      element.querySelectorAll('[data-fill-mark]').forEach((mark) => {
        const box = mark.getBoundingClientRect();
        mark.toggleAttribute('data-lit', box.top + box.height / 2 <= line);
      });
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };

    update();
    window.addEventListener('scroll', schedule, { passive: true });
    window.addEventListener('resize', schedule);
    // "Show more" changes the height without a scroll
    const resize = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(schedule);
    resize?.observe(element);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      resize?.disconnect();
      delete element.dataset.filling;
    };
  }, [ref]);
}
