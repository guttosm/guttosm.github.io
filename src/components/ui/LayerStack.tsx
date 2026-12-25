import { useLayoutEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import './LayerStack.css';

export interface StackLayer {
  id: string;
  /** Printed on the plate */
  label: string;
  /** The plate's drawing */
  art: ReactNode;
}

interface LayerStackProps {
  /** Bottom layer first */
  layers: readonly StackLayer[];
  /** The plate that lights up */
  active?: number;
  /** How much the plates are scaled to fit their room, now and whenever that changes */
  onFit?: (fit: number) => void;
}

/** The room the open stack needs, in pixels. In less room it is scaled down. */
const ROOM = { width: 540, height: 620 };

/**
 * Flat plates seen at an angle, one above the other. `--open` on an element around them says how far apart they are:
 * 0 is one closed block and 1, also when it is not set, fully open. Decorative, so say what it shows in the text.
 */
export function LayerStack({ layers, active, onFit }: LayerStackProps) {
  const view = useRef<HTMLDivElement>(null);

  useLayoutEffect(() => {
    const element = view.current;
    if (!element || typeof ResizeObserver === 'undefined') return undefined;
    const measure = () => {
      const fit = Math.min(1.1, element.clientWidth / ROOM.width, element.clientHeight / ROOM.height);
      element.style.setProperty('--fit', fit.toFixed(3));
      onFit?.(fit);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [onFit]);

  return (
    <div className="layer-stack" aria-hidden="true">
      <div ref={view} className="layer-stack__view">
        {/* Each plate has a 3D space of its own, so they are simply painted from the bottom up. In a shared one the
            browser sorts them by depth, and cuts the glow of a plate that turns */}
        {layers.map((layer, index) => (
          <div key={layer.id} className="layer-stack__level" style={{ '--level': index } as CSSProperties}>
            <div className="layer-stack__plate" data-lit={index === active ? '' : undefined}>
              {layer.art}
              <span className="layer-stack__label">{layer.label}</span>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
