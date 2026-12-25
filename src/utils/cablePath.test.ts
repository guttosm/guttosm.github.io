import { describe, expect, it } from 'vitest';
import { arrowBody, arrowHead, onGround, roundedArea, roundedLine, tracePath } from './cablePath';

describe('cable paths', () => {
  it('rounds the corners and keeps the ends', () => {
    expect(roundedLine([[0, 0], [100, 0], [100, 100]])).toBe('M0,0L84 0Q100,0 100 16L100,100');
    // Never by more than half of a side
    expect(roundedLine([[0, 0], [10, 0], [10, 100]])).toBe('M0,0L5 0Q10,0 10 5L10,100');
  });

  it('closes an area halfway along its first side', () => {
    expect(roundedArea([[0, 0], [100, 0], [100, 100], [0, 100]], 10)).toMatch(/^M50,0L90 0Q.*L50,0Z$/);
  });

  it('ends an arrow at the tip of its head, with the line inside it', () => {
    expect(arrowHead([[0, 0], [100, 55]])).toMatch(/^M100 55L/);
    const [, [x, y]] = arrowBody([[0, 0], [100, 0]]);
    expect([x, y]).toEqual([86, 0]);
  });

  it('puts the ground in the perspective of the drawing', () => {
    expect(onGround(100, 0)).toEqual([100, 55.00000000000001]);
    expect(onGround(100, 100)).toEqual([200, 0]);
  });

  it('follows a path at even distances', () => {
    const { length, track } = tracePath('M0 0H30V40L30 50', 10);
    expect(length).toBe(80);
    expect(track).toHaveLength(9);
    expect(track[3]).toEqual([30, 0]);
    expect(track[8]).toEqual([30, 50]);
    // A quarter of a circle, and an S that mirrors it: the same length twice
    const quarter = tracePath('M0 0C55.23 0 100 44.77 100 100', 5).length;
    expect(quarter).toBeCloseTo((Math.PI / 2) * 100, 0);
    expect(tracePath('M0 0C55.23 0 100 44.77 100 100S144.77 200 200 200', 5).length).toBeCloseTo(quarter * 2, 3);
  });
});
