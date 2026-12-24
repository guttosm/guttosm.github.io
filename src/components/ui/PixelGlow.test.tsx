import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PixelGlow } from './PixelGlow';

describe('PixelGlow', () => {
  it('shows the picture with its description, and keeps its drawing layers out of the way', () => {
    const { container } = render(<PixelGlow src="/photo.webp" alt="A desk by a window" className="portrait" />);
    expect(screen.getByRole('img', { name: 'A desk by a window' })).toHaveAttribute('src', '/photo.webp');
    expect(container.firstElementChild).toHaveClass('pixel-glow', 'portrait');
    const layers = container.querySelectorAll('canvas');
    expect(layers).toHaveLength(2);
    layers.forEach((layer) => expect(layer).toHaveAttribute('aria-hidden', 'true'));
  });

  it('stays a plain picture where the browser cannot draw the effect', () => {
    const { container } = render(<PixelGlow src="/photo.webp" alt="A desk by a window" />);
    const frame = container.firstElementChild!;
    expect(() => {
      fireEvent.pointerMove(frame, { clientX: 40, clientY: 40 });
      fireEvent.pointerLeave(frame);
    }).not.toThrow();
    expect(screen.getByRole('img')).toBeVisible();
  });
});
