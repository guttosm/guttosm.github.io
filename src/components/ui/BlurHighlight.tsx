import type { CSSProperties } from 'react';
import type { Phrase } from '../../i18n/types';
import { cx } from '../../utils/cx';
import './BlurHighlight.css';

interface BlurHighlightProps {
  text: readonly Phrase[];
  className?: string;
}

/** A paragraph that comes into focus, then a solid block sweeps in behind each key phrase and stays. */
export function BlurHighlight({ text, className }: BlurHighlightProps) {
  const phrases = text.filter((part) => typeof part !== 'string');

  return (
    <p className={cx('blur-highlight', className)}>
      {text.map((part) =>
        typeof part === 'string' ? (
          part
        ) : (
          <mark key={part.mark} style={{ '--order': phrases.indexOf(part) } as CSSProperties}>
            {part.mark}
          </mark>
        ),
      )}
    </p>
  );
}
