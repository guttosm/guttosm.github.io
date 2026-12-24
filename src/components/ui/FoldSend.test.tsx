import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FoldSend } from './FoldSend';
import { DELIVERED, END, frameAt, planeShape, RESET } from './foldSendMotion';

const sizes = { rest: 166, restLabel: 107, doneLabel: 40 };

describe('FoldSend', () => {
  let opened: boolean[];
  const record = (event: Event) => {
    opened.push(!event.defaultPrevented);
    event.preventDefault();
  };

  beforeEach(() => {
    opened = [];
    vi.useFakeTimers({
      toFake: ['setTimeout', 'clearTimeout', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'],
    });
    window.addEventListener('click', record);
  });
  afterEach(() => {
    window.removeEventListener('click', record);
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  const show = () => {
    render(<FoldSend href="mailto:a@b.c" label="Send e-mail" doneLabel="Ready" announcement="Opening your e-mail app" />);
    return screen.getByRole('link', { name: 'Send e-mail' });
  };

  it('opens the mail app once, after the plane has left', () => {
    const link = show();
    expect(link).toHaveAttribute('href', 'mailto:a@b.c');
    fireEvent.click(link);
    fireEvent.click(link);
    expect(opened).toEqual([false, false]);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();

    act(() => void vi.advanceTimersByTime(DELIVERED));
    expect(opened).toEqual([false, false, true]);
    expect(screen.getByRole('status')).toHaveTextContent('Opening your e-mail app');

    act(() => void vi.advanceTimersByTime(END));
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    fireEvent.click(link);
    act(() => void vi.advanceTimersByTime(DELIVERED));
    expect(opened).toEqual([false, false, true, false, true]);
  });

  it('does not open the mail app after the visitor has left the page', () => {
    const page = render(<FoldSend href="mailto:a@b.c" label="Send e-mail" doneLabel="Ready" announcement="Opening" />);
    fireEvent.click(screen.getByRole('link'));
    page.unmount();
    vi.advanceTimersByTime(END);
    expect(opened).toEqual([false]);
  });

  it('is an ordinary link for a modified click and with reduced motion', () => {
    const link = show();
    fireEvent.click(link, { ctrlKey: true });
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    fireEvent.click(link);
    expect(opened).toEqual([true, true]);
  });
});

describe('the motion', () => {
  it('starts and ends as the button at rest', () => {
    for (const time of [0, END]) {
      const frame = frameAt(time, sizes);
      expect(frame.width).toBeCloseTo(166);
      expect(frame.plane.opacity).toBe(1);
      expect(frame.label.opacity).toBe(1);
      expect(frame.trail.opacity).toBe(0);
      expect(planeShape(frame.fold)).toEqual(planeShape(0));
    }
  });

  it('never makes the plane or the button jump', () => {
    let before = frameAt(0, sizes);
    for (let time = 8; time < DELIVERED; time += 8) {
      const now = frameAt(time, sizes);
      expect(Math.abs(now.width - before.width)).toBeLessThan(14);
      expect(Math.abs(now.plane.opacity - before.plane.opacity)).toBeLessThan(0.12);
      expect(Math.hypot(now.plane.pose.x - before.plane.pose.x, now.plane.pose.y - before.plane.pose.y)).toBeLessThan(8);
      before = now;
    }
    expect(frameAt(RESET - 1, sizes).check.drawn).toBe(1);
  });
});
