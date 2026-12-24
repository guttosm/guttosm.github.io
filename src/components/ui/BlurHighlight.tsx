import { useState } from 'react';
import type { Phrase } from '../../i18n/types';
import type { Accent } from '../../utils/accent';
import { cx } from '../../utils/cx';
import './BlurHighlight.css';

interface BlurHighlightProps<Id extends string> {
  text: readonly Phrase<Id>[];
  /** The color of each phrase's block */
  accents: Record<Id, Accent>;
  /** The one phrase to mark. Without it, every phrase is marked. */
  active?: Id;
  className?: string;
}

/**
 * A paragraph that comes into focus, then a solid block sweeps in behind its key phrases.
 * When `active` changes, the block leaves one phrase and sweeps across the next.
 */
export function BlurHighlight<Id extends string>({ text, accents, active, className }: BlurHighlightProps<Id>) {
  // The first sweep waits for the text to be sharp; later ones follow `active` at once
  const [entered, setEntered] = useState(false);

  return (
    <p
      className={cx('blur-highlight', className)}
      data-entered={entered ? '' : undefined}
      onAnimationEnd={(event) => {
        if (event.animationName === 'highlight-sweep') setEntered(true);
      }}
    >
      {text.map((part) =>
        typeof part === 'string' ? (
          part
        ) : (
          <mark
            key={part.id}
            className={`accent-${accents[part.id]}`}
            data-on={active === undefined || active === part.id ? '' : undefined}
          >
            {part.text}
          </mark>
        ),
      )}
    </p>
  );
}
