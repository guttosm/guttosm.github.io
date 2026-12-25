import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { DecryptedText } from './DecryptedText';

const encrypted = (container: HTMLElement) => container.querySelectorAll('[data-glyph]').length;
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe('DecryptedText', () => {
  let scrollIntoView = () => {};
  let reduced = false;

  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal('matchMedia', () => ({ matches: reduced }));
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(private readonly report: (entries: { isIntersecting: boolean }[]) => void) {}
        observe() {
          scrollIntoView = () => this.report([{ isIntersecting: true }]);
        }
        disconnect() {}
      },
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    reduced = false;
    scrollIntoView = () => {};
    delete document.documentElement.dataset.booting;
  });

  it('decrypts one letter after another once it is in view, and names its heading all along', async () => {
    const { container } = render(<h1><DecryptedText text="Ada Byron" /></h1>);
    expect(screen.getByRole('heading', { name: 'Ada Byron' })).toBeInTheDocument();
    await wait(1000);
    expect(encrypted(container)).toBe(8);
    scrollIntoView();
    await wait(60 * 3);
    expect(encrypted(container)).toBe(5);
    expect(screen.getByRole('heading', { name: 'Ada Byron' })).toBeInTheDocument();
    await wait(60 * 5);
    expect(encrypted(container)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('is encrypted again around the pointer, and calms down when the pointer leaves', async () => {
    const { container } = render(<DecryptedText text="Ada" />);
    scrollIntoView();
    await wait(60 * 3);
    fireEvent(container.firstElementChild!, new MouseEvent('pointermove', { clientX: 1, clientY: 1 }));
    await wait(60);
    expect(encrypted(container)).toBe(3);
    fireEvent.pointerLeave(container.firstElementChild!);
    await wait(60 * 11);
    expect(encrypted(container)).toBe(0);
    expect(vi.getTimerCount()).toBe(0);
  });

  it('stops when it is taken away half way', async () => {
    const { unmount } = render(<DecryptedText text="Ada" />);
    scrollIntoView();
    await wait(60);
    unmount();
    expect(vi.getTimerCount()).toBe(0);
  });

  it('waits until the boot intro leaves', async () => {
    document.documentElement.dataset.booting = '';
    const { container } = render(<DecryptedText text="Ada" />);
    scrollIntoView();
    await wait(1000);
    expect(encrypted(container)).toBe(3);
    delete document.documentElement.dataset.booting;
    await wait(0);
    scrollIntoView();
    await wait(60 * 3);
    expect(encrypted(container)).toBe(0);
  });

  it('is plain text with reduced motion', () => {
    reduced = true;
    const { container } = render(<DecryptedText text="Ada" />);
    expect(encrypted(container)).toBe(0);
    fireEvent(container.firstElementChild!, new MouseEvent('pointermove', { clientX: 1, clientY: 1 }));
    expect(encrypted(container)).toBe(0);
  });
});
