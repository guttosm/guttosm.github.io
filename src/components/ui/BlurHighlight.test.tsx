import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BlurHighlight } from './BlurHighlight';

const text = ['I bake ', { id: 'bread', text: 'bread' }, ' and ', { id: 'cake', text: 'cake' }, '.'] as const;
const accents = { bread: 'purple', cake: 'cyan' } as const;
const marked = () => ['bread', 'cake'].filter((word) => screen.getByText(word).hasAttribute('data-on'));

describe('BlurHighlight', () => {
  it('marks every phrase when none is active, and reads as one sentence', () => {
    const { container } = render(<BlurHighlight text={text} accents={accents} />);
    expect(container.querySelector('p')).toHaveTextContent(/^I bake bread and cake\.$/);
    expect(marked()).toEqual(['bread', 'cake']);
  });

  it('moves the block to the active phrase, in that phrase’s color', () => {
    const { rerender } = render(<BlurHighlight text={text} accents={accents} active="bread" />);
    expect(marked()).toEqual(['bread']);
    rerender(<BlurHighlight text={text} accents={accents} active="cake" />);
    expect(marked()).toEqual(['cake']);
    expect(screen.getByText('cake')).toHaveClass('accent-cyan');
  });

  it('stays in its entrance until the first sweep ends', () => {
    const { container } = render(<BlurHighlight text={text} accents={accents} />);
    const paragraph = container.querySelector('p')!;
    const end = (name: string) => {
      const event = new Event('animationend', { bubbles: true });
      Object.assign(event, { animationName: name });
      fireEvent(paragraph, event);
    };
    end('blur-in');
    expect(paragraph).not.toHaveAttribute('data-entered');
    end('highlight-sweep');
    expect(paragraph).toHaveAttribute('data-entered');
  });
});
