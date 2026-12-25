import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { VaporText } from './VaporText';

/** Just enough of a canvas: every pixel has ink. */
const pen = {
  clearRect() {},
  fillRect() {},
  fillText() {},
  setTransform() {},
  measureText: () => ({ fontBoundingBoxAscent: 1 }),
  getImageData: (_x: number, _y: number, width: number, height: number) => ({
    data: new Uint8ClampedArray(width * height * 4).fill(255),
    width,
    height,
  }),
};

describe('VaporText', () => {
  afterEach(() => void vi.restoreAllMocks());

  it('drifts where the pointer goes, but not while it is paused', () => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(pen as unknown as null);
    // jsdom has no layout, so its ranges have no place
    const createRange = document.createRange.bind(document);
    vi.spyOn(document, 'createRange').mockImplementation(() =>
      Object.assign(createRange(), { getBoundingClientRect: () => ({ left: 0, top: 0, width: 0 }) }),
    );
    const text = (paused: boolean) => (
      <>
        <style>{'.vapor-text__words { font-size: 20px }'}</style>
        <VaporText paused={paused}>Ada</VaporText>
      </>
    );
    const { container, rerender } = render(text(true));
    const host = container.querySelector('.vapor-text')!;
    const move = () => fireEvent(host, new MouseEvent('pointermove', { clientX: 5, clientY: 5 }));
    move();
    expect(host).not.toHaveAttribute('data-drifting');
    rerender(text(false));
    move();
    expect(host).toHaveAttribute('data-drifting');
  });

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
