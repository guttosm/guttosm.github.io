import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import App from '../../App';

describe('BootIntro', () => {
  beforeEach(() => {
    sessionStorage.clear();
    window.history.replaceState(null, '', '/');
  });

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
});
