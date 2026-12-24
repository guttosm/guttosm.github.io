import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { BlurHighlight } from './BlurHighlight';

describe('BlurHighlight', () => {
  it('marks every key phrase in order, and reads as one sentence', () => {
    const { container } = render(<BlurHighlight text={['I bake ', { mark: 'bread' }, ' and ', { mark: 'cake' }, '.']} />);
    expect(container.querySelector('p')).toHaveTextContent(/^I bake bread and cake\.$/);
    const marks = Array.from(container.querySelectorAll('mark'));
    expect(marks.map((mark) => mark.textContent)).toEqual(['bread', 'cake']);
    expect(marks.map((mark) => mark.style.getPropertyValue('--order'))).toEqual(['0', '1']);
  });
});
