import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { WorldInteraction } from './WorldInteraction';

const sources = [
  { id: 'sp', label: 'São Paulo', lat: -23.5, lon: -46.6 },
  { id: 'am', label: 'Amsterdam', lat: 52.4, lon: 4.9 },
];

describe('WorldInteraction', () => {
  it('is one labelled picture, with the names inside it', () => {
    render(<WorldInteraction sources={sources} target="Identity Platform" label="Sign-ins on a world map" />);
    const picture = screen.getByRole('img', { name: 'Sign-ins on a world map' });
    expect(picture).toHaveTextContent('São Paulo');
    expect(picture).toHaveTextContent('Amsterdam');
    expect(picture).toHaveTextContent('Identity Platform');
  });

  it('places each name on the map, the west left of the east', () => {
    render(<WorldInteraction sources={sources} target="Identity Platform" label="Map" />);
    const left = (name: string) => parseFloat(screen.getByText(name).style.left);
    expect(left('São Paulo')).toBeLessThan(left('Amsterdam'));
    expect(left('São Paulo')).toBeGreaterThan(0);
    expect(left('Amsterdam')).toBeLessThan(100);
  });

  it('renders without a canvas where the browser cannot draw one', () => {
    const { container } = render(<WorldInteraction sources={sources} target="Identity Platform" label="Map" />);
    expect(container.querySelector('canvas')).toBeNull();
  });
});
