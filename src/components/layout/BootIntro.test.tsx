import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../../App';

describe('BootIntro', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });
  afterEach(() => void vi.useRealTimers());

  it('types in the terminal when the site loads', async () => {
    render(<App initialLocale="en" />);

    expect(screen.getByRole('button', { name: /Skip intro/ })).toBeInTheDocument();
    expect(await screen.findByText(/go build -o/, undefined, { timeout: 4000 })).toBeInTheDocument();
  });

  it('can be skipped, and does not play again in the same session', async () => {
    const { unmount } = render(<App initialLocale="en" />);

    fireEvent.keyDown(document, { key: 'Escape' });
    await waitFor(() => expect(screen.queryByRole('button', { name: /Skip intro/ })).not.toBeInTheDocument());

    unmount();
    render(<App initialLocale="en" />);
    expect(screen.queryByRole('button', { name: /Skip intro/ })).not.toBeInTheDocument();
  });

  it('stays away once it is skipped', async () => {
    vi.useFakeTimers();
    const { container } = render(<App initialLocale="en" />);
    fireEvent.keyDown(document, { key: 'Escape' });
    await act(async () => void (await vi.advanceTimersByTimeAsync(400)));
    // Longer than all of it would have taken
    for (let time = 0; time < 6000; time += 100) {
      expect(container.querySelector('.boot-intro')).toBeNull();
      await act(async () => void (await vi.advanceTimersByTimeAsync(100)));
    }
  });
});
