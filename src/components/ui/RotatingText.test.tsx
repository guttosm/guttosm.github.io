import { act, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { RotatingText } from './RotatingText';

const WORDS = ['bread', 'maçãs'];

/** Enough of a Web Animation to follow what the component asks of it; jsdom has none. */
class FakeAnimation {
  playState = 'running';
  startTime: number | null = null;
  onfinish: (() => void) | null = null;
  constructor(
    readonly keyframes: PropertyIndexedKeyframes,
    readonly timing: KeyframeAnimationOptions,
  ) {}
  play = vi.fn(() => {
    this.playState = 'running';
  });
  pause = vi.fn(() => {
    this.playState = 'paused';
  });
  cancel = vi.fn(() => {
    this.playState = 'idle';
  });
}

let animations: FakeAnimation[] = [];
let seen: (inView: boolean) => void = () => {};

const letters = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('.rotating-text-letter'), (letter) => letter.textContent);
const active = () => animations.filter((animation) => animation.playState !== 'idle');

describe('RotatingText', () => {
  it('shows the first word where the browser has no animations', () => {
    const { container } = render(<RotatingText words={WORDS} />);
    expect(container).toHaveTextContent(/^bread$/);
    expect(container.firstChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('keeps an accent on its letter, also when it is a character of its own', () => {
    const { container } = render(<RotatingText words={['escalável'.normalize('NFD')]} />);
    expect(letters(container).map((letter) => letter?.normalize('NFC'))).toEqual([...'escalável']);
  });

  describe('with animations', () => {
    beforeEach(() => {
      animations = [];
      Element.prototype.animate = function animate(keyframes, timing) {
        const animation = new FakeAnimation(keyframes as PropertyIndexedKeyframes, timing as KeyframeAnimationOptions);
        animations.push(animation);
        return animation as unknown as Animation;
      };
      class Observer {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          seen = (isIntersecting) => callback([{ isIntersecting }]);
        }
        observe() {}
        disconnect() {
          seen = () => {};
        }
      }
      vi.stubGlobal('IntersectionObserver', Observer);
    });
    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, 'animate');
      vi.unstubAllGlobals();
      vi.restoreAllMocks();
    });

    /** The one that ends last brings the next word */
    const finishWord = () => act(() => active().find((animation) => animation.onfinish)?.onfinish?.());

    it('brings the next word when the last letter has left, and starts again after the last word', () => {
      const { container } = render(<RotatingText words={WORDS} />);
      const ends = active().map(({ timing }) => Number(timing.delay) + Number(timing.duration));
      expect(ends[active().findIndex((animation) => animation.onfinish)]).toBe(Math.max(...ends));
      // The first word starts to leave after two seconds
      expect(Math.min(...active().filter(({ timing }) => timing.fill === 'forwards').map(({ timing }) => Number(timing.delay)))).toBe(2000);
      finishWord();
      expect(container).toHaveTextContent(/^maçãs$/);
      finishWord();
      expect(container).toHaveTextContent(/^bread$/);
      // Two for each letter and one for the block: nothing is left of the words before
      expect(active()).toHaveLength(11);
    });

    it('does not move a single word', () => {
      render(<RotatingText words={['bread']} />);
      expect(animations).toHaveLength(0);
    });

    it('waits while it is out of view, without replaying what had ended', () => {
      render(<RotatingText words={WORDS} />);
      const [ended, ...others] = animations;
      ended.playState = 'finished';
      seen(false);
      expect(others.every((animation) => animation.playState === 'paused')).toBe(true);
      seen(true);
      expect(others.every((animation) => animation.playState === 'running')).toBe(true);
      expect(ended.play).not.toHaveBeenCalled();
    });

    it('waits while the tab is hidden', () => {
      render(<RotatingText words={WORDS} />);
      const hidden = vi.spyOn(document, 'hidden', 'get').mockReturnValue(true);
      document.dispatchEvent(new Event('visibilitychange'));
      expect(animations.every((animation) => animation.playState === 'paused')).toBe(true);
      hidden.mockReturnValue(false);
      document.dispatchEvent(new Event('visibilitychange'));
      expect(animations.every((animation) => animation.playState === 'running')).toBe(true);
    });

    it('stays on the first word for visitors who prefer less motion', () => {
      vi.spyOn(window, 'matchMedia').mockReturnValue({ matches: true } as MediaQueryList);
      const { container } = render(<RotatingText words={WORDS} />);
      expect(animations).toHaveLength(0);
      expect(container).toHaveTextContent(/^bread$/);
    });

    it('stops everything when it leaves the page', () => {
      const { unmount } = render(<RotatingText words={WORDS} />);
      unmount();
      expect(active()).toHaveLength(0);
    });
  });
});
