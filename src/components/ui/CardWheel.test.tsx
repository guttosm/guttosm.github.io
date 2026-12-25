import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { CardWheel } from './CardWheel';

const cards = (['one', 'two', 'three'] as const).map((id) => ({ id, accent: 'purple' as const, content: <h2>{id}</h2> }));
const show = () => render(<CardWheel cards={cards} aside={<p>Beside the cards</p>} />);
const front = () => screen.getAllByRole('listitem').findIndex((item) => item.getAttribute('aria-current') === 'step');

let top = 0;

/** A wide screen that accepts motion, where frames run at once. The wheel is 2000 pixels tall. */
function wideScreen() {
  top = 0;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ top, height: 2000 }) as DOMRect);
  vi.spyOn(window, 'matchMedia').mockImplementation(
    (query) => ({ matches: true, media: query, addEventListener: vi.fn(), removeEventListener: vi.fn() }) as unknown as MediaQueryList,
  );
  vi.spyOn(window, 'requestAnimationFrame').mockImplementation((run) => {
    run(0);
    return 0;
  });
}

/** Puts the top of the wheel `scrolled` pixels above its pinning point. */
function scrollTo(scrolled: number) {
  top = -scrolled;
  act(() => {
    fireEvent.scroll(window);
  });
}

describe('CardWheel', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('is a plain list of every card where the wheel does not apply', () => {
    const { container } = show();

    expect(screen.getAllByRole('listitem')).toHaveLength(3);
    expect(screen.getByText('Beside the cards')).toBeInTheDocument();
    expect(front()).toBe(-1);
    expect(container.querySelector('[data-wheel]')).toBeNull();
    expect(screen.getAllByRole('listitem')[0].style.transform).toBe('');
  });

  it('turns to the next card as the page scrolls, and keeps every card readable', () => {
    wideScreen();
    const { container } = show();

    expect(container.querySelector('[data-wheel]')).not.toBeNull();
    expect(front()).toBe(0);

    scrollTo(1000);
    expect(front()).toBe(1);
    expect(screen.getAllByRole('listitem')[1].style.transform).toContain('rotateX(0.00deg)');

    scrollTo(2000);
    expect(front()).toBe(2);
    expect(screen.getAllByRole('listitem')).toHaveLength(3);
  });

  it('waits for the text above to pass when only the drum is pinned', () => {
    wideScreen();
    // The text ends 500 pixels down the 2000 pixel wheel
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
      () => ({ top, height: 2000, bottom: top + 500 }) as DOMRect,
    );
    const real = window.getComputedStyle.bind(window);
    vi.spyOn(window, 'getComputedStyle').mockImplementation((element, pseudo) => {
      const style = real(element, pseudo);
      if (element.classList.contains('card-wheel__drum')) style.position = 'sticky';
      return style;
    });
    show();

    scrollTo(500);
    expect(front()).toBe(0);
    scrollTo(1250);
    expect(front()).toBe(1);
    scrollTo(2000);
    expect(front()).toBe(2);
  });

  it('returns the cards to a plain list when it stops being a wheel', () => {
    wideScreen();
    const { unmount } = show();
    const first = screen.getAllByRole('listitem')[0];
    expect(first.style.transform).not.toBe('');

    unmount();
    expect(first.style.transform).toBe('');
  });
});
