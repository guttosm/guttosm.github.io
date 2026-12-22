import { act, fireEvent, render, screen } from '@testing-library/react';
import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { useReveal } from './useReveal';

let notify: (targets: Element[]) => void = () => {};

function stubObserver() {
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      constructor(callback: IntersectionObserverCallback) {
        notify = (targets) =>
          callback(
            targets.map((target) => ({ target, isIntersecting: true }) as unknown as IntersectionObserverEntry),
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
}

function Page() {
  const ref = useRef<HTMLDivElement>(null);
  useReveal(ref, '/');
  return (
    <div ref={ref}>
      <p data-reveal="">One</p>
      <p data-reveal="">
        <span>Two</span>
      </p>
    </div>
  );
}

describe('useReveal', () => {
  afterEach(() => vi.unstubAllGlobals());

  it('hides content until it is on screen, plays it once, then leaves no trace', () => {
    stubObserver();
    render(<Page />);
    const one = screen.getByText('One');
    const two = screen.getByText('Two').parentElement!;
    expect(one).toHaveAttribute('data-reveal', 'wait');

    act(() => notify([one, two]));
    expect(one).toHaveAttribute('data-reveal', 'in');
    expect(two.style.getPropertyValue('--reveal-delay')).toBe('70ms');

    // An animation inside the element does not end its entrance
    fireEvent.animationEnd(screen.getByText('Two'));
    expect(two).toHaveAttribute('data-reveal', 'in');
    fireEvent.animationEnd(two);
    expect(two).toHaveAttribute('data-reveal', '');
    expect(two.style.getPropertyValue('--reveal-delay')).toBe('');
  });

  it('shows everything when the browser has no IntersectionObserver', () => {
    render(<Page />);
    expect(screen.getByText('One')).toHaveAttribute('data-reveal', '');
  });
});
