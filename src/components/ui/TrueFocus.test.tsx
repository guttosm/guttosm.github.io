import { act, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TrueFocus } from './TrueFocus';

const WORDS = [{ text: 'Ada' }, { text: 'Lovelace', className: 'last' }];
const blurred = (container: HTMLElement) => Array.from(container.querySelectorAll('[data-blurred]'), (word) => word.textContent);
const wait = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)));

describe('TrueFocus', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => {
    vi.useRealTimers();
    delete document.documentElement.dataset.booting;
  });

  it('focuses on each word in turn, then on all of them, once', async () => {
    const onDone = vi.fn();
    const { container } = render(<h1><TrueFocus words={WORDS} play onDone={onDone} /></h1>);
    expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toHaveTextContent(/^Ada Lovelace$/);
    expect(blurred(container)).toEqual(['Lovelace']);
    expect(container.querySelectorAll('[data-corner]')).toHaveLength(4);
    await wait(1500);
    expect(blurred(container)).toEqual(['Ada']);
    await wait(1500);
    expect(blurred(container)).toEqual([]);
    expect(container.querySelector('[data-leaving]')).toBeInTheDocument();
    expect(onDone).not.toHaveBeenCalled();
    await wait(500);
    expect(onDone).toHaveBeenCalledTimes(1);
  });

  it('waits until the boot intro has left', async () => {
    document.documentElement.dataset.booting = '';
    const { container } = render(<TrueFocus words={WORDS} play onDone={() => {}} />);
    await wait(4000);
    expect(blurred(container)).toEqual(['Lovelace']);
    expect(container.querySelector('[data-corner]')).toBeNull();
    delete document.documentElement.dataset.booting;
    await wait(1600);
    expect(blurred(container)).toEqual(['Ada']);
  });

  it('is plain text when it does not play', () => {
    const { container } = render(<TrueFocus words={WORDS} play={false} onDone={() => {}} />);
    expect(container).toHaveTextContent(/^Ada Lovelace$/);
    expect(blurred(container)).toEqual([]);
    expect(container.querySelector('[data-corner]')).toBeNull();
  });
});
