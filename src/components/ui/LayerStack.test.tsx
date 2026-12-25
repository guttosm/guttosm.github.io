import { render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { LayerStack } from './LayerStack';

const layers = ['one', 'two', 'three'].map((id) => ({ id, label: `Plate ${id}`, art: null }));
const plates = (container: HTMLElement) => Array.from(container.querySelectorAll('.layer-stack__plate'));

describe('LayerStack', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('draws the plates from the bottom up, each with its label', () => {
    const { container } = render(<LayerStack layers={layers} />);

    expect(plates(container).map((plate) => plate.textContent)).toEqual(['Plate one', 'Plate two', 'Plate three']);
    expect(container.querySelector('[data-lit]')).toBeNull();
    expect(container.firstElementChild).toHaveAttribute('aria-hidden', 'true');
  });

  it('lights up one plate', () => {
    const { container, rerender } = render(<LayerStack layers={layers} active={0} />);
    const lit = () => plates(container).map((plate) => plate.hasAttribute('data-lit'));

    expect(lit()).toEqual([true, false, false]);
    rerender(<LayerStack layers={layers} active={2} />);
    expect(lit()).toEqual([false, false, true]);
  });

  it('scales the plates to fit their room, and says how much', () => {
    class Observer {
      observe() {}
      disconnect() {}
    }
    vi.stubGlobal('ResizeObserver', Observer);
    vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(270);
    vi.spyOn(Element.prototype, 'clientHeight', 'get').mockReturnValue(620);
    const onFit = vi.fn();
    const { container } = render(<LayerStack layers={layers} onFit={onFit} />);

    expect(onFit).toHaveBeenLastCalledWith(0.5);
    expect(container.querySelector<HTMLElement>('.layer-stack__view')!.style.getPropertyValue('--fit')).toBe('0.500');
  });
});
