import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { VaporText } from './VaporText';

describe('VaporText', () => {
  it('keeps the words as real text inside their heading', () => {
    const { container } = render(
      <h1>
        <VaporText>
          Ada <em>Lovelace</em>
        </VaporText>
      </h1>,
    );
    expect(screen.getByRole('heading', { name: 'Ada Lovelace' })).toHaveTextContent(/^Ada Lovelace$/);
    expect(container.querySelector('canvas')).toHaveAttribute('aria-hidden', 'true');
  });

  it('leaves the words showing where the browser cannot draw the effect', () => {
    const { container } = render(<VaporText>Ada</VaporText>);
    const host = container.firstElementChild!;
    fireEvent.pointerMove(host, { clientX: 5, clientY: 5 });
    expect(host).not.toHaveAttribute('data-drifting');
    expect(screen.getByText('Ada')).toBeVisible();
  });
});
